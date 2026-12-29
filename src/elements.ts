import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {fx} from 'forma'

import {element as $} from './dom'
const renderer=new T.WebGLRenderer({canvas:$('canvas'),antialias:true})
renderer.setClearColor(0x030611)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1.5,.05,80)
const orbit=new OrbitControls(camera,$('canvas'))
orbit.enablePan=false
orbit.minDistance=3
orbit.maxDistance=17
type ElementName='lightning'|'ice'
type Spec={text:string;study:string;eye:number[];target:number[];switches:[string,string,boolean,string?][];ranges:[string,string,number,number,number,number][]}
const specs:Record<ElementName,Spec>={
  lightning:{
    text:'The bolt branches in 3D. Sparks leave the channel and cool as they fall.',
    study:'arc',eye:[0,.7,7.5],target: [0,-.4,0],
    switches:[['sparks','Sparks',true],['color','Violet',false,'#b052ff']],
    ranges:[['radius','Half length',1,4,.1,3],['branches','Branches',0,36,1,15],['thickness','Thickness',.4,2,.1,1],['rate','Strikes / s',1,15,1,11]]
  },
  ice:{
    text:'Crystals grow from the center out. Turn on Shatter to break the cluster after it forms.',
    study:'crown',eye:[3.8,4.3,7.6],target:[0,.85,0],
    switches:[['frost','Frost',true],['veil','Mist',true],['shatter','Shatter',false]],
    ranges:[['radius','Radius',1,3.5,.1,2.5],['count','Crystals',5,120,1,47],['duration','Growth (s)',.4,3,.1,1.3]]
  }
}
let name:ElementName,options:Record<string,string|number|boolean>,instance:import('forma').Instance,playing=true,time=0,last=0,revision=0
function play(value:boolean){
  playing=value
  $('#play').textContent=playing?'Pause':'Play'
}
async function refresh(){
  const rev=++revision
  const {shatter,...params}=options
  const suffix=shatter?'.shatter({at: 3.6})':''
  const loop=shatter?'fx.timeline({seconds: 5.6}),\n  ':''
  const args=Object.keys(params).length?JSON.stringify(params,null,2).replaceAll('\n','\n  '):''
  $('pre').textContent="import {fx} from 'forma'\n\nconst effect = await fx.compose(\n  "+loop+"fx."+name+"("+args+")"+suffix+"\n).mount(scene)\n\n// Each frame before rendering\neffect.update(deltaSeconds)\n\n// On removal\n// effect.dispose()"
  let layer:import('forma').Layer=fx[name](params)
  if(shatter)layer=layer.shatter({at:3.6})
  const next=await fx.compose(shatter?[fx.timeline({seconds:5.6}),layer]:layer).mount(scene)
  if(rev!==revision){next.dispose();return}
  instance?.dispose()
  instance=next
  instance.update(time)
}
function load(){
  name=location.hash==='#ice'?'ice':'lightning'
  const settings=specs[name]
  options={}
  time=0
  play(true)
  for(const a of document.querySelectorAll<HTMLAnchorElement>('#controls a'))a.setAttribute('aria-current',a.hash==='#'+name?'page':'false')
  camera.position.fromArray(settings.eye)
  orbit.target.fromArray(settings.target)
  orbit.update()
  $('h1').textContent=name==='ice'?'Ice':'Lightning'
  $('#desc').textContent=settings.text
  $<HTMLAnchorElement>('#study').href='index.html?recipe='+settings.study
  $('#toggles').replaceChildren()
  $('#ranges').replaceChildren()
  for(const [key,title,on,value=true] of settings.switches){
    const b=document.createElement('button')
    b.textContent=title
    b.ariaPressed=String(on)
    b.onclick=()=>{
      const active=b.ariaPressed!=='true'
      b.ariaPressed=String(active)
      if(active===on)delete options[key]
      else options[key]=active?value:false
      if(key==='shatter'){time=0;play(true)}
      refresh()
    }
    $('#toggles').append(b)
  }
  for(const [key,title,min,max,step,initial] of settings.ranges){
    const label=document.createElement('label')
    label.textContent=title
    const input=document.createElement('input'),out=document.createElement('output')
    Object.assign(input,{type:'range',min,max,step,value:initial})
    out.value=String(initial)
    input.oninput=()=>{
      out.value=input.value
      if(+input.value===initial)delete options[key]
      else options[key]=+input.value
      refresh()
    }
    label.append(input,out)
    $('#ranges').append(label)
  }
  refresh()
}
window.onhashchange=load
$('#reset').onclick=load
$('#play').onclick=()=>play(!playing)
$('#restart').onclick=()=>{time=0;play(true);refresh()}
$('#spin').onclick=()=>{orbit.autoRotate=!orbit.autoRotate;$('#spin').ariaPressed=String(orbit.autoRotate)}
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('pre').textContent!);$('#copy').textContent='Copied'}
  catch{window.getSelection()?.selectAllChildren($('pre'))}
  setTimeout(()=>$('#copy').textContent='Copy code',1300)
}
load()
function render(now:number){
  const dt=last?Math.min(.08,(now-last)/1000):0
  last=now
  if(playing&&instance){
    time+=dt
    instance.update(dt)
  }
  orbit.update(dt)
  renderer.render(scene,camera)
  requestAnimationFrame(render)
}
requestAnimationFrame(render)
