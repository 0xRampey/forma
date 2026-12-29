import * as T from 'three'
import {fx,chrome,onyx} from 'forma'
import {silk} from '../examples/silk/index.js'
import {opal} from '../examples/opal/index.js'

import {element as $} from './dom'
const canvas=$('canvas'),scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,50)
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
const magnet=new T.Vector3(),target=new T.Vector3()
const finishes=[opal,chrome,onyx]
let effect:import('forma').Instance,mode=0,depth=.065,turn=0,tilt=.28,drag=false,last=0,t=1
let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  renderer.setPixelRatio(Math.min(2,devicePixelRatio,Math.sqrt(2200000/(w*h))))
  renderer.setSize(w,h,false)
  const portrait=w<=h
  camera.aspect=w/h
  camera.position.z=portrait?Math.max(16,6.2/camera.aspect):Math.max(6.95,9.4/camera.aspect)
  camera.setViewOffset(w,h,portrait?0:-.155*w,portrait?-.1*h:0,w,h)
  camera.updateProjectionMatrix()
}
resize()
new ResizeObserver(resize).observe(canvas)
async function mount(index:number){
  mode=index
  const composition=silk(finishes[mode](),magnet,()=>depth)
  const next=await fx.compose(composition({depth:1})).mount(scene)
  effect?.dispose()
  effect=next
  effect.update(t)
  document.querySelectorAll<HTMLButtonElement>('nav button').forEach((b,i)=>b.ariaPressed=String(i===mode))
}
await mount(0)
document.querySelectorAll<HTMLButtonElement>('nav button').forEach((b,i)=>b.onclick=()=>mount(i))
$('input').oninput=e=>{
  depth=Number((e.target as HTMLInputElement).value)
}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=true}
canvas.onpointercancel=canvas.onpointerup=()=>{drag=false;target.z=0}
canvas.onpointermove=e=>{
  const r=canvas.getBoundingClientRect()
  const unit=r.height/(2*camera.position.z*Math.tan(Math.PI/10))
  const portrait=r.width<=r.height
  target.set((e.clientX-r.left-r.width*(portrait ? .5 : .655))/unit,(r.top+r.height*(portrait ? .6 : .5)-e.clientY)/unit,.8)
  if(drag){turn+=e.movementX*.009;tilt+=e.movementY*.009}
}
canvas.onpointerleave=()=>target.z=0
function label(){$('#play').textContent=playing?'Pause':'Play'}
label()
$('#play').onclick=()=>{playing=!playing;label()}
function frame(now:number){
  const dt=playing?Math.min(.06,(now-last)/1000):0
  last=now;t+=dt
  magnet.lerp(target,1-Math.exp(-dt*9))
  effect.update(dt)
  effect.object.rotation.set(tilt+.12*Math.sin(t*.42),turn+t*.21,-.36)
  renderer.render(scene,camera)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
$('#code').onclick=()=>{
  const material=finishes[mode].materialName
  $('pre').textContent=`import {fx, chrome, onyx} from 'forma'
import {silk} from './examples/silk/index.js'
import {opal} from './examples/opal/index.js'

const magnet = {x: 0, y: 0, z: 0}
const knot = silk(${material}(), magnet)
const effect = await fx.compose(
  knot({depth: ${depth}})
).mount(scene)

// In your render loop
effect.update(deltaSeconds)`
  $('#copy').textContent='Copy code'
  $('dialog').showModal()
}
$('#close').onclick=()=>$('dialog').close()
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('pre').textContent!)}
  catch{window.getSelection()?.selectAllChildren($('pre'));return}
  $('#copy').textContent='Copied'
}
