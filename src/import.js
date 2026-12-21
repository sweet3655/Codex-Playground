const separators = ['auto',',','\t',';']
const encodings = ['utf-8','gb18030','utf-16le','utf-16be','windows-1252']
function begin(edit, files) {
  stage = {
    files:edit ? [...current.files] : [],
    delimiter:edit?current.delimiter||'auto':'auto',
    encoding:edit?current.encoding||'utf-8':'utf-8',
    keys:edit?current.keys:[], field:edit?current.field:null, demo:edit&&current.demo
  }
  if (files) addFiles(files)
  else chooseFiles()
}
function switchField(field) {
  if (stage || field===current.field) return
  const { files, keys, encoding, delimiter, demo } = current
  stage = { files, keys, encoding, delimiter, demo, field }
  return processStage('switch')
}
function addFiles(files) {
  const incoming = [...files]
  if (incoming.some(f => !/\.(csv|tsv)$/i.test(f.name))) {
    chooseFiles()
    $('#error').textContent = t('extension')
    return
  }
  if (incoming.length+stage.files.length>120) {
    chooseFiles()
    $('#error').textContent = t('size')
    return
  }
  stage.demo = false
  stage.files.push(...incoming)
  sortFiles()
}
function sortFiles() {
  stage.files.sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true}))
  chooseFiles()
}
function chooseFiles() {
  const { files, encoding, delimiter } = stage
  const bytes = files.reduce((n,f)=>n+f.size,0)
  const list = files.map((f,i)=>`<div class="source" data-source="${i}">
    <b>${i+1}</b><span title="${esc(f.name)}">${esc(f.name)}</span><small>${byteSize(f.size)}</small>
    ${small('up',t('up'),'up',i===0)}${small('down',t('down'),'down',i===files.length-1)}
    ${small('remove',t('remove'),'close')}</div>`).join('')
  const seps = ['auto','comma','tab','semi'].map(t)
  popup(t('launch'),`<input type="file" multiple hidden accept=".csv,.tsv" id="picker">
    <button class="drop" data-act="browse">${icon('upload')}<b>${t('drop')}</b>
    <span>${t('formatNote')}</span><em>${files.length?t('add'):t('browse')}</em></button>
    ${files.length?`<div class="cap"><b>${t('order')}</b>${button('sort',t('sort'),'','quiet')}</div>
    <p class="filecount">${files.length} ${t('snapshots')} · ${byteSize(bytes)}</p>
    <div class="sources">${list}</div>`:''}
    <div class="choices"><label>${t('separator')}<select id="delimiter">${options(seps,seps[separators.indexOf(delimiter)])}</select></label>
    <label>${t('encoding')}<select id="encoding">${options(encodings,encoding)}</select></label></div>
    ${capacityDetails(t('capacityTitle'))}
    <p>${t('localNote')}</p><div class="end"><button class="primary" data-act="load" ${files.length<2?'disabled':''}>${t('configure')}${icon('arrow')}</button></div>`)
  $('#picker').onchange = e => addFiles(e.target.files)
  $('#delimiter').onchange = e => stage.delimiter = separators[e.target.selectedIndex]
  $('#encoding').onchange = e => stage.encoding = encodings[e.target.selectedIndex]
}

function chooseColumns() {
  const {shared,files,bytes} = stage
  let selected = stage.keys.filter(k => shared.includes(k))
  if (!selected.length) selected = [shared.find(x=>/(^id$|[ _]id$|编号$|^sku$)/i.test(x)) ?? shared[0]]
  popup(t('configure'),`<p>${files.length} ${t('snapshots')} · ${byteSize(bytes)}</p>
    <b>${t('keys')}</b><p>${t('keyHint')}</p>
    <div class="checks">${shared.map((k,i)=>`<label><input type="checkbox" value="${i}" ${selected.includes(k)?'checked':''}><code>${esc(k)}</code></label>`).join('')}</div>
    <label class="track setup">${t('track')} <select id="track"></select></label>
    <p>${t('streaming')}</p>
    <div class="end">${button('back',t('back'),'before')}${button('index',t('start'),'stack','primary')}</div>`)
  function update() {
    stage.keys = [...modal.querySelectorAll('input:checked')].map(x=>shared[x.value])
    const fields = shared.filter(x=>!stage.keys.includes(x))
    if (!fields.includes(stage.field)) stage.field = fields[0]
    $('#track').innerHTML = options(fields,stage.field)
    $('#track').onchange = e => stage.field = fields[e.target.selectedIndex]
    const invalid = !stage.keys.length || !fields.length
    $('[data-act="index"]').disabled = invalid
    $('#error').textContent = invalid?t('selection'):''
  }
  $('.checks').onchange = update
  update()
}

async function processStage(action) {
  const owner = stage
  const { files, delimiter, encoding, keys, field } = owner
  beginProgress(action==='load'?'preview':'reading')
  try {
    if (action!=='index') {
      owner.conn = client()
      const meta = await owner.conn.ask('load',{files,delimiter,encoding},showProgress)
      if (owner !== stage) return
      Object.assign(owner,meta)
      if (action==='load') return chooseColumns()
    }
    const query = initial()
    const result = await owner.conn.ask('index',{keys,field,query},showProgress)
    if (owner !== stage) return
    clearTimeout(refreshTimer)
    current.conn.close()
    current = {...owner, query, result}
    stage = undefined
    dismiss()
    render()
  } catch(e) {
    if (owner !== stage) return
    if (action==='switch') {
      dismiss()
      popup(t('unchanged'),`<p>${esc(errorText(e))}</p>`)
      return
    }
    if (action==='load') {
      owner.conn?.close()
      chooseFiles()
    } else chooseColumns()
    $('#error').textContent = errorText(e)
    $('#error').scrollIntoView({block:'nearest'})
  }
}

function importAction(act, el) {
  switch(act) {
    case 'launch': return begin(false)
    case 'settings': return begin(true)
    case 'browse': return $('#picker').click()
    case 'sort': return sortFiles()
    case 'back': stage.conn.close(); return chooseFiles()
    case 'up': case 'down': case 'remove': {
      const i = Number(el.parentNode.dataset.source)
      const pos = $('.sources').scrollTop
      const file = stage.files.splice(i,1)[0]
      if (act!=='remove') stage.files.splice(i+(act==='up'?-1:1),0,file)
      chooseFiles()
      if ($('.sources')) $('.sources').scrollTop = pos
      return
    }
    case 'load': case 'index': return processStage(act)
  }
}

document.addEventListener('dragover',e=>e.preventDefault())
document.addEventListener('drop',e=>{
  e.preventDefault()
  if (!current || !e.dataTransfer.files.length) return
  if (!modal.open) begin(false,e.dataTransfer.files)
  else if ($('#picker')) addFiles(e.dataTransfer.files)
})
