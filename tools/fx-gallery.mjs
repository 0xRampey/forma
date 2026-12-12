// node tools/fx-gallery.mjs <directory containing original/ and revised/>
import { readFile,writeFile } from 'node:fs/promises';
import { join } from 'node:path';
const root=process.argv[2];
const items=[];
for(const kind of 'ring pulse lance sparks core halo arc discharge orbit frost shards anime burst surge thorn volume'.split(' ')){
  const sides=[];
  for(const version of ['original','revised']){
    const path=join(root,version,kind);
    const report=JSON.parse(await readFile(join(path,'report.json'),'utf8'));
    const frames=await Promise.all(report.frames.map(async(f,i)=>'data:image/png;base64,'+await readFile(join(path,i+'.png'),'base64')));
    sides.push({report,frames});
  }
  const setup=r=>JSON.stringify([r.backend,r.resolution,r.frames.map(f=>f.seconds)]);
  if(setup(sides[0].report)!==setup(sides[1].report))throw Error('Mismatched captures for '+kind);
  items.push({kind,sides});
}
const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>VFX SDK · Before and after</title>
<style>
*{box-sizing:border-box}body{margin:auto;padding:3vw;max-width:1220px;background:#0e0e16;color:#f3f4ff;font:15px system-ui}small,output{color:#c2b0ff;letter-spacing:.12em;font-size:12px;font-weight:650}
h1{font-size:clamp(26px,4vw,54px);letter-spacing:-.055em;margin:10px 0}p{color:#b9b9cb;margin:8px 0 24px}
nav{display:flex;flex-wrap:wrap;gap:6px}button{font:inherit;color:#c4c5da;background:#1a1a28;border:1px solid #343447;padding:8px 12px;border-radius:7px;cursor:pointer}
button[aria-pressed=true],button:hover{background:#c2abff;color:#151123}
header,footer{display:flex;align-items:center;gap:14px}h2{margin:20px 0 14px;font-size:24px}header small{margin-left:auto}main{display:grid;grid-template-columns:1fr 1fr;gap:10px}
figure{margin:0;background:#090a13;position:relative;border-radius:14px;border:1px solid #303044;overflow:hidden}
figcaption{position:absolute;top:14px;left:14px;color:#ccc;font-size:12px;letter-spacing:.1em}figure+figure figcaption{color:#b9fbea}
img{width:100%;display:block}footer{margin:14px 0}input{flex:1;accent-color:#c2abff;min-width:60px}
@media(max-width:650px){button{font-size:12px;padding:5px}figcaption{font-size:9px;top:5px;left:5px}footer{gap:6px}output{letter-spacing:0}}
</style>
<small>VFX LAB &nbsp; / &nbsp; 16 PRIMITIVES</small>
<h1>Before and after</h1><p>Same camera and sample times. Drag the slider to inspect six paired frames from each two-second capture.</p>
<nav></nav><header><h2></h2><small></small></header>
<main><figure><figcaption>BEFORE</figcaption><img alt="Original primitive"></figure><figure><figcaption>AFTER</figcaption><img alt="Revised primitive"></figure></main>
<footer><button id="play">Play samples</button><input type="range" aria-label="Frame" min="0" max="5" value="3"><output></output></footer>
<script>
const items=${JSON.stringify(items).replaceAll('<','\\u003c')};
const $=s=>document.querySelector(s),slider=$('input'),play=$('#play');
let item=items[0],timer;
function draw(){
  const f=Number(slider.value);
  document.querySelectorAll('img').forEach((img,i)=>img.src=item.sides[i].frames[f]);
  $('output').textContent=item.sides[0].report.frames[f].seconds.toFixed(2)+' s';
}
for(const entry of items){
  const button=document.createElement('button');
  const report=entry.sides[0].report;
  button.textContent=report.name;
  button.onclick=()=>{
    item=entry;
    $('h2').textContent=report.name;
    $('header small').textContent=report.backend.toUpperCase()+' · 540 × 432';
    document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    draw();
  };
  $('nav').append(button);
}
$('nav button').click();
slider.oninput=draw;
play.onclick=()=>{
  if(timer){clearInterval(timer);timer=null;play.textContent='Play samples';return}
  timer=setInterval(()=>{slider.value=(Number(slider.value)+1)%6;draw()},333);
  play.textContent='Pause';
};
</script></html>`;
await writeFile(join(root,'compare.html'),html);
