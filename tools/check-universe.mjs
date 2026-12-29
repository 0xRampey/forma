import {chromium} from 'playwright'
import {preview} from 'vite'
import assert from 'node:assert/strict'
import {mkdtemp,rm,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {execFileSync} from 'node:child_process'

const server=process.argv[2]?null:await preview({base:'/forma/',preview:{host:'127.0.0.1',port:5365}})
const url=process.argv[2]||server.resolvedUrls.local[0]+'universe.html'
const browser=await chromium.launch({channel:'chrome'})
const scratch=await mkdtemp(join(tmpdir(),'forma-tour-'))
const scenes=['sun','gravity','metal','charge','flow']
try{
  const page=await browser.newPage({viewport:{width:1240,height:800},reducedMotion:'reduce'})
  const errors=[]
  page.setDefaultTimeout(15000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,256))})
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  await page.goto(url)
  const shot=()=>page.screenshot({clip:{x:500,y:100,width:650,height:510}})
  for(const key of scenes){
    await page.click('[data-key='+key+']')
    await page.waitForSelector('canvas[data-ready="'+key+'"]')
    await page.waitForTimeout(220)
    const before=await shot()
    assert.ok(before.length>9000,key+' blank')
    assert.ok(before.equals(await shot()),key+' did not respect reduced motion')
    await page.locator('#level').press('End')
    await page.mouse.move(755,270)
    await page.mouse.down()
    await page.mouse.move(963,455,{steps:12})
    await page.mouse.up()
    await page.click('#motion')
    await page.waitForTimeout(500)
    await page.click('#motion')
    assert.ok(!before.equals(await shot()),key+' failed to respond')
    assert.equal(await page.locator('#failure').isVisible(),false)
    await page.click('#look')
    const code=await page.locator('pre').textContent()
    assert.match(code,/fx\.compose\(/)
    assert.match(code,/export const plan/)
    const file=join(scratch,key+'.mjs')
    await writeFile(file,code)
    execFileSync(process.execPath,['--check',file])
    await page.keyboard.press('Escape')
    assert.deepEqual(errors,[])
    console.log(key,'rendered, paused, interacted and exported valid JS')
  }
  await page.setViewportSize({width:390,height:844})
  for(const key of scenes){
    await page.click('#next')
    await page.waitForSelector('canvas[data-ready="'+key+'"]')
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    assert.ok(await page.evaluate(()=>document.querySelector('nav').getBoundingClientRect().top>
      document.querySelector('#level').getBoundingClientRect().bottom))
    await page.click('#look')
    assert.ok(await page.evaluate(()=>document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth))
    await page.click('#close')
  }
  await page.goto(url+'#gravity')
  await page.reload()
  await page.waitForSelector('canvas[data-ready=gravity]')
  assert.deepEqual(errors,[])
  console.log('Mobile layout, chapter navigation and gravity deep link passed')
}finally{
  await rm(scratch,{recursive:true,force:true})
  await browser.close()
  await server?.close()
}
