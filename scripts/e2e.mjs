import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
import { launch,url } from './browser.mjs'
import { parseTable } from '../src/parse.js'
import { performance } from 'node:perf_hooks'

const channel = process.argv[2]
const browser = await launch(channel)
const errors = [], external = []
const files = (texts) => texts.map((text,i) =>
  ({name:'report-'+(i+1)+'.csv', mimeType:'text/csv',buffer:Buffer.from(text)}))
try {
  const context = await browser.newContext({viewport:{width:1440,height:1000},locale:'en-US',offline:true})
  const p = await context.newPage()
  console.log(browser.version(), channel??'chromium')
  p.setDefaultTimeout(6000)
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
  await p.keyboard.press('Escape')
  const data = JSON.parse(await exportText('json'))
  // Five two-step reversions/gaps plus one transient record with two edits.
  assert.equal(data.events.length,14)
  assert.equal(data.events[0].id[0],'TK-1042')
  await act('all')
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
      await act('help')
      await see('dialog','使用说明')
      await p.keyboard.press('Escape')
      await act('launch')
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
  console.log('PASS offline import, order, validation, matrix, details, search, export, locales, widths, reset')
} finally {
  if (errors.length || external.length) console.error({errors,external})
  await browser.close()
}
