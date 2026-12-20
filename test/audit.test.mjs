import test from 'node:test'
import assert from 'node:assert/strict'
import { indexHistory, inspect, transitions } from '../src/history.js'

test('switching fields reuses the same history and preserves exact source records', () => {
  const tables = [
    { name: 'first', header: ['id', 'state', 'qty'], rows: [
      ['north', 'hold', '100'], ['south', 'ok', '8']
    ] },
    { name: 'second', header: ['qty', 'id', 'state'], rows: [
      ['9', 'south', 'ok'], ['4', 'west', 'new'], ['100', 'north', 'sent']
    ] },
    { name: 'third', header: ['state', 'qty', 'id'], rows: [
      ['ok', '10', 'south'], ['hold', '100', 'north']
    ] }
  ]
  const source = structuredClone(tables)
  const history = indexHistory(tables, ['id'])
  const state = inspect(history, 'state')
  const qty = inspect(history, 'qty')
  assert.deepEqual(state.counts, {
    all: 3, stable: 1, active: 2, net: 0, hidden: 2, gap: 0, reverted: 1, temporary: 1
  })
  assert.deepEqual(qty.counts, {
    all: 3, stable: 1, active: 2, net: 1, hidden: 1, gap: 0, reverted: 0, temporary: 1
  })
  const ledger = result => result.items.flatMap(({ index, id }) => {
    const events = transitions(history.tracks[index].points, result.columns, tables.length)
    return Array.from(events, ({ kind, time, before, after }) =>
      [id[0], kind, time, before?.record, after?.record])
  })
  const temporary = [
    ['west', 'added', 1, undefined, 3],
    ['west', 'removed', 2, 3, undefined]
  ]
  assert.deepEqual(ledger(state), [
    ['north', 'edited', 1, 2, 4], ['north', 'edited', 2, 4, 3], ...temporary
  ])
  assert.deepEqual(ledger(qty), [
    ['south', 'edited', 1, 3, 2], ['south', 'edited', 2, 2, 2], ...temporary
  ])
  assert.deepEqual(tables, source)
})

test('a hundred sparse snapshots attribute removals to the first empty period only', () => {
  const tables = Array.from({ length: 100 }, (_, i) =>
    ({ name: String(i), header: ['id', 'v'], rows: [] }))
  tables[0].rows = [['A', ''], ['B', 'x'], ['C', 'before']]
  tables[50].rows = [['A', 'null'], ['D', '']]
  tables[99].rows = [['C', 'after'], ['A', ''], ['B', 'x']]
  const result = inspect(indexHistory(tables, ['id']), 'v')
  assert.deepEqual(result.counts, {
    all: 4, active: 4, stable: 0, net: 1, hidden: 4, gap: 3, reverted: 1, temporary: 1
  })
  assert.deepEqual(result.items.map(item => item.changes), [4, 2, 2, 2])
  const activity = tables.map(() => ({ added: 0, removed: 0, edited: 0 }))
  activity[1].removed = 3
  activity[50].added = 2
  activity[51].removed = 2
  activity[99].added = 3
  assert.deepEqual(result.activity, activity)
})

test('key tuples preserve Unicode forms, whitespace, quotes and prototype-like names', () => {
  const ids = ['__proto__', 'constructor', 'toString', '001', '1', ' 1', '1 ', 'é', 'e\u0301',
    '雪\n🌙', '["x","y"]', 'a\0b']
  const rows = ids.map((id, i) => [id, 'same', String(i)])
  const first = { name: 'a', header: ['__proto__', 'location', 'constructor'], rows }
  const second = { ...first, name: 'b', rows: rows.toReversed() }
  const history = indexHistory([first, second], ['location', '__proto__'])
  const result = inspect(history, 'constructor')
  assert.deepEqual(result.items.map(item => item.id), ids.map(id => ['same', id]))
  assert.equal(result.counts.stable, ids.length)
  assert.throws(() => inspect(history, '__proto__'), /selection/)
  assert.throws(() => indexHistory([first, second], ['location', 'location']), /selection/)
})
