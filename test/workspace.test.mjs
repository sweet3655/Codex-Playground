import test from 'node:test'
import assert from 'node:assert/strict'
import { readFiles, openHistory, page, detail } from '../src/workspace.js'
import { ledger } from '../src/export.js'
import { parseTable } from '../src/parse.js'

const input = (...strings) => readFiles(strings.map((s, i) => new File([s], i + '.csv')))
const base = { search:'', filter:'all', page:0 }

test('a selected interval isolates additions, edits and removals in the grid and ledger', async () => {
  const data = await input('id,v\n1,\n3,z', 'id,v\n2,a\n3,z', 'id,v\n2,b\n1,a\n3,z','id,v\n1,a')
  const s = await openHistory(data, ['id'], 'v')
  for (const [at,ids] of [[1,['1','2']], [2,['1','2']], [3,['3','2']]]) {
    const q = {...base,at}
    assert.deepEqual(page(s,q).items.flatMap(x=>x.id),ids)
    const result = JSON.parse(await (await ledger(s,q,'json')).text())
    assert.deepEqual(result.events.flatMap(x=>x.id),ids)
    assert.ok(result.events.every(e=>e.to===at+1))
  }
})

test('timeline splits unequal values even if shortened labels coincide', async () => {
  const data = await input(...['x','y','x'].map(v => 'id,v\n1,'+'a'.repeat(119)+'🌱'+v))
  const s = await openHistory(data, ['id'], 'v')
  const row = page(s, base).items[0]
  assert.deepEqual(row.breaks,[1,2])
  assert.equal(row.values[0], 'a'.repeat(119)+'…')
  assert.ok(detail(s,0).values[1].value.endsWith('🌱y'))
})

test('schema intersections, value search and precise ledger across column moves', async () => {
  const data = await input('id,x,v\n01,1,a\n02,1,', 'v\tid\n"=1+2"\t01\nb\t03', 'id,v\n01,a\n02,b')
  assert.deepEqual(data.shared, ['id','v'])
  const s = await openHistory(data, ['id'], 'v')
  assert.equal(page(s, {...base,search:'A'}).total,1)
  const filtered = {...base,filter:'reverted'}
  assert.equal(page(s,filtered).total,1)
  assert.deepEqual(detail(s,1).values, [{value:'',record:3},null,{value:'b',record:3}])
  const csv = parseTable('log',await (await ledger(s,filtered,'csv')).text())
  assert.equal(csv.rows.length,2)
  assert.equal(csv.rows[0][10],'text: =1+2')
  const { events } = JSON.parse(await (await ledger(s,base,'json')).text())
  assert.equal(events.length,6)
  assert.equal(events[0].after,'=1+2')
  assert.equal(events[2].after,null)
  assert.equal(events[2].before,'')
  assert.equal(events[2].from,1)
  assert.equal(events[2].to,2)
  await assert.rejects(ledger(s,{...base,search:'does not exist'},'csv'),/noChanges/)
})

test('reject unsupported bytes, missing common headers, empty and excessive files', async () => {
  await assert.rejects(input('x,y','y,z'),/empty/)
  await assert.rejects(input('x,y\n1,2','y,z'),/schema/)
  await assert.rejects(input('x,y',new Uint8Array([255])),/decode/)
  await assert.rejects(input('id,x'),/size/)
  await assert.rejects(readFiles(Array(121).fill({size:0})),/size/)
})

test('explicit Chinese and UTF-16 decoders keep IDs and values intact', async () => {
  const chinese = new File(['id,v\n01,',new Uint8Array([0xd6,0xd0])],'a.csv')
  const utf16 = new File([Buffer.from('\ufeffid,v\n01,中','utf16le')],'b.csv')
  for (const [f,encoding] of [[chinese,'gb18030'],[utf16,'utf-16le']]) {
    const session = await openHistory(await readFiles([f,f],'auto',encoding),['id'],'v')
    assert.deepEqual(detail(session,0).id,['01'])
    assert.deepEqual(detail(session,0).values.map(x=>x.value),['中','中'])
  }
})

test('quoted reports contain formula markers, CR, line feeds and quotes within a single cell', async () => {
  const hostile = ['+9',' =3','-4','@z','\tutf','＝5','a",b\nanother,cell']
  const csv = hostile.map((x,i) => i+',"'+x.replaceAll('"','""')+'"').join('\n')
  const s = await openHistory(await input('id,v','id,v\n'+csv),['id'],'v')
  const table = parseTable('log',await (await ledger(s,base,'csv')).text())
  assert.deepEqual(table.rows.map(r=>r[10]),hostile.map((x,i)=>i<6?'text: '+x:x))
  assert.deepEqual(JSON.parse(await (await ledger(s,base,'json')).text()).events.map(e=>e.after),hostile)
})

test('exports all matching pages and preserves multiline source text', async () => {
  const rows = Array.from({length:13}, (_,i)=> i + ',"x,\ny"').join('\n')
  const s = await openHistory(await input('id,v','id,v\n'+rows),['id'],'v')
  assert.equal(page(s,{...base,page:1}).items.length,1)
  const csv = parseTable('log',await (await ledger(s,base,'csv')).text())
  assert.equal(csv.rows.length,13)
  assert.equal(csv.rows[12][10],'x,\ny')
})
