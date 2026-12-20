import { readFiles, openHistory, page, detail, ledger } from './workspace.js'
import { inspect, InputError } from './history.js'

let input, session
async function handle(m) {
  switch (m.action) {
    case 'load':
      input = await readFiles(m.files, m.delimiter, m.encoding)
      return { shared:input.shared, sizes:input.tables.map(t => t.rows.length) }
    case 'index':
      session = openHistory(input, m.keys, m.field)
      return page(session, m.query)
    case 'page':
      if (m.field !== session.view.field) session.view = inspect(session, m.field)
      return page(session, m.query)
    case 'detail': return detail(session, m.index)
    case 'ledger': return ledger(session, m.query, m.format)
    default: throw new Error('Unknown message')
  }
}

self.onmessage = async ({ data }) => {
  const { ticket } = data
  try {
    self.postMessage({ ticket, value:await handle(data) })
  } catch (err) {
    const error = err instanceof InputError ? { code:err.message, args:err.args } : { code:'failed' }
    self.postMessage({ ticket, error })
  }
}
