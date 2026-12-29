import * as T from 'three'
import {fx} from 'forma'

import {element as $} from './dom'
const canvas=$('canvas'), scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.1,10)
const renderer=new T.WebGLRenderer({canvas,antialias:true})
camera.position.z=3
const art=document.createElement('canvas'),ctx=art.getContext('2d')!
const source=new T.CanvasTexture(art)
source.colorSpace=T.SRGBColorSpace
scene.background=source
const target=new T.Vector2(),center=new T.Vector2()
let radius=1,active=false,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(2,devicePixelRatio)
  renderer.setPixelRatio(d)
  renderer.setSize(w,h,false)
  camera.left=-w/2;camera.right=w/2;camera.top=h/2;camera.bottom=-h/2
  camera.updateProjectionMatrix()
  radius=Math.min(w*.275,h*.268)
  source.dispose()
  art.width=w*d;art.height=h*d
  ctx.scale(d,d)
  const gradient=ctx.createLinearGradient(0,0,w,h)
  gradient.addColorStop(0,'#000000');gradient.addColorStop(.5,'#101010');gradient.addColorStop(1,'#000000')
  ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h)
  const size=Math.min(w*.32,h*.53)
  ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillStyle='#fafafa'
  ctx.font='12px monospace';ctx.letterSpacing='1.4px'
  ctx.fillText('MATERIAL STUDY   /   02',w*.5,h*.204)
  ctx.font=size+'px Times New Roman';ctx.letterSpacing=-size*.048+'px'
  ctx.fillText('Prism',w*.485,h*.507)
  ctx.letterSpacing='0px'
  ctx.font='16px Arial'
  ctx.fillText('Drag the glass across the type.',w*.5,h*.805)
  const colors=['#5135ff','#7096ff','#5eeaea','#c1ee77','#ffd67d','#ff716d','#e672f3']
  const y=h*.525+size*.31
  colors.forEach((color,i)=>{
    ctx.fillStyle=color;ctx.fillRect(w*.5+size*(i-3.5)*.22,y,size*.22+.5,Math.max(7,size*.043))
  })
  source.needsUpdate=true
  target.set(w*.18,-h*.025);center.copy(target)
}
resize()
new ResizeObserver(resize).observe(canvas)
const effect=await fx.compose(fx.lens({source,radius:1,dispersion:.085})).mount(scene)
function move(e:PointerEvent){
  const rect=canvas.getBoundingClientRect()
  target.set(e.clientX-rect.left-rect.width/2,rect.top+rect.height/2-e.clientY)
  active=true
}
canvas.onpointerdown=canvas.onpointermove=move
function label(){$('#play').textContent=playing?'Pause':'Play'}
label()
$('#play').onclick=()=>{playing=!playing;label()}
effect.update(1)
let last=0,time=0
function frame(now:number){
  const dt=Math.min(.06,(now-last)/1000)
  last=now
  if(playing){
    time+=dt
    effect.update(dt)
    if(!active)target.set(canvas.clientWidth*.18+radius*.13*Math.sin(time*.76),radius*.12*Math.sin(time))
  }
  center.lerp(target,1-Math.exp(-dt*12))
  effect.object.position.set(center.x,center.y,0)
  effect.object.scale.setScalar(radius*Number($<HTMLInputElement>('#size').value))
  renderer.render(scene,camera)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
$('pre').textContent=`import {fx} from 'forma'

// Use a Three.js texture matching the viewport.
scene.background = source
const glass = await fx.compose(
  fx.lens({source, radius: 1, dispersion: 0.085})
).mount(scene)

// Each frame, in world coordinates
glass.object.position.set(x, y, 0)
glass.update(deltaSeconds)`
$('#source').onclick=()=>$('dialog').showModal()
$('#close').onclick=()=>$('dialog').close()
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('pre').textContent!)}
  catch{window.getSelection()?.selectAllChildren($('pre'));return}
  $('#copy').textContent='Copied'
}
