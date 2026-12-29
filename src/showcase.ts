import {studies} from './catalog.ts'
import {ACESFilmicToneMapping,PerspectiveCamera,Scene,WebGLRenderer} from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import type {Instance} from 'forma'
import * as recipes from './three-vfx/recipes.ts'
import source from './three-vfx/recipes.ts?javascript'

import {element as $} from './dom'
const canvas=$('canvas'),scene=new Scene()
const camera=new PerspectiveCamera(42,1,.1,400)
// Convert the linear shader output to display colors once, after additive layers blend.
const renderer=new WebGLRenderer({canvas})
renderer.toneMapping=ACESFilmicToneMapping
renderer.toneMappingExposure=1.05
const composer=new EffectComposer(renderer)
composer.addPass(new RenderPass(scene,camera))
composer.addPass(new OutputPass())
const controls=new OrbitControls(camera,canvas)
controls.enablePan=false
controls.minDistance=1
controls.maxDistance=70
let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
let active:Instance|undefined,rate=1,last=0,elapsed=0,serial=0
let selected:keyof typeof studies='solar'
let dirty=true
controls.addEventListener('change',()=>{dirty=true})
function frameStudy(){
  const [zoom,pitch,focus]=studies[selected][3]
  const distance=15/zoom*Math.max(1,1.38/camera.aspect)
  const horizontal=Math.cos(pitch)*distance
  camera.position.set(Math.sin(.37)*horizontal,2+Math.sin(pitch)*distance,Math.cos(.37)*horizontal)
  controls.target.set(0,focus,0)
  controls.update()
  dirty=true
}
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  renderer.setPixelRatio(Math.min(2,devicePixelRatio,Math.sqrt(2200000/(w*h))))
  renderer.setSize(w,h,false)
  composer.setSize(canvas.width,canvas.height)
  camera.aspect=w/h
  camera.updateProjectionMatrix()
  frameStudy()
}
resize()
new ResizeObserver(resize).observe(canvas)

async function show(id:keyof typeof studies,warmup=true){
  const request=++serial
  const changed=id!==selected
  selected=id
  active?.dispose()
  active=undefined
  $('#time').textContent=''
  $('#error').textContent=''
  if(changed)frameStudy()
  for(const button of document.querySelectorAll<HTMLButtonElement>('#titles button'))button.setAttribute('aria-pressed',String(button.value===id))
  const [title,description]=studies[id]
  $('h1').textContent=title
  $('p').textContent=description
  $('pre').textContent="import {fx} from 'forma'\n\n"+source.split('export function '+id+'() {')[1].split('\n}')[0].trim().replace('return fx.compose','const effect = fx.compose').replaceAll('\n  ','\n').replaceAll('}).','})\n    .')
  try{
    const instance=await recipes[id]().mount(scene,{renderer,camera})
    if(request!==serial){instance.dispose();return}
    active=instance
    elapsed=0
    if(warmup)for(let i=0;i<70;i++){instance.update(1/60);elapsed+=1/60}
    dirty=true
  }catch(e){
    if(request!==serial)return
    active?.dispose()
    active=undefined
    $('#error').textContent=e instanceof Error?e.message:String(e)
    console.error(e)
  }
}
for(const id of Object.keys(studies) as (keyof typeof studies)[]){
  const [title]=studies[id]
  const button=document.createElement('button')
  button.value=id;button.textContent=title
  button.onclick=()=>{history.replaceState(null,'','?recipe='+id);show(id)}
  $('#titles').append(button)
}
$('#play').textContent=playing?'Pause':'Play'
$('#play').onclick=()=>{playing=!playing;$('#play').textContent=playing?'Pause':'Play'}
$('#restart').onclick=()=>{show(selected,false);if(!playing)$('#play').click()}
$('#slow').onclick=()=>{rate=rate===1?.5:1;$('#slow').textContent=rate===1?'½ speed':'1× speed'}
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('pre').textContent!);$('#copy').textContent='Copied'}
  catch{window.getSelection()?.selectAllChildren($('pre'));$('#copy').textContent='Copy selection'}
  setTimeout(()=>$('#copy').textContent='Copy code',1600)
}
function frame(now:number){
  if(active&&(playing||dirty)){
    if(playing){
      const delta=Math.max(0,Math.min(.05,(now-last)/1000))*rate
      active.update(delta)
      elapsed+=delta
    }
    composer.render()
    $('#time').textContent=elapsed.toFixed(2)+' s'
    dirty=false
  }
  last=now
  requestAnimationFrame(frame)
}
const id=new URLSearchParams(location.search).get('recipe')
show(id&&Object.hasOwn(studies,id)?id as keyof typeof studies:'solar')
requestAnimationFrame(frame)
