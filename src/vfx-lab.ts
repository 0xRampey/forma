import {shapeControls, type Controls, type ShapeParams} from './vfx-shapes';
import { fx } from './fx';
import { presets as starters } from './vfx-presets';
import {WebGPUEngine,ArcRotateCamera,Color4,Engine,Scene,Vector3} from '@babylonjs/core';
import {electricRanges} from './vfx-discharge';
import {fireRanges, layer, primitives, type Kind,type Layer} from './vfx-stack';

const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const presets={...starters};
const icons:Record<Kind,string>={
  corona:'<circle r="11" stroke-width="3"/><path d="M0 -19V-15M0 19V15M15 0H19M-15 0H-19M-13 -13L-10 -10M10 10L13 13M-13 13L-10 10M10 -10L13 -13"/>',
  disk:'<g transform="rotate(-23)"><ellipse rx="20" ry="7"/><ellipse rx="15" ry="4"/><ellipse rx="9" ry="2"/></g>',
  beam:'<path d="M-17 14L14 -17M-14 17L17 -14M-15 15L15 -15" /><path d="M10 -13H20M15 -18V-8"/>',
  ribbon:'<path d="M-20 5Q-8 -22 0 -4T20 -5Q10 23 0 5T-20 5Z" fill="currentColor" opacity=".8"/>',
  hoop:'<ellipse rx="19" ry="10" transform="rotate(-35)" stroke-width="3"/>',
  surface:'<path d="M-18 -10Q-6 -18 4 -10T18 -10M-18 0Q-6 -8 4 0T18 0M-18 10Q-6 2 4 10T18 10"/>',
  discharge:'<path d="M4 -19L-7 0H1L-4 19L12 -5H4Z" fill="currentColor"/><path d="M-15 -12L-9 -5L-14 -4L-5 3M8 3L15 8L12 10L18 16M-2 5L-11 10L-15 16"/>',
  thorn:'<path d="M0 18L-18 -4L-7 3L-10 -14L-2 -3L3 -20L6 1L18 -9L9 9Z" fill="currentColor" fill-opacity=".45"/>',
  surge:'<path d="M-12 12Q-19 -4 -8 -13Q-10 0 -4 1L1 -17L6 4L16 -8L10 12L0 18Z" fill="currentColor" fill-opacity=".5"/><path d="M-7 9L-4 3L1 8L5 -3L8 9L1 17Z" fill="#ffce53"/>',
  frost:'<ellipse rx="18" ry="8" cy="6"/><path d="M0 6L-15 10M0 6L11 11M0 6L14 3M0 6L-5 -10L0 -15L6 -9Z"/>',
  anime:'<path d="M-12 11Q-17 4 -13 -7L-8 1Q-10 -4 1 -19Q-1 -10 6 -5L7 1L14 -8Q18 19 0 18L4 10L0 4L-5 17Z" fill="currentColor"/><path d="M-4 15L-3 3L1 -5L7 9L3 16Z" fill="#ffdf52"/>',
  volume:'<path d="M0 18C-17 17 -19 2 -10 -6Q-11 1 -6 1Q1 -7 -4 -19Q10 -13 8 -3L13 -8Q21 14 0 18Z" fill="currentColor" fill-opacity=".32"/><path d="M0 16Q-9 11 1 -5Q1 2 6 5Q10 13 0 16Z" fill="currentColor"/>',
  core:'<circle r="14"/><ellipse rx="14" ry="6" transform="rotate(33)"/><ellipse rx="14" ry="6" transform="rotate(-33)"/><circle r="4" fill="currentColor"/>',
  halo:'<circle r="15" opacity=".28" stroke-width="5"/><circle r="11" opacity=".65" stroke-width="3"/><circle r="7" fill="currentColor"/>',
  orbit:[0,60,120].map(a=>'<ellipse rx="18" ry="6" transform="rotate('+a+')"/>').join(''),
  sparks:'<path d="M-5 -6l-7 -9M3 -4l6 -13M7 1l11 -2M5 6l6 9M-5 5l-8 7M-8 0l-10 -4"/><circle r="2" fill="currentColor"/>',
  arc:'<path d="M6 -18L-12 3H-2L-6 18L12 -4H2Z" fill="currentColor" fill-opacity=".28"/>',
  pulse:'<circle r="16" opacity=".4"/><circle r="11"/><circle r="5" stroke-width="3"/>',
  burst:'<path d="M0 17Q-17 13 -10 -5L-7 0Q0 -5 -3 -18Q15 -6 10 0L13 -3Q17 12 0 17Z"/><path fill="currentColor" d="M0 15Q-7 10 1 0Q10 11 0 15Z"/>',
  ring:'<ellipse rx="18" ry="7" cy="6"/><path d="M-17 6L-15 -5L-9 2L-5 -10L0 2L8 -12L10 2L16 -3L17 6"/>',
  shards:'<path d="M0 16L-15 -6L-7 -4L-1 5L-6 -9L1 -17L6 -8L4 3L15 -9L11 5Z"/>',
  lance:'<path d="M0 -18L6 9L0 18L-6 9ZM0 -18V18M-6 9L0 6L6 9"/>',
};
async function boot(){
const query=new URLSearchParams(location.search);
const canvas=el<HTMLCanvasElement>('viewport');
async function createEngine(){
  if(!query.has('webgl') && await WebGPUEngine.IsSupportedAsync){
    const gpu=new WebGPUEngine(canvas,{antialias:false,adaptToDeviceRatio:false});
    try{
      await gpu.initAsync(
        {jsPath:'./vendor/glslang.js',wasmPath:'./vendor/glslang.wasm'},
        {jsPath:'./vendor/twgsl.js',wasmPath:'./vendor/twgsl.wasm'});
      return gpu;
    }catch(e){gpu.dispose();console.warn('WebGPU unavailable',e)}
  }
  return new Engine(canvas,true,{alpha:false,stencil:true});
}
const engine=await createEngine();
if(!engine.isWebGPU)delete presets['Volumetric fire'];
const scene=new Scene(engine);
scene.clearColor=new Color4(.035,.039,.074,1);
scene.imageProcessingConfiguration.isEnabled=false;
const camera=new ArcRotateCamera('Lab',-Math.PI/2,1.34,6,Vector3.Zero(),scene);
camera.lowerRadiusLimit=2;camera.upperRadiusLimit=16;camera.wheelDeltaPercentage=.012;
camera.attachControl(canvas,true);camera.panningSensibility=0;
let recipe=fx.compose();
const stack=recipe.mount(scene,{autoPlay:false,onError:message});
function syncRecipe(){
  recipe=fx.compose(...layers);
  stack.setRecipe(recipe);
}
const preset=el<HTMLSelectElement>('preset');
for(const name of Object.keys(presets))preset.add(new Option(name,name));
const custom=new Option('Custom effect','custom');custom.disabled=true;preset.add(custom);
const scrub=el<HTMLInputElement>('time'), rate=el<HTMLSelectElement>('rate');
let layers:Layer[]=[], selected=0, playing=true, time=0, toast=0;
const storage='arena-vfx-lab-v1';
function message(text:string){
  el('notice').textContent=text;el('notice').hidden=false;
  clearTimeout(toast);toast=window.setTimeout(()=>el('notice').hidden=true,2400);
}
function clearStarter(){
  // Once edited, reload the locally saved recipe instead of the starter link.
  if(query.has('preset')||query.has('eclipse')||query.has('compose')||query.has('charge')||query.has('lightning')||query.has('thorn')||query.has('surge')||query.has('frost')||query.has('anime')||query.has('fire')||query.has('ice')||query.has('burst')){
    query.delete('preset');query.delete('eclipse');query.delete('compose');query.delete('charge');query.delete('lightning');query.delete('thorn');query.delete('surge');query.delete('frost');query.delete('ice');query.delete('burst');query.delete('anime');query.delete('fire');
    history.replaceState(null,'',location.pathname+(query.size?'?'+query:'')+location.hash);
  }
}
function changed(){
  syncRecipe();
  clearStarter();
  preset.value='custom';
  try{localStorage.setItem(storage,JSON.stringify(layers))}catch{message('Use Export JSON to save this effect')}
}
function nextPath(){
  let i=1;
  while(layers.some(l=>l.id==='path'+i))i++;
  return 'path'+i;
}
function unlink(id?:string){
  if(!id)return;
  for(const other of layers){
    if(other.follow===id)delete other.follow;
    if(other.emitFrom===id)delete other.emitFrom;
  }
}
function add(l:Layer){
  if(layers.length===16)return message('Maximum of 16 layers');
  const copy=layer(l.kind,l);
  if(copy.id)copy.id=nextPath();
  layers.push(copy);selected=layers.length-1;changed();draw();
}
const essentials:Kind[]=['core','ribbon','discharge','sparks','hoop','beam','shards','surface','halo','volume'];
const extras=(Object.keys(primitives) as Kind[]).filter(k=>!essentials.includes(k));
for(const kind of [...essentials,...extras]){
  if(kind===extras[0])el('tiles').insertAdjacentHTML('beforeend','<h2>Specialized effects</h2>');
  const [title,color]=primitives[kind];
  const button=document.createElement('button');
  button.innerHTML='<svg viewBox="-24 -24 48 48" style="color:'+color+'" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">'+icons[kind]+'</svg>'+title;
  if(kind==='volume'){
    button.className='volume';
    button.disabled=!engine.isWebGPU;
    button.title=engine.isWebGPU?'3D combustion simulation':'Requires WebGPU';
    button.insertAdjacentHTML('beforeend',engine.isWebGPU?'<small>3D</small>':'<small>WebGPU required</small>');
  }
  button.onclick=()=>add(layer(kind));el('tiles').append(button);
}
function draw(){
  syncRecipe();
  const list=el('layers'),controls=el('controls');
  list.replaceChildren();controls.replaceChildren();el('count').textContent=String(layers.length);
  const live=layers.some(l=>l.kind==='volume' && l.enabled);
  scrub.disabled=live;
  scrub.title=live?'Live fluid simulation • use restart to clear the gas':'';
  el('empty').hidden=layers.some(l=>l.enabled && l.strength>0);
  el('empty').textContent=layers.length?'All layers hidden':'Add a primitive to start';
  layers.forEach((l,i)=>{
    const row=document.createElement('div'),name=primitives[l.kind][0];
    row.className='layer'+(selected===i?' selected':'')+(l.enabled?'':' off');
    row.innerHTML='<button class="icon" aria-label="'+(l.enabled?'Hide ':'Show ')+name+'"><svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.6"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>'+(l.enabled?'':'<path d="M2 2L22 22"/>')+'</svg></button><button class="name"><span class="dot" style="background:'+l.color+'"></span>'+name+'</button><button class="icon" aria-label="Remove '+name+'">×</button>';
    const [toggle,choose,remove]=Array.from(row.querySelectorAll('button'));
    toggle.onclick=()=>{l.enabled=!l.enabled;changed();draw()};
    choose.onclick=()=>{selected=i;draw()};
    remove.onclick=()=>{unlink(l.id);layers.splice(i,1);if(selected>i)selected--;selected=Math.max(0,Math.min(selected,layers.length-1));changed();draw()};
    list.append(row);
    if(i===selected)list.scrollTop=Math.max(0,row.offsetTop-list.offsetTop-list.clientHeight+row.offsetHeight);
  });
  if(!layers.length){controls.innerHTML='<p>Select a starter effect or add a layer from Primitives.</p>';return}
  const l=layers[selected];
  controls.innerHTML='<div class="row"><h2>'+primitives[l.kind][0]+'</h2><button id="copy">Duplicate</button></div>';
  el('copy').onclick=()=>add(l);
  function slider(parent:HTMLElement,title:string,value:number,min:number,max:number,step:number,update:(v:number)=>void){
    const label=document.createElement('label');
    label.innerHTML='<span class="row">'+title+'<output></output></span><input type="range" aria-label="'+title+'">';
    const input=label.querySelector('input')!;
    Object.assign(input,{min:String(min),max:String(max),step:String(step),value:String(value)});
    const display=()=>label.querySelector('output')!.value=String(input.value);
    input.oninput=()=>{update(Number(input.value));display();changed()};
    display();parent.append(label);
  }
  if(l.kind==='sparks'||l.kind==='halo'){
    const key=l.kind==='halo'?'follow':'emitFrom';
    const field=document.createElement('label');
    field.textContent=l.kind==='halo'?'Follow ':'Emit from ';
    const select=document.createElement('select');
    select.setAttribute('aria-label',field.textContent.trim());
    select.add(new Option('Free',''));
    for(const source of layers)if(source.id&&source.params?.arc)select.add(new Option(source.id,source.id));
    select.value=l[key]??'';
    select.onchange=()=>{l[key]=select.value||undefined;changed();draw()};
    field.append(select);controls.append(field);
  }
  if(l.kind==='ribbon'&&l.id)controls.insertAdjacentHTML('beforeend','<p>Path · '+l.id+'</p>');
  if(l.params){
    const spec=shapeControls[l.kind as keyof Controls] as Record<string,readonly number[]>;
    for(const key of Object.keys(l.params) as (keyof ShapeParams)[]){
      if((key==='light'&&!l.follow)||(key==='drift'&&!l.emitFrom))continue;
      const [min,max,step]=spec[key];
      slider(controls,key[0].toUpperCase()+key.slice(1),l.params[key]!,min,max,step,v=>{
        l.params![key]=v;
        if(key==='arc'){
          if(v>0&&!l.id)l.id=nextPath();
          if(!v)unlink(l.id);
        }
      });
    }
  }
  if(l.electric){
    const settings=l.electric;
    const field=document.createElement('div');field.className='simulation electric';
    for(const key of Object.keys(electricRanges) as (keyof typeof electricRanges)[]){
      const [min,max,step]=electricRanges[key],label=document.createElement('label');
      const title=key[0].toUpperCase()+key.slice(1);
      label.innerHTML='<span class="row">'+title+'<output></output></span><input type="range" aria-label="'+title+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+settings[key]+'">';
      const input=label.querySelector('input')!;
      const display=()=>label.querySelector('output')!.value=step===1?String(settings[key]):settings[key].toFixed(2)+'×';
      input.oninput=()=>{settings[key]=Number(input.value);display();changed()};
      display();field.append(label);
    }
    controls.append(field);
  }
  if(l.fire){
    const fire=l.fire;
    const field=document.createElement('div');field.className='simulation';
    for(const key of Object.keys(fireRanges) as (keyof typeof fireRanges)[]){
      const [min,max]=fireRanges[key], label=document.createElement('label');
      const title=key[0].toUpperCase()+key.slice(1);
      label.innerHTML='<span class="row">'+title+'<output>'+fire[key].toFixed(2)+'×</output></span><input type="range" aria-label="'+title+'" min="'+min+'" max="'+max+'" step=".01" value="'+fire[key]+'">';
      const input=label.querySelector('input')!;
      input.oninput=()=>{fire[key]=Number(input.value);label.querySelector('output')!.value=fire[key].toFixed(2)+'×';changed()};
      field.append(label);
    }
    field.insertAdjacentHTML('beforeend','<p>Play to simulate changes. Restart resets the gas.</p>');
    controls.append(field);
  }
  if(l.kind!=='volume'){
    const label=document.createElement('label');
    label.innerHTML='<span class="row">Color<input type="color" value="'+l.color+'"></span>';
    const picker=label.querySelector('input')!;
    picker.oninput=()=>{l.color=picker.value;el('layers').querySelector<HTMLElement>('.selected .dot')!.style.background=l.color;changed()};
    controls.append(label);
  }
  for(const [key,min,max] of [['size',.1,3],['strength',0,2],['speed',0,3],['height',-2,2]] as const){
    if((l.follow||l.emitFrom)&&key==='height'||l.follow&&key==='speed')continue;
    const title=key[0].toUpperCase()+key.slice(1),label=document.createElement('label');
    label.innerHTML='<span class="row">'+title+'<output>'+l[key].toFixed(2)+'</output></span><input type="range" aria-label="'+title+'" min="'+min+'" max="'+max+'" step=".01" value="'+l[key]+'">';
    const range=label.querySelector('input')!;
    range.oninput=()=>{l[key]=Number(range.value);label.querySelector('output')!.value=l[key].toFixed(2);el('empty').hidden=layers.some(v=>v.enabled&&v.strength>0);changed()};
    controls.append(label);
  }
  if(l.follow||l.emitFrom)return;
  const placement=document.createElement('details');
  placement.open=!!(l.x||l.z||l.rotation||l.tilt||l.spin);
  placement.innerHTML='<summary>Position &amp; rotation</summary>';
  for(const [key,label,max,step] of [['x','Horizontal',3,.01],['z','Depth',3,.01],['rotation','Rotation (°)',180,1],['tilt','Tilt (°)',180,1],['spin','Spin (°/s)',360,1]] as const){
    slider(placement,label,l[key],-max,max,step,v=>l[key]=v);
  }
  controls.append(placement);
}
function available(raw:unknown){
  const parsed=fx.fromJSON(raw).toJSON();
  if(!engine.isWebGPU&&parsed.some(l=>l.kind==='volume'))throw Error('WebGPU required');
  return parsed;
}
function loadPreset(){
  clearStarter();stack.reset();
  layers=presets[preset.value].toJSON();selected=0;time=0;draw();
  try{localStorage.setItem(storage,JSON.stringify(layers))}catch{}
}
preset.onchange=loadPreset;
el('clear').onclick=()=>{layers=[];selected=0;changed();draw()};
el('reset').onclick=()=>{camera.alpha=-Math.PI/2;camera.beta=1.34;camera.radius=6};
function play(v:boolean){playing=v;el('play').textContent=playing?'Pause':'Play'}
el('play').onclick=()=>play(!playing);
el('restart').onclick=()=>{stack.reset();time=0;play(true)};
scrub.oninput=()=>{play(false);time=Number(scrub.value)};
const sourceDialog=el<HTMLDialogElement>('source');
const snippet=el<HTMLTextAreaElement>('snippet');
const status=el('copyStatus');
function code(){return recipe.toCode({rate:Number(rate.value)})}
function showSource(text:string){
  snippet.value=text;
  status.textContent='Download includes the runtime and editable shaders. Install @babylonjs/core in your project.';
  if(!sourceDialog.open)sourceDialog.showModal();
}
async function copyCode(){
  const text=code();
  try{
    await navigator.clipboard.writeText(text);
    if(sourceDialog.open)status.textContent='Copied effect.ts';
    else message('Copied effect.ts · Open </> for runtime files');
  }catch{
    showSource(text);
    status.textContent='Clipboard unavailable. Press ⌘C or Ctrl+C to copy the selected code.';
    snippet.focus();snippet.select();
  }
}
el('viewCode').onclick=()=>showSource(code());
el('copyCode').onclick=el('copySnippet').onclick=copyCode;
el('downloadSource').onclick=async()=>{
  try{
    const {sourceArchive}=await import('./vfx-source');
    download(sourceArchive(snippet.value),'vfx-source.tar');
  }catch{status.textContent='Could not load source files. Try again.'}
};
function download(blob:Blob,name:string){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
el('save').onclick=()=>download(new Blob([JSON.stringify(recipe,null,2)],{type:'application/json'}),'effect.json');
const file=el<HTMLInputElement>('file');
el('open').onclick=()=>file.click();
file.onchange=async()=>{
  const source=file.files?.[0];if(!source)return;
  try{
    if(source.size>65536)throw Error();
    layers=available(JSON.parse(await source.text()));stack.reset();selected=0;time=0;changed();draw();
  }catch(e){message(e instanceof Error&&e.message==='WebGPU required'?'This effect requires WebGPU':'Choose a valid Forma JSON file')}
  file.value='';
};
try{
  const saved=localStorage.getItem(storage);
  const name=query.get('preset');
  const requested=name==='Totality'?'Black hole':name;
  if(requested&&Object.hasOwn(presets,requested)){preset.value=requested;layers=presets[requested].toJSON();draw()}
  else if(query.has('eclipse')){preset.value='Black hole';layers=presets[preset.value].toJSON();draw()}
  else if(query.has('compose')){preset.value='Twin currents';layers=presets[preset.value].toJSON();draw()}
  else if(query.has('charge')){preset.value='Storm charge';layers=presets[preset.value].toJSON();draw()}
  else if(query.has('lightning')){preset.value='Arc flash';layers=presets[preset.value].toJSON();draw()}
  else if(query.has('thorn')||query.has('surge')||query.has('frost')){preset.value=query.has('thorn')?'Thorn bloom':query.has('surge')?'Solar flare 3D':'Ice field';layers=presets[preset.value].toJSON();draw()}
  else if(query.has('anime')||query.has('ice')||query.has('burst')){preset.value=query.has('ice')?'Crystal bloom':query.has('burst')?'Solar flare':'Anime fire';layers=presets[preset.value].toJSON();draw()}
  else if(query.has('fire')&&engine.isWebGPU){preset.value='Volumetric fire';layers=presets[preset.value].toJSON();draw()}
  else if(saved){layers=available(JSON.parse(saved));preset.value='custom';draw()}
  else {layers=presets[preset.value].toJSON();draw()}
}catch{layers=presets[preset.value].toJSON();draw();message("Saved effect unavailable in this browser")}
new ResizeObserver(()=>engine.resize()).observe(canvas);
let last=performance.now(),refresh=last, frames=0;
engine.runRenderLoop(()=>{
  const now=performance.now();
  if(playing)time=(time+Math.min(.08,(now-last)/1000)*Number(rate.value))%10;
  last=now;stack.sample(time);scene.render();
  scrub.value=String(time);el('seconds').textContent=time.toFixed(2)+' s';
  frames++;
  if(now-refresh>=600){
    el('fps').textContent=Math.round(frames*1000/(now-refresh))+' FPS · '+(engine.isWebGPU?'WEBGPU':'WEBGL 2');
    refresh=now;frames=0;
  }
});
}
boot().catch(e=>{console.error(e);el('empty').textContent='Unable to initialize graphics';el('empty').hidden=false});
