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
  await page.goto(root+'films.html')
  const videos=await page.locator('video').all()
  assert.equal(videos.length,4)
  assert.equal(requests,0)
  for(const video of videos){
    await video.scrollIntoViewIfNeeded()
    await video.evaluate(v=>v.play())
    await page.waitForFunction(v=>v.currentTime>.1,await video.elementHandle(),{timeout:6000})
    await video.evaluate(v=>v.pause())
  }
  assert.deepEqual(errors,[])
  console.log('All films played on demand')
  for(const path of ['forma.html','components.html?recipe=solar','type.html','silk.html']){
    await page.goto(root+path)
    await page.waitForSelector('canvas',{timeout:8000})
    if(path==='forma.html'){
      await page.waitForSelector('#recipe b',{timeout:8000})
      await page.click('#setup')
      assert.match(await page.locator('dialog pre').innerText(),/from 'forma'/)
      await page.click('#close')
      await page.click('#sun')
    }
    await page.waitForTimeout(450)
    const shot=await page.locator('canvas').first().screenshot()
    assert.ok(shot.length>5000,path)
    assert.deepEqual(errors,[])
    console.log(path,shot.length)
  }
}finally{await browser.close();await server?.close()}
