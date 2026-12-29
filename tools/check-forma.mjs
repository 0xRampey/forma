import {chromium} from 'playwright'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
const directory=await mkdtemp(join(tmpdir(),'forma-'))
try{
  const errors=[]
  const page=await browser.newPage({viewport:{width:1120,height:760},reducedMotion:'reduce'})
  const offline=await browser.newPage({viewport:{width:500,height:500},reducedMotion:'reduce'})
  await offline.context().setOffline(true)
  for(const p of [page,offline]){
    p.setDefaultTimeout(6000)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  }
  await page.goto(process.argv[2]??'http://127.0.0.1:5189/forma.html')
  await page.click('[data-mode=widget]')
  await page.waitForSelector('#recipe b')
  const seen=new Set()
  for(const key of [null,'glass','sun','glass','magnetic','glass','sun','glass']){
    if(key)await page.click('#'+key)
    const recipe=await page.locator('#recipe').textContent()
    seen.add(recipe)
    const [file]=await Promise.all([page.waitForEvent('download'),page.click('#save')])
    const path=join(directory,seen.size+'.html')
    await file.saveAs(path)
    await offline.goto(pathToFileURL(path).href)
    await offline.waitForFunction(()=>document.querySelector('canvas').onpointermove!==null)
    assert.ok(await offline.evaluate(code=>document.scripts[0].textContent.includes(code),recipe))
    const image=await offline.locator('canvas').screenshot()
    assert.ok(image.length>16000,'Expected rendered artwork')
    assert.deepEqual(errors,[])
  }
  assert.equal(seen.size,8)
  for(const button of await page.locator('.gallery button').all())await button.click()
  await page.click('#pause')
  await page.waitForFunction(()=>document.querySelector('#fps').textContent.includes('FPS'))
  await page.click('#setup')
  assert.ok((await page.locator('dialog pre').textContent()).includes('fx.through'))
  assert.deepEqual(errors,[])
  console.log('All eight offline recipes rendered. Gallery, playback and integration dialog passed.')
}finally{
  await browser.close()
  await rm(directory,{recursive:true,force:true})
}
