import * as T from 'three'
import {phenomena,phenomenon} from 'forma/phenomena'
import {bulbDistance} from './three-vfx/mandelbulb.ts'

import {element as $} from './dom'
const canvas=$('canvas')
const renderer=new T.WebGLRenderer({canvas,alpha:true})
const scene=new T.Scene(),camera=new T.PerspectiveCamera(44,1,.0001,12)
const params=phenomena.mandelbulb.controls
const opts=Object.fromEntries(Object.entries(params).map(([k,v])=>[k,v.value]))
const query=new URLSearchParams(location.search)
const clamp=T.MathUtils.clamp
for(const [key,p] of Object.entries(params)){
  const value=Number(query.get(key))
  if(query.has(key)&&Number.isFinite(value))opts[key]=clamp(value,p.min,p.max)
}
const model=await phenomenon('mandelbulb',opts).mount(scene)
const target=new T.Vector3()
let yaw:number,pitch:number,radius:number,dirty=true,active=0,last=0,flight:number|null=null,settled=false
const views=[[.33,.21,3.65],[1.08,.43,1.98],[.02,.025,1.88],[1.73,.21,1.08]]
const distance=(p:T.Vector3)=>bulbDistance(p.x,p.y,p.z,opts.power)
function direction(a:number,b:number){
  return new T.Vector3(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b))
}
function place(i:number){
  stop()
  $<HTMLSelectElement>('#place').selectedIndex=i
  target.set(0,0,0)
  ;[yaw,pitch,radius]=views[i]
  dirty=true
}
function stop(){flight=null;$('#tour').textContent='Start flight'}
function move(){stop();dirty=true;active=performance.now()+130}
place(0)
if(query.has('view')){
  const v=query.get('view')!.split(',').map(Number)
  if(v.length===6&&v.every(Number.isFinite)&&v[2]>=.001&&v[2]<=7&&Math.abs(v[1])<1.56&&Math.hypot(...v.slice(3))<1.65){
    ;[yaw,pitch,radius]=v
    target.fromArray(v,3)
  }
}
function reset(){
  for(const [k,p] of Object.entries(params)){
    opts[k]=p.value
    model.set(k,p.value)
    $<HTMLInputElement>('#'+k).valueAsNumber=p.value
    ;($('#'+k).previousElementSibling as HTMLOutputElement).value=String(p.value)
  }
  place(0)
}
for(const [key,param] of Object.entries(params)){
  const label=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output')
  label.textContent=param.label
  Object.assign(input,{id:key,type:'range',min:param.min,max:param.max,step:param.step,value:opts[key]})
  out.value=String(opts[key])
  input.oninput=()=>{
    out.value=input.value
    opts[key]=+input.value
    model.set(key,opts[key])
    if(key==='power')place(0)
    move()
  }
  label.append(out,input)
  $('#controls').append(label)
}
$('#home').onclick=reset
$<HTMLSelectElement>('#place').onchange=e=>place((e.target as HTMLSelectElement).selectedIndex)
$('#hide').onclick=()=>{
  $('#hide').textContent=document.body.classList.toggle('clean')?'Show UI':'Hide UI'
  dirty=true
}
$('#tour').onclick=()=>{
  if(flight!==null){stop();dirty=true;return}
  reset()
  flight=0
  $('#tour').textContent='Stop flight'
}
const fingers=new Map()
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId)
  fingers.set(e.pointerId,[e.clientX,e.clientY])
  move()
}
canvas.onlostpointercapture=e=>fingers.delete(e.pointerId)
canvas.onpointermove=e=>{
  if(!fingers.has(e.pointerId))return
  const [x,y]=fingers.get(e.pointerId)
  const other=[...fingers].find(([id])=>id!==e.pointerId)?.[1]
  if(other){
    const [u,v]=other
    radius=clamp(radius*Math.hypot(x-u,y-v)/Math.max(1,Math.hypot(e.clientX-u,e.clientY-v)),.001,7)
  }else{
    yaw-=(e.clientX-x)*.005
    pitch=clamp(pitch+(e.clientY-y)*.005,-1.55,1.55)
  }
  fingers.set(e.pointerId,[e.clientX,e.clientY])
  move()
}
canvas.addEventListener('wheel',e=>{
  e.preventDefault()
  radius=clamp(radius*Math.exp(clamp(e.deltaY*(e.deltaMode ? .03 : .0015),-.18,.18)),.001,7)
  move()
},{passive:false})
canvas.ondblclick=e=>{
  const ray=new T.Raycaster()
  ray.setFromCamera(new T.Vector2(2*e.offsetX/canvas.clientWidth-1,1-2*e.offsetY/canvas.clientHeight),camera)
  let t=0
  for(let i=0;i<175&&t<8;i++){
    const p=ray.ray.at(t,new T.Vector3()),h=distance(p)
    if(h<.00012){
      target.copy(p)
      const dir=camera.position.clone().sub(p).normalize()
      yaw=Math.atan2(dir.x,dir.z)
      pitch=clamp(Math.asin(dir.y),-1.55,1.55)
      radius=Math.max(.003,t*.46)
      move()
      break
    }
    t+=h*.82
  }
}
async function copy(b:HTMLButtonElement,text:string){
  stop()
  dirty=true
  try{await navigator.clipboard.writeText(text);const old=b.textContent;b.textContent='Copied';setTimeout(()=>b.textContent=old,1200)}
  catch{window.prompt('Copy this text',text)}
}
$('#share').onclick=e=>{
  const url=new URL(location.href)
  for(const [k,v] of Object.entries(opts))url.searchParams.set(k,String(v))
  url.searchParams.set('view',[yaw,pitch,radius,...target.toArray()].join(','))
  copy(e.target as HTMLButtonElement,url.href)
}
$('#copy').onclick=e=>copy(e.target as HTMLButtonElement,`import {phenomenon} from 'forma/phenomena'

const bulb = await phenomenon('mandelbulb', ${JSON.stringify(opts,null,2)}).mount(scene)
camera.fov = ${camera.fov}
camera.near = .0001
camera.updateProjectionMatrix()
camera.position.set(${camera.position.toArray().join(', ')})
camera.lookAt(${target.toArray().join(', ')})
renderer.render(scene, camera)
// bulb.dispose() on removal`)
new ResizeObserver(()=>{dirty=true}).observe(canvas)
function draw(moving:boolean){
  const w=canvas.clientWidth,h=canvas.clientHeight
  const scale=Math.min(devicePixelRatio,Math.sqrt((moving?340000:1650000)/(w*h)))
  if(canvas.width!==Math.floor(w*scale)||canvas.height!==Math.floor(h*scale))renderer.setSize(Math.floor(w*scale),Math.floor(h*scale),false)
  camera.aspect=w/h
  camera.fov=2*T.MathUtils.radToDeg(Math.atan(Math.tan(22*Math.PI/180)/Math.min(1,camera.aspect)))
  camera.updateProjectionMatrix()
  const dir=direction(yaw,pitch)
  camera.position.copy(target).addScaledVector(dir,radius)
  // Retreat when a change of angle or zoom puts the eye inside a fold.
  for(let i=0;i<460&&distance(camera.position)<.0008;i++){
    radius+=Math.max(.0006,radius*.018)
    camera.position.copy(target).addScaledVector(dir,radius)
  }
  if(distance(camera.position)<.0008){
    target.set(0,0,0)
    radius=3.65
    camera.position.copy(dir).multiplyScalar(radius)
  }
  camera.lookAt(target)
  renderer.render(scene,camera)
  $('#zoom').textContent='Power '+opts.power+'  ·  '+(3.65/radius).toFixed(2)+'×'
  settled=!moving
  dirty=false
}
function frame(now:number){
  if(flight!==null){
    flight+=last?Math.min(.09,(now-last)/1000):0
    const u=Math.min(1,flight/22),f=.5-.5*Math.cos(Math.PI*u)
    yaw=.33+2.8*f
    pitch=.21+.47*Math.sin(2*Math.PI*f)
    radius=3.65-2.58*Math.sin(Math.PI*f)
    dirty=true
    if(u===1)stop()
  }
  last=now
  const moving=flight!==null||now<active
  if(dirty||(!moving&&!settled))draw(moving)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
