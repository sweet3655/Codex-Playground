import test from 'node:test'
import assert from 'node:assert/strict'
import { indexHistory, inspect, transitions } from '../src/history.js'

function run(...series) {
  const tables = series[0].map((_, t) => ({
    name: String(t), header: ['id', 'v', 'noise'],
    rows: series.flatMap((s, i) => s[t] === null ? [] : [[String(i), s[t], String(t)]])
  }))
  const data = indexHistory(tables, ['id'])
  return inspect(data, 'v')
}

test('endpoint diff misses three histories, despite unrelated net edits', () => {
  const result = run(['A','B','A'], ['','',null], [null,'',null], ['A',null,'A'], ['x','x','x'])
  assert.deepEqual(result.counts, { all:5, active:4, net:1, hidden:3, stable:1,
    reverted:1, gap:1, temporary:1 })
  assert.deepEqual(result.activity.slice(1), [
    { added:1, removed:1, edited:1 }, { added:1, removed:2, edited:1 }
  ])
})

test('overlapping signals count distinct IDs and respect a net change', () => {
  const { counts } = run(['a',null,'b','a'], ['a',null,'b','b'])
  assert.equal(counts.hidden, 2)
  assert.equal(counts.net, 1)
  assert.equal(counts.gap, 2)
  assert.equal(counts.reverted, 1)
})

test('composite identity, reordering, exact text and actionable errors', () => {
  const a = { name:'a', header:['k','j','v'], rows:[['a|b','c','01'], ['a','b|c','2']] }
  const b = { name:'b', header:['v','j','k'], rows:[['2','b|c','a'], ['1','c','a|b']] }
  const compare = () => inspect(indexHistory([a,b], ['k','j']), 'v').counts
  assert.equal(compare().net, 1)
  assert.equal(compare().hidden, 0)
  b.rows.push(b.rows[0])
  assert.throws(compare, e => e.message === 'duplicate' && e.args.join() === 'b,2,4')
  b.rows[2] = ['2',' ', 'k']
  assert.throws(compare, /emptyKey/)
})

test('sparse ledger matches dense reference for every 6-period three-state series', () => {
  for (let n = 1; n < 729; n++) {
    const values = Array.from({length:6}, (_, i) => [null,'','0'][Math.floor(n / 3**i)%3])
    const expected = values.flatMap((v, i) => !i || v === values[i-1] ? [] :
      [[i, v === null ? 'removed' : values[i-1] === null ? 'added' : 'edited']])
    const points = values.flatMap((v, time) => v === null ? [] : [{time, row:[v]}])
    const actual = [...transitions(points, Array(6).fill(0), 6)]
    assert.deepEqual(actual.map(e => [e.time, e.kind]), expected)
    const { counts } = run(values)
    assert.equal(counts.active, Number(expected.length > 0))
    assert.equal(counts.net, Number(values[0] !== values[5]))
    const hidden = (values[0] === values[5] && expected.length > 0) ||
      (values[0] !== null && values[5] !== null && values.includes(null))
    assert.equal(counts.hidden, Number(hidden))
  }
})
