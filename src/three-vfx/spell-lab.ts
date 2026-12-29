import {fx} from './index.ts'

import {ABILITIES,SCHOOLS} from './spells.ts'
import {spellStage} from './spell-stage.ts'
import './spell-lab.css'
import {surface,frost,horizon,capture} from './surfaces.ts'
import {orbit} from './orbit.ts'


const $=(id:string)=>document.getElementById(id) as HTMLInputElement
document.title='Spell library · Forma'
document.body.innerHTML=`
<header><h1>Forma</h1><span class="brand">Spell library</span>
<div class="actions"><a href="?firestorm">Fire tornado</a><a href="?cyclone">Cyclone A/B</a><a href="vfx-lab.html">Composer</a>
<button class="accent" id="copy">Copy code</button></div></header>
<div class="desk">
<div class="catalog">
<div class="heading">Spells <span id="total"></span></div>
<select id="remix" aria-label="Remixes"><option value="">Original spells</option></select>
<input id="search" type="search" placeholder="Search spells…" aria-label="Search spells">
<select id="school" aria-label="School"><option value="">All schools</option></select>
<div id="list"></div>
</div>
<div class="viewer">
<div class="screen"><canvas aria-label="Live spell"></canvas>
<div class="description"><span id="category"></span><h1 id="title"></h1><p id="detail"></p></div>
<div id="status" role="status"></div><div class="help">Drag to orbit · Scroll to zoom</div></div>
<div class="bar"><button id="play">Pause</button><button id="again">Recast</button>
<select id="speed" aria-label="Speed"><option value=".25">¼×</option><option value=".5">½×</option><option value="1" selected>1×</option></select>
<span id="phase"></span><span id="clock"></span></div>
</div>
<div class="mix"><div class="heading">Compose <button id="clear">Clear layers</button></div>
<label class="anchor">Attach layers to<select id="anchor"><option value="cast">Moving spell</option><option value="cast.impact">Impact point</option><option value="cast.origin">Cast origin</option></select></label>
<div id="layersList"></div>
<div class="heading codeTitle">Recipe</div><pre id="code"></pre>
</div></div>`
const stage=spellStage(document.querySelector('canvas')!)
const query=new URLSearchParams(location.search)
let selected=ABILITIES.find(x=>x.id===query.get('spell'))??ABILITIES[3]
let playing=true,ready=false,loading=0,previous=performance.now()
type Remix={name:string;id:string;anchor:string;values:number[];tune?:Record<string,number>;seconds?:number;paint?:'frost'|'horizon'|'capture';orbit?:Parameters<typeof orbit>[0]}
const remixes:Record<string,Remix>={
  inferno:{name:'Solar prison',id:'snare',anchor:'cast.impact',values:[620,.8,145,.4],orbit:{radius:3.5,tilt:.56,height:1.7,color:'#ff5910'}},
  astral:{name:'Astral winter',id:'glacier',anchor:'cast.impact',values:[0,0,0,0],tune:{snapTime:.85,sweepTime:1.1,mistRate:70,glitterRate:25,glow:.75},paint:'frost'},
  nova:{name:'Event horizon',id:'singularity',anchor:'cast',values:[0,0,0,0],paint:'capture',seconds:8},
  halo:{name:'Astral winter · original mix',id:'glacier',anchor:'cast.impact',values:[0,0,0,0],tune:{snapTime:.72,sweepTime:.8},paint:'frost',orbit:{color:'#19eeff',radius:4,tilt:.38,speed:1.45,height:2,rings:3}},
  gravity:{name:'Event horizon · original mix',id:'singularity',anchor:'cast.impact',values:[0,0,0,0],tune:{lensOpacity:0,lensStrength:0},paint:'horizon',orbit:{color:'#ffab29',radius:3.4,tilt:.26,speed:1.8,height:1.85}},
  ember:{name:'Phoenix gate',id:'astralgate',anchor:'cast.impact',values:[880,.95,185,.75],orbit:{color:'#ff3409',radius:3,tilt:1.28,speed:.48,height:2.2}}
}
for(const [key,item] of Object.entries(remixes))(document.getElementById('remix') as HTMLSelectElement).add(new Option(item.name,key))
let custom:Remix['orbit']
const layers=[
  ['embers','Embers','count',20,1200,20,320,'orbit'],
  ['flame','Flame','intensity',.05,1.5,.05,.55,'wrap'],
  ['light','Firelight','intensity',5,300,5,95,'follow'],
  ['distortion','Heat haze','strength',.1,2,.1,.8,'follow']
].map(([kind,label,key,min,max,step,value,method])=>{
  const div=document.createElement('div')
  div.innerHTML=`<label><input type="checkbox">${label}</label><output></output>
  <input type="range" aria-label="${label}" min="${min}" max="${max}" step="${step}" value="${value}">`
  $('layersList').append(div)
  return {kind,key,method,enabled:div.querySelector('input')!,slider:div.lastElementChild as HTMLInputElement,output:div.querySelector('output')!}
})

