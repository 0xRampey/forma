import {studies} from './catalog.ts'
import {settings,refresh} from './studies'
import {controls,names,isStudy,restoreControls,type Widget,type Knob} from './widgets'
import {recipeText} from './widget-code'
import {element as $} from './dom'


const modes=[...document.querySelectorAll<HTMLButtonElement>('[data-mode]')]
const groups={
  Space:['solar','saturn','earth','jupiter','orrery','tidal'],
  Energy:['lightning','arc','caldera','fire','fountain'],
  Organic:['jelly','silk','gaia','opal','bloom'],
  Ice:['frost','zero','crown','garden','ice']
}
const category=new Map(Object.entries(groups).flatMap(([name,ids])=>ids.map(id=>[id,name])))
const order=['tidal','solar','lightning','jelly','crown',...Object.keys(studies)]
for(const id of new Set(order)){
  const [name,description]=studies[id as keyof typeof studies]
  const link=document.createElement('a')
  link.href=id==='tidal'?'?view=tidal':'components.html?recipe='+id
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
    for(const card of document.querySelectorAll<HTMLElement>('#catalog a'))card.hidden=group!=='All'&&card.dataset.group!==group
  }
  $('#filters').append(filter)
}
function linkSettings(mode:Widget){
  const url=new URL(location.href)
  url.searchParams.set('view',mode)
  for(const spec of Object.values(controls)){
    for(const key of Object.keys(spec))url.searchParams.delete(key)
  }
  const spec:Record<string,Knob>=controls[mode]
  for(const [key,value] of Object.entries(settings[mode])){
    if(value!==spec[key].start)url.searchParams.set(key,String(value))
  }
  url.hash=''
  history.replaceState(null,'',url)
}
function configure(mode:Widget){
  const panel=$('#parameters')
  const inputs=$('#ranges')
  inputs.replaceChildren()
  $('#scene-name').textContent=names[mode]
  const values:Record<string,number>=settings[mode]
  const spec:Record<string,Knob>=controls[mode]
  function update(key?:string){
    linkSettings(mode)
    if(mode==='arc-forge')panel.dispatchEvent(new CustomEvent('change-arc',{detail:key}))
    else refresh(mode)
  }
  function sync(){
    for(const input of inputs.querySelectorAll('input')){
      input.value=String(values[input.name])
      const knob=spec[input.name]
      const text=input.value+knob.unit
      input.setAttribute('aria-valuetext',text)
      input.style.setProperty('--fill',100*(input.valueAsNumber-knob.min)/(knob.max-knob.min)+'%')
      input.parentElement!.querySelector('output')!.value=text
    }
  }
  for(const [key,k] of Object.entries(spec)){
    const label=document.createElement('label')
    const input=document.createElement('input')
    Object.assign(input,{type:'range',name:key,min:k.min,max:k.max,step:k.step})
    input.setAttribute('aria-label',k.label)
    label.append(k.label,document.createElement('output'),input)
    inputs.append(label)
    input.oninput=()=>{
      values[key]=input.valueAsNumber
      sync()
      update(key)
    }
  }
  sync()
  $('#reset').onclick=()=>{
    for(const [key,k] of Object.entries(spec))values[key]=k.start
    sync()
    update()
  }
  $('#source').hidden=mode==='arc-forge'
  $('#source').onclick=()=>{
    if(!isStudy(mode))return
    $('dialog pre').textContent=recipeText(mode,settings)
    $('dialog').showModal()
  }
  const bare=mode==='arc-forge'&&$('#base').getAttribute('aria-pressed')==='true'
  for(const input of inputs.querySelectorAll('input'))input.disabled=bare
  $<HTMLButtonElement>('#reset').disabled=bare
  if(mode==='arc-forge')$('#editor').insertBefore(panel,$('.gallery'))
  else $('#intro').insertBefore(panel,$('#intro .actions'))
}
$('#close').onclick=()=>$('dialog').close()
$('#copy-dialog').onclick=async()=>{
  const code=$('dialog pre')
  try{await navigator.clipboard.writeText(code.textContent??'');$('#copy-dialog').textContent='Copied'}
  catch{window.getSelection()?.selectAllChildren(code);$('#copy-dialog').textContent='Select code'}
}
$('dialog').onclose=()=>$('#copy-dialog').textContent='Copy code'
function select(mode:Widget){
  const widget=mode==='arc-forge'
  configure(mode)
  for(const button of modes)button.setAttribute('aria-pressed',String(button.dataset.mode===mode))
  for(const canvas of document.querySelectorAll<HTMLCanvasElement>('[data-study]'))canvas.hidden=canvas.dataset.study!==mode
  $('#transport').hidden=mode!=='disruption'
  $('#gesture').textContent=mode==='metal'?'Move to attract':'Move to tilt'
  $('#preview').hidden=$('#intro').hidden=widget
  $('#editor').hidden=$('#stage').hidden=!widget
  $('#guide').hidden=!widget||$('#base').getAttribute('aria-pressed')==='true'
  if(widget)import('./forma.ts').catch(error=>{
    $('#hint').textContent='Could not load the widget. Reload with WebGL 2 enabled.'
    console.error(error)
  })
}
function choose(mode:Widget){
  linkSettings(mode)
  select(mode)
  if(matchMedia('(max-width: 820px)').matches)window.scrollTo(0,0)
}
for(const button of modes)button.onclick=()=>choose(button.dataset.mode as Widget)
$('#try').onclick=()=>choose('arc-forge')
$('#expand').onclick=()=>{
  if(document.fullscreenElement)document.exitFullscreen()
  else $('#preview').requestFullscreen()
}
if(!document.fullscreenEnabled)$('#expand').hidden=true
const query=new URLSearchParams(location.search)
const start=query.get('view')
const mode=start==='widget'||start==='arc-forge'?'arc-forge':start&&isStudy(start)?start:'sun'
restoreControls(mode,settings,query)
select(mode)
