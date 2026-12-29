// Capture each actual component stage at a consistent aspect ratio for the index.
import {chromium} from 'playwright'
import {preview} from 'vite'
import {mkdirSync,writeFileSync} from 'node:fs'
const server=await preview({preview:{host:'127.0.0.1',port:5308}})
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1080,height:560}})
  await page.goto(server.resolvedUrls.local[0]+'components.html?recipe=solar')
  await page.waitForSelector('#titles button')
  await page.addStyleTag({content:'header,aside,footer{display:none!important}main,section,canvas{width:540px!important;height:348px!important;display:block!important}'})
  mkdirSync('public/catalog',{recursive:true})
  for(const key of await page.locator('#titles button').evaluateAll(el=>el.map(e=>e.value))){
    if(process.argv.length>2&&!process.argv.slice(2).includes(key))continue
    await page.evaluate(key=>document.querySelector('#titles button[value="'+key+'"]').click(),key)
    await page.waitForTimeout(950)
    await page.waitForFunction(()=>document.querySelector('#time').textContent!=='')
    const image=await page.locator('canvas').screenshot({type:'jpeg',quality:86})
    const error=await page.locator('#error').textContent()
    if(error||image.length<3500)throw Error(key+' '+(error||'Blank preview'))
    writeFileSync('public/catalog/'+key+'.jpg',image)
    console.log(key,image.length)
  }
} finally {await browser.close();await server.close()}
