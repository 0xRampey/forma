import * as T from 'three'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {create} from './reaction-recipe.ts'
import code from './reaction-recipe.ts?javascript'

import {element as find} from './dom'
const canvas=find('canvas')
const renderer=new T.WebGLRenderer({canvas})
renderer.setClearColor(0x030510)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1.5,.1,20)
camera.position.z=6.3
const composer=new EffectComposer(renderer)
composer.addPass(new RenderPass(scene,camera))
composer.addPass(new UnrealBloomPass(new T.Vector2(1440,960),.26,.18,.76))
composer.addPass(new OutputPass())
const {effect,skin,select}=await create(scene,renderer)
let paused=false,spin=true,last=0
const buttons=document.querySelectorAll<HTMLButtonElement>('#controls button')
function choose(id:string){
  select(id)
  for(const b of buttons)b.ariaPressed=String(b.id===id)
}
for(const b of buttons)b.onclick=()=>choose(b.id)
if(location.hash==='#basalt')choose('basalt')
find('#play').onclick=()=>{
  paused=!paused
  find('#play').textContent=paused?'Resume growth':'Pause growth'
}
find('#rotate').onclick=()=>{
  spin=!spin
  find('#rotate').textContent=spin?'Stop spin':'Spin'
}
const ray=new T.Raycaster()
function paint(e:PointerEvent){
  const {left,top,width,height}=canvas.getBoundingClientRect()
  ray.setFromCamera(new T.Vector2(2*(e.clientX-left)/width-1,1-2*(e.clientY-top)/height),camera)
  const hit=ray.intersectObject(skin.object.children.find((m:import('three').Object3D)=>m.visible)!)[0]
  if(hit?.uv)skin.seed(hit.uv.x,hit.uv.y)
}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);paint(e)}
canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))paint(e)}
find('pre').textContent=code+'\n// effect.update(deltaSeconds)\n// skin.seed(u,v)\n// select("basalt")'
find('#copy').onclick=async()=>{
  await navigator.clipboard.writeText(find('pre').textContent!)
  find('#copy').textContent='Copied'
}
function render(now:number){
  const dt=last?Math.min(.1,(now-last)/1000):0
  last=now
  if(!paused)effect.update(dt)
  if(spin)skin.object.rotation.y+=dt*.23
  composer.render()
  requestAnimationFrame(render)
}
requestAnimationFrame(render)
