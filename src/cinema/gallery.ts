import {cinemaStage,sequence} from './index.ts'
import {shots} from './recipes.ts'
import {element as $} from '../dom'
const stage=cinemaStage($('canvas'))
const scrub=$<HTMLInputElement>('#time')
let current:typeof shots[string],recipe:ReturnType<typeof sequence>,time=0,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
let last=performance.now()
function draw(){
  stage.sample(recipe,time,$<HTMLInputElement>('#soft').checked)
  scrub.valueAsNumber=time
  $('#clock').textContent=time.toFixed(2)+' / '+recipe.duration.toFixed(2)+' s'
}
function play(on:boolean){
  playing=on
  last=performance.now()
  $('#play').textContent=on?'Pause':'Play'
}
function choose(id:string){
  current=shots[id]
  recipe=sequence(current.recipe)
  document.body.style.setProperty('--accent',recipe.color)
  $('h1').textContent=current.name
  $('p').textContent=current.description
  const {cues,...props}=current.recipe
  $('pre').textContent="import {sequence} from 'forma/stage'\n\nconst shot = sequence({\n"+
    Object.entries(props).map(([k,v])=>'  '+k+': '+JSON.stringify(v)+',').join('\n')+
    '\n  cues: [\n'+cues.map(cue=>'    '+JSON.stringify(cue)+',').join('\n')+'\n  ]\n})'
  for(const button of $('nav').querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.value===id))
  scrub.max=String(recipe.duration)
  time=playing?0:current.beat
  play(playing)
  draw()
}
for(const [id,shot] of Object.entries(shots)){
  const button=document.createElement('button')
  button.textContent=shot.name;button.value=id
  button.onclick=()=>{history.replaceState(null,'','?shot='+id);choose(id)}
  $('nav').append(button)
}
$('#soft').onchange=draw
$('#play').onclick=()=>play(!playing)
$('#replay').onclick=()=>{time=0;play(true);draw()}
$('#beat').onclick=()=>{play(false);time=current.beat;draw()}
scrub.oninput=()=>{play(false);time=Number(scrub.value);draw()}
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('pre').textContent!);$('#copy').textContent='Copied'}
  catch{window.getSelection()?.selectAllChildren($('pre'));$('#copy').textContent='Copy selection'}
  setTimeout(()=>$('#copy').textContent='Copy code',1500)
}
function frame(now:number){
  if(playing){
    time=(time+Math.max(0,Math.min(.055,(now-last)/1000))*Number($<HTMLInputElement>('#speed').value))%recipe.duration
    draw()
  }
  last=now
  requestAnimationFrame(frame)
}
const id=new URLSearchParams(location.search).get('shot')
choose(id&&Object.hasOwn(shots,id)?id:'flash')
requestAnimationFrame(frame)
