import {Scene,WebGLRenderer,OrthographicCamera} from 'three'
import {fx,chrome} from 'forma'
import {opal} from '../examples/opal/index.js'
import {cobalt,loop,pulse,travel,turbulence} from '../examples/glasshouse/index.js'

import {element as $} from './dom'
const finishes={Cobalt:cobalt,Chrome:chrome,Opal:opal}
const motions={Pulse:pulse,'Traveling wave':travel,Turbulence:turbulence}
const select=$('select'),canvas=$('canvas')
const scene=new Scene(),camera=new OrthographicCamera(-6,6,2,-2,.1,20)
camera.position.z=6
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let playing=!reduced.matches,elapsed=1,previous=0,materials=true
let renderer:import('three').WebGLRenderer,instances:import('forma').Instance[]=[],serial=0
const shared={motion:'Traveling wave',material:'Cobalt'}
function draw(dt:number){
  elapsed+=dt
  for(const instance of instances)instance.update(dt)
  renderer.render(scene,camera)
}
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  camera.top=Math.max(1.95,6*h/w)
  camera.bottom=-camera.top
  camera.right=camera.top*w/h
  camera.left=-camera.right
  camera.updateProjectionMatrix()
  instances.forEach((item,i)=>{item.object.position.x=(i-1)*camera.right*2/3})
  renderer.setSize(w,h,false)
  draw(0)
}
async function display(){
  const revision=++serial
  const next=[],labels=[]
  try{
    for(const name of Object.keys(materials?finishes:motions)){
      const material=finishes[(materials?name:shared.material) as keyof typeof finishes]
      const field=motions[(materials?shared.motion:name) as keyof typeof motions]
      const plan=fx.compose(fx.mesh(loop()).deform(field(),.18).material(material()))
      const item=await plan.mount(scene)
      next.push(item)
      if(revision!==serial)return
      item.object.rotation.set(.55,-.46,.45,'ZXY')
      item.object.position.x=(next.length-2)*camera.right*2/3
      item.update(elapsed)
      const label=document.createElement('div')
      label.textContent=name
      const code=document.createElement('code')
      if(materials)code.textContent='.material('+name.toLowerCase()+'())'
      else{
        const suffix=document.createElement('span')
        suffix.textContent=' .18)'
        code.textContent='.deform('+fieldName(name)+'(),'
        code.append(suffix)
      }
      label.append(code)
      labels.push(label)
    }
    instances.forEach(i=>i.dispose())
    instances=next
    $('#labels').replaceChildren(...labels)
    $('#status').textContent=''
    draw(0)
  }finally{if(instances!==next)next.forEach(i=>i.dispose())}
}
function fieldName(name:string){return name==='Traveling wave'?'travel':name.toLowerCase()}
function error(e:unknown){$('#status').textContent='Preview unavailable. Check WebGL 2 support or open Blue Hour below.';console.error(e)}
function compare(mode:boolean){
  materials=mode
  $('#materials').setAttribute('aria-pressed',String(mode))
  $('#motions').setAttribute('aria-pressed',String(!mode))
  $('label').textContent=mode?'Shared motion':'Shared material'
  select.replaceChildren(...Object.keys(mode?motions:finishes).map(k=>new Option(k,k)))
  select.value=mode?shared.motion:shared.material
  display().catch(error)
}
function label(){$('#play').textContent=playing?'Pause':'Play'}
function tick(now:number){
  if(playing&&!document.hidden)draw(Math.min(.06,(now-previous)/1000))
  previous=now
  requestAnimationFrame(tick)
}
try{
  renderer=new WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.setPixelRatio(Math.min(2,devicePixelRatio))
  $('#materials').onclick=()=>compare(true)
  $('#motions').onclick=()=>compare(false)
  select.onchange=()=>{shared[materials?'motion':'material']=select.value;display().catch(error)}
  $('#play').onclick=()=>{playing=!playing;label()}
  reduced.onchange=()=>{playing=!reduced.matches;label()}
  label()
  resize()
  new ResizeObserver(resize).observe(canvas)
  compare(true)
  requestAnimationFrame(tick)
}catch(e){error(e)}
