import ts from 'typescript'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const read = path => readFileSync(path,'utf8')
const {name,version} = JSON.parse(read('dist-three/package.json'))
const dir = resolve('release', name+'-'+version)
mkdirSync(dir,{recursive:true})
const archive = execFileSync('npm',['pack','./dist-three','--silent','--pack-destination',dir],{encoding:'utf8'}).trim()
const runtime = read('dist/forma-runtime.txt')
const player = ts.transpileModule(read('src/forma-player.ts'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText.replace('export async function','async function')
const html = `<!doctype html>
<html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Forma · Solar</title>
<style>
body { margin:0; background:#080608 }
canvas { display:block; width:100vw; height:100svh; touch-action:none }
button { position:fixed; right:24px; bottom:24px; color:white; background:#ffffff10; border:1px solid #ffffff40; padding:10px 18px; border-radius:24px; cursor:pointer }
</style>
<canvas aria-label="Solar plasma reacts to your pointer"></canvas><button disabled>Loading…</button>
<script>
// Edit this recipe, save and refresh. Try returning fx.compose(fx.ferrofluid({magnet})).
function recipe(magnet) {
  const {fx} = FormaRuntime
  const radius = 1.18
  return fx.compose(
    fx.star({radius, spin:0.12}),
    fx.plasma({radius, magnet, spin:0})
  )
}
window.addEventListener('load', async () => {
  const button = document.querySelector('button')
  try {
    const view = await player(FormaRuntime, document.querySelector('canvas'), recipe)
    const label = () => button.textContent = view.playing ? 'Pause' : 'Play'
    button.onclick = () => { view.toggle(); label() }
    button.disabled = false
    label()
  } catch (error) {
    button.textContent = 'Check WebGL 2 and the browser console'
    throw error
  }
})
</script>
<!-- Offline player and third-party notices -->
<script>${(player+'\n;'+runtime).replace(/<\/script/gi,'<\\/script')}</script></html>`
const file = resolve(dir,'Start.html')
writeFileSync(file,html)
for(const doc of ['README.md','AGENTS.md','LICENSE'])copyFileSync('dist-three/'+doc,resolve(dir,doc))
const browser=await chromium.launch({channel:'chrome'})
try {
  const page=await browser.newPage({offline:true,reducedMotion:'no-preference'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto(pathToFileURL(file).href)
  await page.getByText('Pause',{exact:true}).click({timeout:8000})
  await page.getByText('Play',{exact:true}).click({timeout:3000})
  await page.mouse.move(550,300)
  const a=await page.screenshot()
  await page.waitForTimeout(400)
  if(a.equals(await page.screenshot()))throw Error('Starter did not animate')
  if(errors.length)throw Error(errors.join('\n'))
} finally {await browser.close()}
execFileSync('zip',['-q','-FS','../'+name+'-'+version+'.zip','Start.html','README.md','AGENTS.md','LICENSE',archive],{cwd:dir})
console.log('Verified offline starter and packaged',dir)
