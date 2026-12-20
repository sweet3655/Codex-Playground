import assert from 'node:assert/strict'
import { indexHistory, inspect } from '../src/history.js'

const before = process.memoryUsage().heapUsed
const tables = Array.from({ length:100 }, (_, t) => ({
  name: String(t), header:['id','state','team','day'],
  rows: Array.from({ length:1000 }, (_, i) => [
    String(i), i === t ? 'open' : 'closed', String(i%5), String(t)
  ])
}))
const start = performance.now()
const { counts } = inspect(indexHistory(tables, ['id']), 'state')
const ms = performance.now() - start
assert.equal(counts.net, 2)
assert.equal(counts.reverted, 98)
console.log({ rows:100000, ms, heapDeltaMiB:(process.memoryUsage().heapUsed-before)/2**20, counts })
