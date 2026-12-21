import { lstat, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('../',import.meta.url))
const read = async path => (await readFile(join(root,path),'utf8')).replaceAll('\r\n','\n')
// Preserve the license notice even for the single-file download.
const license = (await read('LICENSE')).trim()
if (!license.startsWith('MIT License\n') || license.includes('--') || license.includes('<'))
  throw Error('Invalid license notice')
// A developer may have put a private test table alongside the sample data.
// Embed only the explicitly listed, regular files that form the public demo.
const {samples} = JSON.parse(await read('package.json'))
if (!Array.isArray(samples) || samples.length<2 || new Set(samples).size!==samples.length ||
    !(await lstat(join(root,'examples'))).isDirectory()) throw Error('Invalid example manifest')
const example = await Promise.all(samples.map(async name => {
  if (typeof name!=='string' || !/^[\w -]+\.csv$/.test(name) ||
      !(await lstat(join(root,'examples',name))).isFile()) throw Error('Invalid example file')
  return [name, await read('examples/'+name)]
}))

// The standalone build accepts only the project's flat, named ESM declarations.
// Imported symbols use the same names in the concatenated worker scope.
const worker = (await Promise.all(['history','parse','storage','workspace','export','worker']
  .map(name => read('src/'+name+'.js')))).join('\n')
  .replace(/^import [^\n]+$/gm,'').replace(/^export /gm,'')
const inline = obj => JSON.stringify(obj).replaceAll('<','\\u003c')
const js = '"use strict";\nconst workerSource=' + inline(worker) +
  ';\nconst sample=' + inline(example) + ';\n' +
  (await Promise.all(['labels','app','import'].map(n => read('src/'+n+'.js')))).join('\n') +
  '\nstart()\n'
const css = await read('src/app.css')
if (/<\/script/i.test(js) || /<\/style/i.test(css)) throw Error('Unsafe inline content')
const hash = s => "'sha256-" + createHash('sha256').update(s).digest('base64') + "'"
const csp = "default-src 'none'; base-uri 'none'; form-action 'none'; connect-src 'none'; " +
  "img-src data:; worker-src blob:; script-src " + hash(js) + "; style-src " + hash(css)
const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>RowGlimpse · CSV history</title>
<style>${css}</style></head>
<body>
<noscript>Enable JavaScript to view your local snapshots. 请启用 JavaScript。</noscript>
<header></header><main></main>
<dialog aria-labelledby="modalTitle"></dialog>
<div id="notice" role="status" aria-live="polite"></div>
<script>${js}</script>
</body></html>
<!--
${license}
-->
`
const bytes = Buffer.byteLength(html)
if (bytes > 250 * 1024) throw Error('Over size budget')
await mkdir(join(root,'dist'),{recursive:true})
await writeFile(join(root,'dist/RowGlimpse.html'),html)
console.log('RowGlimpse.html', bytes, 'bytes')
