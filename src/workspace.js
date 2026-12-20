import { InputError, FLAGS, flagNames, inspect, transitions } from './history.js'
import { Projection, INDEX_BUDGET } from './storage.js'
import { scanFile } from './parse.js'

// A bounded preview gives the user column choices without loading the entire
// dataset. Only the complete pass may produce a result.
export async function readFiles(files, delimiter = 'auto', encoding = 'utf-8', progress) {
  if (files.length < 2 || files.length > 120) throw new InputError('size')
  const tables = []
  let bytes = 0
  for (const file of files) {
    const meta = await scanFile(file, {
      delimiter, encoding, columns:[], maxRows:16, chunkSize:32768
    })
    tables.push(meta)
    bytes += file.size
    progress?.({phase:'preview', done:tables.length, total:files.length})
  }
  if (!tables.some(t=>t.rowCount)) throw new InputError('empty')
  const shared = tables[0].header.filter(h => tables.every(t => t.header.includes(h)))
  if (shared.length < 2) throw new InputError('schema')
  return { tables, shared, files, encoding, delimiter, bytes }
}

export async function openHistory(input, keys, field, progress) {
  const { files, tables, encoding, delimiter, shared, bytes } = input
  const fields = [...keys,field]
  if (fields.some(k=>!shared.includes(k))) throw new InputError('selection')
  const store = new Projection(tables,keys,field)
  let offset = 0
  for (const [time,file] of files.entries()) {
    const expected = tables[time].header
    const info = await scanFile(file, {
      encoding, delimiter, columns:fields.map(k=>expected.indexOf(k)),
      onRow:(row,record)=>store.append(time,row,record),
      onProgress:loaded=>progress?.({
        phase:'reading', done:offset+loaded, total:bytes, time,
        rows:store.rows, fraction:store.used/INDEX_BUDGET
      })
    })
    if (expected.length !== info.header.length || expected.some((x,i)=>x!==info.header[i]))
      throw new InputError('schema', file.name)
    offset += file.size
  }
  if (!store.rows) throw new InputError('empty')
  store.finish()
  const view = inspect(store,(done,total)=>progress?.({phase:'analyzing',done,total}))
  return {store, view}
}

// At most one list of matching integer indices survives a query. Paging and
// exports reuse it without searching millions of IDs on every click.
export function matching(session, { filter, search, at }) {
  const { store, view } = session
  const needle = search.toLowerCase()
  const key = JSON.stringify([filter,needle,at])
  if (session.last?.key === key) return session.last
  const count = store.ids.length
  if (filter === 'all' && !needle && !at)
    return session.last = { key, total:count, index:i=>i }
  const found = new Uint32Array(count)
  let total = 0
  for (let i=0; i<count; i++) {
    if (filter !== 'all' && !(view.masks[i] & FLAGS[filter])) continue
    if ((at || needle) && !store.matches(i,at,needle)) continue
    found[total++] = i
  }
  return session.last = { key, total, index:i=>found[i] }
}

function shortText(x) {
  return x.length > 120 ? x.slice(0,120).replace(/[\uD800-\uDBFF]$/, '') + '…' : x
}

function describe({store,view}, index, full) {
  const points = store.points(index)
  const id = store.id(index)
  const values = store.tables.map(()=>null)
  for (const {time,value,record} of points)
    values[time] = full ? {value,record} : shortText(value)
  const row = { index, id:full?id:id.map(shortText), values,
    changes:view.changes[index], flags:flagNames(view.masks[index]) }
  if (!full) row.breaks = Array.from(transitions(points,values.length), e=>e.time)
  return row
}

export function page(session, query) {
  const { counts, activity } = session.view
  const { field, rows, used } = session.store
  const { total, index } = matching(session,query)
  const start = query.page * 12
  const items = []
  for (let i=start; i<Math.min(start+12,total); i++) items.push(describe(session,index(i),false))
  return { counts, activity, field, items, total, rows, fraction:used/INDEX_BUDGET }
}

export function detail(session, index) {
  return describe(session,index,true)
}
