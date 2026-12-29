import * as T from 'three'
import {fx} from 'forma'
import {element as $} from './dom'
const canvas=$('canvas'),scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,50)
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
new ResizeObserver(()=>{
  const w=canvas.clientWidth,h=canvas.clientHeight
  camera.aspect=w/h
  camera.position.z=Math.max(5.35,4.6/camera.aspect)
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(2,devicePixelRatio))
  renderer.setSize(w,h,false)
}).observe(canvas)
const magnet=new T.Vector3()
const effect=await fx.compose(fx.ferrofluid({magnet,radius:1})).mount(scene)
let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
const direction=new T.Vector3()
function move(e:PointerEvent){
  const rect=canvas.getBoundingClientRect()
  const unit=Math.min(rect.width,rect.height)*.32
  const x=(e.clientX-rect.left-rect.width/2)/unit,y=(rect.top+rect.height/2-e.clientY)/unit
  direction.set(x,y,Math.sqrt(Math.max(.04,1-x*x-y*y))).normalize()
  pull(e.buttons?1.25:.67)
}
function pull(scale:number){
  magnet.copy(direction).multiplyScalar(Math.min(1,+$<HTMLInputElement>('#strength').value*scale))
}
$('#strength').oninput=()=>{
  direction.set(.88,.3,.37).normalize()
  pull(1)
}
canvas.onpointerdown=canvas.onpointermove=move
canvas.onpointerup=e=>e.pointerType==='touch'?release():move(e)
function release(){magnet.set(0,0,0)}
$('#strength').onblur=release
canvas.onpointerleave=canvas.onpointercancel=release
function label(){$('#play').textContent=playing?'Pause':'Play'}
label()
$('#play').onclick=()=>{playing=!playing;label()}
effect.update(2)
let last=0
function frame(now:number){
  if(playing)effect.update(Math.min(.06,(now-last)/1000))
  last=now
  renderer.render(scene,camera)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
$('pre').textContent=`import {fx} from 'forma'

const magnet = {x: 0, y: 0, z: 0}
const effect = await fx.compose(
  fx.ferrofluid({magnet, radius: 1})
).mount(scene)

// In your frame loop, use pointer coordinates in [-1, 1]
magnet.x = pointer.x
magnet.y = pointer.y
magnet.z = 0.5
effect.update(deltaSeconds)`
$('#source').onclick=()=>$('dialog').showModal()
$('#close').onclick=()=>$('dialog').close()
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('pre').textContent!)}
  catch{window.getSelection()?.selectAllChildren($('pre'));return}
  $('#copy').textContent='Copied'
}
