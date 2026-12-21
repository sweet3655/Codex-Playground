const $ = selector => document.querySelector(selector)
const esc = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const number = n => n.toLocaleString('en-US')
const percent = n => n>0 && n<0.01 ? '<1%' : Math.floor(n*100)+'%'
const modal = $('dialog')
const initial = () => ({ filter:'all', search:'', page:0 })
let current, stage, refreshTimer, noticeTimer, exportRun

function byteSize(bytes) {
  if (bytes < 1024) return bytes+' B'
  const unit = Math.min(3,Math.floor(Math.log2(bytes)/10))
  return (bytes / 1024**unit).toFixed(2)+' '+['B','KiB','MiB','GiB'][unit]
}

// Keep File handles in the page that owns them. In a local WebKit page
// a Worker can receive a File but fail to read any of its blob URLs.
function serveFiles(files, port) {
  port.onmessage = async ({data:{index,start,end}}) => {
    const file = files[index]
    let bytes
    try {
      if (!file || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
          start < 0 || end > file.size || end <= start || end-start > 524288)
        throw new RangeError()
      bytes = await file.slice(start,end).arrayBuffer()
    } catch {
      port.postMessage(null)
      return
    }
    port.postMessage(bytes,[bytes])
  }
}

function client() {
  const url = URL.createObjectURL(new Blob([workerSource], {type:'text/javascript'}))
  let worker, reader
  try { worker = new Worker(url) }
  catch (e) { URL.revokeObjectURL(url); throw e }
  // Some engines fetch the URL asynchronously after the constructor returns.
  const release = () => URL.revokeObjectURL(url)
  worker.addEventListener('message', release, {once:true})
  const pending = new Map()
  let serial = 0
  worker.onmessage = ({data}) => {
    const h = pending.get(data.ticket)
    if (data.progress) {
      h?.progress?.(data.progress)
      return
    }
    if (h) data.error ? h.reject(data.error) : h.resolve(data.value)
    pending.delete(data.ticket)
  }
  worker.onerror = () => {
    release()
    reader?.close()
    for (const h of pending.values()) h.reject({code:'failed'})
    pending.clear()
  }
  return {
    ask(action, params = {}, progress) {
      return new Promise((resolve,reject) => {
        const ticket = ++serial
        pending.set(ticket, {resolve,reject,progress})
        if (action==='load') {
          const {port1,port2} = new MessageChannel()
          reader = port1
          serveFiles(params.files,reader)
          const files = params.files.map(({name,size})=>({name,size}))
          worker.postMessage({ticket,action,...params,files,port:port2},[port2])
        } else worker.postMessage({ticket, action, ...params})
      })
    },
    cancelExport() { worker.postMessage({action:'cancelExport'}) },
    close() {
      release()
      reader?.close()
      worker.terminate()
      for (const h of pending.values()) h.reject({code:'stopped'})
      pending.clear()
    }
  }
}

function errorText(e) {
  return [t(e.code in copy ? e.code : 'failed'), ...(e.args || [])].join(' · ')
}
function notify(message) {
  $('#notice').textContent = message
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => $('#notice').textContent = '',4800)
}
const button = (action, label, glyph, cls = '') =>
  `<button data-act="${action}" class="${cls}">${glyph ? icon(glyph) : ''}${label}</button>`
const small = (action, label, glyph, disabled = false) =>
  `<button class="mini" data-act="${action}" aria-label="${label}" title="${label}" ${disabled?'disabled':''}>${icon(glyph)}</button>`
const options = (labels, active) => labels.map((name,i) =>
  `<option value="${i}" ${active===name?'selected':''}>${esc(name)}</option>`).join('')

