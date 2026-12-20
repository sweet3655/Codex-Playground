import test from 'node:test'
import assert from 'node:assert/strict'
import { Projection } from '../src/storage.js'

const tables = n => Array.from({length:n}, (_,i)=>({name:i+'.csv'}))

test('links stay exact across point and identity block boundaries', () => {
  const store = new Projection(tables(120), ['id'], 'v')
  const n = 65538
  for (let i=0;i<n;i++) store.append(0,[String(i),'x'],i+2)
  for (let i=0;i<n;i++) store.append(119,[String(n-i-1),'X'],i+2)
  store.finish()
  assert.equal(store.ids.length,n)
  assert.equal(store.rows,2*n)
  assert.equal(store.byKey,null)
  for (const i of [0,1,32766,32767,32768,65534,65535,65536,65537]) {
    assert.deepEqual(store.id(i),[String(i)])
    assert.deepEqual(store.points(i),[
      {time:0,record:i+2,value:'x'},
      {time:119,record:n-i+1,value:'X'}
    ])
    assert.equal(store.matches(i,1,'x'),true)
    assert.equal(store.matches(i,2,''),false)
    assert.equal(store.matches(i,119,'no match'),false)
  }
})

test('filter for an interval and search agree with the dense reference across sparse cases', () => {
  for (let n=1;n<243;n++) {
    const v = Array.from({length:5},(_,i)=>[null,'','Yes'][Math.floor(n / 3**i)%3])
    const store = new Projection(tables(v.length),['a','b'],'v')
    v.forEach((x,t)=>{if (x!==null) store.append(t,['Id:"','B',x],2)})
    store.finish()
    for (let at=0;at<v.length;at++) {
      const changed = !at || v[at] !== v[at-1]
      assert.equal(store.matches(0,at,''),changed)
      assert.equal(store.matches(0,at,'id:"'),changed)
      assert.equal(store.matches(0,at,'yes'),changed && v.includes('Yes'))
      assert.equal(store.matches(0,at,','),false)
    }
  }
})

test('projection limits stop construction before accepting a partial result', () => {
  const store = new Projection(tables(3),['id'],'v',200)
  store.append(0,['x','same'],2)
  store.append(1,['x','same'],2)
  assert.throws(()=>store.append(2,['x','more text'],2),
    e=>e.message==='capacity' && e.args.join() === '2.csv,2')
  assert.equal(store.rows,2)
  assert.throws(()=>new Projection(tables(2),['id'],'id'),/selection/)
})

test('duplicate key source numbers stay exact in later files with a nonzero offset', () => {
  const s = new Projection(tables(4),['a','b'],'c')
  s.append(1,['a|b','c',''],2)
  s.append(3,['a','b|c',''],2)
  s.append(3,['a|b','c',''],3)
  assert.throws(()=>s.append(3,['a','b|c','x'],4),
    e=>e.message==='duplicate' && e.args.join()==='3.csv,2,4')
  assert.throws(()=>s.append(3,['a','\t','x'],5),/emptyKey/)
})
