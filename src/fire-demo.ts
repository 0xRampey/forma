import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {fx} from 'forma'
import {element as $} from './dom'
const canvas=$('canvas')
const renderer=new T.WebGLRenderer({canvas,antialias:true})
renderer.setClearColor(0x070609)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1.5,.05,50)
const controls=new OrbitControls(camera,canvas)
controls.target.set(0,1.25,0)
controls.enablePan=false
controls.minDistance=3
controls.maxDistance=9
controls.maxPolarAngle=Math.PI*.51
let mode='',effect:import('forma').Instance,paused=false,last=0,elapsed=0
const descriptions:Record<string,string>={volume:'A flame with depth. Orbit to see rising folds from different angles.',anime:'The original cel-shaded flame faces the camera. Its silhouette is drawn by a shader.',pair:'Volumetric fire on the left, Anime Fire on the right. Drag to compare their silhouettes.'}
async function refresh(next=mode){
  if(next!==mode){
    camera.position.set(0,1.85,next==='pair'?5.3:4.85)
    controls.update()
    mode=next
  }
  for(const b of document.querySelectorAll<HTMLButtonElement>('#controls button'))b.ariaPressed=String(b.id===mode)
  $('#desc').textContent=descriptions[mode]
  $<HTMLInputElement>('#wind').disabled=mode==='anime'
  const options:Record<string,number>={}
  for(const input of document.querySelectorAll('input')){
    const n=Number(input.value)
    ;(input.nextElementSibling as HTMLOutputElement).value=n.toFixed(2)
    if(n!==Number(input.defaultValue))options[input.id]=n
  }
  const anime:Record<string,string|number>={...options,style:'anime'}
  delete anime.wind
  const parts:Record<string,any>[]=mode==='pair'?[{...options,position:[-1.18,0,0]},{...anime,position:[1.18,0,0]}]:[mode==='anime'?anime:options]
  const layers:import('forma').Layer[]=[],lines:string[]=[]
  const sparks={count:95,speed:5.2,gravity:0,drag:1.6,heat:3900,cone:.33,trail:.02,lifetime:1}
  parts.forEach((o,i)=>{
    const hasSparks=$('#sparks').ariaPressed==='true'
    if(hasSparks)o.id='flame'+i
    layers.push(fx.fire(o))
    lines.push('fx.fire('+(Object.keys(o).length?JSON.stringify(o):'')+')')
    if(hasSparks){
      layers.push(fx.particles(sparks).emitFrom(o.id))
      lines.push('fx.particles('+JSON.stringify(sparks)+').emitFrom("'+o.id+'")')
    }
  })
  const recipe=lines.join(',\n  ')
  $('pre').textContent="import {fx} from 'forma'\n\nconst fire = await fx.compose(\n  "+recipe+"\n).mount(scene)\n\n// Before each render\nfire.update(deltaSeconds)\n\n// On removal\n// fire.dispose()"
  const mounted=await fx.compose(layers).mount(scene)
  effect?.dispose()
  effect=mounted
  effect.update(elapsed)
}
for(const b of document.querySelectorAll<HTMLButtonElement>('#controls button'))b.onclick=()=>refresh(b.id)
for(const input of document.querySelectorAll('input'))input.oninput=()=>refresh()
$('#sparks').onclick=()=>{$('#sparks').ariaPressed=String($('#sparks').ariaPressed!=='true');refresh()}
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('pre').textContent!);$('#copy').textContent='Copied'}
  catch{window.getSelection()?.selectAllChildren($('pre'))}
  setTimeout(()=>$('#copy').textContent='Copy code',1400)
}
$('#play').onclick=()=>{paused=!paused;$('#play').textContent=paused?'Resume':'Pause'}
$('#spin').onclick=()=>{controls.autoRotate=!controls.autoRotate;$('#spin').ariaPressed=String(controls.autoRotate)}
await refresh(location.hash==='#compare'?'pair':'volume')
function render(now:number){
  const dt=last?Math.min(.08,(now-last)/1000):0
  last=now
  if(!paused){elapsed+=dt;effect.update(dt)}
  controls.update(dt)
  renderer.render(scene,camera)
  requestAnimationFrame(render)
}
requestAnimationFrame(render)
