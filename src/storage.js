import { InputError } from './history.js'

// Budget for the retained projection, not a promise about browser RSS. The
// estimate includes point slots, identity lookup, summary and search indices.
export const INDEX_BUDGET = 256 * 1024 * 1024
const BLOCK_BITS = 15
const BLOCK_ROWS = 1 << BLOCK_BITS
const OFFSET_MASK = BLOCK_ROWS - 1

// One ordered chain per identity. Points use 1-based offsets, reserving zero
// for the end of a chain. File order gives us the source record without
// storing a row object or its number at every point.
export class Projection {
  constructor(tables, keys, field, budget = INDEX_BUDGET) {
    if (tables.length < 2 || tables.length > 120 ||
        !keys.length || keys.includes(field) || new Set(keys).size !== keys.length)
      throw new InputError('selection')
    this.tables = tables
    this.keys = keys
    this.field = field
    this.budget = budget
    this.used = 0
    this.rows = 0
    this.ids = []
    this.blocks = []
    this.heads = []
    this.tails = []
    this.starts = new Uint32Array(tables.length)
    this.byKey = new Map()
    this.pool = new Map()
  }

  reserve(bytes, time, record) {
    this.used += bytes
    if (this.used > this.budget)
      throw new InputError('capacity', this.tables[time].name, record)
  }

  append(time, row, record) {
    const n = this.keys.length
    for (let i=0; i<n; i++) {
      if (!row[i].trim()) throw new InputError('emptyKey',this.tables[time].name,record)
    }
    let key = n === 1 ? row[0] : JSON.stringify(row.slice(0,n))
    let index = this.byKey.get(key)
    if (index === undefined) {
      this.reserve(112 + key.length * 2, time, record)
      index = this.ids.length
      if ((index & OFFSET_MASK) === 0) {
        this.heads.push(new Uint32Array(BLOCK_ROWS))
        this.tails.push(new Uint32Array(BLOCK_ROWS))
      }
      this.ids.push(key)
      this.byKey.set(key,index)
    }

    const group = index >>> BLOCK_BITS, slot = index & OFFSET_MASK
    const previous = this.tails[group][slot]
    const offset = previous & OFFSET_MASK
    const prev = this.blocks[previous >>> BLOCK_BITS]
    if (previous && prev.time[offset] === time)
      throw new InputError('duplicate', this.tables[time].name,
        previous - this.starts[time] + 2, record)

    const value = row[n]
    let text = previous && prev.text[offset] === value ? prev.text[offset] : this.pool.get(value)
    if (text === undefined) {
      this.reserve(32 + value.length * 2, time, record)
      // The scanner constructs independent strings from UTF-16 units, so
      // retaining one field cannot pin the whole decoded chunk.
      text = value
      if (this.pool.size < 8192) this.pool.set(text,text)
    }
    this.reserve(16, time, record)
    const point = ++this.rows
    if (record === 2) this.starts[time] = point
    if (previous) prev.next[offset] = point
    else this.heads[group][slot] = point
    this.tails[group][slot] = point

    const block = point >>> BLOCK_BITS
    const pos = point & OFFSET_MASK
    if (!this.blocks[block]) this.blocks[block] = {
      time:new Uint8Array(BLOCK_ROWS),
      next:new Uint32Array(BLOCK_ROWS),
      text:new Array(BLOCK_ROWS)
    }
    const page = this.blocks[block]
    page.time[pos] = time
    page.text[pos] = text
  }

  finish() {
    // Drop construction-only maps before scanning or replacing a workspace.
    this.byKey = this.pool = this.tails = null
    return this
  }

  id(index) {
    return this.keys.length === 1 ? [this.ids[index]] : JSON.parse(this.ids[index])
  }

  points(index) {
    const out = []
    let point = this.heads[index >>> BLOCK_BITS][index & OFFSET_MASK]
    while (point) {
      const page = this.blocks[point >>> BLOCK_BITS]
      const pos = point & OFFSET_MASK
      const time = page.time[pos]
      out.push({ time, record:point - this.starts[time] + 2, value:page.text[pos] })
      point = page.next[pos]
    }
    return out
  }

  // Scan the compact chains directly for filters. Do not materialize an
  // array of rows or transitions per identity on every search keystroke.
  matches(index, at, needle) {
    let changed = !at
    let found = !needle || this.id(index).some(x=>x.toLowerCase().includes(needle))
    let point = this.heads[index >>> BLOCK_BITS][index & OFFSET_MASK]
    let before = null
    while (point && !(changed && found)) {
      const page = this.blocks[point >>> BLOCK_BITS]
      const pos = point & OFFSET_MASK
      const time = page.time[pos]
      const value = page.text[pos]
      if (!found && value.toLowerCase().includes(needle)) found = true
      if (!changed) {
        if (time === at - 1) before = value
        if (time >= at) {
          if (before === (time === at ? value : null)) return false
          changed = true
        }
      }
      point = page.next[pos]
    }
    return found && (changed || before !== null)
  }
}
