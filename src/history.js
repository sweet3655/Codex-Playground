// A missing point never shares a sentinel with user text. Empty strings
// and "null" are ordinary observed values.
export class InputError extends Error {
  constructor(code, ...args) {
    super(code)
    this.args = args
  }
}

// Gaps need only one removal event, even after many absent snapshots.
export function* transitions(points, size) {
  let last
  for (const point of points) {
    if (last && point.time > last.time + 1) {
      yield { time:last.time + 1, kind:'removed', before:last }
      last = undefined
    }
    if (!last && point.time) {
      yield { time:point.time, kind:'added', after:point }
    } else if (last && point.value !== last.value) {
      yield { time:point.time, kind:'edited', before:last, after:point }
    }
    last = point
  }
  if (last && last.time < size - 1)
    yield { time:last.time + 1, kind:'removed', before:last }
}

// Two bytes per identity retain its classification and number of transitions.
// Array-valued labels are needed only for visible rows and exported events.
export const FLAGS = { active:1, stable:2, net:4, temporary:8, gap:16, reverted:32, hidden:64 }
const patterns = Object.keys(FLAGS)
export function flagNames(mask) {
  return patterns.filter(name => mask & FLAGS[name])
}

export function inspect(store, progress) {
  const { tables, ids } = store
  const activity = tables.map(() => ({ added:0, removed:0, edited:0 }))
  const counts = { all:ids.length, active:0, net:0, hidden:0, stable:0, reverted:0, gap:0, temporary:0 }
  const changes = new Uint8Array(ids.length)
  const masks = new Uint8Array(ids.length)
  const end = tables.length - 1
  for (let index=0; index<ids.length; index++) {
    const points = store.points(index)
    for (const event of transitions(points, tables.length)) {
      activity[event.time][event.kind]++
      changes[index]++
    }
    const first = points[0].time === 0 ? points[0].value : null
    const last = points.at(-1).time === end ? points.at(-1).value : null
    let mask = changes[index] ? FLAGS.active : FLAGS.stable
    if (first !== last) mask |= FLAGS.net
    if (first === null && last === null) mask |= FLAGS.temporary
    if (first !== null && last !== null) {
      if (points.length < tables.length) mask |= FLAGS.gap
      if (first === last && points.some(p => p.value !== first)) mask |= FLAGS.reverted
    }
    if (mask & (FLAGS.temporary | FLAGS.gap | FLAGS.reverted)) mask |= FLAGS.hidden
    for (const name of patterns) if (mask & FLAGS[name]) counts[name]++
    masks[index] = mask
    if (index % 4096 === 0) progress?.(index, ids.length)
  }
  return { counts, activity, changes, masks }
}
