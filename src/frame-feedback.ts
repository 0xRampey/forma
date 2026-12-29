const round = (n:number) => Math.round(n*100)/100;
export function capture(canvas: HTMLCanvasElement, seconds: number) {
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

export function frameWarnings(frames: ReturnType<typeof capture>[]) {
    const warnings:string[]=[];
    if(frames.some(f=>!f.litPercent))warnings.push('At least one sampled frame is dark');
    if(frames.some(f=>f.borderPixels>8))warnings.push('Bright pixels reach the frame edge');
    if(frames.some(f=>f.whitePercentOfLit>10))warnings.push('Over 10% of lit pixels approach white');
    return warnings
}
