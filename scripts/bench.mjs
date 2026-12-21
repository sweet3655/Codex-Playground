import assert from 'node:assert/strict'
import { fromRows } from './from-rows.mjs'

const before = process.memoryUsage()
const tables = Array.from({ length:100 }, (_, t) => ({
  name: String(t), header:['id','state','team','day'],
  rows: Array.from({ length:1000 }, (_, i) => [
    String(i), i === t ? 'open' : 'closed', String(i%5), String(t)
  ])
}))
const start = performance.now()
const { store, view:{counts} } = fromRows(tables, ['id'], 'state')
const ms = performance.now() - start
assert.equal(counts.net, 2)
assert.equal(counts.reverted, 98)
const after = process.memoryUsage()
console.log({ rows:100000, ms, heapDeltaMiB:(after.heapUsed-before.heapUsed)/2**20,
  arrayBufferDeltaMiB:(after.arrayBuffers-before.arrayBuffers)/2**20,
  estimatedIndexMiB:store.used/2**20, counts })
