import {Scene,OrthographicCamera,WebGLRenderer} from 'three'
import {fx} from 'forma'

import {loop,cobalt} from '../examples/glasshouse/index.js'

import {element as $} from './dom'
const canvas=$<HTMLCanvasElement>('#glass'),ink=$<HTMLCanvasElement>('#ink'),ctx=ink.getContext('2d')!
const renderer=new WebGLRenderer({canvas,alpha:true,antialias:true})
const scene=new Scene(),camera=new OrthographicCamera(-2,2,2,-2,.1,20)
camera.position.z=6
const folds=fx.shader('value=sin(18.*atan(q.y,q.x)+2.*q.z+value);')(fx.field.time().mul(-1.3))
let turn=0,depth=0
const tension=$('input')
const motion=(t:number)=>({angle:turn+t*.26,phase:t*1.3,depth:.01+Number(tension.value)*.00145*(.82+.18*Math.sin(t*1.3))})
function draw({phase,depth,angle}:Record<string,number>){
  const w=ink.width,h=ink.height
  ctx.clearRect(0,0,w,h)
  ctx.strokeStyle='#2633c88c'
  ctx.lineWidth=w*.00094
  for(let i=0;i<19;i++){
    ctx.beginPath()
    for(let j=0;j<=400;j++){
      const x=j/400,envelope=Math.sin(Math.PI*x)**2
      const wave=Math.sin(18*x+angle-i*.16-phase)*Math.cos(7*x+angle)
      ctx.lineTo(x*w,h*(.53+(i-9)*.024+envelope*depth*2.9*wave))
    }
    ctx.stroke()
  }
}
const effect=await fx.compose(
  fx.bind(motion,draw),
  fx.bind(motion,state=>{depth=state.depth;scene.rotation.z=state.angle}),
  fx.mesh(loop()).deform(folds,()=>depth).material(cobalt())
).mount(scene)
function resize(){
  const {clientWidth:w,clientHeight:h}=canvas
  const ratio=Math.min(2,devicePixelRatio)
  renderer.setPixelRatio(ratio)
  renderer.setSize(w,h,false)
  ink.width=ink.clientWidth*ratio
  ink.height=ink.clientHeight*ratio
  camera.top=Math.max(2.05,1.87*h/w)
  camera.bottom=-camera.top
  camera.right=camera.top*w/h
  camera.left=-camera.right
  camera.updateProjectionMatrix()
  paint(0)
}
let running=!matchMedia('(prefers-reduced-motion: reduce)').matches,last=0
function paint(dt:number){
  effect.update(dt)
  renderer.render(scene,camera)
}
function tick(now:number){
  if(running)paint(Math.min(.06,(now-last)/1000))
  last=now
  requestAnimationFrame(tick)
}
let start=0
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);start=e.clientX}
canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId))return
  turn+=(e.clientX-start)*.009
  start=e.clientX
  paint(0)
}
$('input').oninput=e=>{$('output').textContent=(e.target as HTMLInputElement).value+'%';paint(0)}
function label(){$('button').textContent=running?'Pause':'Play'}
$('button').onclick=()=>{running=!running;label()}
label()
effect.object.rotation.x=.55
effect.object.rotation.y=-.46
effect.update(1)
resize()
new ResizeObserver(resize).observe(canvas)
requestAnimationFrame(tick)
