import {chromium} from 'playwright'
import {preview} from 'vite'
import assert from 'node:assert/strict'
const server=process.argv[2]?null:await preview({base:'/forma/',preview:{host:'127.0.0.1',port:5304}})
const browser=await chromium.launch({channel:'chrome'})
try {
  const root=process.argv[2]||'http://127.0.0.1:'+server.httpServer.address().port+'/forma/'
  const page=await browser.newPage({viewport:{width:1260,height:840}})
  const errors=[]
  page.on('response',response=>{if(response.status()>=400)errors.push(response.url())})
  page.on('pageerror',e=>errors.push(e.message))
  let requests=0
  page.on('request',r=>{if(r.url().endsWith('.mp4'))requests++})
  await page.goto(root+'studies.html')
  assert.equal(await page.locator('video').count(),0)
  await page.click('#pause')
  for(const name of ['sun','metal','black-hole','jupiter']){
    const view=page.locator('#'+name)
    await view.scrollIntoViewIfNeeded()
    await page.waitForSelector('#'+name+'[data-ready]',{timeout:20000})
    const before=await view.screenshot()
    assert.ok(before.length>5000,name+' blank')
    await view.hover({position:{x:80,y:100}})
    await page.waitForTimeout(250)
    const after=await view.screenshot()
    assert.ok(!before.equals(after),name+' pointer response missing')
    console.log(name,after.length)
    await page.mouse.move(0,0)
  }
  await page.click('#pause')
  const sun=page.locator('#sun')
  const a=await sun.screenshot()
  await page.waitForTimeout(350)
  assert.ok(!a.equals(await sun.screenshot()),'Motion did not resume')
  assert.equal(requests,0)
  assert.deepEqual(errors,[])
  console.log('Four live canvases responded without video downloads')
  await page.goto(root)
  await page.waitForSelector('[data-mode=sun]')
  assert.equal(await page.locator('#catalog a').count(),23)
  for(const mode of ['sun','metal','black-hole','jupiter']){
    await page.click('[data-mode="'+mode+'"]')
    const canvas=await page.waitForSelector('[data-study="'+mode+'"][data-ready]')
    assert.equal(await page.locator('canvas:visible').count(),1)
    assert.ok((await canvas.screenshot()).length>5000,mode+' on homepage')
  }
  await page.click('[data-mode=widget]')
  await page.waitForSelector('#recipe b')
  await page.click('#sun')
  const recipe=await page.locator('#recipe').innerText()
  assert.match(recipe,/fx.star/)
  await page.click('[data-mode=metal]')
  await page.click('[data-mode=widget]')
  assert.equal(await page.locator('#recipe').innerText(),recipe)
  await page.click('#setup')
  assert.match(await page.locator('dialog pre').innerText(),/from 'forma'/)
  await page.click('#close')
  await page.setViewportSize({width:390,height:844})
  for(const mode of ['widget','sun']){
    await page.click('[data-mode="'+mode+'"]')
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  await page.locator('#filters button').getByText('Ice',{exact:true}).click()
  assert.equal(await page.locator('#catalog a:visible').count(),6)
  await page.locator('#filters button').getByText('All',{exact:true}).click()
  await page.evaluate(()=>Promise.all([...document.images].map(img=>{img.loading='eager';return img.decode()})))
  assert.equal(requests,0)
  assert.deepEqual(errors,[])
  console.log('Homepage, widget state, mobile, gallery filters and thumbnails passed')
  await page.setViewportSize({width:1260,height:840})
  for(const path of ['components.html?recipe=solar','components.html?recipe=lightning','components.html?recipe=frost','components.html?recipe=fire','type.html','silk.html','materials.html','prism.html']){
    await page.goto(root+path)
    await page.waitForSelector('canvas',{timeout:8000})
    if(path.startsWith('components'))await page.waitForFunction(()=>document.querySelector('#time').textContent!=='')
    await page.waitForTimeout(450)
    const shot=await page.locator('canvas').first().screenshot()
    assert.ok(shot.length>5000,path)
    assert.deepEqual(errors,[])
    console.log(path,shot.length)
  }
}finally{await browser.close();await server?.close()}
