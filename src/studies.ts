import {mountStudy} from './study-scene.ts'

import {defaults,isStudy,type Viewer} from './widgets'
import {element} from './dom'
export const settings=defaults()
type State={
  time:number;x:number;y:number;tx:number;ty:number;active:boolean;last:number
  loading?:boolean;scene?:Viewer
}
const pause=element('#motion, #pause')
let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
const visible=new Set<State>()
const states=new Map<string,State>()
export function refresh(name:string){
  states.get(name)?.scene?.configure?.()
  request()
}
let frame=0
function request(){
  if(!frame&&!document.hidden&&visible.size)frame=requestAnimationFrame(render)
}
function render(now:number){
  frame=0
  for(const study of visible){
    if(!study.scene)continue
    const dt=study.last?Math.min(.05,(now-study.last)/1000):0
    study.last=now
    if(playing)study.time+=dt
    const blend=playing?1-Math.exp(-12*dt):1
    study.x+=(study.tx-study.x)*blend
    study.y+=(study.ty-study.y)*blend
    study.scene.draw(study.time,study.x,study.y,study.active)
  }
  if(playing&&[...visible].some(s=>s.scene))request()
}
function label(){pause.textContent=playing?'Pause motion':'Resume motion'}
label()
pause.onclick=()=>{playing=!playing;label();request()}
document.addEventListener('visibilitychange',()=>{
  for(const study of visible)study.last=0
  request()
})
for(const canvas of document.querySelectorAll<HTMLCanvasElement>('canvas[data-study], figure canvas')){
  const name=canvas.dataset.study||canvas.id
  if(!isStudy(name))throw Error(name)
  const study:State={time:1.2,x:0,y:0,tx:0,ty:0,active:false,last:0}
  states.set(name,study)
  function resize(){
    if(!study.scene)return
    const w=Math.min(1600,Math.round(canvas.clientWidth*devicePixelRatio))
    if(w>0)study.scene.resize(w,Math.round(w*canvas.clientHeight/canvas.clientWidth))
    request()
  }
  new ResizeObserver(resize).observe(canvas)
  new IntersectionObserver(async ([entry])=>{
    study.last=0
    if(!entry.isIntersecting||canvas.hidden){visible.delete(study);return}
    visible.add(study)
    if(!study.loading){
      study.loading=true
      try{
        study.scene=await mountStudy(canvas,name,settings)
        resize()
        canvas.dataset.ready='true'
      }catch(error){
        canvas.setAttribute('data-failed','true')
        visible.delete(study)
        console.error(error)
      }
    }
    request()
  }).observe(canvas)
  canvas.onpointermove=canvas.onpointerdown=e=>{
    const r=canvas.getBoundingClientRect()
    study.tx=2*(e.clientX-r.left)/r.width-1
    study.ty=1-2*(e.clientY-r.top)/r.height
    study.active=true
    request()
  }
  canvas.onpointerleave=canvas.onpointercancel=()=>{
    study.tx=study.ty=0
    study.active=false
    request()
  }
  window.addEventListener('pagehide',e=>{if(!e.persisted)study.scene?.dispose()})
}
