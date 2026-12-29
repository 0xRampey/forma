import {chromium} from 'playwright'
import {createServer} from 'vite'
import {execFileSync} from 'node:child_process'
import {readFileSync,mkdirSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'

// Capture native scene samples, independently of the display refresh rate.
// node tools/showcase.mjs --stills for just the README and poster images.
const names=['sun','metal','black-hole','jupiter']
const stills=process.argv.includes('--stills')
const out='public/films'
mkdirSync(out,{recursive:true})
const dir=mkdtempSync(join(tmpdir(),'forma-shots-'))
const server=await createServer({root:process.cwd(),logLevel:'error',server:{host:'127.0.0.1',hmr:false},
  plugins:[{name:'render-page',configureServer(s){
    s.middlewares.use('/render.html',(_,res)=>{
      res.setHeader('Content-Type','text/html')
      res.end('<!doctype html><link rel="icon" href="data:,"><style>body{background:black;margin:0;display:grid;grid-template-columns:repeat(2,1fr)}img{width:100%}</style>')
    })
  }}]})
let browser
try{
  await server.listen()
  browser=await chromium.launch({channel:'chrome'})
  const page=await browser.newPage({viewport:{width:1536,height:1024}})
  const errors=[]
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('pageerror',e=>errors.push(e.message))
  const url=server.resolvedUrls.local[0]+'render.html'
  for(const name of names){
    await page.goto(url)
    await page.evaluate(async name=>{
      const canvas=document.createElement('canvas')
      canvas.width=768;canvas.height=512
      let draw
      if(name==='black-hole'){
        const {Engine,Scene,Color4,ArcRotateCamera,Vector3}=await import('/node_modules/@babylonjs/core/index.js')
        const {presets}=await import('/src/vfx-presets.ts')
        const engine=new Engine(canvas,true,{alpha:false,stencil:true})
        engine.setSize(768,512)
        const scene=new Scene(engine)
        scene.clearColor=new Color4(0,0,0,1)
        scene.imageProcessingConfiguration.isEnabled=false
        new ArcRotateCamera('film',-Math.PI/2,1.34,6,Vector3.Zero(),scene)
        const hole=presets['Black hole'].mount(scene,{autoPlay:false})
        draw=t=>{engine.beginFrame();hole.sample(t);scene.render();engine.endFrame()}
        draw(0)
        await scene.whenReadyAsync()
      }else{
        const {fx}=await import('/src/three-vfx/three.js')
        const T=await import('/node_modules/three/build/three.module.js')
        const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1.5,.1,50)
        camera.position.z=name==='metal'?5.4:4.25
        const renderer=new T.WebGLRenderer({canvas,antialias:true})
        const magnet=new T.Vector3()
        const clouds=fx.field.turbulence()
        const lat=fx.field.latitude().add(clouds.mul(.065))
        const field=lat.bands(21).add(lat.bands(53).mul(.51)).add(clouds.mul(.54))
        const plan=name==='sun'?fx.compose(fx.star({radius:1,spin:.12}),fx.plasma({radius:1,latitude:.35,longitude:-.14,height:.47}),fx.plasma({radius:1,longitude:2.93,latitude:-.29,height:.27,twist:.7})):
          name==='jupiter'?fx.compose(fx.planet({radius:1,field,storm:true,tilt:.09})):fx.compose(fx.ferrofluid({radius:1,magnet,speed:.82}))
        const instance=await plan.mount(scene)
        let previous=0
        draw=t=>{
          magnet.set(.55*Math.cos(t*1.45),.44*Math.sin(t*1.45),.24)
          instance.update(t-previous)
          previous=t
          renderer.render(scene,camera)
        }
      }
      window.frame=i=>{
        draw(1.2+i/120)
        return canvas.toDataURL('image/jpeg',.985).split(',')[1]
      }
    },name)
    for(let i=0;i<(stills?1:480);i++){
      const data=Buffer.from(await page.evaluate(i=>window.frame(i),i),'base64')
      if(errors.length)throw Error(errors.join('\n'))
      if(!i)writeFileSync(out+'/'+name+'.jpg',data)
      if(!stills)writeFileSync(join(dir,i+'.jpg'),data)
    }
    if(!stills)execFileSync('ffmpeg',['-loglevel','error','-y','-framerate','120','-i',join(dir,'%d.jpg'),
      '-c:v','libx264','-preset','medium','-crf','20','-maxrate','3400k','-bufsize','4300k','-pix_fmt','yuv420p','-movflags','+faststart',out+'/'+name+'.mp4'])
    console.log(name)
  }
  await page.goto(url)
  await page.evaluate(async images=>{
    for(const image of images){
      const img=new Image()
      img.src='data:image/jpeg;base64,'+image
      await img.decode()
      document.body.append(img)
    }
  },names.map(name=>readFileSync(out+'/'+name+'.jpg','base64')))
  await page.screenshot({path:'docs/showcase.jpg',quality:94})
}finally{
  await browser?.close()
  await server.close()
  rmSync(dir,{recursive:true,force:true})
}
