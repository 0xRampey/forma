import {chromium} from 'playwright'
import {createServer} from 'vite'
import {execFileSync} from 'node:child_process'
import {mkdirSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'

// Capture native scene samples, independently of the display refresh rate.
// Run node tools/animate-readme.mjs after encoding the source videos.
const names=['sun','metal','black-hole','jupiter']

const out='docs/motion'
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
      const {mountStudy}=await import('/src/study-scene.ts')
      const scene=await mountStudy(canvas,name)
      scene.resize(768,512)
      window.frame=i=>{
        scene.draw(1.2+i/120)
        return canvas.toDataURL('image/jpeg',.985).split(',')[1]
      }
    },name)
    for(let i=0;i<480;i++){
      const data=Buffer.from(await page.evaluate(i=>window.frame(i),i),'base64')
      if(errors.length)throw Error(errors.join('\n'))
      writeFileSync(join(dir,i+'.jpg'),data)
    }
    execFileSync('ffmpeg',['-loglevel','error','-y','-framerate','120','-i',join(dir,'%d.jpg'),
      '-c:v','libx264','-preset','medium','-crf','20','-maxrate','3400k','-bufsize','4300k','-pix_fmt','yuv420p','-movflags','+faststart',out+'/'+name+'.mp4'])
    console.log(name)
  }
}finally{
  await browser?.close()
  await server.close()
  rmSync(dir,{recursive:true,force:true})
}
