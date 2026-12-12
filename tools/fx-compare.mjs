// node tools/fx-compare.mjs /tmp/before /tmp/after
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const [before,after]=process.argv.slice(2);
const read=async dir=>JSON.parse(await readFile(join(dir,'report.json'),'utf8'));
const a=await read(before),b=await read(after);
const setup=r=>JSON.stringify([r.backend,r.resolution,r.duration,r.rate,r.frames.map(f=>f.seconds)]);
if(setup(a)!==setup(b))throw Error('Match backend, dimensions, rate, duration and capture count');
const metrics=['fps','p95FrameMs','gpuTimeMs','drawCalls'];
const delta=Object.fromEntries(metrics.map(key=>[key,
  Number.isFinite(a[key])&&Number.isFinite(b[key])?Number((b[key]-a[key]).toFixed(3)):null]));
const html=['<!doctype html><meta charset="utf-8"><title>VFX comparison</title>',
  '<style>body{background:#10101a;color:white;font:16px system-ui;margin:3vw}main{display:grid;grid-template-columns:1fr 1fr;gap:12px}img{width:100%}figure{margin:0}p{color:#c6c4e6}</style><main>'];
for (const [i,f] of a.frames.entries()) {
  for (const [dir,r,label] of [[before,a,'Before'],[after,b,'After']]){
    const data=await readFile(join(dir,'frame-'+i+'.png'),'base64');
    html.push('<figure><h3>'+label+' · '+Number(f.seconds)+' s</h3><img src="data:image/png;base64,'+data+'"><p>'+
      metrics.map(k=>k+' '+(Number.isFinite(r[k])?r[k]:'—')).join(' · ')+'</p></figure>');
  }
}
await writeFile(join(after,'compare.html'),html.join('\n')+'</main>');
console.log(JSON.stringify({delta,warnings:b.warnings}));
