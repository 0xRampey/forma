import {spellStage} from './three-vfx/index.js'
import * as recipes from './three-vfx/recipes.js'
import source from './three-vfx/recipes.js?raw'

const $=s=>document.querySelector(s)
const stage=spellStage($('canvas'))
const studies={
  seal:['Crystal seal','A spectral chain tightens around the core. Crystals grow along its links until the seal breaks.'],
  conduit:['Live wire','Two moving anchors pull the chain taut. Electrical filaments sample the same curve as the links.'],
  garden:['Frost bloom','Frost spreads across the floor. Crystals emerge behind its edge and climb a spiral.']
}
let playing=true,rate=1,last=0,ready=false
async function show(id){
  ready=false
  stage.view(...({seal:[1.85,.24,2.45],conduit:[1.07,.26,2.7],garden:[1.15,.55,1.6]})[id])
  for(const button of document.querySelectorAll('#titles button'))button.setAttribute('aria-pressed',String(button.value===id))
  const [title,description]=studies[id]
  $('h1').textContent=title
  $('p').textContent=description
  $('pre').textContent="import {fx} from 'vfx-sdk'\n\n"+source.split('export function '+id+'()')[1].split('\n}')[0].slice(2).trim().replace('return fx.compose','const effect = fx.compose').replaceAll('\n  ','\n').replaceAll('}).','})\n    .')
  try{
    if(!await stage.set(recipes[id]()))return
    for(let i=0;i<70;i++)stage.tick(1/60)
    ready=true
    $('#error').textContent=''
  }catch(e){$('#error').textContent=e.message;console.error(e)}
}
for(const [id,[title]] of Object.entries(studies)){
  const button=document.createElement('button')
  button.value=id;button.textContent=title
  button.onclick=()=>{history.replaceState(null,'','?recipe='+id);show(id)}
  $('#titles').append(button)
}
$('#play').onclick=()=>{playing=!playing;$('#play').textContent=playing?'Pause':'Play'}
$('#restart').onclick=()=>{stage.replay();if(!playing)$('#play').click()}
$('#slow').onclick=()=>{rate=rate===1?.5:1;$('#slow').textContent=rate===1?'½ speed':'1× speed'}
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('pre').textContent);$('#copy').textContent='Copied'}
  catch{window.getSelection().selectAllChildren($('pre'));$('#copy').textContent='Copy selection'}
  setTimeout(()=>$('#copy').textContent='Copy code',1600)
}
function frame(now){
  if(ready){
    if(playing)stage.tick(Math.max(0,Math.min(.05,(now-last)/1000))*rate)
    stage.render()
    $('#time').textContent=stage.elapsed.toFixed(2)+' s'
  }
  last=now
  requestAnimationFrame(frame)
}
const id=new URLSearchParams(location.search).get('recipe')
show(Object.hasOwn(studies,id)?id:'seal')
requestAnimationFrame(frame)
