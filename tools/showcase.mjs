import { chromium } from 'playwright'
import { resolve } from 'node:path'

// Capture the README triptych from the same Three.js build as the examples.
const browser = await chromium.launch({channel:'chrome'})
try {
  const page = await browser.newPage({viewport:{width:1620,height:480}})
  await page.route('http://forma.test/**', route => {
    const path = new URL(route.request().url()).pathname.slice(1)
    if (!path) return route.fulfill({contentType:'text/html',body:`
      <style>body{display:grid;grid-template-columns:repeat(3,1fr);margin:0;gap:6px}
      canvas,img{width:536px;height:480px;object-fit:cover}</style>
      <script type="importmap">{"imports":{"three":"/three.module.js","forma":"/three.js"}}</script>
      <img src="ferro.jpg"><canvas></canvas><img src="prism.jpg">`})
    const base=path.endsWith('.jpg')?'public/forma':path.startsWith('three.')&&path!=='three.js'?'node_modules/three/build':'dist-three'
    return route.fulfill({path:resolve(base,path)})
  })
  await page.goto('http://forma.test/')
  await page.evaluate(async()=>{
    const {fx}=await import('forma')
    const {Scene,PerspectiveCamera,WebGLRenderer}=await import('three')
    const scene=new Scene(),camera=new PerspectiveCamera(38,536/480,.1,50)
    camera.position.z=4.7
    const renderer=new WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true})
    renderer.setSize(536,480)
    const sun=await fx.compose(fx.star({radius:1,spin:.12}),fx.plasma({radius:1})).mount(scene)
    sun.update(1.2)
    renderer.render(scene,camera)
  })
  await page.screenshot({path:'docs/showcase.jpg',quality:94})
} finally { await browser.close() }
