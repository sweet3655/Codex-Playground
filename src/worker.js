import { readFiles, openHistory, page, detail } from './workspace.js'
import { ledger } from './export.js'
import { InputError } from './history.js'

let input, session, exporting
// scanFile awaits one slice at a time. The port belongs to this comparison
// only, so even a late read from a canceled import cannot satisfy a new one.
function localFiles(files, port) {
  return files.map(({name,size},index)=>({
    name, size,
    slice(start,end) {
      return {
        arrayBuffer: () => new Promise((resolve,reject) => {
          port.onmessage = ({data}) => {
            port.onmessage = null
            if (data?.byteLength===end-start) resolve(data)
            else reject(new Error('File read failed'))
          }
          port.postMessage({index,start,end})
        })
      }
    }
  }))
}

async function handle(m, progress) {
  switch (m.action) {
    case 'load':
      input = await readFiles(localFiles(m.files,m.port), m.delimiter, m.encoding, progress)
      return { shared:input.shared, bytes:input.bytes }
    case 'index':
      session = await openHistory(input, m.keys, m.field, progress)
      return page(session, m.query)
    case 'page': return page(session, m.query)
    case 'detail': return detail(session, m.index)
    case 'ledger':
      exporting?.abort()
      exporting = new AbortController()
      return ledger(session, m.query, m.format, {progress,signal:exporting.signal})
    default: throw new Error('Unknown message')
  }
}

self.onmessage = async ({ data }) => {
  if (data.action === 'cancelExport') {
    exporting?.abort()
    return
  }
  const { ticket } = data
  let previous = -Infinity
  function progress(state) {
    const now = performance.now()
    if (now-previous < 80 && state.done !== state.total) return
    previous = now
    self.postMessage({ticket, progress:state})
  }
  try {
    self.postMessage({ ticket, value:await handle(data,progress) })
  } catch (err) {
    const error = err instanceof InputError ? { code:err.message, args:err.args } : { code:'failed' }
    self.postMessage({ ticket, error })
  }
}
