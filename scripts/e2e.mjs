import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
import { launch,localContext,url } from './browser.mjs'
import { parseTable } from '../src/parse.js'
import { performance } from 'node:perf_hooks'

const channel = process.argv[2]
const browser = await launch(channel)
const errors = [], external = []
const files = (texts) => texts.map((text,i) =>
  ({name:'report-'+(i+1)+'.csv', mimeType:'text/csv',buffer:Buffer.from(text)}))
try {
  const context = await localContext(browser,{viewport:{width:1440,height:1000},locale:'en-US'})
  const p = await context.newPage()
  console.log(browser.version(), channel??'chromium')
  p.setDefaultTimeout(12000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  context.on('request',r=>{if(!/^(file|blob|data|edge|chrome):/.test(r.url())) external.push(r.url())})
  const act = a => p.locator('[data-act="'+a+'"]').click()
  const see = (s,text) => p.locator(s).filter({hasText:text}).first().waitFor()
  const enter = async f => {
    await act('launch')
    await p.setInputFiles('#picker',f)
    await act('load')
  }
  const exportText = async type => {
    await act('export')
    const waiting = p.waitForEvent('download')
    await act(type)
    const dl = await waiting
    assert.equal(dl.suggestedFilename(),'RowGlimpse.'+type)
    return readFile(await dl.path(),'utf8')
  }
  const snap = async name => {
    if (!process.env.CAPTURE) return
    await mkdir('docs/images',{recursive:true})
    await p.screenshot({path:'docs/images/'+name+'.png'})
  }
  const t0 = performance.now()
  await p.goto(url)
  await see('.finding strong','6')
  console.log('first render ms',Math.round(performance.now()-t0))
  await snap('overview')
  await act('review')
  await see('button[aria-pressed=true]','Hidden')
  assert.equal(await p.locator('tbody tr').count(),6)
  await p.getByText('TK-1042',{exact:true}).click()
  await see('dialog','Jun 03.csv')
  assert.equal(await p.locator('.entry code').nth(2).textContent(),'Open')
  await snap('record')
  await p.check('#literal')
  assert.equal(await p.locator('.entry code').nth(2).textContent(),'"Open"')
  await p.keyboard.press('Escape')
  const data = JSON.parse(await exportText('json'))
  // Five two-step reversions/gaps plus one transient record with two edits.
  assert.equal(data.events.length,14)
  assert.equal(data.events[0].id[0],'TK-1042')
  await p.locator('[data-at="3"]').press('Enter')
  await see('.interval','Jun 04')
  assert.equal(await p.locator('tbody tr').count(),8)
  const interval = JSON.parse(await exportText('json'))
  assert.equal(interval.events.length,8)
  assert.ok(interval.events.every(e=>e.to===4))
  await act('clearTime')
  await see('.pages','1–12')
  await act('next')
  await see('.pages','13–24')
  await act('prev')
  await see('.pages','1–12')
  await p.selectOption('#field',{label:'Team'})
  await see('.finding strong','2')
  await p.fill('#search','no-match')
  await p.waitForSelector('.none')
  await act('all')
  await p.selectOption('#field',{label:'Status'})
  await see('.finding strong','6')
  await act('lang')
  await see('h1','工单历史')
  await p.mouse.move(0,0)
  await snap('overview-zh')
  for (const width of [320,390,768,1024,1280]) {
    await p.setViewportSize({width,height:820})
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width)
    if (width===390) {
      await p.waitForFunction(()=>document.querySelector('.chartscroll').scrollWidth<360)
      await snap('mobile')
      await act('help')
      await see('dialog','使用说明')
      await p.keyboard.press('Escape')
      await act('launch')
      await p.locator('dialog .capacity summary').click()
      await see('dialog .capacity p','256 MiB')
      await p.setInputFiles('#picker', files(['a,b','a,b\n1,2']))
      await p.locator('[data-act="down"]').first().click()
      assert.match(await p.locator('.source span').first().innerText(),/2\.csv/)
      await p.locator('[data-act="remove"]').first().click()
      assert.ok(await p.isDisabled('[data-act=load]'))
      await act('close')
    }
  }
  await act('lang')
  await enter(files(['a,b\n1,2','a,b\n1,2,3']))
  await see('#error','Column count')
  await act('close')
  await see('.finding strong','6')
  const tricky = '<img src=x onerror="window.bad=1">'
  const fixture = files(['id,site,state\n01,A,x\n01,B,b','site,state,id\nB,b,01\nA,=1+1,01',
    'id,site,state\n01,A,x\n01,B,"'+tricky.replaceAll('"','""')+'"'])
  await enter(fixture.reverse())
  await act('index')
  await see('#error','Duplicate')
  await p.locator('.checks input').nth(1).check()
  await act('index')
  await see('h1','Snapshot history')
  await see('main .capacity summary','Index budget used')
  await see('.finding strong','1')
  await see('.band',tricky)
  assert.equal(await p.locator('img').count(),0)
  const table = parseTable('export.csv',await exportText('csv'))
  assert.equal(table.rows.length,3)
  assert.ok(table.rows.flat().includes('text: =1+1'))
  assert.ok(table.rows.flat().includes(tricky))
  await act('settings')
  await act('load')
  await p.waitForSelector('#track')
  assert.equal(await p.locator('.checks input:checked').count(),2)
  await act('close')
  await p.fill('#search','1+1')
  await see('.pages','1–1')
  assert.equal(JSON.parse(await exportText('json')).events.length,2)
  await act('help')
  await act('demo')
  await see('h1','Ticket history')

  await p.evaluate(()=>{
    const transfer = new DataTransfer()
    for(const n of [10,2,1]) transfer.items.add(new File(['id\tv\n1\t'+n],n+'.tsv'))
    document.dispatchEvent(new DragEvent('drop',{dataTransfer:transfer,bubbles:true}))
  })
  await act('load')
  await act('index')
  await see('h1','Snapshot history')
  assert.deepEqual(await p.locator('.band').allInnerTexts(),['1','2','10'])
  await p.locator('tbody button').focus()
  await p.keyboard.press('Enter')
  await see('dialog','Record history')
  await act('close')
  assert.deepEqual(await p.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0])
  assert.deepEqual(external,[])
  assert.deepEqual(errors,[])
  await p.reload()
  await see('h1','Ticket history')
  const {samples} = JSON.parse(await readFile('package.json','utf8'))
  await enter(samples.map(name=>'examples/'+name))
  await act('index')
  await see('h1','Snapshot history')
  await see('.finding strong','6')
  await act('review')
  await see('button[aria-pressed=true]','Hidden')
  assert.deepEqual(JSON.parse(await exportText('json')),data)
  await p.locator('[data-filter=stable]').click()
  await see('button[aria-pressed=true]','Unchanged')
  await act('export')
  await act('csv')
  await see('#error','No changes')
  await act('close')

  // A late malformed row in a skipped column must fail the full scan even
  // though the preview succeeded. Closing the dialog restores the old view.
  const late = 'id,state,note\n'+Array.from({length:17},(_,i)=>i+',A,x\n').join('')
  await enter(files([late+'18,A,"unfinished', 'id,state,note\n1,A,ok']))
  await act('index')
  await see('#error','report-1.csv · 19')
  await act('close')
  await see('button[aria-pressed=true]','Unchanged')
  await see('.finding strong','6')

  // A browser may hold a private copy of a file selected through automation.
  // Simulate losing access during a reread and check recovery without relying
  // on that browser's file-handle lifetime.
  await p.evaluate(()=>{
    const original = File.prototype.slice
    File.prototype.slice = function(...args) {
      if (this.name !== 'Jun 02.csv') return original.apply(this,args)
      File.prototype.slice = original
      throw new DOMException('Unavailable','NotReadableError')
    }
  })
  await p.selectOption('#field',{label:'Team'})
  await see('dialog','Cannot access the original file')
  await see('dialog','Jun 02.csv')
  await act('close')
  await see('button[aria-pressed=true]','Unchanged')
  assert.equal(await p.locator('#field option:checked').textContent(),'Status')
  await p.selectOption('#field',{label:'Team'})
  await see('.finding strong','2')

  // Exercise the browser's own legacy decoder and retry path. D6 D0 and CE C4
  // encode 中 and 文 respectively in GB18030, and are invalid as UTF-8.
  const legacy = [[0xd6,0xd0],[0xce,0xc4],[0xd6,0xd0]].map(bytes=>
    Buffer.concat([Buffer.from('id,state\r\n001,'),Buffer.from(bytes)]))
  await enter(files(legacy))
  await see('#error','Cannot decode text')
  await p.selectOption('#encoding',{label:'gb18030'})
  await act('load')
  await act('index')
  await see('.finding strong','1')
  assert.deepEqual(await p.locator('.band').allTextContents(),['中','文','中'])
  const legacyLog = JSON.parse(await exportText('json'))
  assert.deepEqual(legacyLog.events.map(e=>[e.id[0],e.before,e.after]),
    [['001','中','文'],['001','文','中']])

  // Navigate to the final interval in the maximum batch. Both ends of the
  // selected pair must remain visible beside the sticky ID on a narrow view.
  await enter(files(Array.from({length:120},(_,i)=>
    'id,state,team\n100023,'+(i===118?'Open':'Closed')+',Sales\n100024,Open,Support')))
  await act('index')
  await see('.meta','120 snapshots')
  const timeline = p.locator('.chartscroll')
  const stop = timeline.locator('[tabindex="0"]')
  assert.equal(await stop.count(),1)
  await stop.focus()
  const move = async (key,at) => {
    await p.keyboard.press(key)
    assert.equal(await p.evaluate(()=>document.activeElement.dataset.at),String(at))
  }
  await move('End',119)
  await move('ArrowLeft',118)
  await move('ArrowRight',119)
  await move('Home',1)
  await move('End',119)
  await p.keyboard.press('Enter')
  await see('.interval','report-120.csv')
  for (const width of [1280,390]) {
    await p.setViewportSize({width,height:820})
    await p.waitForFunction(()=>{
      const chart = document.querySelector('.chartscroll')
      if (chart.clientWidth !== Number(chart.dataset.width)) return false
      const bar = chart.querySelector('[aria-pressed="true"]')
      const col = document.querySelector('thead th.selected')
      if (bar?.dataset.at !== '119' || document.activeElement !== bar || !col) return false
      const bounds = chart.getBoundingClientRect()
      const hit = bar.querySelector('.hit').getBoundingClientRect()
      const grid = col.closest('.scroll').getBoundingClientRect()
      const pinned = col.parentElement.cells[0].getBoundingClientRect()
      return hit.left>=bounds.left-1 && hit.right<=bounds.right+1 &&
        col.previousElementSibling.getBoundingClientRect().left>=pinned.right-1 &&
        col.getBoundingClientRect().right<=grid.right+1
    })
  }
  const latest = JSON.parse(await exportText('json'))
  assert.deepEqual(latest.events.map(e=>[e.from,e.to,e.before,e.after]),[[119,120,'Open','Closed']])
  await act('clearTime')
  await p.locator('.interval').waitFor({state:'detached'})
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.at),'119')
  assert.deepEqual(external,[])
  assert.deepEqual(errors,[])
  console.log('PASS local import, order, validation, matrix, details, search, export, locales, widths, reset, late errors, source loss, GB18030, 120 snapshots')
} finally {
  if (errors.length || external.length) console.error({errors,external})
  await browser.close()
}
