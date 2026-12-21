// End-to-end capacity tests against disk-backed files. The default fixture
// exceeds the old 16 MiB ceiling. Larger profiles are opt-in.
import { createReadStream, openAsBlob } from 'node:fs'
import { mkdir, mkdtemp, open, stat, unlink, rmdir } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import assert from 'node:assert/strict'
import { parseTable } from '../src/parse.js'
import { readFiles, openHistory, page } from '../src/workspace.js'

const profiles = {
  daily: [6, 20000, 180],
  many: [100, 50000, 30],
  dense: [2, 500000, 6],
  wide: [4, 100000, 2720]
}
const [channel, profile='daily', trigger] = process.argv.slice(2)
if (!Object.hasOwn(profiles,profile)) throw Error('Use daily, many, dense or wide')
if (trigger !== undefined && trigger !== '--keyboard') throw Error('Optional preview switch: --keyboard')
const [periods, ids, padding] = profiles[profile]
const key = i => 'R'+String(i).padStart(7,'0')
const hidden = periods > 2 ? ids/4 : 0
const net = periods > 2 ? ids/4 : ids
const events = hidden*2 + net

// Alternate row order and change an untracked, high-cardinality notes field
// every snapshot. Each fourth ID briefly reopens. Another fourth closes.
async function fixture(path, time) {
  const out = await open(path,'wx')
  try {
    let batch = 'id,status,team,notes\r\n'
    const filler = 'x'.repeat(padding)
    for (let r=0; r<ids; r++) {
      const i = time%2 ? ids-1-r : r
      const edited = periods===2 || i%4===1
      const reopen = periods!==2 && time===1 && i%4===0
      const state = reopen?'Reopened':edited && time===periods-1?'Closed':'Active'
      batch += key(i)+','+state+',T'+(i%8)+',"备注 '+time+','+i+' '+filler+'"\r\n'
      if (batch.length>=524288) {
        await out.writeFile(batch)
        batch = ''
      }
    }
    if (batch) await out.writeFile(batch)
  } finally { await out.close() }
}

// Optional Node-only measurement, with disk-backed Blobs. Sample process RSS
// at chunk boundaries; do not mistake the index estimate for observed RAM.
async function measure(files) {
  const inputs = []
  for (const file of files) inputs.push(new File([await openAsBlob(file)],basename(file)))
  global.gc?.()
  const mib = n=>Math.round(n/1024**2*10)/10
  const before = process.memoryUsage.rss()
  let peak = before
  const sample = ()=>{ peak = Math.max(peak,process.memoryUsage.rss()) }
  const start = performance.now()
  const data = await readFiles(inputs,'auto','utf-8',sample)
  const session = await openHistory(data,['id'],'status',sample)
  const result = page(session,{filter:'all',page:0,search:''})
  sample()
  assert.equal(result.total,ids)
  assert.equal(result.counts.hidden,hidden)
  assert.equal(result.counts.net,net)
  assert.equal(result.rows,ids*periods)
  console.log({comparisonMs:Math.round(performance.now()-start),
    estimatedIndexMiB:mib(session.store.used),rssBeforeMiB:mib(before),
    sampledPeakMiB:mib(peak),sampledDeltaMiB:mib(peak-before)})
}

const tmp = resolve('.tmp')
await mkdir(tmp,{recursive:true})
const dir = await mkdtemp(join(tmp,'rowglimpse-'))
const files = []
const errors = []
let browser
try {
  let bytes = 0
  for (let i=0;i<periods;i++) {
    const file = join(dir,'report-'+(i+1)+'.csv')
    files.push(file)
    await fixture(file,i)
    bytes += (await stat(file)).size
  }
  console.log({profile,bytes,files:periods,rows:periods*ids})
  assert.ok(bytes>16*1024**2)
  if (channel==='node') await measure(files)
  else await browserCheck()
} finally {
  await browser?.close()
  for (const file of files) {
    await unlink(file).catch(e=>{if(e.code!=='ENOENT') throw e})
  }
  await rmdir(dir)
}

