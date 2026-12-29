import * as T from 'three'
import {fx} from 'vfx-sdk/three'
import {player} from './forma-player.js'
import playerSource from './forma-player.js?raw'
const $=s=>document.querySelector(s)
const modes=['glass','sun','magnetic']
const studies=[
  ['Ferro','Liquid metal','ferro',[false,false,true]],
  ['Prism','Refractive lettering','prism',[true,false,false]],
  ['Fusion','Magnetic solar glass','fusion',[true,true,true]]
]
const flags=[false,false,true]
let toast
function message(text){
  clearTimeout(toast)
  $('output').hidden=false
  $('output').textContent=text
  toast=setTimeout(()=>$('output').hidden=true,2400)
}
// One recipe, two interpreters. The studio supplies the SDK, the code
// panel supplies a formatter for the same calls and options.
function make([glass,sun,magnetic],api=fx){
  return (magnet,source)=>{
    const radius=glass ? .63 : 1.08
    const body=api.ferrofluid(magnetic?{magnet}:{speed:.45})
    const core=api.compose(api.star({radius,spin:.12}),api.plasma({radius,...(magnetic?{magnet,spin:0}:{})}))
    const view=texture=>api.compose(api.lens({source:texture,radius:1.21,bend:.17,...(magnetic?{surface:body}:{})}))
    if(!glass)return sun?core:api.compose(body)
    return sun?api.through(core,view):view(source)
  }
}
function recipe(state){
  const indent=s=>'  '+s.replaceAll('\n','\n  ')
  const format={
    compose:(...layers)=>'fx.compose(\n'+layers.map(indent).join(',\n')+'\n)',
    through:(input,filter)=>'fx.through(\n'+indent(input)+',\n'+indent('source => '+filter('source'))+'\n)'
  }
  for(const key of ['ferrofluid','star','plasma','lens']){
    format[key]=options=>{
      const props=Object.entries(options).map(([k,v])=>k===v?k:k+': '+v)
      const args=key==='lens'?'\n'+indent(props.join(',\n'))+'\n':' '+props.join(', ')+' '
      return 'fx.'+key+'({'+args+'})'
    }
  }
  return make(state,format)('magnet','source')
}
const studio=await player(T,$('canvas'),make(flags),fps=>$('#fps').textContent=fps+' FPS')
function display(){
  modes.forEach((key,i)=>$('#'+key).setAttribute('aria-pressed',String(flags[i])))
  $('#recipe').innerHTML=recipe(flags).replace(/fx\.\w+/g,'<b>$&</b>').replace(/\d+\.\d+/g,'<span>$&</span>')
  $('#hint').textContent=flags[2]?'Move to attract · Hold to intensify':'Enable magnetism to steer the field'
  $('#pause').textContent=studio.playing?'Ⅱ Pause':'▶ Play'
  if(!studio.playing)$('#fps').textContent='Paused'
}
display()
async function change(){
  display()
  await studio.replace(make(flags))
}
modes.forEach((key,i)=>$('#'+key).onclick=()=>{flags[i]=!flags[i];change()})
$('#pause').onclick=()=>{studio.toggle();display()}
$('#full').onclick=async()=>{
  if(document.fullscreenElement)await document.exitFullscreen()
  else if($('#stage').requestFullscreen)await $('#stage').requestFullscreen()
  else message('Fullscreen is unavailable in this browser')
}
for(const [title,description,page,settings] of studies){
  const card=document.createElement('article')
  card.innerHTML='<button aria-label="Load '+title+'"><img loading="lazy" alt="'+title+'" src="forma/'+page+'.jpg"></button><h3><a href="'+page+'.html">Full demo ↗</a>'+title+'</h3><p>'+description+'</p>'
  card.querySelector('button').onclick=()=>{
    flags.splice(0,3,...settings)
    change()
    window.scrollTo(0,0)
  }
  $('.gallery').append(card)
}
function setup(){
  return `import {fx} from 'forma-vfx/three'

// Use an existing Three.js scene, camera and renderer.
const magnet = {x: 0.36, y: 0.15, z: 0}
${flags[0]&&!flags[1]?'// Supply a viewport-sized Three.js texture named source.\n':''}const plan = ${recipe(flags)}
const effect = await plan.mount(scene, {renderer, camera})

// In the render loop, before renderer.render(scene, camera)
// Update magnet.x and magnet.y from the pointer in [-1, 1].
effect.update(deltaSeconds)

// When removing the composition, call effect.dispose()
`
}
function show(text){$('dialog pre').textContent=text;$('dialog').showModal()}
async function copy(text){
  try{await navigator.clipboard.writeText(text);message('Copied to clipboard')}
  catch{show(text);window.getSelection().selectAllChildren($('dialog pre'))}
}
$('#copy').onclick=()=>copy(recipe(flags))
$('#setup').onclick=()=>show(setup())
$('#close').onclick=()=>$('dialog').close()
$('#agent').onclick=$('#prompt').onclick=()=>copy('Adapt this local forma-vfx/three recipe to my page. Use Three.js 0.186.1. Preserve the host render loop, resize with the container, respect reduced motion and release resources on unmount. Use the local SDK package.\n\n'+setup())
let runtime
async function standalone(){
  const plan=recipe(flags)
  runtime??=await fetch('./forma-runtime.txt').then(r=>{if(!r.ok)throw Error('Runtime unavailable');return r.text()})
  if(!runtime.includes('FormaRuntime'))throw Error('Invalid runtime')
  const code=runtime+'\n;'+playerSource.replace('export async function','async function')+
    '\nconst {fx}=FormaRuntime;\nplayer(FormaRuntime,document.querySelector("canvas"),(magnet,source)=>'+plan+');'
  return '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Forma</title><style>body{margin:0;background:radial-gradient(ellipse at 55% 42%,#efe9ff 4%,#d9cefa 52%,#b6a4ee)}canvas{display:block;width:100vw;height:100svh;touch-action:none}</style><canvas></canvas><script>'+code.replace(/<\/script/gi,'<\\/script')+'</script>'
}
async function exportHTML(download){
  try{
    const html=await standalone()
    if(!download)return copy(html)
    const url=URL.createObjectURL(new Blob([html],{type:'text/html'}))
    const link=document.createElement('a')
    link.href=url;link.download='forma.html';link.click()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
  }catch(error){message(error.message)}
}
$('#save').onclick=$('#export').onclick=()=>exportHTML(true)
$('#html').onclick=()=>exportHTML(false)
