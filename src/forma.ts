import * as T from 'three'
import {fx} from 'forma'
import {arcPlayer} from './arc-player.ts'
import playerSource from './arc-player.ts?javascript'
import {arcRecipe} from './arc-recipe.ts'

import {element as $} from './dom'
import {settings} from './studies'
const values=settings['arc-forge']
const state={gravity:true,drag:true,cooling:true}
let recipe=arcRecipe(fx,state,values)
const keys=Object.keys(state) as (keyof typeof state)[]
let toast:number
function message(text:string){
  clearTimeout(toast)
  $('output[role=status]').hidden=false
  $('output[role=status]').textContent=text
  toast=setTimeout(()=>$('output[role=status]').hidden=true,2400)
}
const studio=await arcPlayer(T,$('#stage canvas'),recipe.mount,fps=>$('#fps').textContent=fps+' FPS')
function display(){
  for(const key of keys)$('#'+key).setAttribute('aria-pressed',String(state[key]))
  $('#recipe').innerHTML=recipe.code.replace(/fx\.\w+|\.\w+(?=\()/g,'<b>$&</b>').replace(/\b\d+(?:\.\d+)?\b/g,'<span>$&</span>')
  $('#pause').textContent=studio.playing?'Pause':'Play'
  $('#fps').textContent=studio.playing?'Live':'Paused'
}
function enable(value:boolean){
  studio.setEnabled(value)
  $('#base').setAttribute('aria-pressed',String(!value))
  $('#enhanced').setAttribute('aria-pressed',String(value))
  $('#hint').textContent=value?'Move to rotate the group':'Three.js electrodes only'
  $('#code').hidden=!value
  $('#bare').hidden=value
  for(const input of document.querySelectorAll<HTMLInputElement>('#ranges input'))input.disabled=!value
  $<HTMLButtonElement>('#reset').disabled=!value
  $('#downloads').classList.toggle('inactive',!value)
  $('#guide').hidden=!value
  for(const key of keys)$<HTMLButtonElement>('#'+key).disabled=!value
  $('#editor p').textContent=value
    ? 'Mount an arc on a Three.js group. Change how its sparks fall, slow down and cool.'
    : 'Two electrodes share a Three.js group. Rotate them to see the geometry.'
}
$('#parameters').addEventListener('change-arc',async e=>{
  const key=(e as CustomEvent<string>).detail
  for(const name of keys)if(!key||name===key)state[name]=true
  recipe=arcRecipe(fx,state,values)
  display()
  await studio.replace(recipe.mount)
})
for(const key of keys){
  $('#'+key).onclick=async()=>{
    state[key]=!state[key]
    recipe=arcRecipe(fx,state,values)
    enable(true)
    display()
    await studio.replace(recipe.mount)
  }
}
$('#base').onclick=()=>enable(false)
$('#enhanced').onclick=()=>enable(true)
$('#pause').onclick=()=>{studio.toggle();display()}
$('#full').hidden=!document.fullscreenEnabled
$('#full').onclick=async()=>{
  if(document.fullscreenElement)await document.exitFullscreen()
  else await $('#stage').requestFullscreen()
}
display()
function setup(){
  return `import * as THREE from 'three'
import { fx } from 'forma'

// Use your existing Three.js scene or any Object3D.
const rig = new THREE.Group()
scene.add(rig)

${recipe.code}

// In your existing frame loop, before renderer.render(scene, camera)
arc.update(dt)

// Call arc.dispose() when removing the effect.
`
}
function show(text:string){$('dialog pre').textContent=text;$('dialog').showModal()}
async function copy(text:string){
  try{await navigator.clipboard.writeText(text);message('Copied to clipboard')}
  catch{show(text);window.getSelection()?.selectAllChildren($('dialog pre'))}
}
$('#copy').onclick=()=>copy(recipe.code)
$('#setup').onclick=()=>show(setup())
$('#agent').onclick=$('#prompt').onclick=()=>copy('Adapt this local forma recipe to my page. Use Three.js 0.186.1. Preserve the host render loop, resize with the container, respect reduced motion and release resources on unmount. Use the local SDK package.\n\n'+setup())
let runtime:string|undefined
async function standalone(){
  const codeSample=recipe.code
  runtime??=await fetch('./forma-runtime.txt').then(r=>{if(!r.ok)throw Error('Runtime unavailable');return r.text()})
  if(!runtime?.includes('FormaRuntime'))throw Error('Invalid runtime')
  const code=runtime+'\n;'+playerSource.replace('export async function','async function')+
    '\nconst {fx}=FormaRuntime;\narcPlayer(FormaRuntime,document.querySelector("canvas"),async rig=>{\n'+codeSample+'\nreturn arc\n});'
  return '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Forma</title><style>body{margin:0;background:#000}canvas{display:block;width:100vw;height:100svh;touch-action:none}</style><canvas></canvas><script>'+code.replace(/<\/script/gi,'<\\/script')+'</script>'
}
async function exportHTML(download:boolean){
  try{
    const html=await standalone()
    if(!download)return copy(html)
    const url=URL.createObjectURL(new Blob([html],{type:'text/html'}))
    const link=document.createElement('a')
    link.href=url;link.download='forma.html';link.click()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
  }catch(error){message(error instanceof Error?error.message:String(error))}
}
$('#save').onclick=$('#export').onclick=()=>exportHTML(true)
$('#html').onclick=()=>exportHTML(false)
