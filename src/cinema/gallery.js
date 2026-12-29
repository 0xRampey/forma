import {cinemaStage,sequence} from './index.js'
import {shots} from './recipes.js'
const $=s=>document.querySelector(s)
const stage=cinemaStage($('canvas'))
const scrub=$('#time')
let current,recipe,time=0,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
let last=performance.now()
function draw(){
  stage.sample(recipe,time,$('#soft').checked)
  scrub.value=time
  $('#clock').textContent=time.toFixed(2)+' / '+recipe.duration.toFixed(2)+' s'
}
function play(on){
  playing=on
  last=performance.now()
  $('#play').textContent=on?'Pause':'Play'
}
function choose(id){
  current=shots[id]
  recipe=sequence(current.recipe)
  document.body.style.setProperty('--accent',recipe.color)
  $('h1').textContent=current.name
  $('p').textContent=current.description
  const {cues,...props}=current.recipe
  $('pre').textContent="import {sequence} from 'forma/stage'\n\nconst shot = sequence({\n"+
    Object.entries(props).map(([k,v])=>'  '+k+': '+JSON.stringify(v)+',').join('\n')+
    '\n  cues: [\n'+cues.map(cue=>'    '+JSON.stringify(cue)+',').join('\n')+'\n  ]\n})'
  for(const button of $('nav').children)button.setAttribute('aria-pressed',button.value===id)
  scrub.max=recipe.duration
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
  try{await navigator.clipboard.writeText($('pre').textContent);$('#copy').textContent='Copied'}
  catch{window.getSelection().selectAllChildren($('pre'));$('#copy').textContent='Copy selection'}
  setTimeout(()=>$('#copy').textContent='Copy code',1500)
}
function frame(now){
  if(playing){
    time=(time+Math.max(0,Math.min(.055,(now-last)/1000))*Number($('#speed').value))%recipe.duration
    draw()
  }
  last=now
  requestAnimationFrame(frame)
}
const id=new URLSearchParams(location.search).get('shot')
choose(Object.hasOwn(shots,id)?id:'flash')
requestAnimationFrame(frame)
