import {spellStage} from './three-vfx/index.js'
import * as recipes from './three-vfx/recipes.js'
import source from './three-vfx/recipes.js?raw'

const $=s=>document.querySelector(s)
const stage=spellStage($('canvas'))
const studies={
  lightning:["Lightning","Branching electricity and cooling sparks. Open Elements to shape the bolt."],
  frost:["Ice","A frost field, growing crystals and a veil of mist. Open Elements to shatter the ice."],
  fire:["Fire","Orbit the volumetric flame or open Elements to compare styles."],
  caldera:['Caldera','Molten rock arcs over the crater. Hot ash rises and cools as lava flows down the ridges.'],
  tidal:['Tidal capture','Gravity stretches 16,000 particles into a stream. The closest particles fall in first.'],
  orrery:['Orrery','Three worlds travel at different speeds. Their trails trace the same orbit equations that move them.'],
  fountain:['Gold rain','Sparks rise in a cone, slow under drag and gravity, then cool as they fall.'],
  arc:['Arc bloom','Sparks leave a branching discharge, cool from white to amber and fall. Drag to see their paths in depth.'],
  earth:['Earth','Orbit toward the night side to see city lights and flashes in the clouds.'],
  saturn:['Saturn','Orbit through the rings’ plane to see the shadow on the cloud tops and the shadow across the rings.'],
  jupiter:['Jupiter','Follow the Great Red Spot as it turns through bands of turbulent cloud.'],
  gaia:['Aurelia','Gold veins pulse across a living ocean. The same field shapes its surface and colors its depths.'],
  opal:['Opal tide','The same shader with larger folds, a violet palette and a continuous current.'],
  bloom:['Pulse','A wave of light travels across the folds of a cellular membrane. Drag to orbit.'],
  solar:['Sun','Follow a plume as it lifts from the surface, twists and falls back into the star. Drag to orbit.'],
  silk:['Living Silk','One continuous ribbon folds through a trefoil knot. Drag to look through its loops.'],
  jelly:['Moon jelly','Watch the bell contract while two layers of streamers drift beneath it.'],
  zero:['Absolute Zero','A floating drop freezes from the inside. Its shell splits apart, leaving a single blue spark.'],
  ice:['Winter’s eye','A band of ice grows around a dark sphere. Orbit the scene to see the shards emerge on the far side.'],
  crown:['Glacial crown','Frost spreads across the floor. A veil rises inside the ring as the ice fractures.'],
  seal:['Crystal seal','A spectral chain tightens around the core. Crystals grow along its links until the seal breaks.'],
  conduit:['Live wire','Two moving anchors pull the chain taut. Electrical filaments sample the same curve as the links.'],
  garden:['Frost bloom','Frost spreads across the floor. Crystals emerge behind its edge and climb a spiral.']
}
let playing=true,rate=1,last=0,ready=false
async function show(id){
  ready=false
  stage.view(...({caldera:[1.1,.19,3.55,false],tidal:[1.29,.5,3,false],orrery:[1.09,.48,3,false],fountain:[1.32,.17,2,false],arc:[1.36,.13,3,false],earth:[1.58,.22,3,false],saturn:[1.5,.31,3,false],jupiter:[1.56,.15,3,false],gaia:[1.57,.21,3,false],opal:[1.57,.21,3,false],bloom:[1.57,.21,3,false],solar:[1.52,.21,3.32,false],silk:[1.69,.31,3],jelly:[1.65,.13,3.28],zero:[1.69,.21,2.7],ice:[1.65,.24,2.8],crown:[1.32,.47,1.45],seal:[1.85,.24,2.45],conduit:[1.07,.26,2.7],garden:[1.15,.55,1.6]})[id])
  for(const button of document.querySelectorAll('#titles button'))button.setAttribute('aria-pressed',String(button.value===id))
  const [title,description]=studies[id]
  $('h1').textContent=title
  $('p').textContent=description
  $('pre').textContent="import {fx} from 'forma-vfx/three'\n\n"+source.split('export function '+id+'()')[1].split('\n}')[0].slice(2).trim().replace('return fx.compose','const effect = fx.compose').replaceAll('\n  ','\n').replaceAll('}).','})\n    .')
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
