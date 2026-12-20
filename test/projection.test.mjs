import test from 'node:test'
import assert from 'node:assert/strict'
import { readFiles, openHistory, page } from '../src/workspace.js'
import { ledger } from '../src/export.js'

const keys = ['region', 'ticket']
const quote = s => '"' + s.replaceAll('"', '""') + '"'

// The oracle knows a private numeric identity that is never written to CSV.
// A delimiter-joined key would mistakenly fuse each pair of tickets.
function snapshots() {
  let seed = 167
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2**32
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
  const states = ['', 'null', 'Open', 'OPEN', '重开', 'a,"b"\n🌱']
  return Array.from({ length: 64 }, (_, t) => {
    const rows = []
    for (let i = 0; i < 1000; i++) {
      if (i >= 8 && random() < 0.44) continue
      const number = String(i >> 1).padStart(4, '0')
      const region = i % 2 ? 'North' : 'North|东'
      const ticket = i % 2 ? '东|' + number : number
      const state = i < 8 ? 'fixed' : states[Math.floor(random() * states.length)]
      rows.push({ i, region, ticket, state, note: 'Tag-' + t + '-' + i, noise: 'ignore-' + random() })
    }
    shuffle(rows)
    const header = shuffle([...keys, 'state', 'note', 'noise'])
    const sep = [',', ';', '\t'][t % 3]
    const lines = rows.map(r => header.map(k => quote(r[k])).join(sep))
    const file = new File([[header.join(sep), ...lines].join('\r\n')], t + '.csv')
    return { file, rows }
  })
}

// Independently compare adjacent cells in a full matrix, including absences.
function reference(data, field) {
  const tracks = new Map()
  const activity = data.map(() => ({ added: 0, removed: 0, edited: 0 }))
  const counts = { all: 0, active: 0, stable: 0, net: 0, temporary: 0, gap: 0, reverted: 0, hidden: 0 }
  data.forEach(({ rows }, t) => rows.forEach((row, r) => {
    if (!tracks.has(row.i)) tracks.set(row.i, {
      id: keys.map(k => row[k]), values: data.map(() => null), records: data.map(() => null)
    })
    const track = tracks.get(row.i)
    track.values[t] = row[field]
    track.records[t] = r + 2
  }))
  for (const track of tracks.values()) {
    const { id, values, records } = track
    const first = values[0], last = values.at(-1)
    const observed = new Set(values.filter(x => x !== null))
    const active = new Set(values).size > 1
    const temporary = first === null && last === null
    const gap = first !== null && last !== null && values.includes(null)
    const reverted = first !== null && first === last && observed.size > 1
    const labels = { active, stable: !active, net: first !== last, temporary, gap, reverted,
      hidden: temporary || gap || reverted }
    const flags = Object.keys(labels).filter(k => labels[k])
    counts.all++
    for (const flag of flags) counts[flag]++
    track.flags = flags
    track.events = []
    for (let t = 1; t < values.length; t++) {
      const before = values[t - 1], after = values[t]
      if (before === after) continue
      const kind = before === null ? 'added' : after === null ? 'removed' : 'edited'
      activity[t][kind]++
      track.events.push({ from: t, to: t + 1, id, kind, before, after, flags,
        fromRecord: records[t - 1], toRecord: records[t] })
    }
  }
  return { counts, activity, tracks: [...tracks.values()] }
}

test('seeded dense oracle agrees across field changes, sparse intervals, searches and JSON blocks', async () => {
  const data = snapshots()
  const files = data.map(x => x.file)
  const input = await readFiles(files)
  const rows = data.reduce((n, d) => n + d.rows.length, 0)
  assert.ok(rows > 32768)
  for (const field of ['state', 'note']) {
    const session = await openHistory(input, keys, field)
    const { counts, activity, tracks } = reference(data, field)
    assert.deepEqual(session.view.counts, counts)
    assert.deepEqual(session.view.activity, activity)
    const term = field === 'state' ? 'oPEN' : 'TAG-19-'
    for (let at = 0; at < data.length; at++) {
      const search = ['00', term, 'nORTH|', ''][at % 4]
      const filter = ['all', 'gap', 'temporary', 'hidden', 'net'][at % 5]
      const query = { at, search, filter, page: 0 }
      const expected = tracks.filter(({ flags, id, values }) =>
        (!at || values[at] !== values[at - 1]) &&
        (filter === 'all' || flags.includes(filter)) &&
        [...id, ...values].some(x => x?.toLowerCase().includes(search.toLowerCase())))
      const actual = page(session, query)
      assert.equal(actual.total, expected.length, JSON.stringify({ field, ...query }))
      const lastPage = Math.floor(Math.max(0, expected.length - 1) / 12)
      const tail = page(session, { ...query, page: lastPage })
      assert.deepEqual(tail.items.map(x => x.id), expected.slice(lastPage * 12).map(x => x.id))
      const events = expected.flatMap(x => x.events.filter(e => !at || e.from === at))
      if (!events.length) {
        await assert.rejects(ledger(session, query, 'json'), /noChanges/)
        continue
      }
      const blob = await ledger(session, query, 'json')
      if (!at) assert.ok(blob.size > 262144)
      assert.deepEqual(JSON.parse(await blob.text()), { files: files.map(f => f.name), keys, field, events })
    }
  }
})
