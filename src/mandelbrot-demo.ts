import * as T from 'three'
import {phenomenon,phenomena} from 'forma/phenomena'

import {element as $} from './dom'
const canvas=$('canvas'),renderer=new T.WebGLRenderer({canvas})
const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,10)
camera.position.z=2
const model=await phenomenon('mandelbrot').mount(scene)
const controls=phenomena.mandelbrot.controls
const locations:[string,number,number,number,number][]=[
  ['Whole set',-.55,0,0,192],
  ['Seahorse valley',-.745,.113,7.6,384],
  ['Triple spiral',-.088, .654,8.2,384],
  ['Satellite',-1.768778833,.001738996,14,640],
  ['Deep spiral',-.743643887037151,.13182590420533,18,768],
  ['Beyond a billion',-.7436454913754926,.13181830628210275,30,1024]
]
const keys=['x','y','zoom','iterations','hue']
const p:Record<string,number>={hue:0}
let dirty=true,tour:number|null=null,last=0
function set(key:string,value:number){
  const s=controls[key]
  if(!Number.isFinite(value))return
  p[key]=Math.max(s.min,Math.min(s.max,key==='iterations'?Math.round(value):value))
  dirty=true
}
function place(i:number){
  const [,x,y,z,n]=locations[i]
  Object.assign(p,{x,y,zoom:z,iterations:n})
  $<HTMLSelectElement>('#place').value=String(i)
  dirty=true
}
locations.forEach(([name],i)=>$<HTMLSelectElement>('#place').add(new Option(String(name),String(i))))
$<HTMLSelectElement>('#place').add(new Option('Custom view','custom'))
;($<HTMLSelectElement>('#place').lastElementChild as HTMLOptionElement).disabled=true
place(0)
const query=new URLSearchParams(location.search)
for(const key of keys)if(query.has(key)){
  set(key,Number(query.get(key)))
  $<HTMLSelectElement>('#place').value='custom'
}
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  set('aspect',w/h)
  camera.left=-p.aspect
  camera.right=p.aspect
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5,Math.sqrt(1900000/(w*h))))
  renderer.setSize(w,h,false)
}
new ResizeObserver(resize).observe(canvas)
resize()
function stop(){
  tour=null
  $('#tour').textContent='Start dive'
}
function manual(){
  stop()
  $<HTMLSelectElement>('#place').value='custom'
}
function zoomAt(amount:number,x=canvas.clientWidth/2,y=canvas.clientHeight/2){
  manual()
  const old=3/2**p.zoom
  set('zoom',p.zoom+amount)
  const diff=old-3/2**p.zoom
  set('x',p.x+(x/canvas.clientWidth-.5)*p.aspect*diff)
  set('y',p.y+(.5-y/canvas.clientHeight)*diff)
}
canvas.addEventListener('wheel',e=>{
  e.preventDefault()
  zoomAt(-Math.max(-1,Math.min(1,e.deltaY*(e.deltaMode ? .12 : .004))),e.offsetX,e.offsetY)
},{passive:false})
canvas.ondblclick=e=>zoomAt(1.5,e.offsetX,e.offsetY)
const touches=new Map()
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId)
  touches.set(e.pointerId,[e.offsetX,e.offsetY])
  stop()
}
canvas.onlostpointercapture=e=>touches.delete(e.pointerId)
canvas.onpointermove=e=>{
  if(!touches.has(e.pointerId))return
  const [x,y]=touches.get(e.pointerId)
  const other=[...touches].find(([id])=>id!==e.pointerId)?.[1]
  const factor=other ? .5 : 1
  manual()
  const scale=3/2**p.zoom/canvas.clientHeight
  set('x',p.x+(x-e.offsetX)*factor*scale)
  set('y',p.y+(e.offsetY-y)*factor*scale)
  if(other){
    const [u,v]=other
    const a=Math.hypot(x-u,y-v),b=Math.hypot(e.offsetX-u,e.offsetY-v)
    if(a>1&&b>1)zoomAt(Math.log2(b/a),(e.offsetX+u)/2,(e.offsetY+v)/2)
  }
  touches.set(e.pointerId,[e.offsetX,e.offsetY])
}
$<HTMLSelectElement>('#place').onchange=e=>{stop();place(+(e.target as HTMLInputElement).value)}
$('#hue').oninput=e=>set('hue',+(e.target as HTMLInputElement).value)
$('#limit').oninput=e=>{manual();set('iterations',+(e.target as HTMLInputElement).value)}
$('#home').onclick=()=>{stop();place(0);p.hue=0}
$('#in').onclick=()=>zoomAt(1)
$('#out').onclick=()=>zoomAt(-1)
$('#hide').onclick=()=>{
  $('#hide').textContent=document.body.classList.toggle('clean')?'Show UI':'Hide UI'
}
$('#tour').onclick=()=>{
  if(tour!==null){stop();return}
  tour=0
  $('#tour').textContent='Stop dive'
  $<HTMLSelectElement>('#place').value='custom'
}
async function copy(button:HTMLButtonElement,text:string){
  stop()
  try{
    await navigator.clipboard.writeText(text)
    const old=button.textContent
    button.textContent='Copied'
    setTimeout(()=>button.textContent=old,1400)
  }catch{window.prompt('Copy this text',text)}
}
$('#share').onclick=e=>{
  const url=new URL(location.href)
  for(const k of keys)url.searchParams.set(k,String(p[k]))
  copy(e.target as HTMLButtonElement,url.href)
}
$('#copy').onclick=e=>copy(e.target as HTMLButtonElement,`import * as THREE from 'three'
import {phenomenon} from 'forma/phenomena'

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 10)
camera.position.z = 2
const fractal = await phenomenon('mandelbrot', ${JSON.stringify(Object.fromEntries(keys.map(k=>[k,p[k]])),null,2)}).mount(scene)

function draw() {
  const canvas = renderer.domElement
  const aspect = canvas.width / canvas.height
  camera.left = -aspect
  camera.right = aspect
  camera.updateProjectionMatrix()
  fractal.set('aspect', aspect)
  renderer.render(scene, camera)
}
draw()
// Call draw() after resizing or changing the controls.
// fractal.dispose() on removal`)
function frame(now:number){
  if(tour!==null){
    tour+=Math.min(.08,(now-last)/1000)
    const t=Math.min(1,tour/32),z=30*(t-Math.sin(2*Math.PI*t)*.12)
    const [,x,y]=locations[5]
    set('x',x+(-.55-x)*2**(-z*1.4))
    set('y',y*(1-2**(-z*1.4)))
    set('zoom',z)
    set('iterations',Math.min(1024,168+Math.ceil(z*34)))
    if(t>=1){stop();place(5)}
  }
  last=now
  if(dirty){
    for(const key of [...keys,'aspect'])model.set(key,p[key])
    renderer.render(scene,camera)
    $<HTMLInputElement>('#steps').value=$<HTMLInputElement>('#limit').value=String(p.iterations)
    $<HTMLInputElement>('#hue').value=String(p.hue)
    $<HTMLInputElement>('#color').value=Math.round(p.hue*360)+'°'
    $('#coords').textContent=p.x.toFixed(14)+' '+(p.y<0?'−':'+')+' '+Math.abs(p.y).toFixed(14)+'i'
    $('#zoom').textContent=(2**p.zoom).toLocaleString('en-US',{maximumFractionDigits:p.zoom<5?2:0})+'×'
    dirty=false
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
