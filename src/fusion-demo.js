import * as T from 'three'
import {fx,defineComposition} from 'vfx-sdk/three'
const $=s=>document.querySelector(s)
const canvas=$('canvas'),scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.1,50)
const renderer=new T.WebGLRenderer({canvas,antialias:true})
renderer.setClearColor(0x07070c)
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  camera.aspect=w/h
  camera.position.z=Math.max(7.15,5.6/camera.aspect)
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(1800000/(w*h))))
  renderer.setSize(w,h,false)
}
resize()
new ResizeObserver(resize).observe(canvas)
const magnet=new T.Vector3(.5,.21,0)
function recipe(mode){
  const magneticSun=defineComposition({
    name:'magnetic-sun',parameters:{radius:.63},
    build:({radius})=>fx.compose(
    fx.star({radius,spin:.12}),
    fx.plasma({radius,spin:0,magnet}),
    fx.plasma({radius,longitude:Math.PI,spin:0,height:.37})
    )
  })
  const sun=magneticSun()
  if(mode===1)return sun
  return fx.through(sun,source=>fx.compose(
    fx.lens({source,radius:1.21,bend:.17,dispersion:.06,
      surface:mode===0?fx.ferrofluid({magnet,speed:.48}):undefined})
  ))
}
let mode=0,effect=await recipe(mode).mount(scene,{renderer,camera})
const target=magnet.clone()
let active=false,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
function move(e){
  const rect=canvas.getBoundingClientRect()
  target.set(e.clientX-rect.left-rect.width/2,rect.top+rect.height/2-e.clientY,0)
  target.multiplyScalar(3/Math.min(rect.width,rect.height)).clampLength(0,e.buttons?1:.56)
  active=true
}
canvas.onpointermove=canvas.onpointerdown=canvas.onpointerup=move
canvas.onpointerleave=canvas.onpointercancel=()=>active=false
function label(){$('#play').textContent=playing?'Ⅱ   Pause':'▶   Play'}
label()
$('#play').onclick=()=>{playing=!playing;label()}
let last=0,time=2
effect.update(time)
$('#mode').onclick=async()=>{
  mode=(mode+1)%3
  const next=await recipe(mode).mount(scene,{renderer,camera})
  effect.dispose()
  effect=next
  effect.update(time)
  $('#mode').textContent=['Glass + Ferro ↻','Sun only ↻','Glass ↻'][mode]
}
function frame(now){
  const dt=playing?Math.min(.06,(now-last)/1000):0
  last=now
  time+=dt
  if(!active)target.set(.48*Math.cos(time*.44),.48*Math.sin(time*.44),0)
  magnet.lerp(target,1-Math.exp(-dt*9))
  effect.update(dt)
  renderer.render(scene,camera)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
$('pre').textContent="import {fx,defineComposition} from 'forma-vfx/three'\nconst magnet = {x:0.5, y:0.2, z:0}\n"+recipe.toString()+"\nconst effect = await recipe(0).mount(scene,{renderer,camera})\n// In your loop, change magnet.x and magnet.y\neffect.update(deltaSeconds)"
$('#source').onclick=()=>$('dialog').showModal()
$('#close').onclick=()=>$('dialog').close()
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('pre').textContent)}
  catch{window.getSelection().selectAllChildren($('pre'));return}
  $('#copy').textContent='Copied'
}
