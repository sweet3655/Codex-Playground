import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, copyFile, readFile, rmdir, unlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'

test('standalone builds ignore extra local examples and reject a path outside the example set', async () => {
  const tmp = resolve('.tmp')
  await mkdir(tmp,{recursive:true})
  const root = await mkdtemp(join(tmp,'distribution-'))
  const metadata = {samples:['first.csv','last.csv']}
  const files = ['LICENSE','scripts/build.mjs',
    ...['history.js','parse.js','storage.js','workspace.js','export.js','worker.js',
      'labels.js','app.js','import.js','app.css'].map(name=>'src/'+name)]
  const extra = 'examples/unlisted.csv'
  const out = 'dist/RowGlimpse.html'
  const dirs = ['examples','scripts','src','dist']
  const build = ()=>execFileSync(process.execPath,['scripts/build.mjs'],{cwd:root,stdio:'pipe'})
  try {
    for (const dir of dirs) await mkdir(join(root,dir))
    for (const file of files) await copyFile(file,join(root,file))
    await writeFile(join(root,'package.json'),JSON.stringify(metadata))
    for (const name of metadata.samples) await writeFile(join(root,'examples',name),'id,status\n1,open')
    build()
    const reference = await readFile(join(root,out))
    assert.ok(reference.subarray(0,1024).includes('<meta charset="utf-8">'))
    const license = (await readFile('LICENSE','utf8')).replaceAll('\r\n','\n').trim()
    assert.ok(reference.toString().includes('<!--\n'+license+'\n-->'))
    await writeFile(join(root,extra),'id,name\n1,synthetic-exclusion-canary')
    build()
    assert.deepEqual(await readFile(join(root,out)),reference)
    metadata.samples.push('../outside.csv')
    await writeFile(join(root,'package.json'),JSON.stringify(metadata))
    assert.throws(build,e=>e.stderr.toString().includes('Invalid example file'))
    await writeFile(join(root,'LICENSE'),'MIT License\n-->')
    assert.throws(build,e=>e.stderr.toString().includes('Invalid license notice'))
  } finally {
    // Only the files created in this fresh, uniquely named test directory.
    const generated = ['package.json','examples/first.csv','examples/last.csv',extra,out]
    for (const file of [...files,...generated]) await unlink(join(root,file)).catch(e=>{
      if(e.code!=='ENOENT') throw e
    })
    for (const dir of dirs) await rmdir(join(root,dir))
    await rmdir(root)
  }
})
