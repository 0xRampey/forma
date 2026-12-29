import * as T from 'three/webgpu'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {grow} from './recipe.ts'
import code from './recipe.ts?javascript'
import {backdrop} from './layers.ts'

import {element as find} from '../src/dom'
async function start(){
  const canvas=find('canvas'),scene=new T.Scene()
  const renderer=new T.WebGPURenderer({canvas,antialias:false})
  await renderer.init()
  const camera=new T.PerspectiveCamera(39,1.5,.02,20)
  camera.position.set(0,.24,3.65)
  const controls=new OrbitControls(camera,canvas)
  controls.enablePan=false
  controls.minDistance=1.05
  controls.maxDistance=5
  const sky=await backdrop()
  const texture=new T.CanvasTexture(sky.canvas)
  texture.colorSpace=T.SRGBColorSpace
  scene.background=texture
  scene.backgroundIntensity=.19
  scene.add(new T.HemisphereLight(0xa5ccff,0x421567,.66))
  for(const [color,power,x,y,z] of [[0xa1ffff,4,2,3,1],[0xee56ff,8,-1,1,-2],[0x339dff,4,1,-1,-1]]){
    const l=new T.DirectionalLight(color,power)
    l.position.set(x,y,z)
    scene.add(l)
  }
  let fx=await grow(scene,renderer,camera)
  const colony=()=>fx.fields.get('colony').object
  const gpu='isWebGPUBackend' in renderer.backend && renderer.backend.isWebGPUBackend
  const queue=gpu?(renderer.backend as typeof renderer.backend & {device:GPUDevice}).device.queue:null
  find('#status').textContent='48³ cells · Three.js Marching Cubes · Flair · '+(gpu?'WebGPU VFX':'WebGL fallback, particles unavailable')
  find<HTMLButtonElement>('#particles').disabled=!gpu
  const enabled=(id:string)=>find('#'+id).ariaPressed==='true'
  function sync(){
    if(gpu)fx.fields.get('fireflies').object.visible=enabled('particles')
    scene.background=enabled('sky')?texture:null
  }
  for(const b of document.querySelectorAll<HTMLButtonElement>('#controls button'))b.onclick=()=>{
    b.ariaPressed=String(!enabled(b.id));sync()
  }
  let skyTime=-1,paused=false,time=0,last=0
  find('#play').onclick=()=>{
    paused=!paused
    find('#play').textContent=paused?'Resume':'Pause'
  }
  find('#reset').onclick=async()=>{
    const next=await grow(scene,renderer,camera)
    fx.dispose()
    fx=next
    time=0
    sync()
  }
  const ray=new T.Raycaster()
  canvas.ondblclick=e=>{
    const r=canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),camera)
    const hit=ray.intersectObject(colony())[0]
    if(!hit?.face)return
    const p=colony().worldToLocal(hit.point).addScaledVector(hit.face.normal,.08)
    fx.fields.get('colony').seed(p.x,p.y,p.z,.19)
    fx.update(0)
  }
  find('pre').textContent=code
  find('#copy').onclick=async()=>{await navigator.clipboard.writeText(code);find('#copy').textContent='Copied'}
  function frame(now:number){
    const dt=last?Math.min(.05,(now-last)/1000):0
    last=now
    if(!paused){
      time+=dt
      fx.update(dt)
      if(enabled('spin'))colony().rotation.y+=dt*.37
    }
    if(enabled('sky')&&(time-skyTime>.1||time<skyTime)){
      sky.render(time)
      texture.needsUpdate=true
      skyTime=time
    }
    controls.update()
    renderer.render(scene,camera)
    if(queue)queue.onSubmittedWorkDone().then(()=>requestAnimationFrame(frame))
    else requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
start().catch(e=>{find('#status').textContent=e.message;console.error(e)})
