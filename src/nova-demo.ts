import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {fx} from 'forma'
import {element as $} from './dom'
const canvas=$('canvas'),renderer=new T.WebGLRenderer({canvas,antialias:true})
renderer.setClearColor(0x020309)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,100)
camera.position.set(0,0,7)
const controls=new OrbitControls(camera,canvas)
controls.enablePan=false
controls.enableZoom=false
const geo=new T.BufferGeometry(),positions=[],tones=[]
for(let i=0;i<6000;i++){
  const y=2*((i+.5)/6000)-1,r=Math.sqrt(1-y*y),a=i*2.399963
  positions.push(40*r*Math.cos(a),40*y,40*r*Math.sin(a))
  const l=.025+.52*Math.pow(.5+.5*Math.sin(489.1*i),13)
  tones.push(.76*l,.88*l,l)
}
geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
geo.setAttribute('color',new T.Float32BufferAttribute(tones,3))
scene.add(new T.Points(geo,new T.PointsMaterial({vertexColors:true,size:.09,transparent:true,opacity:.55,depthWrite:false})))
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(1750000/(w*h))))
  renderer.setSize(w,h,false)
  camera.aspect=w/h
  camera.fov=T.MathUtils.radToDeg(2*Math.atan(.38/Math.min(1,camera.aspect)))
  camera.updateProjectionMatrix()
}
new ResizeObserver(resize).observe(canvas)
resize()
const parts={collapsingStar:'Star',shockwave:'Shockwave',polarJets:'Jets',ejecta:'Gas'}
let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,last=0,t=playing ? .7 : 8,rev=0
let instance:import('forma').Instance
function play(v:boolean){playing=v;$('#play').textContent=v?'Pause':'Play'}
play(playing)
async function rebuild(){
  const serial=++rev
  const energy=+$<HTMLInputElement>('#energy').value,heat=+$<HTMLInputElement>('#heat').value
  const layers=[],lines=[]
  for(const key of Object.keys(parts)){
    if($('#'+key).ariaPressed!=='true')continue
    const opts:Record<string,number>={}
    if(key!=='collapsingStar'&&energy!==1)opts.energy=energy
    if(key==='ejecta'&&heat!==1)opts.heat=heat
    const args=Object.keys(opts).length?JSON.stringify(opts):''
    lines.push('fx.'+key+'('+args+')')
    layers.push(fx[key as keyof typeof parts](opts))
  }
  const next=await fx.compose(...layers).mount(scene)
  if(serial!==rev){next.dispose();return}
  next.update(t)
  instance?.dispose()
  instance=next
  $('pre').textContent="import {fx} from 'forma'\n\nconst nova = await fx.compose(\n  "+lines.join(',\n  ')+"\n).mount(scene)\n\n// Every frame\nnova.update(deltaSeconds)\n// nova.dispose() on removal"
}
for(const [k,label] of Object.entries(parts)){
  const b=document.createElement('button')
  b.id=k;b.textContent=label;b.ariaPressed='true'
  b.onclick=()=>{
    if(b.ariaPressed==='true'&&document.querySelectorAll('#layers [aria-pressed=true]').length===1)return
    b.ariaPressed=String(b.ariaPressed!=='true')
    rebuild()
  }
  $('#layers').append(b)
}
for(const input of document.querySelectorAll<HTMLInputElement>('aside input'))input.oninput=()=>{
  (input.previousElementSibling as HTMLOutputElement).value=input.value
  rebuild()
}
$('#edit').onclick=()=>{$('aside').hidden=!$('aside').hidden;$('#edit').ariaPressed=String(!$('aside').hidden)}
$('#hide').onclick=()=>{$('#hide').textContent=document.body.classList.toggle('clean')?'Show UI':'Hide UI'}
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('pre').textContent!);$('#copy').textContent='Copied'}
  catch{window.getSelection()?.selectAllChildren($('pre'))}
  setTimeout(()=>$('#copy').textContent='Copy recipe',1400)
}
$('#reset').onclick=()=>{
  for(const b of document.querySelectorAll<HTMLButtonElement>('#layers button'))b.ariaPressed='true'
  for(const input of document.querySelectorAll<HTMLInputElement>('aside input'))input.value=(input.previousElementSibling as HTMLOutputElement).value='1'
  controls.reset()
  rebuild()
}
function seek(time:number){
  const dt=(time-t+15)%15
  t=time
  instance.update(dt)
}
$('#play').onclick=()=>play(!playing)
$('#scrub').oninput=e=>{play(false);seek(+(e.target as HTMLInputElement).value)}
$('#replay').onclick=()=>{seek(0);play(true)}
await rebuild()
function render(now:number){
  const dt=last?Math.min(.1,(now-last)/1000):0
  last=now
  if(playing)seek((t+dt)%15)
  const f=T.MathUtils.smoothstep
  const d=6.8-.95*f(t,0,3.9)+(10.5*f(t,3.92,6.9)+7.2*f(t,6.9,14))
  camera.position.setLength(d)
  controls.update()
  renderer.render(scene,camera)
  $('#stage').textContent=t<2.3?'01 · Star':t<4?'02 · Collapse':t<5?'03 · Ignition':t<8?'04 · Jets':'05 · Remnant'
  $('#clock').textContent=t.toFixed(2)+' s'
  $<HTMLInputElement>('#scrub').valueAsNumber=t
  requestAnimationFrame(render)
}
requestAnimationFrame(render)
