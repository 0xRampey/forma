import {sunsetScene} from './sunset-scene.ts'
import {bayEffects} from '../examples/bay/index.js'
import {element as $} from './dom'
const canvases=[...document.querySelectorAll('canvas')]
const [before,after]=canvases.map(sunsetScene)
const breeze=await bayEffects()
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let playing=!reduced.matches,last=0,time=0,shift=0,target=0,wind=Number($('input').value)
let light=Number($<HTMLInputElement>('#sunlight').value)
let index=0,ready=false
function paint(){
  before.paint(time,shift)
  after.paint(time,shift,breeze)
}
async function resize(){
  const id=++index
  ready=false
  const w=canvases[0].clientWidth,h=canvases[0].clientHeight
  const ratio=Math.min(2,Math.sqrt(1700000/(w*h)))
  before.resize(ratio);after.resize(ratio)
  await breeze.resize(w,h,ratio)
  if(id!==index)return
  breeze.update(0,wind,light)
  ready=true
  paint()
}
function frame(now:number){
  const dt=last?Math.min(.075,Math.max(0,(now-last)*.001)):0
  last=now
  if(ready&&playing){
    time+=dt
    shift+=(target-shift)*(1-Math.exp(-dt*3))
    breeze.update(dt,wind,light)
    paint()
  }
  requestAnimationFrame(frame)
}
for(const canvas of canvases){
  canvas.onpointermove=e=>{
    const r=canvas.getBoundingClientRect()
    target=(e.clientX-r.left)/r.width*2-1
  }
  canvas.onpointerleave=()=>target=0
}
function label(){$('#play').textContent=playing?'Pause':'Play'}
$('#play').onclick=()=>{playing=!playing;label()}
reduced.onchange=()=>{playing=!reduced.matches;label()}
$('#detail').onclick=()=>{
  const detail=document.body.classList.toggle('detail')
  $('#detail').ariaPressed=String(detail)
  $('#detail').textContent=detail?'Show full scene':'Zoom into water'
}
$('input').oninput=e=>{
  wind=Number((e.target as HTMLInputElement).value)
  $('output').textContent=Math.round(wind*100)+'%'
}
$('#sunlight').oninput=e=>{
  light=Number((e.target as HTMLInputElement).value)
  $('#brightness').textContent=Math.round(light*100)+'%'
  if(ready){breeze.update(0,wind,light);paint()}
}
label()
await resize()
new ResizeObserver(resize).observe(canvases[0])
requestAnimationFrame(frame)
