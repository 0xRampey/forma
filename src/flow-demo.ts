const tide=location.pathname.endsWith('/tide.html')
const {currents,drive}=tide?await import('./tide-recipe.ts'):await import('./flow-recipe.ts')
const {default:code}=tide?await import('./tide-recipe.ts?javascript'):await import('./flow-recipe.ts?javascript')
import * as T from 'three'

import {element as find} from './dom'
const canvas=find('canvas')
const renderer=new T.WebGLRenderer({canvas})
renderer.setClearColor(tide?0x020b1c:0x03040a)
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1.5,1.5,1,-1,.1,10)
camera.position.z=2
let instance=await currents(scene,renderer)
const wind=()=>instance.fields.get('wind') as import('./flow-recipe').Wind
let paused=false,last=0,t=0,acc=0
const enabled=(id:string)=>find('#'+id).ariaPressed==='true'
function visibility(){
  for(const layer of wind().object.children)layer.visible=enabled(layer.name)
}
for(const b of document.querySelectorAll<HTMLButtonElement>('#controls button'))b.onclick=()=>{
  b.ariaPressed=String(!enabled(b.id))
  visibility()
}
find('#play').onclick=()=>{
  paused=!paused
  find('#play').textContent=paused?'Play':'Pause'
}
find('#reset').onclick=async()=>{
  const next=await currents(scene,renderer)
  instance.dispose()
  instance=next
  t=acc=0
  visibility()
}
let prev:number[]|undefined
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId)
  prev=[e.clientX,e.clientY]
}
canvas.onpointermove=e=>{
  if(paused||!canvas.hasPointerCapture(e.pointerId)||!prev)return
  const {left,top,width,height}=canvas.getBoundingClientRect()
  const x=e.clientX,y=e.clientY
  const gain=150/Math.max(6,Math.hypot(x-prev[0],y-prev[1]))
  wind().splat((x-left)/width,1-(y-top)/height,(x-prev[0])*gain,(prev[1]-y)*gain)
  prev=[x,y]
}
find('pre').textContent=code+'\n// const instance = await currents(scene, renderer)\n// In your render loop, at 60 Hz\n// drive(instance.fields.get("wind"), seconds)\n// instance.update(1/60)'
find('#copy').onclick=async()=>{
  await navigator.clipboard.writeText(find('pre').textContent!)
  find('#copy').textContent='Copied'
}
function render(now:number){
  if(!paused){
    acc+=last?Math.min((now-last)/1000,1/15):1/60
    while(acc>=1/60){
      t+=1/60
      if(enabled('jets'))drive(wind(),t)
      instance.update(1/60)
      acc-=1/60
    }
  }
  last=now
  renderer.render(scene,camera)
  requestAnimationFrame(render)
}
requestAnimationFrame(render)
