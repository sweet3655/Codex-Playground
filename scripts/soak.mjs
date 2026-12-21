import { launch,localContext,url } from './browser.mjs'
import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'

const browser = await launch(process.argv[2])
const duration = Number(process.argv[3] || 180)
const errors = []
try {
  const context = await localContext(browser,{locale:'en-US'})
  const page = await context.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(10000)
  await page.goto(url)
  const click = act=>page.locator('[data-act="'+act+'"]').click()
  await page.waitForSelector('.board')
  const begin = performance.now()
  await page.evaluate(()=>{
    const transfer = new DataTransfer()
    for(let t=0;t<100;t++){
      const rows = ['id,state,team,day']
      for(let i=0;i<1000;i++) rows.push([i,i===t?'open':'closed',i%5,t].join(','))
      transfer.items.add(new File([rows.join('\n')],t+'.csv'))
    }
    document.dispatchEvent(new DragEvent('drop',{dataTransfer:transfer,bubbles:true}))
  })
  await click('load')
  await click('index')
  await page.waitForSelector('.finding strong:text-is("98")')
  console.log('100 x 1000, end-to-end incl. synthesis and clicks (ms)',Math.round(performance.now()-begin))
  const start = performance.now()
  let rounds = 0
  const times = []
  do {
    const t = performance.now()
    await page.selectOption('#field',{label:'day'})
    await page.waitForSelector('.finding strong:text-is("0")')
    await page.selectOption('#field',{label:'state'})
    await page.waitForSelector('.finding strong:text-is("98")')
    await click('review')
    await page.waitForSelector('.pages span:text("1–12 / 98")')
    await page.locator('tbody button').first().click()
    await page.waitForSelector('.entry')
    assert.equal(await page.locator('.entry').count(),101)
    await page.keyboard.press('Escape')
    await click('all')
    await page.waitForSelector('.pages span:text("1–12 / 1,000")')
    times.push(performance.now()-t)
    rounds++
    if (rounds%25===0) {
      assert.equal(page.workers().length,1)
      assert.deepEqual(errors,[])
      console.log(rounds,'loops', Math.round(performance.now()-start),'ms')
    }
  } while (performance.now()-start<duration*1000)
  times.sort((a,b)=>a-b)
  assert.deepEqual(errors,[])
  console.log({rounds,seconds:(performance.now()-start)/1000,medianMs:times[Math.floor(rounds*.5)],
    p95Ms:times[Math.floor(rounds*.95)],workers:page.workers().length,errors})
} finally { await browser.close() }
