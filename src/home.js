import {studies} from './catalog.js'
import './studies.js'

const $=s=>document.querySelector(s)
const modes=[...document.querySelectorAll('[data-mode]')]
const groups={
  Space:['solar','saturn','earth','jupiter','orrery','tidal'],
  Energy:['lightning','arc','caldera','fire','fountain','conduit'],
  Organic:['jelly','silk','gaia','opal','bloom'],
  Ice:['frost','zero','crown','garden','ice','seal']
}
const category=new Map(Object.entries(groups).flatMap(([name,ids])=>ids.map(id=>[id,name])))
const order=['solar','lightning','jelly','crown',...Object.keys(studies)]
for(const id of new Set(order)){
  const [name,description]=studies[id]
  const link=document.createElement('a')
  link.href='components.html?recipe='+id
  link.dataset.group=category.get(id)
  link.title=description
  link.innerHTML='<img loading="lazy" width="540" height="348" alt="" src="catalog/'+id+'.jpg"><span>'+name+'</span>'
  $('#catalog').append(link)
}
for(const group of ['All',...Object.keys(groups)]){
  const filter=document.createElement('button')
  filter.textContent=group
  filter.setAttribute('aria-pressed',String(group==='All'))
  filter.onclick=()=>{
    for(const button of $('#filters').children)button.setAttribute('aria-pressed',String(button===filter))
    for(const card of $('#catalog').children)card.hidden=group!=='All'&&card.dataset.group!==group
  }
  $('#filters').append(filter)
}
function select(mode){
  const widget=mode==='widget'
  for(const button of modes)button.setAttribute('aria-pressed',String(button.dataset.mode===mode))
  for(const canvas of document.querySelectorAll('[data-study]'))canvas.hidden=canvas.dataset.study!==mode
  $('#gesture').textContent=mode==='metal'?'Move to attract':'Move to tilt'
  $('#preview').hidden=$('#intro').hidden=widget
  $('#editor').hidden=$('#stage').hidden=!widget
  $('#guide').hidden=!widget||$('#base').getAttribute('aria-pressed')==='true'
  if(widget)import('./forma.js').catch(error=>{
    $('#hint').textContent='Could not load the widget. Reload with WebGL 2 enabled.'
    console.error(error)
  })
}
function choose(mode){
  const url=new URL(location.href)
  url.searchParams.set('view',mode)
  url.hash=''
  history.replaceState(null,'',url)
  select(mode)
}
for(const button of modes)button.onclick=()=>choose(button.dataset.mode)
$('#try').onclick=()=>choose('widget')
$('#expand').onclick=()=>{
  if(document.fullscreenElement)document.exitFullscreen()
  else $('#preview').requestFullscreen()
}
if(!document.fullscreenEnabled)$('#expand').hidden=true
const start=new URLSearchParams(location.search).get('view')
select(modes.some(b=>b.dataset.mode===start)?start:'sun')
