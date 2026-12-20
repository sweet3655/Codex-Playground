// A table has one header and an array of record arrays. Missing records never
// share a sentinel with user text, including empty strings and "null".
export class InputError extends Error {
  constructor(code, ...args) {
    super(code)
    this.args = args
  }
}

export function indexHistory(tables, keys) {
  if (tables.length < 2 || !keys.length || new Set(keys).size !== keys.length)
    throw new InputError('selection')
  const byKey = new Map()
  for (const [time, table] of tables.entries()) {
    const cols = keys.map(k => table.header.indexOf(k))
    if (cols.includes(-1)) throw new InputError('selection')
    table.rows.forEach((row, i) => {
      const id = cols.map(c => row[c])
      if (id.some(x => !x.trim())) throw new InputError('emptyKey', table.name, i + 2)
      // Length and escaping are part of the encoding. Delimiter joins collide.
      const key = JSON.stringify(id)
      const track = byKey.get(key) ?? { id, points: [] }
      const last = track.points.at(-1)
      if (last?.time === time)
        throw new InputError('duplicate', table.name, last.record, i + 2)
      track.points.push({ time, record: i + 2, row })
      byKey.set(key, track)
    })
  }
  return { tables, keys, tracks: Array.from(byKey.values()) }
}

// Sparse traversal: each run of absent records needs only one removal event.
export function* transitions(points, columns, size) {
  let last
  for (const point of points) {
    if (last && point.time > last.time + 1) {
      yield { time: last.time + 1, kind: 'removed', before: last }
      last = undefined
    }
    if (!last && point.time) {
      yield { time: point.time, kind: 'added', after: point }
    } else if (last && point.row[columns[point.time]] !== last.row[columns[last.time]]) {
      yield { time: point.time, kind: 'edited', before: last, after: point }
    }
    last = point
  }
  if (last && last.time < size - 1)
    yield { time: last.time + 1, kind: 'removed', before: last }
}

export function inspect(history, field) {
  const { tables, keys, tracks } = history
  const columns = tables.map(t => t.header.indexOf(field))
  if (columns.includes(-1) || keys.includes(field)) throw new InputError('selection')
  const activity = tables.map(() => ({ added: 0, removed: 0, edited: 0 }))
  const counts = { all: tracks.length, active: 0, net: 0, hidden: 0, stable: 0,
    reverted: 0, gap: 0, temporary: 0 }
  const end = tables.length - 1
  const items = tracks.map(({ id, points }, index) => {
    let changes = 0
    for (const { time, kind } of transitions(points, columns, tables.length)) {
      activity[time][kind]++
      changes++
    }
    const first = points[0].time === 0 ? points[0].row[columns[0]] : null
    const last = points.at(-1).time === end ? points.at(-1).row[columns[end]] : null
    // An independently visible net edit can coexist with a hidden absence.
    const flags = [changes ? 'active' : 'stable']
    if (first !== last) flags.push('net')
    if (first === null && last === null) flags.push('temporary')
    if (first !== null && last !== null) {
      if (points.length < tables.length) flags.push('gap')
      if (first === last && points.some(p => p.row[columns[p.time]] !== first))
        flags.push('reverted')
    }
    if (flags.some(f => ['temporary', 'gap', 'reverted'].includes(f))) flags.push('hidden')
    flags.forEach(f => counts[f]++)
    return { index, id, changes, flags }
  })
  return { field, columns, counts, activity, items }
}
