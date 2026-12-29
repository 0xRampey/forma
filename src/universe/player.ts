import * as T from 'three'
import type {Instance} from 'forma'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {element as $} from '../dom'
import {chapters} from './chapters'
import {sun} from './sun'
import {orbits} from './orbits'
import {magnetism} from './metal'
import {discharge} from './arc'
import {current,jets} from './current'

const canvas=$('canvas'),dialog=$('dialog'),slider=$('input')
const buttons=[...document.querySelectorAll<HTMLButtonElement>('nav button')]
const root=document.documentElement, reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const values:number[]=chapters.map(c=>c.value)
let index=-1,playing=!reduced,dirty=true,clock=0,held=false,serial=0
const input={wind:.42,eruption:0,longitude:0,latitude:0,gravity:1,pole:new T.Vector3(),strength:1,speed:6}
const pointer=new T.Vector2(),previous=new T.Vector2()
const scene=new T.Scene(),sky=new T.Scene(),fluidScene=new T.Scene()
const camera=new T.PerspectiveCamera(39,1,.08,140)
const flat=new T.OrthographicCamera(-1,1,1,-1,.1,10)
flat.position.z=2
const space=new T.Group()
scene.add(space)
let star:Instance,system:Instance,metal:Instance,arc:Instance
let fluid:Awaited<ReturnType<ReturnType<typeof current>['mount']>>|undefined
let aspect=1.6,w=1,h=1,cx=.65,cy=.48,size=1
let zoom=0,tilt=.6,spin=-.28,angle=0,pulse=-10,lastMove=-10,flowTime=0,acc=0
let renderer:T.WebGLRenderer,composer:EffectComposer,pass:RenderPass
let stars:T.Points<T.BufferGeometry,T.PointsMaterial>
let loading=false
function setup(){
  renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance'})
  renderer.setClearColor(0x030304)
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.04
  composer=new EffectComposer(renderer)
  pass=new RenderPass(scene,camera)
  composer.addPass(pass)
  composer.addPass(new OutputPass())
  // A stable sky at infinity. The star colors stay in linear space until output.
  const positions=[],colors=[]
  let seed=79
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  for(let i=0;i<2300;i++){
    positions.push((rand()-.5)*132,(rand()-.5)*82,-52-rand()*12)
    const light=.024+.39*rand()**7
    colors.push(light*.93,light,light*1.18)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  stars=new T.Points(geometry,new T.PointsMaterial({vertexColors:true,transparent:true,depthWrite:false,size:.093}))
  sky.add(stars)
  scene.add(sky)
  resize()
}
const limit=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
function resize(){
  w=canvas.clientWidth;h=canvas.clientHeight
  const compact=matchMedia('(max-width:760px),(max-aspect-ratio:1/1)').matches&&!(h<=600&&w>h)
  cx=compact?.5:.655
  cy=compact?(h<=690?.277:.296):.464
  size=compact?Math.min(.333*w,.169*h):Math.min(.212*w,.287*h)
  renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(2200000/(w*h))))
  renderer.setSize(w,h,false)
  composer.setSize(canvas.width,canvas.height)
  camera.aspect=w/h
  camera.setViewOffset(w,h,w*(.5-cx),h*(.5-cy),w,h)
  flat.left=-w/h;flat.right=w/h;flat.updateProjectionMatrix()
  if(index===4&&Math.abs(w/h-aspect)>.02)void water().catch(showError)
  dirty=true
}
function configure(){
  const mode=chapters[index]
  const level=values[index]
  $('#value').textContent=level.toFixed(2)+(index===3?' u/s':'×')
  slider.style.setProperty('--done',100*(level-mode.min)/(mode.max-mode.min)+'%')
  input.wind=values[0];input.gravity=values[1];input.strength=values[2];input.speed=values[3]
  dirty=true
}
function updateMotion(){
  $('#motion').setAttribute('aria-label',playing?'Pause motion':'Play motion')
  $('#motion').title=playing?'Pause motion':'Play motion'
  $('#motion-icon').setAttribute('d',playing?'M8 5v14M16 5v14':'M7 4 20 12 7 20Z')
}
function showError(error:unknown){
  $('#failure').hidden=false
  $('#failure').textContent='The scene could not load. Check that WebGL 2 is enabled, then reload.'
  console.error(error)
}
async function water(){
  const request=++serial
  aspect=w/h
  const next=await current(aspect).mount(fluidScene,{renderer})
  if(request!==serial){next.dispose();return}
  fluid?.dispose()
  fluid=next
  flowTime=acc=0
  for(let i=0;i<32;i++)advanceWater()
  dirty=true
}
function flow(){
  return fluid!.fields.get('flow') as Parameters<typeof jets>[0]
}
function advanceWater(){
  flowTime+=1/60
  if(values[4]>0)jets(flow(),flowTime,aspect,values[4],cx,1-cy)
  fluid!.update(1/60)
}
async function select(i:number,writeURL=true){
  if(i===index||loading)return
  const was=index
  index=i;loading=true
  held=false;lastMove=-10
  const c=chapters[i]
  if(writeURL)history.replaceState(null,'','#'+c.key)
  buttons.forEach((button,k)=>button.setAttribute('aria-pressed',String(k===i)))
  $('h1').textContent=c.title
  $('#number').textContent='0'+(i+1)
  $('#summary').textContent=c.summary
  $('#next span').textContent=c.next
  $('#gesture').textContent=c.gesture
  document.body.dataset.scene=c.key
  $('#parameter').textContent=c.knob
  root.style.setProperty('--accent',c.accent)
  Object.assign(slider,{min:c.min,max:c.max,value:values[i]})
  configure()
  if(was>=0&&!reduced&&!(was<2&&i<2))canvas.animate([{opacity:.15},{opacity:1}],{duration:530})
  try{
    if(i<2&&!star){
      star=await sun(input).mount(space)
      star.update(1.15)
    }
    if(i===1&&!system){
      system=await orbits(input).mount(space)
      // Fill a short orbital history before the camera reveals the debris.
      for(let k=0;k<48;k++)system.update(.1)
    }
    if(i===2&&!metal){metal=await magnetism(input).mount(scene);metal.update(1)}
    if(i===3&&!arc){arc=await discharge(input).mount(scene);arc.update(1)}
    if(i===4&&(!fluid||Math.abs(w/h-aspect)>.02))await water()
    if(was<0||was>=2||reduced||!playing)zoom=i===1?1:0
    space.visible=i<2
    if(metal)metal.object.visible=i===2
    if(arc)arc.object.visible=i===3
    if(system)system.object.visible=i===1||zoom>0
    stars.visible=i<2
    pass.scene=i===4?fluidScene:scene
    pass.camera=i===4?flat:camera
    canvas.setAttribute('aria-label',c.title+'. '+c.gesture)
    canvas.dataset.ready=c.key
    $('#failure').hidden=true
  }catch(error){showError(error)}
  finally{loading=false;dirty=true}
}
let prev=0
function render(now:number){
  const dt=prev?limit((now-prev)/1000,0,.05):0
  prev=now
  if(loading||document.hidden||dialog.open||(!playing&&!dirty))return
  const delta=playing?dt:0
  clock+=delta
  const interacting=clock-lastMove<2||held
  const ease=playing?1-Math.exp(-delta*8):1
  const d=h/(2*size*Math.tan(camera.fov*Math.PI/360))
  if(index<2){
    const goal=index===1?1:0
    zoom=playing?T.MathUtils.damp(zoom,goal,3.35,delta):goal
    if(Math.abs(zoom-goal)<.001)zoom=goal
    const progress=zoom*zoom*(3-2*zoom)
    const wide=Math.min(w*(cx===.5?.43:.296),h*(cx===.5?.19:.452))
    camera.position.z=T.MathUtils.lerp(Math.hypot(d,1),h*7.2/(2*wide*Math.tan(.5*camera.fov*Math.PI/180)),progress)
    sky.position.z=camera.position.z-5
    stars.material.opacity=.39+.56*progress
    space.rotation.set(progress*tilt,progress*spin,progress*-.135,'ZXY')
    const t=clock-pulse
    input.eruption=t<2.4?Math.min(1,.3+t*5)*Math.exp(-t*t*.86):0
    star.update(delta)
    if(system){
      system.object.visible=progress>.025
      if(system.object.visible)system.update(delta)
    }
  }else if(index===2){
    camera.position.z=d*1.26
    const x=interacting?pointer.x:.76*Math.sin(1.18*clock)
    const y=interacting?pointer.y:.67*Math.cos(.91*clock)
    input.pole.set(x,y,.33)
    metal.update(delta)
  }else if(index===3){
    camera.position.z=d*3.35/(cx===.5?1.06:1.25)
    angle+=((interacting?limit(pointer.y*.72,-.9,.9):.12*Math.sin(.65*clock))-angle)*ease
    input.pole.y=angle
    arc.object.rotation.z=angle
    arc.object.rotation.y=.27*Math.cos(.46*clock)
    arc.update(delta)
  }else if(fluid){
    acc+=delta
    while(acc>=1/60){advanceWater();acc-=1/60}
  }
  composer.render()
  dirty=false
}
function animate(now:number){
  try{render(now)}catch(error){showError(error);return}
  requestAnimationFrame(animate)
}
function point(event:PointerEvent){
  if(!held&&index!==2)return
  previous.copy(pointer)
  pointer.set((event.clientX-w*cx)/size,(h*cy-event.clientY)/size)
  lastMove=clock
  if(index===0){
    // Intersect the camera ray with the unit star, clamping drags to the limb.
    const p=pointer.clone().clampLength(0,.99999)
    const d=camera.position.z
    const ray=new T.Vector3(p.x,p.y,-Math.sqrt(d*d-1)).normalize()
    const b=-d*ray.z
    ray.multiplyScalar(b-Math.sqrt(Math.max(0,b*b-d*d+1)))
    ray.z+=d
    input.latitude=Math.asin(limit(ray.y,-.9999,.9999))
    input.longitude=Math.atan2(ray.z,ray.x)
    pulse=clock-.13
  }
  if(index===1){
    tilt=limit(tilt+(pointer.y-previous.y)*.75,-1.48,1.48)
    spin+=(pointer.x-previous.x)*.95
  }
  if(index===4&&fluid){
    const dx=pointer.x-previous.x,dy=pointer.y-previous.y
    const force=150/Math.max(.035,Math.hypot(dx,dy))
    flow().splat(event.clientX/w,1-event.clientY/h,dx*force,dy*force)
    if(!playing)advanceWater()
  }
  dirty=true
}
canvas.onpointerdown=e=>{
  held=true
  canvas.setPointerCapture(e.pointerId)
  pointer.set((e.clientX-w*cx)/size,(h*cy-e.clientY)/size)
  point(e)
}
canvas.onpointermove=point
canvas.onlostpointercapture=()=>{held=false}
canvas.onwheel=e=>{
  if(index>1||Math.abs(e.deltaY)<5)return
  if(index===0&&e.deltaY>0)void select(1)
  else if(index===1&&e.deltaY<0)void select(0)
}
buttons.forEach((button,i)=>button.onclick=()=>void select(i))
$('#next').onclick=()=>void select((index+1)%chapters.length)
slider.oninput=()=>{values[index]=slider.valueAsNumber;configure()}
$('#motion').onclick=()=>{playing=!playing;updateMotion();dirty=true}
// Put the exact interactive parameters before the underlying implementation.
function recipe(){
  const label=['sun','system','magnetism','discharge','current'][index]
  const config=[
    {wind:input.wind,latitude:input.latitude,longitude:input.longitude,eruption:input.eruption},
    {wind:input.wind,gravity:input.gravity,latitude:0,longitude:0,eruption:0},
    {strength:input.strength,pole:{x:input.pole.x,y:input.pole.y,z:input.pole.z}},
    {speed:input.speed,pole:{x:input.pole.x,y:input.pole.y,z:input.pole.z}},
    {strength:values[4],aspect,cx,cy:1-cy}
  ][index]
  const params=JSON.stringify(config,(_,v)=>typeof v==='number'?+v.toFixed(5):v,2)
  const source=chapters[index].code
  const imports=source.match(/^import .*$/gm)?.join('\n')
  const main='const plan = '+label+'('+(index===4?'input.aspect':'input')+')'
  const driver=index===4?'// Call at 60 Hz before instance.update(1/60)\n// jets(instance.fields.get("flow"), seconds,\n//   input.aspect, input.strength, input.cx, input.cy)':'// instance.update(deltaSeconds)'
  return imports+'\n\nexport const input = '+params+'\n\nexport '+main+
    '\n// const instance = await plan.mount(scene, {renderer})\n'+driver+'\n\n'+
    source.replace(/^import .*$/gm,'').trim()
}
$('#look').onclick=()=>{
  const c=chapters[index]
  $('#chapter').textContent=c.title
  $('#explanation').textContent=c.note
  $('.formula').textContent=c.math
  $('pre').textContent=recipe()
  $('pre').scrollTop=0
  $('pre').scrollLeft=0
  $('#copy').textContent='Copy recipe'
  dialog.showModal()
}
$('#close').onclick=()=>dialog.close()
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('pre').textContent!);$('#copy').textContent='Copied'}
  catch{window.getSelection()?.selectAllChildren($('pre'));$('#copy').textContent='Select code'}
}
function byHash(){return Math.max(0,chapters.findIndex(c=>c.key===location.hash.slice(1)))}
window.addEventListener('pagehide',event=>{
  if(event.persisted)return
  for(const instance of [arc,metal,system,star,fluid])instance?.dispose()
  stars?.geometry.dispose()
  stars?.material.dispose()
  composer?.dispose()
  renderer?.dispose()
})
window.onhashchange=()=>void select(byHash(),false)
window.onkeydown=e=>{
  if(dialog.open||e.target===slider||e.altKey||e.ctrlKey||e.metaKey)return
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault()
    void select((index+(e.key==='ArrowRight'?1:-1)+chapters.length)%chapters.length)
  }
}
try{
  setup()
  new ResizeObserver(resize).observe(canvas)
  updateMotion()
  await select(byHash(),false)
  requestAnimationFrame(animate)
}catch(error){showError(error)}
