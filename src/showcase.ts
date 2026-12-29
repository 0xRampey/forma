import {studies} from './catalog.ts'
import {spellStage} from './three-vfx/index.ts'
import * as recipes from './three-vfx/recipes.ts'
import source from './three-vfx/recipes.ts?javascript'

import {element as $} from './dom'
const stage=spellStage($('canvas'))
let playing=true,rate=1,last=0,ready=false
async function show(key:string){
  const id=key as keyof typeof studies
  ready=false
  stage.view(...({lightning:[1.9,.15,-.35,false],fire:[2.5,.12,1.25,false],frost:[1.6,.19,.8,false],caldera:[1.1,.19,3.55,false],tidal:[1.29,.5,3,false],orrery:[1.09,.48,3,false],fountain:[1.32,.17,2,false],arc:[1.36,.13,3,false],earth:[1.58,.22,3,false],saturn:[1.5,.31,3,false],jupiter:[1.56,.15,3,false],gaia:[1.57,.21,3,false],opal:[1.57,.21,3,false],bloom:[1.57,.21,3,false],solar:[1.52,.21,3.32,false],silk:[1.69,.31,3],jelly:[1.65,.13,3.28],zero:[1.69,.21,2.7],ice:[1.65,.24,2.8],crown:[1.32,.47,1.45],seal:[1.85,.24,2.45],conduit:[1.07,.26,2.7],garden:[1.15,.55,1.6]} satisfies Record<typeof id,Parameters<typeof stage.view>>)[id] as Parameters<typeof stage.view>)
  for(const button of document.querySelectorAll<HTMLButtonElement>('#titles button'))button.setAttribute('aria-pressed',String(button.value===id))
  const [title,description]=studies[id]
  $('h1').textContent=title
  $('p').textContent=description
  $('pre').textContent="import {fx} from 'forma'\n\n"+source.split('export function '+id+'() {')[1].split('\n}')[0].trim().replace('return fx.compose','const effect = fx.compose').replaceAll('\n  ','\n').replaceAll('}).','})\n    .')
  try{
    if(!await stage.set(recipes[id]()))return
    for(let i=0;i<70;i++)stage.tick(1/60)
    ready=true
    $('#error').textContent=''
  }catch(e){$('#error').textContent=e instanceof Error?e.message:String(e);console.error(e)}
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
  try{await navigator.clipboard.writeText($('pre').textContent!);$('#copy').textContent='Copied'}
  catch{window.getSelection()?.selectAllChildren($('pre'));$('#copy').textContent='Copy selection'}
  setTimeout(()=>$('#copy').textContent='Copy code',1600)
}
function frame(now:number){
  if(ready){
    if(playing)stage.tick(Math.max(0,Math.min(.05,(now-last)/1000))*rate)
    stage.render()
    $('#time').textContent=stage.elapsed.toFixed(2)+' s'
  }
  last=now
  requestAnimationFrame(frame)
}
const id=new URLSearchParams(location.search).get('recipe')
show(id&&Object.hasOwn(studies,id)?id:'seal')
requestAnimationFrame(frame)
