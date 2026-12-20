import test from 'node:test'
import assert from 'node:assert/strict'
import { InputError } from '../src/history.js'
import { parseTable } from '../src/parse.js'

function rejects(text, code, record, delimiter) {
  assert.throws(() => parseTable('sample', text, delimiter), err => {
    assert.ok(err instanceof InputError)
    assert.equal(err.message, code)
    assert.deepEqual(err.args, ['sample', record])
    return true
  })
}

test('BOM and blank lines do not change header detection or record contents', () => {
  const text = '\uFEFF\r\n\n"Tag,;\n""key"""\t状态\t note \r\n001\t" 完成 "\t"x\r\ny"\r\n\r2\t\t'
  assert.deepEqual(parseTable('订单.tsv', text), {
    name: '订单.tsv', header: ['Tag,;\n"key"', '状态', ' note '], delimiter: '\t',
    rows: [['001', ' 完成 ', 'x\r\ny'], ['2', '', '']]
  })
})

test('candidate delimiters outside quotes in the header must agree', () => {
  const text = 'id;part,status\n001;blue,current'
  rejects(text, 'delimiter', 1)
  rejects(text, 'delimiter', 1, '|')
  assert.deepEqual(parseTable('a', text, ',').header, ['id;part', 'status'])
  assert.deepEqual(parseTable('a', text, ';').rows, [['001', 'blue,current']])
  assert.deepEqual(parseTable('a', 'id;status\n001;blue,green\tred').rows, [['001', 'blue,green\tred']])
})

test('header-only tables, exact names, whitespace and empty fields', () => {
  assert.deepEqual(parseTable('a', 'id,id ,ID,__proto__\n\n').rows, [])
  assert.deepEqual(parseTable('a', 'id\r\n""\n  \n\uFEFF001').rows, [[''], ['  '], ['\uFEFF001']])
  assert.deepEqual(parseTable('a', 'id,v\n,\n"",""').rows, [['', ''], ['', '']])
  for (const text of ['', '\uFEFF\r\n', 'a,', ',b', 'a," "', 'a,a', '"a",a'])
    rejects(text, 'header', 1)
})

test('malformed input refers to logical records, ignoring empty physical lines', () => {
  const prefix = '\n\nid,v\r\n001,"b\r\nc"\r\n\n'
  for (const bad of ['2,"open', '2,"x"y', '2,a"b', '2,"x" ', '2,"""'])
    rejects(prefix + bad, 'format', 3)
  for (const bad of ['2', '2,,', '2,3,\n']) rejects(prefix + bad, 'width', 3)
  for (const bad of ['2,\0', '2,"\0"', '2,"x"\0']) rejects(prefix + bad, 'binary', 3)
  rejects('\0x', 'binary', 1)
  rejects('"id,v', 'format', 1)
})

test('round-trip punctuation, quote runs, non-BMP text and embedded newlines', () => {
  const values = ['', '"', '""', ',', ';', '\t', '\n', '\r\n', '🐦', '001', ' +1 ']
  const rows = values.flatMap(a => values.map(b => [a + b, b + a]))
  for (const sep of [',', '\t', ';']) {
    const text = [['key', 'value'], ...rows]
      .map(row => row.map(v => '"' + v.replaceAll('"', '""') + '"').join(sep)).join('\r')
    const table = parseTable('a', text)
    assert.equal(table.delimiter, sep)
    assert.deepEqual(table.rows, rows)
  }
})

test('field and column limits apply to decoded values including the header', () => {
  const header = Array.from({ length: 256 }, (_, i) => String(i)).join(',')
  assert.equal(parseTable('a', header).header.length, 256)
  rejects(header + ',tooMany', 'limit', 1)
  const field = '"'.repeat(64002)
  assert.equal(parseTable('a', 'id\n' + field).rows[0][0].length, 32000)
  rejects('id\n' + field + '""', 'limit', 2)
  rejects('🐦'.repeat(16001), 'limit', 1)
})

test('row budget excludes the header and cell budget includes it', () => {
  const narrow = 'id\n' + '1\n'.repeat(150000)
  assert.equal(parseTable('a', narrow).rows.length, 150000)
  rejects(narrow + '2', 'limit', 150002)
  const full = 'a,b,c,d\n' + ',,,\n'.repeat(124999)
  assert.equal(parseTable('a', full).rows.length, 124999)
  rejects(full + ',,,', 'limit', 125001)
})
