import * as T from 'three'
import {fx} from 'forma'
import {arcPlayer} from './arc-player.js'
import playerSource from './arc-player.js?raw'
import {arcRecipe} from './arc-recipe.js'

const $=s=>document.querySelector(s)
const state={gravity:true,drag:true,cooling:true}
let recipe=arcRecipe(fx,state)
let toast
function message(text){
  clearTimeout(toast)
  $('output').hidden=false
  $('output').textContent=text
  toast=setTimeout(()=>$('output').hidden=true,2400)
}
const studio=await arcPlayer(T,$('#stage canvas'),recipe.mount,fps=>$('#fps').textContent=fps+' FPS')
function display(){
  for(const key in state)$('#'+key).setAttribute('aria-pressed',String(state[key]))
  $('#recipe').innerHTML=recipe.code.replace(/fx\.\w+|\.\w+(?=\()/g,'<b>$&</b>').replace(/\b\d+(?:\.\d+)?\b/g,'<span>$&</span>')
  $('#pause').textContent=studio.playing?'Pause':'Play'
  $('#fps').textContent=studio.playing?'Live':'Paused'
}
function enable(value){
  studio.setEnabled(value)
  $('#base').setAttribute('aria-pressed',String(!value))
  $('#enhanced').setAttribute('aria-pressed',String(value))
  $('#hint').textContent=value?'Move to rotate the group':'Three.js electrodes only'
  $('#code').hidden=!value
  $('#bare').hidden=value
  $('#downloads').classList.toggle('inactive',!value)
  $('#guide').hidden=!value
  for(const key in state)$('#'+key).disabled=!value
  $('#editor p').textContent=value
    ? 'Mount an arc on a Three.js group. Change how its sparks fall, slow down and cool.'
    : 'Two electrodes share a Three.js group. Rotate them to see the geometry.'
}
for(const key in state){
  $('#'+key).onclick=async()=>{
    state[key]=!state[key]
    recipe=arcRecipe(fx,state)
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
function show(text){$('dialog pre').textContent=text;$('dialog').showModal()}
async function copy(text){
  try{await navigator.clipboard.writeText(text);message('Copied to clipboard')}
  catch{show(text);window.getSelection().selectAllChildren($('dialog pre'))}
}
$('#copy').onclick=()=>copy(recipe.code)
$('#setup').onclick=()=>show(setup())
$('#close').onclick=()=>$('dialog').close()
$('#agent').onclick=$('#prompt').onclick=()=>copy('Adapt this local forma recipe to my page. Use Three.js 0.186.1. Preserve the host render loop, resize with the container, respect reduced motion and release resources on unmount. Use the local SDK package.\n\n'+setup())
let runtime
async function standalone(){
  const codeSample=recipe.code
  runtime??=await fetch('./forma-runtime.txt').then(r=>{if(!r.ok)throw Error('Runtime unavailable');return r.text()})
  if(!runtime.includes('FormaRuntime'))throw Error('Invalid runtime')
  const code=runtime+'\n;'+playerSource.replace('export async function','async function')+
    '\nconst {fx}=FormaRuntime;\narcPlayer(FormaRuntime,document.querySelector("canvas"),async rig=>{\n'+codeSample+'\nreturn arc\n});'
  return '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Forma</title><style>body{margin:0;background:#000}canvas{display:block;width:100vw;height:100svh;touch-action:none}</style><canvas></canvas><script>'+code.replace(/<\/script/gi,'<\\/script')+'</script>'
}
async function exportHTML(download){
  try{
    const html=await standalone()
    if(!download)return copy(html)
    const url=URL.createObjectURL(new Blob([html],{type:'text/html'}))
    const link=document.createElement('a')
    link.href=url;link.download='forma.html';link.click()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
  }catch(error){message(error.message)}
}
$('#save').onclick=$('#export').onclick=()=>exportHTML(true)
$('#html').onclick=()=>exportHTML(false)
