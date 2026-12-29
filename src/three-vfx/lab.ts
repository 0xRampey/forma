import {fx} from './index.ts'

import {stage} from './stage.ts'
import './lab.css'

document.title = 'Cyclone · Forma'
document.body.innerHTML = `
<header><h1>Forma</h1><span class="brand">Cyclone / Comparison</span>
<div class="actions"><a href="vfx-lab.html">← Composer</a><button id="reset">Match original</button><button class="accent" id="copy">Copy code</button></div></header>
<div class="pair"><canvas aria-label="Two synchronized Cyclone casts"></canvas>
<div class="label"><b>A</b>Three.js VFX <small>Original</small></div>
<div class="label secondary"><b>B</b>fx.compose <small>Live recipe</small></div>
<span class="guide">Drag to orbit · Scroll to zoom</span></div>
<div class="transport"><button id="play">Pause</button><button id="again" aria-label="Restart">Restart</button>
<input type="range" aria-label="Time" id="seek" min="0" max="360" step="1" value="0"><span id="clock"></span>
<select id="speed" aria-label="Speed"><option value=".25">¼×</option><option value=".5">½×</option><option value="1" selected>1×</option></select></div>
<div class="workbench"><div id="cycloneControls"></div><pre id="recipe"></pre></div>`
const $=(id:string)=>document.getElementById(id) as HTMLInputElement
const solo=new URLSearchParams(location.search).has('firestorm')
if(solo){
  document.title='Fire tornado · Forma'
  document.querySelector('.brand')!.textContent='Fire tornado / Live recipe'
  document.querySelector('.pair')!.classList.add('solo')
  document.querySelector('canvas')!.ariaLabel='Fire tornado'
  document.querySelectorAll('.label').forEach(n=>n.remove())
  $('reset').textContent='Reset recipe'
  document.querySelector('.actions')!.insertAdjacentHTML('afterbegin','<a href="?cyclone">Cyclone A/B</a>')
}
const specs = solo ? [
  ['tube','Height','height',3,10,.1,7.6,'m'],
  ['flame','Flame','intensity',.1,2,.05,.65,'×'],
  ['flame','Rising wisps','speed',.1,2,.05,1.2,'×'],
  ['embers','Embers','count',0,1800,20,840,''],
  ['light','Firelight','intensity',0,450,5,165,''],
  ['distortion','Heat haze','strength',0,2,.05,.45,'×']
] : [
  ['tube','Funnel','height',2,12,.1,7.6,'m'],
  ['filaments','Ribbons','count',0,18,1,9,''],
  ['swarm','Debris','count',0,192,1,110,''],
  ['ground','Ground scour','reach',.1,3,.1,1.5,'×']
]
const cycloneControls = specs.map(([kind,label,key,min,max,step,value,unit],i)=>{
  const card = document.createElement('div')
  card.innerHTML = `<label><input type="checkbox" checked ${i?'':'disabled'}>${label}</label><output></output>
    <input aria-label="${label}" type="range" min="${min}" max="${max}" step="${step}" value="${value}">`
  $('cycloneControls').append(card)
  return {kind,key,unit,value,toggle:card.firstElementChild!.firstElementChild as HTMLInputElement,slider:card.lastElementChild as HTMLInputElement,output:card.querySelector('output')!}
})
function recipe(){
  const layers=[],lines=[]
  for(const [i,{kind,key,slider,toggle,output,unit}] of cycloneControls.entries()){
    slider.disabled = !toggle.checked
    output.textContent = toggle.checked ? slider.value+unit : 'Off'
    if(!toggle.checked) continue
    if(solo){
      const value=Number(slider.value)
      const options=[{id:'wind',height:value,bare:true,skirt:1.45,mouth:2.65,rise:1.45},{intensity:value},
        {speed:value,scale:1.35,intensity:.29},{count:value},{intensity:value},{strength:value}][i]
      const method=['','wrap','wrap','orbit','follow','follow'][i]
      const part=fx[kind](options)
      layers.push(method ? part[method]('wind') : part)
      const args=Object.entries(options).map(([k,v])=>k+': '+JSON.stringify(v)).join(', ')
      lines.push('  fx.'+kind+'({ '+args+' })'+(method?'.'+method+'("wind")':'')+',')
      continue
    }
    layers.push(fx[kind]({[key]:Number(slider.value)}))
    lines.push('  fx.'+kind+'({ '+key+': '+slider.value+' }),')
  }
  $('recipe').textContent = [solo?'const fire = fx.compose(':'const cyclone = fx.compose(',...lines,')'].join('\n')
  return fx.compose(...layers)
}
const {create,render}=stage(document.querySelector('canvas')!)
const pair=solo?[create(recipe())]:[create(),create(recipe())]
let step=0, playing=true, previous=performance.now(), fraction=0
function advance(view:ReturnType<typeof create>,to:number,from=0){
  for(let i=from+1;i<=to;i++) view.tick(i/60,1/60)
}
function seek(to:number){
  for(const view of pair){
    if(to<step || !to) view.reset()
    advance(view,to,to<step?0:step)
  }
  step=to
  $('seek').value=String(step)
  $('clock').textContent=(step/60).toFixed(2)+' / 6 s'
}
function edit(event?:Event){
  if(!solo && (event?.target as HTMLInputElement|undefined)?.type==='range'){
    const index = cycloneControls.findIndex(c=>c.slider===event?.target)
    const layer = cycloneControls[index]
    const next = layer.kind==='filaments'?{values:{wallRibbons:Number(layer.slider.value)}}:fx[layer.kind]({[layer.key]:Number(layer.slider.value)})
    Object.assign(pair[1].config,next.values)
    recipe()
    pair[1].reset()
    advance(pair[1],step)
    return
  }
  const next=create(recipe())
  pair.at(-1)!.dispose()
  pair[pair.length-1]=next
  advance(next,step)
}
$('cycloneControls').oninput=edit
$('reset').onclick=()=>{
  cycloneControls.forEach(c=>{c.toggle.checked=true;c.slider.value=String(c.value)})
  edit()
}
$('copy').onclick=async()=>{
  const source = "import {fx} from 'forma/stage'\n"+$('recipe').textContent
  try{await navigator.clipboard.writeText(source);$('copy').textContent='Copied'}
  catch{ $('recipe').textContent=source; window.getSelection()?.selectAllChildren($('recipe')); $('copy').textContent='Press ⌘C' }
  setTimeout(()=>$('copy').textContent='Copy code',1600)
}
function play(active:boolean){playing=active;$('play').textContent=active?'Pause':'Play'}
$('play').onclick=()=>play(!playing)
$('again').onclick=()=>{seek(0);play(true)}
$('seek').oninput=e=>{play(false);seek(+(e.target as HTMLInputElement).value)}
seek(solo?102:116)
function frame(now:number){
  const dt=Math.min(.1,Math.max(0,(now-previous)/1000))
  previous=now
  if(playing){
    fraction+=dt*60*Number($('speed').value)
    const count=Math.floor(fraction)
    fraction-=count
    if(count) seek((step+count)%360)
  }
  render(pair)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
