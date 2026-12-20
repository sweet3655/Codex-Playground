import { InputError, transitions, flagNames } from './history.js'
import { matching } from './workspace.js'

export const EXPORT_BYTES = 256 * 1024 * 1024

// CSV is a display format. Mark formula-like text explicitly and quote every
// cell. JSON retains exact strings, empty values and the absent-record null.
function csvCell(value) {
  const text = String(value ?? '')
  const mark = /^(?:[\t\r\n]|\s*[=+@\-＝＋＠－])/.test(text) ? 'text: ' : ''
  return '"' + mark + text.replaceAll('"','""') + '"'
}

export async function ledger(session, query, format, {
  progress, signal, maxBytes = EXPORT_BYTES
} = {}) {
  const {store,view} = session
  const {tables,keys,field} = store
  const files = tables.map(t => t.name)
  const json = format === 'json'
  const header = ['from_index','from_file','to_index','to_file', ...keys.map(k => 'key.' + k),
    'field','event','before_record','before','after_record','after','patterns']
  const parts = []
  let block = '', size = 0, events = 0
  function flush() {
    // Each Blob owns its encoded bytes. Avoid building one enormous joined
    // string and a second, equally large encoded version of the report.
    if (!block) return
    const part = new Blob([block])
    size += part.size
    if (size > maxBytes) throw new InputError('largeExport')
    parts.push(part)
    block = ''
  }
  block = json ? JSON.stringify({ files, keys, field }).slice(0,-1) + ',"events":[' :
    '\uFEFF' + header.map(csvCell).join(',') + '\r\n'
  const { total, index } = matching(session, query)
  let lastYield = performance.now()
  for (let i=0; i<total; i++) {
    if (i%256 === 0 && performance.now()-lastYield > 50) {
      progress?.({phase:'exporting',done:i,total,events})
      await new Promise(resolve=>setTimeout(resolve,0))
      lastYield = performance.now()
    }
    signal?.throwIfAborted()
    const k = index(i)
    if (!view.changes[k]) continue
    const id = store.id(k)
    const flags = flagNames(view.masks[k])
    for (const e of transitions(store.points(k), tables.length)) {
      const t = e.time
      if (query.at && query.at !== t) continue
      const before = e.before?.value ?? null
      const after = e.after?.value ?? null
      const fromRecord = e.before?.record ?? null
      const toRecord = e.after?.record ?? null
      block += json ? (events ? ',' : '') + JSON.stringify({
        from:t, to:t+1, id, kind:e.kind, fromRecord, before, toRecord, after, flags
      }) : [t, files[t-1], t+1, files[t], ...id, field, e.kind, fromRecord, before,
        toRecord, after, flags.join('|')].map(csvCell).join(',') + '\r\n'
      events++
      if (block.length >= 262144) flush()
    }
  }
  if (!events) throw new InputError('noChanges')
  if (json) block += ']}'
  flush()
  return new Blob(parts, {type:json?'application/json':'text/csv;charset=utf-8'})
}
