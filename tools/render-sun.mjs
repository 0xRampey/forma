import { chromium } from 'playwright'
import { resolve,join } from 'node:path'
import { mkdirSync,mkdtempSync,writeFileSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { execFileSync } from 'node:child_process'

// npm run build:three first. Requires Chrome and ffmpeg.
mkdirSync('release',{recursive:true})
const dir=mkdtempSync(join(tmpdir(),'forma-film-'))
const browser=await chromium.launch({channel:'chrome'})
try {
  const page=await browser.newPage()
  const errors=[]
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('http://forma.test/**',r=>{
    const path=new URL(r.request().url()).pathname
    if(path==='/')return r.fulfill({contentType:'text/html',body:
      '<script type="importmap">{"imports":{"three":"/three.module.js","forma":"/three.js"}}</script>'})
    return r.fulfill({path:resolve(path.startsWith('/three.')&&path!=='/three.js'?'node_modules/three/build':'dist-three',path.slice(1)),contentType:'text/javascript'})
  })
  await page.goto('http://forma.test/')
  await page.evaluate(async()=>{
    const {fx}=await import('forma')
    const T=await import('three')
    const scene=new T.Scene(), camera=new T.PerspectiveCamera(38,2,.1,50)
    camera.position.z=4.15
    const renderer=new T.WebGLRenderer({antialias:true})
    renderer.setSize(1600,800)
    const sun=await fx.compose(fx.star({radius:1,spin:0.12}),fx.plasma({radius:1})).mount(scene)
    sun.update(1.2)
    window.draw=()=>{
      sun.update(1/120)
      renderer.render(scene,camera)
      return renderer.domElement.toDataURL('image/jpeg',.99).split(',')[1]
    }
  })
  for(let i=0;i<480;i++){
    const data=await page.evaluate(()=>window.draw())
    if(errors.length)throw Error(errors.join('\n'))
    writeFileSync(join(dir,i+'.jpg'),Buffer.from(data,'base64'))
    if(i%120===0)console.log('Rendering frame',i)
  }
  const ff=(...args)=>execFileSync('ffmpeg',['-loglevel','error','-y','-framerate','120','-i',join(dir,'%d.jpg'),...args])
  ff('-c:v','libx264','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart','release/solar-120.mp4')
} finally {
  await browser.close()
  rmSync(dir,{recursive:true,force:true})
}
