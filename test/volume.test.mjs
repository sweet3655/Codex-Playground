import assert from 'node:assert/strict'
import test from 'node:test'
import { readFiles, openHistory, page } from '../src/workspace.js'
import { ledger } from '../src/export.js'
import { parseTable } from '../src/parse.js'

const all = { filter:'all', search:'', page:0 }

test('old byte cap is gone, preview does not read or keep the entire file', async () => {
  const note = '海'.repeat(3000)
  const large = new File(['id,status,notes\n',...Array.from({length:2000},(_,i)=>
    i+',new,"'+note+'"\n')],'large.csv')
  assert.ok(large.size>16*1024**2)
  let largest = 0, read = 0
  const spy = {name:large.name,size:large.size,slice(a,b) {
    largest = Math.max(largest,b-a)
    read += b-a
    return large.slice(a,b)
  }}
  const input = await readFiles([spy,new File(['id,status\n10,old'],'small.csv')])
  assert.ok(read < large.size / 10)
  assert.equal(input.tables[0].complete,false)
  assert.equal('rows' in input.tables[0],false)
  const states = []
  const session = await openHistory(input,['id'],'status',s=>states.push(s))
  assert.ok(largest<=524288)
  assert.equal(session.store.rows,2001)
  assert.ok(session.store.used<1024**2)
  assert.equal(states.filter(s=>s.phase==='reading').at(-1).done,input.bytes)
  assert.equal(page(session,all).counts.net,2000)
})

test('file errors after the preview never produce a partial comparison', async () => {
  const first = new File(['id,status,ignored\n',
    ...Array.from({length:3000},(_,i)=>i+',a,"long text, ignored"\n'),'3001,a,"open'],'late.csv')
  const data = await readFiles([first,new File(['id,status,ignored\n1,b,x'],'next.csv')])
  await assert.rejects(openHistory(data,['id'],'status'),
    e=>e.message==='format' && e.args.join()==='late.csv,3002')
})

test('batch can cross previous row and cell caps and jump to the final result page', async () => {
  const records = Array.from({length:160000},(_,i)=>i+',a,0,0\n')
  const text = 'id,v,n,m\n'+records.join('')
  const files = [new File([text],'A.csv'),new File([text],'B.csv')]
  const data = await readFiles(files)
  const s = await openHistory(data,['id'],'v')
  assert.equal(s.store.rows,320000)
  const end = page(s,{...all,page:13333})
  assert.equal(end.items.length,4)
  assert.equal(end.counts.stable,160000)
  assert.deepEqual(end.items.at(-1).id,['159999'])
  assert.equal(page(s,{...all,search:'159999'}).total,1)
})

test('report chunk boundaries preserve CSV and JSON, exact byte guard and abort work', async () => {
  const records = Array.from({length:5200},(_,i)=>i+',"中文 ""β"""\n').join('')
  const files = [new File(['id,v\n'],'A.csv'),new File(['id,v\n',records],'B.csv')]
  const s = await openHistory(await readFiles(files),['id'],'v')
  for (const format of ['csv','json']) {
    const blob = await ledger(s,all,format)
    assert.ok(blob.size>262144)
    const text = await blob.text()
    const values = format==='json' ? JSON.parse(text).events.map(x=>x.after)
      : parseTable('report',text).rows.map(x=>x[10])
    assert.equal(values.length,5200)
    assert.ok(values.every(x=>x==='中文 "β"'))
    await assert.rejects(ledger(s,all,format,{maxBytes:blob.size-1}),/largeExport/)
    await assert.rejects(ledger(s,all,format,{signal:AbortSignal.abort()}),{name:'AbortError'})
  }
})
