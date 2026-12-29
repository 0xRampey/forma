import * as T from 'three'
import {fx,chrome,glass,onyx} from 'forma'
import {opal} from '../examples/opal/index.js'
import opalSource from '../examples/opal/index.js?raw'
const factories=[chrome,glass,onyx,opal]
const finishes=factories.map(factory=>factory.materialName)
import {element as $} from './dom'
const canvas=$('canvas'),scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,8)
camera.position.z=3
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
const magnet=new T.Vector3()
let effect:import('forma').Instance,mesh:T.Mesh<T.PlaneGeometry>,width:number,height:number,word:string,mode=0,serial=0
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  renderer.setSize(w,h,false)
  const {width:x,height:y}=mesh.geometry.parameters
  const scale=Math.min(.97*w/x,.55*h/y)
  width=x*scale;height=y*scale
  camera.left=-w/(2*scale);camera.right=-camera.left
  camera.top=.47*h/scale;camera.bottom=-.53*h/scale
  camera.updateProjectionMatrix()
}
function select(i:number){
  mode=i
  document.body.className=finishes[i]
  $('#name').textContent='0'+(i+1)+' / '+['Liquid chrome','Iridescent glass','Onyx & gold','Opal · External package'][i]
  document.querySelectorAll<HTMLButtonElement>('nav button').forEach((b,j)=>b.ariaPressed=String(i===j))
}
let t=1,last=0,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
async function setText(i=mode){
  const id=++serial
  word=$('input').value.trim()||'FORMA'
  const next=await fx.compose(fx.text(word,{magnet}).material(factories[i]())).mount(scene)
  if(serial!==id){next.dispose();return}
  effect?.dispose()
  effect=next
  mesh=effect.object.getObjectByProperty('isMesh',true) as T.Mesh<T.PlaneGeometry>
  effect.update(t)
  resize()
  select(i)
}
await setText()
new ResizeObserver(resize).observe(canvas)
document.querySelectorAll<HTMLButtonElement>('nav button').forEach((b,i)=>b.onclick=()=>setText(i))
let timer:number
$('input').oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>setText(),110)}
function move(e:PointerEvent){
  const rect=canvas.getBoundingClientRect()
  magnet.set((e.clientX-rect.left-rect.width*.5)*2/width,(rect.top+.47*rect.height-e.clientY)*2/height,e.buttons?1.6:.85)
}
canvas.onpointermove=canvas.onpointerdown=move
canvas.onpointerup=e=>e.pointerType==='touch'?release():move(e)
function release(){magnet.z=0}
canvas.onpointerleave=canvas.onpointercancel=release
function label(){$('#play').textContent=playing?'Pause':'Play'}
label()
$('#play').onclick=()=>{playing=!playing;label()}
function frame(now:number){
  const dt=playing?Math.min(.06,(now-last)/1000):0
  last=now
  t+=dt
  effect.update(dt)
  renderer.render(scene,camera)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
$('#code').onclick=()=>{
  const name=finishes[mode]
  const imports=mode===3?"import {fx} from 'forma'\n"+opalSource:`import {fx, ${name}} from 'forma'`
  $('pre').textContent=`${imports}

const magnet = {x: 0, y: 0, z: 0}
const effect = await fx.compose(
  fx.text(${JSON.stringify(word)}, {magnet})
    .material(${name}())
).mount(scene)

// Map x and y to [-1, 1] over the text plane.
// Set magnet.z to pull strength (0 to 1.6).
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
