import { InputError } from './history.js'

// Read one field at a time. During the header only, all candidate separators
// are boundaries so that mixed unquoted punctuation requires an explicit choice.
export function parseTable(name, text, delimiter = 'auto') {
  const choices = [',', '\t', ';']
  const rows = []
  let header
  let cells = 0
  let pos = text.startsWith('\uFEFF') ? 1 : 0
  const fail = code => { throw new InputError(code, name, header ? rows.length + 2 : 1) }
  if (delimiter !== 'auto' && !choices.includes(delimiter)) fail('delimiter')

  function boundary(c) {
    return c === undefined || c === '\n' || c === '\r' ||
      (delimiter === 'auto' ? choices.includes(c) : c === delimiter)
  }

  function readField() {
    const quoted = text[pos] === '"'
    if (quoted) pos++
    const start = pos
    let escapes = 0
    while (pos < text.length) {
      const c = text[pos]
      if (c === '\0') fail('binary')
      if (!quoted && boundary(c)) break
      if (c === '"') {
        if (!quoted) fail('format')
        if (text[pos + 1] !== '"') break
        escapes++
        pos++
      }
      pos++
      if (pos - start - escapes > 32000) fail('limit')
    }
    const raw = text.slice(start, pos)
    if (quoted) {
      if (text[pos + 1] === '\0') fail('binary')
      if (text[pos] !== '"' || !boundary(text[pos + 1])) fail('format')
      pos++
    }
    return escapes ? raw.replaceAll('""', '"') : raw
  }

  while (pos < text.length) {
    // Skip only physically empty lines. A quoted empty field is a real record.
    if (text[pos] === '\r' || text[pos] === '\n') {
      pos++
      continue
    }
    if (rows.length >= 150000) fail('limit')
    const record = []
    let detected
    while (true) {
      if (++cells > 500000 || record.length >= 256) fail('limit')
      record.push(readField())
      const c = text[pos]
      if (c === undefined || c === '\r' || c === '\n') break
      if (delimiter === 'auto') {
        if (detected && c !== detected) fail('delimiter')
        detected = c
      }
      pos++
    }
    if (!header) {
      if (record.some(x => !x.trim()) || new Set(record).size !== record.length) fail('header')
      if (delimiter === 'auto') delimiter = detected ?? ','
      header = record
    } else {
      if (record.length !== header.length) fail('width')
      rows.push(record)
    }
  }
  if (!header) fail('header')
  return { name, header, rows, delimiter }
}
