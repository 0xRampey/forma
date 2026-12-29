import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
import { tmpdir } from 'node:os'
const dir = await mkdtemp(path.join(tmpdir(), 'forma-orbits-'))
const wasm = path.join(dir, 'kernel.wasm')
execFileSync('rustc', [
  path.join(root, 'tools/orbit-benchmark/kernel.rs'),
  '--crate-type',
  'cdylib',
  '--target',
  'wasm32-unknown-unknown',
  '-O',
  '-o',
  wasm,
])
const source = await readFile(path.join(root, 'src/universe/orbits.ts'), 'utf8')
const step = source
  .slice(source.indexOf('export function step'), source.indexOf('\nexport function orbits'))
  .replace('export ', '')
  .replace('p:T.Vector3, v:T.Vector3, mu:number, dt:number', 'p, v, mu, dt')
const server = createServer(async (req, res) => {
  try {
    const files = {
      '/': 'tools/orbit-benchmark/page.html',
      '/browser.mjs': 'tools/orbit-benchmark/browser.mjs',
      '/three.js': 'node_modules/three/build/three.module.js',
      '/three.core.js': 'node_modules/three/build/three.core.js',
    }
    res.setHeader(
      'Content-Type',
      req.url.endsWith('.wasm') ? 'application/wasm' : req.url === '/' ? 'text/html' : 'text/javascript',
    )
    res.end(
      req.url === '/kernel.wasm'
        ? await readFile(wasm)
        : req.url === '/step.js'
          ? step + '\nexport {step}'
          : await readFile(path.join(root, files[req.url])),
    )
  } catch (e) {
    res.statusCode = 404
    res.end(String(e))
  }
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true })
  const page = await browser.newPage()
  page.on('console', (m) => console.error(m.text()))
  await page.goto(`http://127.0.0.1:${server.address().port}`)
  const result = await page.evaluate(async () => await window.benchmark())
  for (const row of result.results) {
    for (const [name, entry] of Object.entries(row.cpu))
      if (entry.differenceAfter120Steps.maxAbs > 1e-10) throw Error(name + ' CPU numerical validation failed')
    for (const name of ['webgl2', 'webgpu']) {
      const entry = row[name]
      if (
        entry.error ||
        entry.glError ||
        entry.errors?.length ||
        entry.differenceAfter120Steps?.maxAbs > 1e-3
      )
        throw Error(name + ' GPU validation failed: ' + JSON.stringify(entry))
    }
  }
  result.environment = {
    ...result.environment,
    platform: process.platform,
    arch: process.arch,
    rust: execFileSync('rustc', ['--version'], { encoding: 'utf8' }).trim(),
    chrome: browser.version(),
    sourceStep: step,
  }
  console.log(JSON.stringify(result, null, 2))
  await writeFile(
    path.join(root, 'tools/orbit-benchmark/results.json'),
    JSON.stringify(result, null, 2) + '\n',
  )
} finally {
  await browser?.close()
  server.close()
  await rm(dir, { recursive: true, force: true })
}