function popup(title, body) {
  modal.innerHTML = `<div class="cap"><h2 id="modalTitle">${title}</h2>${small('close',t('close'),'close')}</div>
    ${body}<p id="error" role="alert"></p>`
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
function dismiss() {
  if (exportRun) exportRun.conn.cancelExport()
  exportRun = undefined
  if (stage) stage.conn?.close()
  stage = undefined
  modal.close()
  modal.replaceChildren()
}
modal.oncancel = e => { e.preventDefault(); dismiss() }

function beginProgress(phase) {
  popup(t(phase),`<div class="progressGoal"><span id="progressName"></span><b id="progressPercent"></b></div>
    <progress aria-labelledby="modalTitle" max="1"></progress><p id="progressInfo" role="status"></p>
    <div hidden id="usage">
      <div class="progressGoal"><span>${t('allowance')}</span><b id="indexPercent"></b></div>
      <meter min="0" max="1" value="0" high="0.8" optimum="0.1" aria-label="${t('allowance')}"></meter>
      <small>${t('budgetNote')}</small>
    </div>
    <div class="end">${button('close',t('stop'))}</div>`)
}
function showProgress({phase,done,total,time,rows,fraction,events}) {
  if (!$('dialog progress')) return
  const pct = Math.min(1,done/Math.max(1,total))
  $('#modalTitle').textContent = t(phase)
  $('dialog progress').value = pct
  $('#progressPercent').textContent = percent(pct)
  $('#progressName').textContent = phase==='reading' ? `${time+1} / ${stage.files.length} · ${stage.files[time].name}` :
    number(done)+' / '+number(total)+' '+t(phase==='preview'?'snapshots':'records')
  $('#progressInfo').textContent = phase==='reading' ?
    `${byteSize(done)} / ${byteSize(total)} · ${number(rows)} ${t('rows')}` :
    phase==='exporting' ? number(events)+' '+t('events') : ''
  $('#usage').hidden = phase!=='reading'
  if (phase==='reading') {
    $('#usage meter').value = fraction
    $('#indexPercent').textContent = percent(fraction)
  }
}

function capacityDetails(summary) {
  return `<details class="capacity"><summary>${summary}</summary>
    <p>${t('budgetHint')} ${t('budgetNote')}</p></details>`
}

function brand() {
  document.documentElement.lang = lang ? 'zh-CN' : 'en'
  $('header').innerHTML = `<nav><div class="brand"><svg viewBox="0 0 36 36" aria-hidden="true">
    <rect width="36" height="36" rx="10" fill="#5848df"/>
    <path d="M8 11h9c8 0 3 14 11 14M8 25h6c8 0 3-14 11-14h3" stroke="white" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <circle cx="8" cy="18" r="2" fill="#b8ffdc"/></svg>RowGlimpse</div>
    <span class="privacy">${icon('shield')}${t('privacy')}</span>
    <div class="spacer"></div>${button('lang',lang?'EN':'中文','','quiet')}
    ${small('help',t('help'),'help')}
    ${button('launch',t('launch'),'upload','primary')}</nav>`
}
function demoFiles() {
  return sample.map(([name, text]) => new File([text], name, {type:'text/csv'}))
}

async function start() {
  brand()
  $('main').innerHTML = `<p>${t('loading')}</p>`
  try {
    const conn = client(), files = demoFiles()
    const meta = await conn.ask('load',{files})
    const keys = [meta.shared[0]], field = meta.shared[1], query = initial()
    const result = await conn.ask('index',{keys,field,query})
    if (!current) {
      current = { conn, files, keys, ...meta, field, query, result, demo:true }
      render()
    } else conn.close()
  } catch (e) {
    $('main').textContent = errorText(e)
  }
}

function barsFor(activity, names, viewport) {
  const kinds = ['edited','added','removed']
  const totals = activity.map(a => a.added+a.edited+a.removed)
  const max = Math.max(1,...totals)
  const width = Math.max(viewport,activity.length*(viewport < 440 ? 39 : 65))
  const slot = width / activity.length
  const bar = Math.min(32,slot*.54)
  const grid = [26,55,84].map(y =>
    `<path d="M0 ${y}H${width}" stroke="#e7e9f1" stroke-dasharray="4 4"/>`).join('')
  const bars = activity.map((a,i) => {
    const x = slot * (i+.5)
    let y = 84
    const rects = kinds.map(k => {
      const h = a[k] / max * 56
      y -= h
      return h ? `<rect class="${k}" x="${x-bar/2}" y="${y}" width="${bar}" height="${h}" rx="2"/>` : ''
    }).join('')
    const title = names[i]+' · '+(i ? kinds.map(k => t(k)+' '+a[k]).join(' · ') : t('baseline'))
    const control = i ? `tabindex="${i===(current.query.at||1)?0:-1}" role="button" aria-pressed="${current.query.at===i}" aria-label="${esc(title)}" data-at="${i}"` : ''
    return `<g ${control}><title>${esc(title)}</title>
      <rect class="hit" x="${x-slot/2+2}" width="${slot-4}" height="112" rx="6"/>${rects}
      <text class="amount" x="${x}" y="${y-7}">${i?number(totals[i]):'–'}</text>
      <text x="${x}" y="105">${esc(slot<45?'#'+(i+1):axisName(names,i))}</text></g>`
  }).join('')
  return `<svg role="group" aria-label="${t('chart')}" width="${width}" height="112">${grid}${bars}</svg>`
}

function revealBar(bar, focus) {
  if (!bar) return
  const container = bar.closest('.chartscroll')
  container.querySelector('[tabindex="0"]').setAttribute('tabindex','-1')
  bar.setAttribute('tabindex','0')
  if (focus) bar.focus({preventScroll:true})
  const box = container.getBoundingClientRect()
  const rect = bar.querySelector('.hit').getBoundingClientRect()
  if (rect.left < box.left || rect.right > box.right)
    container.scrollLeft += rect.left - box.left + (rect.width - box.width)/2
}

function drawChart(container, focusedAt = document.activeElement?.dataset.at) {
  if (!container.isConnected || !current) return
  const width = container.clientWidth
  if (container.dataset.width === String(width)) return
  container.dataset.width = width
  container.innerHTML = barsFor(current.result.activity,current.files.map(f=>f.name),width)
  const at = focusedAt || current.query.at
  if (at) revealBar(container.querySelector(`[data-at="${at}"]`),!!focusedAt)
  alignInterval()
}
// Changing SVG dimensions inside a resize notification can resize its
// container again (especially when horizontal scroll bars appear).
const chartResize = new ResizeObserver(([{target}])=>{
  requestAnimationFrame(()=>drawChart(target))
})
function chart() {
  const kinds = ['edited','added','removed']
  return `<section class="activity"><div class="charthead"><h3>${t('chart')}</h3>
    ${kinds.map(k=>`<span><i class="${k}"></i>${t(k)}</span>`).join('')}</div>
    <div class="chartscroll" title="${t('hint')}"></div></section>`
}
function axisName(names, i) {
  const short = names[i].replace(/\.(csv|tsv)$/i,'')
  return short.length <= 8 && short.trim() && names.length < 11 ? short : '#'+(i+1)
}
function render() {
  const { keys, field, shared, demo, files, query, result } = current
  const focusedAt = document.activeElement?.dataset.at
  const { counts } = result
  const names = files.map(f=>f.name)
  const label = keys.join(' + ')
  const fields = shared.filter(x=>!keys.includes(x))
  const focus = counts.hidden && (query.filter !== 'hidden' || query.at || query.search)
  $('main').innerHTML = `<div class="toolbar"><div class="summary">
    <div class="title"><h1>${t(demo?'sampleTitle':'title')}</h1>${demo?`<span class="demo">${t('example')}</span>`:''}</div>
    <button class="meta" data-act="settings" title="${t('settings')}">
    <span>${names.length} ${t('snapshots')} · ${number(counts.all)} ${t('records')} · ${t('key')} ${esc(label)}</span>${icon('settings')}</button></div>
    <div class="actions"><label class="track">${t('track')} <select id="field">${options(fields,field)}</select></label>
    ${button('export',t('download'),'download')}</div></div>
    <div class="overview">
    <section class="insight">
      <div class="eyebrow">${icon('reverted')}${t('insight')}</div>
      <div class="finding"><strong>${number(counts.hidden)}</strong><span>${names.length<3?t('two'):counts.hidden?t(counts.hidden===1?'single':'explain'):t('clear')}</span></div>
      ${button(counts.hidden?(focus?'review':'all'):'settings',counts.hidden?t(focus?'review':'backAll'):t('settings'),'arrow','link')}
    </section>${chart()}</div>
    <section class="board"><div class="tools">
      <div class="tabs">${['all','active','hidden','net','stable'].map(k=>
        `<button data-filter="${k}" aria-pressed="${query.filter===k}">${t(k)} <b>${number(counts[k])}</b></button>`).join('')}</div>
      <label class="search">${icon('search')}<input type="search" id="search" placeholder="${t('search')}" aria-label="${t('search')}" maxlength="150" value="${esc(query.search)}"></label></div>
      ${query.at?`<div class="interval">${icon('stack')}<b>${t('interval')}</b><span>${esc(intervalLabel())}</span>${small('clearTime',t('clearTime'),'close')}</div>`:''}
      <div id="grid"></div></section>
    ${demo?'':capacityDetails(`${t('batch')} · ${byteSize(current.bytes)} · ${number(result.rows)} ${t('rows')} · ${t('allowance')} ${esc(percent(result.fraction))}`)}
    <footer>${icon('shield')}${t('localNote')}</footer>`
  chartResize.disconnect()
  drawGrid()
  const container = $('.chartscroll')
  drawChart(container,focusedAt)
  chartResize.observe(container)
  $('#field').onchange = e => {
    const selected = fields[e.target.selectedIndex]
    e.target.selectedIndex = fields.indexOf(current.field)
    switchField(selected)
  }
  $('#search').oninput = e => {
    query.search = e.target.value
    query.page = 0
    clearTimeout(refreshTimer)
    refreshTimer = setTimeout(()=>refresh(false),100)
  }
}
function intervalLabel() {
  const {files,query:{at}} = current
  return at?`#${at} ${files[at-1].name} → #${at+1} ${files[at].name}`:''
}

function pattern(item) {
  return ['reverted','gap','temporary','net','stable'].filter(k=>item.flags.includes(k))
}
function valueLabel(v) { return v===null?t('absent'):v===''?t('blank'):v }
function color(v) {
  if (v===null) return 'missing'
  if (v==='') return 'empty'
  if (current.demo) {
    const palette = new Map([['Resolved',0],['Open',1],['On hold',2],['In progress',3]])
    if (palette.has(v)) return 'v'+palette.get(v)
  }
  let hash = 0
  for (let i=0;i<v.length;i++) hash = ((hash*31)+v.charCodeAt(i))|0
  return 'v'+Math.abs(hash)%7
}

function bands(item) {
  const boundaries = [0,...item.breaks,item.values.length]
  return boundaries.slice(1).map((end,i) => {
    const start = boundaries[i], value = item.values[start], text = esc(valueLabel(value))
    return `<td colspan="${end-start}"><div class="band ${color(value)}" title="${text}"><span>${text}</span></div></td>`
  }).join('')
}
// Fit the before/after pair next to the sticky ID whenever space permits.
// Only move the horizontal scroller, never the user's page position.
function alignInterval() {
  const after = $('thead th.selected')
  if (!after) return
  const scroller = $('.scroll')
  const width = scroller.clientWidth - after.parentNode.cells[0].offsetWidth
  const left = after.previousElementSibling.getBoundingClientRect().left
  const right = after.getBoundingClientRect().right
  const edge = scroller.getBoundingClientRect().right
  if (right > edge || left < edge-width)
    scroller.scrollLeft += right-edge + Math.max(0,(width-(right-left))/2)
}
function drawGrid() {
  const { keys, files, result, query } = current
  const { items, total } = result
  const first = query.page*12
  const names = files.map(f=>f.name)
  const headers = names.map((n,i) => `<th title="${esc(n)}"><span>${esc(axisName(names,i))}</span></th>`).join('')
  const rows = items.map(item => {
    const k = pattern(item)[0]
    const id = esc(item.id.join(' · '))
    return `<tr data-id="${item.index}"><th scope="row"><button title="${id}">${id}</button></th>
      ${bands(item)}<td class="pattern ${k}">${icon(k)}${t(k)}${icon('next')}</td></tr>`
  }).join('')
  $('#grid').innerHTML = total ? `<div class="scroll"><table width="${Math.max(610,260+names.length*100)}"><thead><tr>
    <th title="${esc(keys.join(' + '))}"><span>${esc(keys.join(' + '))}</span></th>${headers}<th>${t('pattern')}</th>
    </tr></thead><tbody>${rows}</tbody></table></div><div class="pages">
    <span role="status">${t('range')} ${number(first+1)}–${number(first+items.length)} / ${number(total)}</span>
    ${small('prev',t('before'),'before',first===0)}
    ${total>120?`<label class="jump">${t('page')}<input type="number" min="1" max="${Math.ceil(total/12)}" value="${query.page+1}"> / ${number(Math.ceil(total/12))}</label>`:''}
    ${small('next',t('next'),'next',first+12>=total)}</div>` :
    `<div class="none"><p role="status">${t('noResults')}</p>${button('all',t('reset'))}</div>`
  if (total && query.at) {
    $('thead tr').cells[query.at+1].classList.add('selected')
    alignInterval()
  }
  const jump = $('.jump input')
  if (jump) {
    jump.onchange = () => {
      const target = jump.valueAsNumber - 1
      if (!Number.isSafeInteger(target) || target < 0 || target*12 >= total)
        return jump.value = query.page+1
      if (target !== query.page) { query.page = target; refresh(false) }
    }
    jump.onkeydown = e => { if (e.key==='Enter') jump.blur() }
  }
}

let revision = 0
async function refresh(redraw) {
  clearTimeout(refreshTimer)
  const owner = current
  const token = ++revision
  try {
    const result = await owner.conn.ask('page',{query:owner.query})
    if (token !== revision || owner!==current) return
    const changed = owner.result.field !== result.field
    owner.result = result
    if (redraw || changed) render()
    else drawGrid()
  } catch(e) { if (owner===current) notify(errorText(e)) }
}

async function showRecord(index) {
  const {conn, keys, field, files} = current
  const row = await conn.ask('detail',{index})
  const info = row.id.map((v,i) => `<div class="keyline"><b>${esc(keys[i])}</b><code>${esc(v)}</code></div>`).join('')
  popup(t('details'), `${info}<p>${pattern(row).map(k=>t('explain'+k[0].toUpperCase()+k.slice(1))).join(' ')}</p>
    <label class="track"><input type="checkbox" id="literal">${t('literal')}</label>
    <div class="entry"><b>${t('file')}</b><b>${esc(field)}</b><b>${t('record')}</b></div>
    ${row.values.map((v,i)=>`<div class="entry"><span>${i+1} · ${esc(files[i].name)}</span>
      <code class="${!v?.value?'abs':''}">${esc(valueLabel(v?.value??null))}</code><span>${v?v.record:'—'}</span></div>`).join('')}
    <p>${t('reason')} · ${row.changes}</p><p>${t('full')}</p>`)
  const strings = [...row.id,...row.values.map(v=>v?.value??null)]
  $('#literal').onchange = e => modal.querySelectorAll('code').forEach((code,i)=>{
    code.textContent = e.target.checked ? JSON.stringify(strings[i]) : valueLabel(strings[i])
  })
}

function help() {
  popup(t('help'), `<ol>${[1,2,3,4].map(i=>`<li>${t('help'+i)}</li>`).join('')}</ol>
    <p>${t('hint')}</p><p>${t('localNote')}</p>${!current.demo?button('demo',t('showDemo'))+' '+t('replace'):''}`)
}
function exportsDialog() {
  popup(t('exportTitle'),`<p>${esc(current.field)} · ${t(current.query.filter)} · ${t('exportInfo')}</p>
    <b>${esc(intervalLabel())}</b>
    ${['csv','json'].map(f=>`<button class="export" data-act="${f}">${icon('download')}<b>${f.toUpperCase()}</b><span>${t(f+'Note')}</span></button>`).join('')}
    <p>${t('localNote')}</p>`)
}
async function download(format) {
  const owner = exportRun = {conn:current.conn}
  beginProgress('exporting')
  let blob
  try {
    blob = await owner.conn.ask('ledger',{query:current.query,format},showProgress)
  } catch (e) {
    if (owner !== exportRun) return
    exportRun = undefined
    exportsDialog()
    $('#error').textContent = errorText(e)
    return
  }
  if (owner !== exportRun) return
  exportRun = undefined
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'RowGlimpse.'+format
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  dismiss()
}

document.addEventListener('keydown', event => {
  if (!event.target.matches('[data-at]') || event.altKey || event.metaKey || event.ctrlKey) return
  if (['Enter',' '].includes(event.key)) {
    event.preventDefault()
    event.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))
  } else if (['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) {
    event.preventDefault()
    const at = Number(event.target.dataset.at)
    const to = {ArrowLeft:at-1,ArrowRight:at+1,Home:1,End:current.files.length-1}
    revealBar($(`.chartscroll [data-at="${to[event.key]}"]`),true)
  }
})
document.addEventListener('click', async event => {
  const el = event.target.closest('[data-act],[data-filter],[data-id],[data-at]')
  if (!el || !current) return
  const {act, filter, id, at} = el.dataset
  try {
    if (at || act==='clearTime') {
      const selected = Number(at) || null
      revealBar(at ? el : $('.chartscroll [aria-pressed=true]'),true)
      current.query = {...initial(),at:current.query.at===selected?null:selected}
      return refresh(true)
    }
    if (id !== undefined) return await showRecord(Number(id))
    if (filter || act==='review' || act==='all') {
      current.query = { ...initial(), filter:filter || (act==='review'?'hidden':'all'),
        search:filter?current.query.search:'', at:filter?current.query.at:null }
      return refresh(true)
    }
    switch(act) {
      case 'prev': case 'next':
        current.query.page = Math.min(Math.ceil(current.result.total/12)-1,
          Math.max(0,current.query.page+(act==='next'?1:-1)))
        return refresh(false)
      case 'lang': lang = 1-lang; brand(); render(); return
      case 'help': return help()
      case 'export': return exportsDialog()
      case 'csv': case 'json': return await download(act)
      case 'close': return dismiss()
      case 'demo':
        dismiss()
        current.conn.close()
        current = undefined
        clearTimeout(refreshTimer)
        return start()
      default: return await importAction(act,el)
    }
  } catch(e) {
    if (modal.open) $('#error').textContent = errorText(e)
    else notify(errorText(e))
  }
})