function applyRemix(id:string){
  const item=remixes[id]
  $('remix').value=item?id:''
  custom=item?.orbit
  if(item)selected=ABILITIES.find(a=>a.id===item.id)??selected
  $('anchor').value=item?.anchor??'cast'
  layers.forEach((l,i)=>{
    l.enabled.checked=!!item?.values[i]
    if(l.enabled.checked)l.slider.value=String(item.values[i])
  })
}
applyRemix(query.get('remix')??'')
$('remix').onchange=()=>{
  applyRemix($('remix').value)
  $('search').value=$('school').value=''
  history.replaceState(null,'','?spell='+selected.id+($('remix').value?'&remix='+$('remix').value:''))
  list()
  refresh(true)
}
for(const school of SCHOOLS)(document.getElementById('school') as HTMLSelectElement).add(new Option(school.label,school.id))
function list(){
  $('list').replaceChildren()
  const search=$('search').value.trim().toLowerCase()
  for(const item of ABILITIES){
    if($('school').value && item.school!==$('school').value)continue
    if(![item.label,item.school,item.id].join(' ').toLowerCase().includes(search))continue
    const button=document.createElement('button')
    button.textContent=item.label
    button.style.setProperty('--school',item.accent)
    button.setAttribute('aria-pressed',String(item===selected))
    button.onclick=()=>{
      if(item===selected && ready && !$('remix').value){stage.replay();return}
      selected=item
      $('remix').value=''
      history.replaceState(null,'','?spell='+item.id)
      list()
      refresh(true)
    }
    $('list').append(button)
  }
  $('total').textContent=$('list').childElementCount+' / '+ABILITIES.length
  if(!$('list').childElementCount)$('list').textContent='No matching spells'
}
$('search').oninput=list
$('school').onchange=list
list()
$('list').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})

async function refresh(restart=false){
  const token=++loading
  const target=$('anchor').value
  const preset=remixes[$('remix').value]
  const tune=preset?.tune??{}
  const parts:object[]=[preset?.seconds?fx.timeline({seconds:preset.seconds}):fx.spell(selected.id,{tune})]
  const lines=['const effect = fx.compose(', '  fx.spell("'+selected.id+'"'+(preset?.tune?', { tune: '+JSON.stringify(tune)+' }':'')+'),']
  if(preset?.seconds)lines[1]='  fx.timeline({ seconds: '+preset.seconds+' }),'
  for(const {kind,key,method,enabled,slider,output} of layers){
    output.textContent=slider.value
    slider.disabled=!enabled.checked
    if(!enabled.checked)continue
    parts.push(fx[kind]({[key]:+slider.value})[method](target))
    lines.push('  fx.'+kind+'({ '+key+': '+slider.value+' })\n    .'+method+'("'+target+'"),')
  }
  if(preset?.paint){
    const ice=preset.paint==='frost'
    const options=ice?{radius:6.8}:{facing:'camera',radius:preset.seconds?6.65:5.1,height:1.85}
    parts.push(fx.object(()=>surface({frost,horizon,capture}[preset.paint!],options)).follow(target))
    lines.push('  fx.object(() => surface('+preset.paint+', '+JSON.stringify(options)+'))\n    .follow("'+target+'"),')
  }
  if(custom){
    parts.push(fx.object(()=>orbit(custom)).follow(target))
    lines.push('  fx.object(() => orbit('+JSON.stringify(custom)+'))\n    .follow("'+target+'"),')
  }
  $('code').textContent=[...lines,')'].join('\n')
  $('title').textContent=remixes[$('remix').value]?.name??selected.label
  $('detail').textContent=preset?.seconds?'A star loses its orbit and feeds the disk.':selected.blurb
  $('category').textContent=preset?.seconds?'Shader · 8 seconds':(custom?selected.label+' · ':'')+selected.school+' · '+selected.cast
  $('category').style.color=selected.accent
  if(restart){ready=false;$('status').textContent='Loading spell…'}
  try{
    await stage.set(fx.compose(...parts))
    if(token!==loading)return
    if(restart || preset?.seconds){
      stage.replay()
      for(let i=0;i<12;i++)stage.tick(1/60)
    }
    ready=true
    previous=performance.now()
    $('status').textContent=''
  }catch(error){
    if(token===loading){ready=false;$('status').textContent=error instanceof Error?error.message:String(error)}
    console.error(error)
  }
}
$('layersList').oninput=()=>refresh()
$('anchor').onchange=()=>refresh()
$('clear').onclick=()=>{custom=undefined;$('remix').value='';layers.forEach(l=>l.enabled.checked=false);refresh()}
$('play').onclick=()=>{playing=!playing;$('play').textContent=playing?'Pause':'Play'}
$('again').onclick=()=>{stage.replay();stage.tick(1/60)}
$('copy').onclick=async()=>{
  const paint=remixes[$('remix').value]?.paint
  const source=(paint?"import {surface,"+paint+"} from 'forma/stage'\n":"")+(custom?"import {orbit} from 'forma/stage'\n":"")+"import {fx} from 'forma/stage'\n"+$('code').textContent
  try{await navigator.clipboard.writeText(source);$('copy').textContent='Copied'}
  catch{$('code').textContent=source;window.getSelection()?.selectAllChildren($('code'));$('copy').textContent='Press ⌘C'}
  setTimeout(()=>$('copy').textContent='Copy code',1600)
}
function frame(now:number){
  const dt=Math.max(0,Math.min(.05,(now-previous)/1000))
  previous=now
  if(ready){
    try{
      if(playing)stage.tick(dt*Number($('speed').value))
      stage.render()
      $('phase').textContent=stage.phase
      $('clock').textContent=stage.elapsed.toFixed(2)+' s'
    }catch(error){ready=false;$('status').textContent=error instanceof Error?error.message:String(error);console.error(error)}
  }
  requestAnimationFrame(frame)
}
refresh(true)
requestAnimationFrame(frame)
