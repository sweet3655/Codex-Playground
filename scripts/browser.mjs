import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const local = createRequire(import.meta.url)
let playwright
try { playwright = local('playwright') }
catch { playwright = local(resolve(process.execPath,'../../node_modules/playwright')) }

export async function launch(channel) {
  if (channel==='firefox' || channel==='webkit') return playwright[channel].launch({headless:true})
  return playwright.chromium.launch({channel:channel || undefined,headless:true,
    args:['--disable-background-networking','--disable-sync']})
}
export const url = pathToFileURL(resolve(process.env.APP_PATH || 'dist/RowGlimpse.html')).href
