import test from 'node:test'
import assert from 'node:assert/strict'
import { InputError } from '../src/history.js'
import { scanFile, parseTable } from '../src/parse.js'

const file = text => new File([text], 'test.csv')

test('UTF multibyte, BOM, CRLF, doubled quotes and field boundaries may split anywhere', async () => {
  const text = '\uFEFF\n"名;字"\t"own""er"\t状态\r\n\r\n"1\t,\n2"\t🐦\t"n""a"\r\n""\tb\t'
  const expected = parseTable('test.csv', text)
  for (const encoding of ['utf-8', 'utf-16le', 'utf-16be']) {
    const input = file(encoding === 'utf-16be'
      ? Buffer.from(text, 'utf16le').swap16() : Buffer.from(text, encoding))
    for (let chunkSize = 1; chunkSize <= input.size; chunkSize++) {
      const rows = []
      const progress = []
      const info = await scanFile(input, {
        encoding, chunkSize, onRow(row, n) {
          assert.equal(n, rows.length + 2)
          rows.push(row)
        },
        onProgress: bytes => progress.push(bytes)
      })
      assert.deepEqual(info, {
        name: input.name, header: expected.header, delimiter: '\t', rowCount: 2, complete: true
      })
      assert.deepEqual(rows, expected.rows)
      assert.deepEqual(progress, Array.from({ length: Math.ceil(input.size / chunkSize) },
        (_, i) => Math.min((i + 1) * chunkSize, input.size)))
    }
  }
})

test('GB18030 split into individual bytes, with reordered, repeated and omitted columns', async () => {
  const bytes = new Uint8Array([0xd6, 0xd0, 0x90, 0x30, 0x81, 0x30])
  const input = new File(['id;x;v\n1;"a\nb";', bytes, '\n2;;c\n'], 'test.csv')
  const rows = []
  const info = await scanFile(input, {
    encoding: 'gb18030', columns: [2, 0, 2], chunkSize: 1, onRow: row => rows.push(row)
  })
  assert.deepEqual(rows, [['中𐀀', '1', '中𐀀'], ['c', '2', 'c']])
  assert.deepEqual(info.header, ['id', 'x', 'v'])
  assert.equal(info.delimiter, ';')
})

test('skipped fields are still syntax checked, length limited and counted', async () => {
  const prefix = 'id,v\n1,"a\nb"\n\n'
  const cases = [
    ['2,"x"x', 'format'], ['2,"x', 'format'], ['2,\0', 'binary'],
    ['2,""\0', 'binary'], ['2,ok,extra', 'width'], ['2', 'width'],
    ['2,' + '""'.repeat(32002), 'limit']
  ]
  for (const [record, code] of cases) {
    await assert.rejects(scanFile(file(prefix + record), { columns: [0], chunkSize: 37 }), e => {
      assert.ok(e instanceof InputError)
      assert.equal(e.message, code)
      assert.deepEqual(e.args, ['test.csv', 3])
      return true
    })
  }
  const info = await scanFile(file(prefix + '2,' + '""'.repeat(32001)), {
    columns: [], chunkSize: 73, onRow: row => assert.deepEqual(row, [])
  })
  assert.equal(info.rowCount, 2)
})

test('preview stops on a logical record and never requests the following chunk', async () => {
  const input = file('id,x\n1,"a\nb"\n2,"open')
  for (const [maxRows, end] of [[0, 5], [1, 13]]) {
    const seen = []
    const info = await scanFile({
      name: input.name, size: input.size,
      slice(start, stop) {
        assert.ok(stop <= end)
        return input.slice(start, stop)
      }
    }, { chunkSize: 1, maxRows, onRow: row => seen.push(row) })
    assert.equal(info.complete, false)
    assert.equal(info.rowCount, maxRows)
    assert.deepEqual(seen, [['1', 'a\nb']].slice(0, maxRows))
  }
  assert.equal((await scanFile(file('id,x\n1,2'), { maxRows: 5 })).complete, true)
  await assert.rejects(scanFile(input), /format/)
})

test('an inaccessible or truncated source cannot be mistaken for an encoding error', async () => {
  const short = file('a,b\n1,2')
  for (const slice of [
    () => { throw Error('moved') },
    () => ({ arrayBuffer: async () => { throw Error('unavailable') } }),
    () => short
  ]) {
    await assert.rejects(scanFile({ name: 'lost.csv', size: short.size+1, slice }),
      e => e instanceof InputError && e.message === 'source' && e.args[0] === 'lost.csv')
  }
})

test('strict final decode, bad options and callback identity', async () => {
  for (const [encoding, bytes] of [
    ['utf-8', [0x61, 0xe2, 0x82]], ['utf-8', [0xff]], ['utf-16le', [0x61]],
    ['gb18030', [0x81]], ['unknown', []]
  ]) {
    await assert.rejects(scanFile(file(new Uint8Array(bytes)), { chunkSize: 1, encoding }),
      e => e instanceof InputError && e.message === 'decode' && e.args[0] === 'test.csv')
  }
  const input = file('a,b\n1,2\n')
  await assert.rejects(scanFile(file('')), /header/)
  await assert.rejects(scanFile(input, { chunkSize: 0 }), /limit/)
  await assert.rejects(scanFile(input, { maxRows: -1 }), /limit/)
  await assert.rejects(scanFile(input, { columns: [2] }), /selection/)
  const error = new Error('callback')
  await assert.rejects(scanFile(input, { onRow() { throw error } }), e => e === error)
})

test('a single scan can exceed 150k rows and 500k cells without materializing a table', async () => {
  const input = file('a,b,c,d\n' + '1,,,"x""y"\n'.repeat(200000))
  let seen = 0
  const info = await scanFile(input, {
    columns: [3], onRow(row, n) {
      seen++
      if (n !== seen + 1 || row.length !== 1 || row[0] !== 'x"y') assert.fail('bad record')
    }
  })
  assert.equal(info.rowCount, 200000)
  assert.equal(seen, info.rowCount)
})
