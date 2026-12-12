import { ArcRotateCamera, Color4, Engine, Scene, SceneInstrumentation, Vector3, WebGPUEngine } from '@babylonjs/core';
import type { Composition } from './fx';

export interface PreviewOptions {
  /** Wall-clock benchmark duration in seconds. Capture runs separately. */
  duration?: number;
  resolution?: readonly [number, number];
  captureFrames?: number;
  benchmark?: boolean;
  targetFPS?: number;
  rate?: number;
  backend?: 'webgl' | 'webgpu';
  /** Directory containing Babylon's glslang and twgsl JS/WASM pairs. */
  compilerPath?: string;
}

const tick = () => new Promise<number>(resolve => requestAnimationFrame(resolve));
const round = (n:number) => Math.round(n*100)/100;
const mean = (values:number[]) => values.reduce((a,b)=>a+b,0)/values.length;

function capture(canvas: HTMLCanvasElement, seconds: number) {
  const small=document.createElement('canvas');
  small.width=160;
  small.height=Math.max(1,Math.round(160*canvas.height/canvas.width));
  const ctx=small.getContext('2d')!;
  ctx.drawImage(canvas,0,0,small.width,small.height);
  const pixels=ctx.getImageData(0,0,small.width,small.height).data;
  let lit=0,white=0,border=0;
  for(let i=0;i<pixels.length;i+=4){
    const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
    if(Math.max(r,g,b)<45) continue;
    lit++;
    if(Math.min(r,g,b)>=249)white++;
    const x=(i/4)%small.width,y=Math.floor(i/4/small.width);
    if(!x||!y||x===small.width-1||y===small.height-1)border++;
  }
  return {seconds:round(seconds), litPercent:round(400*lit/pixels.length),
    whitePercentOfLit:lit?round(100*white/lit):0, borderPixels:border, png:canvas.toDataURL('image/png')};
}

export async function preview(recipe: Composition, options: PreviewOptions={}) {
  const {duration=2,resolution=[640,360],captureFrames=4,benchmark=true,targetFPS=60,rate=1,compilerPath='/vendor'}=options;
  const volume=recipe.toJSON().some(l=>l.kind==='volume');
  const backend=options.backend??(volume?'webgpu':'webgl');
  if(!resolution.every(n=>Number.isInteger(n)&&n>=64&&n<=2048)||resolution.length!==2||
    !Number.isInteger(captureFrames)||captureFrames<1||captureFrames>16||
    !(duration>=.1&&duration<=10&&rate>=0&&rate<=4&&targetFPS>0&&Number.isFinite(targetFPS)))
    throw RangeError('Invalid preview dimensions, timing or frame count');
  if(volume&&backend!=='webgpu')throw Error('Volume fire requires WebGPU');
  const canvas=document.createElement('canvas');
  [canvas.width,canvas.height]=resolution;
  const engine=backend==='webgpu'?new WebGPUEngine(canvas,{antialias:false}):new Engine(canvas,true,{alpha:false,stencil:true});
  try{
    if(engine instanceof WebGPUEngine) await engine.initAsync(
      {jsPath:compilerPath+'/glslang.js',wasmPath:compilerPath+'/glslang.wasm'},
      {jsPath:compilerPath+'/twgsl.js',wasmPath:compilerPath+'/twgsl.wasm'});
    engine.setSize(...resolution);
    const scene=new Scene(engine);
    scene.clearColor=new Color4(.035,.039,.074,1);
    scene.imageProcessingConfiguration.isEnabled=false;
    new ArcRotateCamera('Preview',-Math.PI/2,1.34,6,Vector3.Zero(),scene);
    const stats=new SceneInstrumentation(scene);
    let failure='';
    const effect=recipe.mount(scene,{autoPlay:false,onError:text=>failure=text});
    function render(t:number){
      engine.beginFrame();
      effect.sample((t*rate)%10);
      scene.render();
      engine.endFrame();
      if(failure)throw Error(failure);
    }
    const deadline=performance.now()+15000;
    const volumes=recipe.toJSON().filter(l=>l.kind==='volume').length;
    do {
      await tick();
      render(0);
      if(performance.now()>deadline)throw Error('Preview shaders did not become ready');
    }while(!scene.isReady()||effect.root.getChildMeshes().filter(m=>m.parent?.name==='volume').length<volumes);
    effect.reset();
    const frames: ReturnType<typeof capture>[]=[];
    let step=0;
    for(let i=0;i<captureFrames;i++){
      const time=(i+.5)*duration/captureFrames;
      // Integrate stateful gas fields in order, independent of display refresh.
      if(volume) while((step+1)/60<time){
        render(++step/60);
        if(step%4===0)await tick();
      }
      await tick();
      render(time);
      frames.push(capture(canvas,time));
    }
    const warnings:string[]=[];
    if(frames.some(f=>!f.litPercent))warnings.push('At least one sampled frame is dark');
    if(frames.some(f=>f.borderPixels>8))warnings.push('Bright pixels reach the frame edge');
    if(frames.some(f=>f.whitePercentOfLit>10))warnings.push('Over 10% of lit pixels approach white');
    const intervals:number[]=[],draws:number[]=[],gpu:number[]=[];
    if(benchmark){
      const timer=!!engine.getCaps().timerQuery;
      if(timer)engine.captureGPUFrameTime(true);
      for(let i=0;i<10;i++){await tick();render(i/60)}
      const counter=timer?engine.getGPUFrameTimeCounter():null;
      let samples=counter?.count??0;
      const start=await tick();
      let now=start;
      do {
        render((now-start)/1000);
        draws.push(stats.drawCallsCounter.current);
        const next=await tick();
        intervals.push(next-now);
        now=next;
        if(counter&&counter.count>samples){
          samples=counter.count;
          if(counter.current>0)gpu.push(counter.current/1e6);
        }
      }while(now-start<duration*1000);
      if(timer)engine.captureGPUFrameTime(false);
      if(!gpu.length)warnings.push('GPU timing unavailable');
      if(1000/mean(intervals)<targetFPS*.98)warnings.push('Below target frame rate');
    }
    stats.dispose();
    intervals.sort((a,b)=>a-b);
    return {backend,resolution,duration,rate,targetFPS,frames,warnings,
      samples:intervals.length, fps:benchmark?round(1000/mean(intervals)):null,
      p95FrameMs:benchmark?round(intervals[Math.ceil(.95*intervals.length)-1]):null,
      drawCalls:benchmark?round(mean(draws)):null, gpuTimeMs:gpu.length?round(mean(gpu)):null};
  }finally{engine.dispose()}
}
