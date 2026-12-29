import { execFileSync } from 'node:child_process'
import { readFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const url = process.argv[2] || 'http://127.0.0.1:4196/'
const dir = process.argv[3] || 'reports'
mkdirSync(dir, { recursive: true })
for (const device of ['mobile', 'desktop']) {
  const base = resolve(dir, device)
  const command = resolve('node_modules/lighthouse/cli/index.js')
  execFileSync(
    process.execPath,
    [
      command,
      url,
      '--chrome-flags=--headless=new --no-first-run --disable-extensions',
      '--only-categories=performance,accessibility,best-practices,seo',
      '--output=html',
      '--output=json',
      '--output-path=' + base,
      '--quiet',
      ...(device === 'desktop' ? ['--preset=desktop'] : []),
    ],
    { stdio: 'inherit' },
  )
  const { categories, audits, runWarnings } = JSON.parse(readFileSync(base + '.report.json', 'utf8'))
  const scores = Object.fromEntries(
    Object.entries(categories).map(([name, group]) => [name, Math.round(group.score * 100)]),
  )
  console.log(device, scores)
  for (const key of [
    'first-contentful-paint',
    'largest-contentful-paint',
    'total-blocking-time',
    'cumulative-layout-shift',
    'speed-index',
    'total-byte-weight',
  ]) {
    console.log(key, audits[key].displayValue)
  }
  for (const warning of runWarnings) console.warn(warning)
}
