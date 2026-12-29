// Shared drawing code keeps the composition, random seed and bridge identical.
export function sunsetScene(canvas:HTMLCanvasElement){
const ctx=canvas.getContext('2d',{alpha:false})!
const tau=Math.PI*2,{sin,cos,exp}=Math
let w:number,h:number,dpr:number,mobile:boolean,scene:HTMLCanvasElement,grain:CanvasPattern,clouds:HTMLCanvasElement,trees:HTMLCanvasElement,sun:[number,number,number]
let seed=888
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const samples=Array.from({length:3700},()=>[rand(),rand(),rand(),rand()])
function layer(width:number,height:number){
  const el=document.createElement('canvas')
  el.width=width;el.height=height
  return el.getContext('2d')!
}
function gradient(c:CanvasRenderingContext2D,y1:number,y2:number,stops:[number,string][]){
  const g=c.createLinearGradient(0,y1,0,y2)
  for(const [p,color] of stops)g.addColorStop(p,color)
  return g
}
function path(c:CanvasRenderingContext2D,points:number[][],color:string|CanvasGradient,width?:number){
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
  else{c.fillStyle=color;c.fill()}
}
function disc(c:CanvasRenderingContext2D,x:number,y:number,r:number,color:string|CanvasGradient){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
}
function glow(c:CanvasRenderingContext2D,x:number,y:number,r:number,stops:[number,string][]){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  for(const [pos,color] of stops)g.addColorStop(pos,color)
  disc(c,x,y,r,g)
}
function mountain(c:CanvasRenderingContext2D,points:[number,number][],color:string,rough:number){
  const pts=[]
  for(let j=1;j<points.length;j++){
    const [x1,y1]=points[j-1],[x2,y2]=points[j]
    for(let x=x1;x<x2;x+=1.6){
      const f=(x-x1)/(x2-x1)
      pts.push([x,y1+(y2-y1)*f+rough*(sin(x*.087)+.5*cos(x*.205)+rand()*.8)])
    }
  }
  path(c,[...pts,[points.at(-1)![0],h],[points[0][0],h]],color)
}
function makeClouds(){
  const c=layer(1400,240)
  for(let i=0;i<1300;i++){
    const x=rand()*2-1
    const y=sin(6*x)*14+cos(x*15)*5+rand()*45
    const a=1-x*x
    c.fillStyle='rgba(255,221,215,'+(.012*a)+')'
    c.beginPath();c.ellipse(700+645*x,105+y*a,rand()*105+7,rand()*44*a+.5,0,0,tau);c.fill()
  }
  return c.canvas
}
function scenery(){
  const c=layer(w*dpr,h*dpr)
  c.scale(dpr,dpr)
  const sunX=w*(mobile ? .46:.61),sunY=h*(mobile ? .602:.584),r=Math.min(.104*h,.102*w)
  sun=[sunX,sunY,r]
  c.fillStyle=gradient(c,0,h,[[0,'#735a9e'],[.18,'#c986b5'],[.36,'#ff98b0'],[.51,'#ffad9b'],[.65,'#ffcd94'],[.735,'#f19aa4'],[1,'#5e4d84']])
  c.fillRect(0,0,w,h)
  glow(c,sunX,sunY,r*4.6,[[0,'#ffe7a5'],[.33,'#ffcd8188'],[1,'#ff987200']])
  for(let i=0;i<64;i++){
    const [a,b,z,u]=samples[i]
    const x=a*w,y=h*(.035+.52*b)
    const len=(.07+z*.41)*w
    c.globalAlpha=.08+.23*u
    c.drawImage(clouds,x-len/2,y,len,h*(.012+.066*(1-b)*z))
  }
  c.globalAlpha=1
  disc(c,sunX,sunY,r,gradient(c,sunY-r,sunY+r,[[0,'#fffce1'],[.58,'#ffedac'],[1,'#ffc893']]))
  for(let i=0;i<8;i++){
    const [a,b,z]=samples[i+50]
    c.fillStyle='#ffbd9166';c.fillRect(sunX-r*1.4,sunY+r*(.32+.68*a),r*3,b*2)
  }
  const hills=(pts:[number,number][],col:string,k:number)=>mountain(c,pts.map(([x,y])=>[w*x,y*h]),col,k)
  hills([[-.01,.56],[.15,.53],[.31,.61],[.38,.605],[.48,.66],[.56,.64],[.63,.676],[.72,.63],[.84,.65],[1.01,.52]],'#d77f99',2.5)
  hills([[-.01,.49],[.075,.54],[.12,.52],[.22,.59],[.27,.58],[.36,.64],[.51,.68],[.6,.71],[.76,.66],[.91,.6],[1.01,.61]],'#ac698e',2.8)
  hills([[-.01,.57],[.09,.595],[.22,.66],[.29,.65],[.42,.71],[.55,.73],[.75,.71],[.89,.66],[1.01,.59]],'#775682',2)
  for(const [a,b,z] of samples.slice(0,300)){
    const x=w*a,y=h*(.733-.012*rand()-.024*b*b)
    c.fillStyle='#886083';c.fillRect(x,y,2+z*4,h*.06)
    if(z>.84){c.fillStyle='#ffce98';c.fillRect(x,y+2,1,1)}
  }
  c.fillStyle=gradient(c,h*.735,h,[[0,'#eb99a7'],[.32,'#bb7497'],[.7,'#76578b'],[1,'#483f73']])
  c.fillRect(0,h*.735,w,h*.265)
  scene=c.canvas
}
function resize(pixelRatio=devicePixelRatio){
  seed=81
  w=canvas.clientWidth;h=canvas.clientHeight;mobile=w/h<1.12
  dpr=Math.min(pixelRatio,2,Math.sqrt(2500000/(w*h)))
  canvas.width=w*dpr;canvas.height=h*dpr
  ctx.setTransform(dpr,0,0,dpr,0,0)
  clouds=makeClouds()
  const g=layer(220,220),img=g.createImageData(220,220)
  for(let i=0;i<img.data.length;i+=4){
    img.data[i]=img.data[i+1]=img.data[i+2]=rand()>.5?245:25
    img.data[i+3]=rand()*15
  }
  g.putImageData(img,0,0)
  grain=ctx.createPattern(g.canvas,'repeat')!
  scenery()
  const land=layer(canvas.width,canvas.height)
  land.scale(dpr,dpr)
  coast(land)
  trees=land.canvas
}
function water(t:number){
  const x0=w*(mobile ? .46:.61)
  ctx.save()
  for(const [a,b,z,u] of samples){
    const depth=b*b,y=h*(.735+.265*depth),speed=1.3+2*z
    const x=a*w+(3+depth*11)*sin(speed*t*.45+u*35)
    const stripe=(.3+z*1.8+4*depth)*w/390
    const shine=exp(-(((x-x0+depth*12*sin(27*b+t))/(w*(.043+.105*depth)))**2))
    ctx.globalAlpha=(.16+.38*(.5+.5*sin(t*speed+u*48)))*(.45+shine)
    ctx.fillStyle=shine>.27+z*.62?'#fff4b6':shine>.1?'#ffb994':u>.5?'#f3a5bc':'#553c7a'
    ctx.fillRect(x,y,stripe,.5+depth*1.35)
  }
  ctx.restore()
}
function bridge(t:number,drift:number){
  const c=ctx
  const a={x:w*(mobile ? .16:.385),top:h*(mobile ? .48:.427),base:h*.758,s:h*(mobile ? .00118:.00154)}
  const b={x:w*(mobile ? .782:.812),top:h*(mobile ? .335:.184),base:h*.826,s:h*(mobile ? .00234:.00317)}
  a.x+=drift*.65;b.x+=drift
  const road=(x:number)=>h*.66-(x-a.x)/(b.x-a.x)*h*.105
  function tower({x,top,base,s}:typeof a,far:boolean){
    const red=far?'#a04b69':'#81354e',side=far?'#803d5c':'#502844',lit=far?'#e37870':'#ea705a'
    const foot=base-6*s
    c.fillStyle=side;c.fillRect(x-16*s,foot,32*s,6*s)
    c.fillStyle=lit;c.fillRect(x-16*s,foot,3*s,5*s)
    for(const sign of [-1,1]){
      const l=x+sign*8*s
      c.fillStyle=red;c.fillRect(l-2.6*s,top,5.2*s,foot-top)
      c.fillStyle=side;c.fillRect(l+.6*s,top,2*s,foot-top)
      c.fillStyle=lit;c.fillRect(l-2.6*s,top,1*s,foot-top)
      c.fillStyle=side;c.fillRect(l-2*s,top-1.7*s,4*s,2*s)
      path(c,[[l,top],[l,top-4*s]],red,.5*s)
      disc(c,l,top-4*s,.69*s,'#ffdb9a')
    }
    const d=road(x)-top
    for(const f of [.043,.123,.255,.425,.618,.83,1.04,1.32,1.49]){
      const y=top+d*f
      if(y>foot-3*s)continue
      const thick=(f<.2?2.6:4)*s
      c.fillStyle=red;c.fillRect(x-6*s,y,12*s,thick)
      c.fillStyle=side;c.fillRect(x-6*s,y+thick*.65,12*s,thick*.35)
      path(c,[[x-6*s,y+thick*1.6],[x-4*s,y+thick],[x+4*s,y+thick],[x+6*s,y+thick*1.6]],red,s)
    }
  }
  function span(l:Pick<typeof a,"x"|"top"|"s">,r:Pick<typeof a,"x"|"top"|"s">,slack:number,n:number,k:number){
    for(const sign of [-1,1]){
      const pts=[]
      for(let j=0;j<=n;j++){
        const u=j/n,s=l.s+(r.s-l.s)*u
        const x=l.x+(r.x-l.x)*u+sign*s*8
        const y=l.top+(r.top-l.top)*u+slack*4*u*(1-u)
        pts.push([x,y])
        if(j&&j<n&&x>=0&&x<w)path(c,[[x,y],[x,road(x)]],'#68304b9c',Math.max(.38,s*.33))
      }
      path(c,pts,sign<0?'#a74455':'#602e4b',k)
    }
  }
  span({x:-w*.12,top:road(-w*.12)-h*.024,s:a.s*.64},a,h*.055,54,1.1)
  span(a,b,h*(mobile ? .164:.204),62,1.65)
  span(b,{x:b.x+w*.45,top:road(b.x+w*.45)-h*.05,s:b.s*1.42},h*.069,45,2.2)
  tower(a,true)
  const depth=(x:number)=>h*(.008+.022*x/w)
  path(c,[[0,road(0)],[w,road(w)],[w,road(w)+depth(w)],[0,road(0)+depth(0)]],'#472845')
  for(let x=0;x<w;x+=9){
    path(c,[[x,road(x)],[x+5,road(x+5)+depth(x)],[x+9,road(x+9)]],'#b15563',.8)
  }
  path(c,[[0,road(0)],[w,road(w)]],'#d26263',2)
  for(let i=0;i<49;i++){
    const x=((samples[i][0]+(i%2?1:-1)*t*.011+20)%1)*w
    c.fillStyle=i%2?'#fff2b3':'#ff8567'
    c.fillRect(x,road(x)-2,1.3+x/w*1.7,1.5)
  }
  tower(b,false)
}
function fog(t:number,front:boolean){
  ctx.save()
  for(let i=0;i<9;i++){
    const [a,b,z]=samples[i+(front?20:90)]
    const x=((a+t*(.004+z*.003))%1)*w*1.65-w*.69
    const y=h*((front ? .666:.61)+b*.083)
    ctx.globalAlpha=front ? .33:.52
    ctx.drawImage(clouds,x,y,w*(.36+.32*z),h*.095)
  }
  ctx.restore()
}
function birds(t:number){
  for(let i=0;i<6;i++){
    const [a,b]=samples[i+230]
    const x=w*((t*.021+a*.145+.66)%1.25-.17),y=h*((mobile ? .46 : .345)-.096*b + (mobile ? 0 : .23*Math.max(0,Math.min(1,(.58-x/w)*8))))+5*sin(t+i)
    const wing=(.75+.25*b)*Math.min(10,w*.013),tip=wing*(.4+.35*sin(t*4+i*1.2))
    ctx.beginPath()
    ctx.moveTo(x-wing,y-tip)
    ctx.quadraticCurveTo(x-wing*.3,y-tip*.78-2,x,y)
    ctx.quadraticCurveTo(x+wing*.42,y-tip-1,x+wing,y-tip)
    ctx.strokeStyle='#512d4b';ctx.lineWidth=1.3;ctx.stroke()
  }
}
function coast(ctx:CanvasRenderingContext2D){
  seed=32
  mountain(ctx,[[-2,.744*h],[.095*w,.79*h],[.155*w,.88*h],[.34*w,h],[.42*w,1.04*h]],'#412f57',4)
  mountain(ctx,[[.5*w,1.04*h],[.69*w,.93*h],[.77*w,.92*h],[.92*w,.79*h],[1.01*w,.748*h]],'#3b294a',4)
  for(let i=0;i<215;i++){
    const x=(i%2===0?rand()*.31:1-rand()*.24)*w
    const y=h*(.79+.74*Math.min(x/w,1-x/w))
    const s=h*(.012+rand()**3*.091)
    ctx.fillStyle='#2d2343'
    ctx.fillRect(x,y-s*.82,s*.045,s*1.15)
    for(let k=0;k<15;k++){
      const l=k/15,dy=y-s*(1-l*.89),len=s*(.035+l*.18)
      path(ctx,[[x,dy],[x+len*(.45+rand()),dy+s*.2],[x,dy+s*.145],[x-len*(.5+rand()),dy+s*.19]],'#2d2343')
    }
  }
  mountain(ctx,[[-2,h*.81],[w*.27,h*.988],[w*.45,h*1.05],[w*.67,h*.996],[w*1.01,h*.804]],'#2d2343',3)
}
function paint(time:number,shift=0,effects?:{fogTime:number;water:Function;illuminate:Function;trees:Function}){
  ctx.drawImage(scene,0,0,w,h)
  if(effects)effects.water(ctx,w,h,time,shift)
  else water(time)
  fog(effects?.fogTime??time,false)
  effects?.illuminate(ctx,w,h,...sun)
  bridge(time,shift*6)
  fog(effects?.fogTime??time,true)
  birds(time)
  if(effects)effects.trees(ctx,trees,w,h)
  else ctx.drawImage(trees,0,0,w,h)
  ctx.fillStyle=grain;ctx.fillRect(0,0,w,h)
}
return {resize,paint}
}