async function browserCheck() {
  const {launch,localContext,url} = await import('./browser.mjs')
  browser = await launch(channel)
  const context = await localContext(browser,{locale:'en-US',viewport:{width:1280,height:820}})
  const p = await context.newPage()
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,180))})
  p.on('request',r=>{if(/^https?:/.test(r.url())) errors.push('network')})
  p.setDefaultTimeout(60000)
  const act = a => p.locator('[data-act="'+a+'"]').click()
  const waitFor = (s,text) => p.locator(s).filter({hasText:text}).first().waitFor()
  const number = i=>i.toLocaleString('en-US')
  const checkCount = async (filter,n) =>
    assert.equal(await p.locator('[data-filter="'+filter+'"] b').textContent(),number(n))
  await p.goto(url)
  await waitFor('h1','Ticket history')
  async function choose() {
    await act('launch')
    const select = performance.now()
    await p.setInputFiles('#picker',files)
    const preview = performance.now()
    if (trigger==='--keyboard') await p.locator('[data-act="load"]').press('Enter')
    else await act('load')
    await p.waitForSelector('#track')
    return {previewTrigger:trigger==='--keyboard'?'Enter':'click',
      setInputFilesMs:Math.round(preview-select),
      headerPreviewMs:Math.round(performance.now()-preview)}
  }
  if (profile==='wide') {
    await choose()
    await act('index')
    await waitFor('#progressInfo','rows read')
    await p.locator('#usage meter').waitFor()
    if (process.env.CAPTURE) {
      await p.waitForFunction(()=>document.querySelector('progress')?.value >= 0.36)
      await p.screenshot({path:'docs/images/reading.png'})
    }
    await p.keyboard.press('Escape')
    await waitFor('h1','Ticket history')
    await checkCount('hidden',6)
  }
  const timings = await choose()
  const compare = performance.now()
  await act('index')
  await waitFor('h1','Snapshot history')
  const end = performance.now()
  await checkCount('all',ids)
  await checkCount('hidden',hidden)
  await checkCount('net',net)
  await checkCount('stable',ids-hidden-net)
  await waitFor('main .capacity summary',number(periods*ids)+' rows read')
  console.log({browser:browser.version(),...timings,
    compareMs:Math.round(end-compare),hidden,net})
  const jump = p.locator('.jump input')
  await jump.fill(String(Math.ceil(ids/12)))
  await jump.press('Enter')
  await p.getByText(key(ids-1),{exact:true}).click()
  await waitFor('dialog','Record history')
  const nums = await p.locator('.entry span:last-child').allTextContents()
  assert.equal(nums.at(0),String(ids+1))
  assert.equal(nums.at(-1),'2')
  await act('close')
  await p.fill('#search',key(0))
  await waitFor('.pages span','1–1 / 1')
  await p.locator('tbody button').first().click()
  assert.equal(await p.locator('.entry code').nth(1).textContent(),hidden?'Reopened':'Closed')
  await act('close')
  await p.fill('#search','')
  await waitFor('.pages span','1–12 / '+number(ids))

  if (profile==='wide') {
    await p.selectOption('#field',{label:'team'})
    await waitFor('#progressInfo','rows read')
    await p.keyboard.press('Escape')
    assert.equal(await p.locator('#field option:checked').textContent(),'status')
    await checkCount('hidden',hidden)
    await p.selectOption('#field',{label:'notes'})
    await waitFor('dialog','exceed the index budget')
    await act('close')
    await checkCount('net',net)
    assert.equal(await p.locator('#field option:checked').textContent(),'status')
  }
  if (profile==='dense') {
    let unexpected = 0
    const count = () => { unexpected++ }
    p.on('download',count)
    await act('export')
    await act('json')
    await waitFor('#progressInfo','changes')
    await p.keyboard.press('Escape')
    await p.fill('#search',key(0))
    await waitFor('.pages span','1–1 / 1')
    assert.equal(unexpected,0)
    p.off('download',count)
    await p.fill('#search','')
    await waitFor('.pages span','1–12 / '+number(ids))
  }

  const exportStart = performance.now()
  await act('export')
  const done = p.waitForEvent('download')
  await act('csv')
  const download = await done
  const path = await download.path()
  const reportBytes = (await stat(path)).size
  const exportMs = Math.round(performance.now()-exportStart)
  // The selected fixture columns have no line breaks. Check each row against
  // the source generator without loading the entire output into test memory.
  let rows = -1
  for await (const line of createInterface({input:createReadStream(path),crlfDelay:Infinity})) {
    if (rows>=0) {
      const expected = periods===2 ? rows : Math.floor(rows/3)*4+(rows%3===2?1:0)
      assert.ok(line.includes(',"'+key(expected)+'","status","edited",'))
      if (!rows) {
        const parsed = parseTable('sample','a,b,c,d,e,f,g,h,i,j,k,l\n'+line)
        assert.deepEqual(parsed.rows[0].slice(7,11),['2','Active',String(ids+1),hidden?'Reopened':'Closed'])
      }
    }
    rows++
  }
  assert.equal(rows,events)
  console.log({reportBytes,exportMs,events:rows})
  const switchStart = performance.now()
  await p.selectOption('#field',{label:'team'})
  await waitFor('[data-filter="stable"] b',number(ids))
  await checkCount('hidden',0)
  assert.equal(await p.locator('#field option:checked').textContent(),'team')
  assert.deepEqual(errors,[])
  console.log({fieldSwitchMs:Math.round(performance.now()-switchStart),errors})
}
