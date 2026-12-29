import * as T from 'three'
import {iris} from '../examples/iris/index.js'
import recipe from '../examples/iris/index.js?raw'
import silk from '../examples/silk/index.js?raw'
const source=recipe.replace("import {pleats} from '../silk/index.js'",silk.slice(silk.indexOf('export const pleats'),silk.indexOf('// The caller')))+`
// In a Three.js scene
// const flower = await iris(scene)
// Each frame, pass elapsed seconds since the last frame and a bloom value from 0 to 1.
// flower.update(deltaSeconds, 0.8)
// On teardown, call flower.dispose()
`
import {element as $} from './dom'
const canvas=$('canvas'),scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,50)
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight,portrait=w<=h
  renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(2000000/(w*h))))
  renderer.setSize(w,h,false)
  camera.aspect=w/h
  camera.position.z=portrait?Math.max(10.6,5.95/camera.aspect):Math.max(7.35,8.6/camera.aspect)
  camera.setViewOffset(w,h,portrait?0:-.127*w,portrait?-.10*h:0,w,h)
  camera.updateProjectionMatrix()
}
resize()
new ResizeObserver(resize).observe(canvas)
const flower=await iris(scene)
const target=new T.Vector2(),tilt=target.clone()
let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
let automatic=playing,held=false,last=0,time=0,open=.82
flower.update(1,open)
function labels(){
  $('#play').textContent=playing?'Pause':'Play'
  $('#auto').textContent=automatic?'Auto on':'Auto off'
}
labels()
$('#play').onclick=()=>{playing=!playing;labels()}
$('#auto').onclick=()=>{automatic=!automatic;labels()}
$('input').oninput=()=>{automatic=false;labels()}
function steer(e:PointerEvent){
  const r=canvas.getBoundingClientRect(),portrait=r.width<=r.height
  target.set((e.clientX-r.left)/r.width-(portrait ? .5 : .627),(e.clientY-r.top)/r.height-(portrait ? .6 : .5)).multiplyScalar(2.2).clampLength(0,1)
}
canvas.onpointermove=steer
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);held=true;steer(e)}
canvas.onpointerup=canvas.onpointercancel=()=>held=false
canvas.onpointerleave=()=>target.set(0,0)
function frame(now:number){
  const delta=Math.min(.06,Math.max(0,(now-last)/1000))
  last=now
  const dt=playing?delta:0
  time+=dt
  const bloom=automatic ? .55+.43*Math.cos(time*.88):Number($('input').value)
  if(automatic)$('input').valueAsNumber=bloom
  open+=((held?1:bloom)-open)*(1-Math.exp(-delta*6))
  tilt.lerp(target,1-Math.exp(-delta*5))
  flower.object.rotation.set(.22+.21*Math.sin(time*.51)+tilt.y*.76,-.15+.15*Math.sin(time*.37)+tilt.x*.87,.06)
  flower.update(dt,open)
  renderer.render(scene,camera)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
$('#code').onclick=()=>{
  $('pre').textContent=source
  $('#copy').textContent='Copy recipe'
  $('dialog').showModal()
}
$('#close').onclick=()=>$('dialog').close()
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(source);$('#copy').textContent='Copied'}
  catch{window.getSelection()?.selectAllChildren($('pre'))}
}
