// In-memory fixtures only. The application streams through scanFile instead.
import { InputError, inspect } from '../src/history.js'
import { Projection } from '../src/storage.js'

export function fromRows(tables, keys, field) {
  const store = new Projection(tables, keys, field)
  tables.forEach((t,time)=>{
    const columns = [...keys,field].map(k=>t.header.indexOf(k))
    if (columns.includes(-1)) throw new InputError('selection')
    t.rows.forEach((row,i)=>store.append(time,columns.map(c=>row[c]),i+2))
  })
  store.finish()
  return {store,view:inspect(store)}
}
