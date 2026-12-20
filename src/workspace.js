import { InputError, indexHistory, inspect, transitions } from './history.js'
import { parseTable } from './parse.js'

export async function readFiles(files, delimiter = 'auto', encoding = 'utf-8') {
  if (files.length < 2 || files.length > 120 ||
    files.reduce((sum, f) => sum + f.size, 0) > 16 * 2**20) throw new InputError('size')
  let cells = 0, rows = 0
  const tables = []
  for (const file of files) {
    let text
    try {
      const buf = await file.arrayBuffer()
      text = new TextDecoder(encoding, { fatal: true }).decode(buf)
    } catch {
      throw new InputError('decode', file.name)
    }
    const table = parseTable(file.name, text, delimiter)
    rows += table.rows.length
    cells += (1 + table.rows.length) * table.header.length
    if (rows > 250000 || cells > 1000000) throw new InputError('size')
    tables.push(table)
  }
  if (!rows) throw new InputError('empty')
  const shared = tables[0].header.filter(h => tables.every(t => t.header.includes(h)))
  if (shared.length < 2) throw new InputError('schema')
  return { tables, shared }
}

export function openHistory(input, keys, field) {
  const history = indexHistory(input.tables, keys)
  return { ...history, shared:input.shared, view:inspect(history, field) }
}

function changedAt(points, columns, time) {
  const next = points.findIndex(p => p.time >= time)
  const before = points[next < 0 ? points.length - 1 : next - 1]
  const after = points[next]
  const oldValue = before?.time === time - 1 ? before.row[columns[time-1]] : null
  const newValue = after?.time === time ? after.row[columns[time]] : null
  return oldValue !== newValue
}

function matches(session, { filter, search, at }) {
  const { tracks, view } = session
  const needle = search.toLowerCase()
  return view.items.filter(item => {
    if (filter !== 'all' && !item.flags.includes(filter)) return false
    if (at && !changedAt(tracks[item.index].points, view.columns, at)) return false
    return !needle || item.id.some(v => v.toLowerCase().includes(needle)) ||
      tracks[item.index].points.some(p => p.row[view.columns[p.time]].toLowerCase().includes(needle))
  })
}

function values(session, item, full) {
  const out = session.tables.map(() => null)
  for (const p of session.tracks[item.index].points) {
    const value = p.row[session.view.columns[p.time]]
    out[p.time] = full ? { value, record:p.record } : shortText(value)
  }
  return out
}

function shortText(x) {
  return x.length > 120 ? x.slice(0, 120).replace(/[\uD800-\uDBFF]$/, '') + '…' : x
}

export function page(session, query) {
  const { counts, activity, field } = session.view
  const found = matches(session, query)
  const start = query.page * 12
  const items = found.slice(start, start + 12).map(item => ({
    ...item, id:item.id.map(shortText), values:values(session, item, false),
    breaks:[...transitions(session.tracks[item.index].points, session.view.columns,
      session.tables.length)].map(e => e.time)
  }))
  return { counts, activity, field, items, total:found.length }
}

export function detail(session, index) {
  const item = session.view.items[index]
  return { ...item, values:values(session, item, true) }
}

// CSV is a display format. Mark formula-like text explicitly and quote every
// cell. JSON retains exact strings, empty values and the absent-record null.
function csvCell(value) {
  const text = String(value ?? '')
  const mark = /^(?:[\t\r\n]|\s*[=+@\-＝＋＠－])/.test(text) ? 'text: ' : ''
  return '"' + mark + text.replaceAll('"','""') + '"'
}

export function ledger(session, query, format) {
  const { tables, tracks, keys, view } = session
  const { field, columns } = view
  const files = tables.map(t => t.name)
  const json = format === 'json'
  const header = ['from_index','from_file','to_index','to_file', ...keys.map(k => 'key.' + k),
    'field','event','before_record','before','after_record','after','patterns']
  const lines = [json ? JSON.stringify({ files, keys, field }).slice(0,-1) + ',"events":[' :
    '\uFEFF' + header.map(csvCell).join(',') + '\r\n']
  let length = lines[0].length
  for (const item of matches(session, query)) {
    const { id, points } = tracks[item.index]
    for (const e of transitions(points, columns, tables.length)) {
      const t = e.time
      if (query.at && query.at !== t) continue
      const before = e.before?.row[columns[t-1]] ?? null
      const after = e.after?.row[columns[t]] ?? null
      const fromRecord = e.before?.record ?? null
      const toRecord = e.after?.record ?? null
      const line = json ? (lines.length === 1 ? '' : ',') + JSON.stringify({
        from:t, to:t+1, id, kind:e.kind, fromRecord, before, toRecord, after, flags:item.flags
      }) : [t, files[t-1], t+1, files[t], ...id, field, e.kind, fromRecord, before,
        toRecord, after, item.flags.join('|')].map(csvCell).join(',') + '\r\n'
      length += line.length
      if (length > 24000000) throw new InputError('largeExport')
      lines.push(line)
    }
  }
  if (lines.length === 1) throw new InputError('noChanges')
  if (json) lines.push(']}')
  return new Blob([lines.join('')], { type:json ? 'application/json' : 'text/csv;charset=utf-8' })
}
