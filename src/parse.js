import { InputError } from './history.js'

// One state machine for both the synchronous reader and arbitrarily split
// decoded chunks. The scratch array stores UTF-16 units for one selected
// field only. Returned strings cannot keep a large input chunk alive.
function csvScanner(name, delimiter, columns, onRow, maxRows) {
  let header, targets, detected
  let rowCount = 0, column = 0, length = 0, headerSize = 0
  let first = true, quoted = false, closed = false, keep = true
  let row = []
  const units = []
  const fail = code => { throw new InputError(code, name, header ? rowCount + 2 : 1) }
  if (!['auto', ',', '\t', ';'].includes(delimiter)) fail('delimiter')
  let sep = delimiter === 'auto' ? -1 : delimiter.charCodeAt(0)

  function finishField() {
    if (keep) {
      if (units.length !== length) units.length = length
      const value = String.fromCharCode.apply(null, units)
      if (targets) {
        for (const index of targets[column]) row[index] = value
      } else row[column] = value
    }
    if (!header && (headerSize += length) > 65536) fail('limit')
    column++
    length = 0
    closed = false
  }

  function finishRecord() {
    if (!header) {
      if (row.some(x => !x.trim()) || new Set(row).size !== row.length) fail('header')
      header = row
      if (sep === -1) {
        sep = detected ?? 44
        delimiter = String.fromCharCode(sep)
      }
      if (columns !== undefined) {
        if (!Array.isArray(columns)) fail('selection')
        targets = header.map(() => [])
        for (const [i, c] of columns.entries()) {
          if (!Number.isInteger(c) || c < 0 || c >= header.length) fail('selection')
          targets[c].push(i)
        }
      }
    } else {
      if (column !== header.length) fail('width')
      rowCount++
      onRow?.(row, rowCount + 1)
    }
    column = 0
    row = new Array(targets ? columns.length : header.length)
  }

  // A quote inside a quoted field tentatively closes it. A second one,
  // even at the start of the next chunk, resumes it with a literal quote.
  function feed(text) {
    if (!text.length) return false
    const start = first && text.charCodeAt(0) === 0xfeff ? 1 : 0
    first = false
    for (let i = start; i < text.length; i++) {
      const c = text.charCodeAt(i)
      if (c === 0) fail('binary')
      if (c === 34) {
        if (quoted) {
          quoted = false
          closed = true
          continue
        }
        if (length && !closed) fail('format')
        quoted = true
        if (!closed) continue
        closed = false
      } else if (!quoted) {
        const newline = c === 10 || c === 13
        const candidate = sep === -1 && (c === 44 || c === 9 || c === 59)
        if (newline || c === sep || candidate) {
          // Skip only physically empty lines, including the LF after CR.
          if (newline && !column && !length && !closed) continue
          if (candidate) {
            if (detected && c !== detected) fail('delimiter')
            detected = c
          }
          finishField()
          if (newline) {
            finishRecord()
            if (rowCount >= maxRows) return true
          } else if (column >= 256) fail('limit')
          keep = !targets || !!targets[column]?.length
          continue
        }
        if (closed) fail('format')
      }
      if (length >= 32000) fail('limit')
      if (keep) units[length] = c
      length++
    }
    return false
  }

  function result(stopped) {
    if (!stopped) {
      if (quoted) fail('format')
      feed('\n')
      if (!header) fail('header')
    }
    return { name, header, delimiter, rowCount, complete: !stopped }
  }
  return { feed, result }
}

export function parseTable(name, text, delimiter = 'auto') {
  const rows = []
  const parser = csvScanner(name, delimiter, undefined, row => rows.push(row), Infinity)
  parser.feed(text)
  const info = parser.result(false)
  return { name, header: info.header, rows, delimiter: info.delimiter }
}

export async function scanFile(file, {
  encoding = 'utf-8', delimiter = 'auto', columns, onRow, onProgress,
  maxRows = Infinity, chunkSize = 524288
} = {}) {
  const name = file.name
  if (!Number.isSafeInteger(chunkSize) || chunkSize < 1 ||
      (maxRows !== Infinity && (!Number.isSafeInteger(maxRows) || maxRows < 0)))
    throw new InputError('limit', name, 1)
  const parser = csvScanner(name, delimiter, columns, onRow, maxRows)
  let decoder
  try {
    // The scanner itself strips exactly one initial BOM.
    decoder = new TextDecoder(encoding, { fatal: true, ignoreBOM: true })
  } catch {
    throw new InputError('decode', name)
  }
  for (let start = 0; start < file.size; start += chunkSize) {
    const end = Math.min(file.size, start + chunkSize)
    let buffer, text
    try {
      buffer = await file.slice(start, end).arrayBuffer()
    } catch {
      throw new InputError('source', name)
    }
    if (buffer.byteLength !== end - start) throw new InputError('source', name)
    try {
      text = decoder.decode(buffer, { stream: end < file.size })
    } catch {
      throw new InputError('decode', name)
    }
    const stopped = parser.feed(text)
    onProgress?.(end)
    if (stopped) return parser.result(true)
  }
  return parser.result(false)
}
