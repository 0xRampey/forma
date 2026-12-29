import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {phenomenon,phenomena} from 'forma/phenomena'

import {element as $} from './dom'
const canvas=$('canvas'),renderer=new T.WebGLRenderer({canvas,antialias:true})
renderer.setClearColor(0x000000)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.05,100)
const orbit=new OrbitControls(camera,canvas)
orbit.enablePan=false
orbit.minDistance=3.6
orbit.maxDistance=25
const views={mandelbrot:[0,0,6.6],mandelbulb:[0,0,3.7],lens:[0,0,6.6],sun:[0,.3,7.6],binary:[0,7.1,8.5],waves:[0,6.3,5.8],lorenz:[0,.4,8.2],reaction:[0,0,6.3]}
let current:import('forma').Instance|null,playing=true,last=0,revision=0
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
  renderer.setSize(w,h,false)
  camera.aspect=w/h
  const binary=location.hash==='#binary'
  camera.fov=2*T.MathUtils.radToDeg(Math.atan(Math.tan(39*Math.PI/360)/Math.min(1,camera.aspect/(binary?1.36:1))))
  camera.updateProjectionMatrix()
}
new ResizeObserver(resize).observe(canvas)
resize()
for(const [key,entry] of Object.entries(phenomena)){
  const a=document.createElement('a')
  a.href=key.startsWith('mandelb')?key+'.html':'#'+key
  a.textContent=entry.title
  $('nav').append(a)
}
function play(v:boolean){
  playing=v
  $('#play').textContent=v?'Pause':'Resume'
}
async function load(){
  if(['#mandelbrot','#mandelbulb'].includes(location.hash)){location.replace(location.hash.slice(1)+'.html');return}
  const version=++revision
  const id=Object.hasOwn(phenomena,location.hash.slice(1))?location.hash.slice(1) as keyof typeof phenomena:'sun'
  const entry=phenomena[id]
  current?.dispose()
  current=null
  $('#status').textContent='Loading…'
  for(const a of $('nav').querySelectorAll('a'))a.setAttribute('aria-current',a.hash==='#'+id?'page':'false')
  $('#number').textContent='PHENOMENA   /   0'+(Object.keys(phenomena).indexOf(id)+1)
  $('h1').textContent=entry.title
  document.title=entry.title+' · Forma'
  for(const k of ['prompt','math','note'] as const)$('#'+k).textContent=entry[k]
  document.body.style.setProperty('--accent',entry.color)
  $('#params').replaceChildren()
  $<HTMLInputElement>('#copy').disabled=true
  $('#code').textContent=''
  play(true)
  resize()
  orbit.enableRotate=id!=='lens'
  $('footer span').textContent=id==='lens'?'Image plane · Scroll to zoom':'Drag to orbit · Scroll to zoom'
  camera.position.fromArray(views[id])
  orbit.update()
  try{
    const model=await phenomenon(id).mount(scene,{renderer})
    if(version!==revision){model.dispose();return}
    current=model
    const values:Record<string,number>={}
    function recipe(){
      $('#code').textContent="import {phenomenon} from 'forma/phenomena'\n\nconst model = await phenomenon('"+id+"', "+JSON.stringify(values,null,2)+").mount(scene, {renderer})\n\n// Suggested camera\ncamera.position.set("+views[id].join(', ')+")\ncamera.lookAt(0, 0, 0)\n\n// In your render loop\nmodel.update(deltaSeconds)\n\n// Example slider binding\n// slider.oninput = () => model.set('"+Object.keys(values)[0]+"', +slider.value)\n// On removal\n// model.dispose()"
    }
    for(const [key,s] of Object.entries(entry.controls)){
      const label=document.createElement('label'),line=document.createElement('span'),out=document.createElement('output')
      line.className='line'
      line.textContent=s.label
      line.append(out)
      const input=document.createElement('input')
      Object.assign(input,{type:'range',min:s.min,max:s.max,step:s.step,value:s.value,id:key})
      values[key]=s.value
      out.value=String(s.value)
      input.oninput=()=>{
        out.value=input.value
        values[key]=+input.value
        model.set(key,values[key])
        recipe()
      }
      label.append(line,input)
      $('#params').append(label)
    }
    recipe()
    $<HTMLInputElement>('#copy').disabled=false
    $('#status').textContent=''
  }catch(e){$('#status').textContent=e instanceof Error?e.message:String(e)}
}
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('#code').textContent!);$('#copy').textContent='Copied'}
  catch{$('details').open=true;window.getSelection()?.selectAllChildren($('#code'))}
  setTimeout(()=>$('#copy').textContent='Copy code',1200)
}
$('#play').onclick=()=>play(!playing)
$('#reset').onclick=load
window.onhashchange=load
load()
function frame(now:number){
  const dt=last?Math.min(.08,(now-last)/1000):0
  last=now
  if(playing&&current){
    current.update(dt)

  }
  orbit.update()
  renderer.render(scene,camera)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
