import {travel} from './ballistics.ts'
// Real DOM letters carry the title. The canvas holds only the ink shed by them.
const title=document.querySelector('h1')!,canvas=document.querySelector('canvas')!
const pen=canvas.getContext('2d')!,toggle=document.querySelector<HTMLButtonElement>('#toggle')!
const letters:{x:number;y:number;el:HTMLElement;lift:number;vel:number;side:number}[]=[],dust:Record<string,number>[]=[]
const motion=matchMedia('(prefers-reduced-motion: reduce)')
let enabled=!motion.matches,active=false,raf=0,last=0,auto=0
const point={x:0,y:0}
let width:number,height:number,em:number
function layout(){
  const rect=canvas.getBoundingClientRect()
  width=rect.width;height=rect.height
  const scale=Math.min(devicePixelRatio,2)
  canvas.width=width*scale;canvas.height=height*scale
  pen.setTransform(scale,0,0,scale,0,0)
  em=parseFloat(getComputedStyle(title).fontSize)
  for(const l of letters){
    l.el.style.transform=''
    const box=l.el.getBoundingClientRect()
    l.x=box.left+box.width/2-rect.left
    l.y=box.top+box.height*.53-rect.top
  }
}
function tick(now:number){
  raf=0
  const dt=last?Math.min((now-last)*.001,.033):.016
  last=now
  pen.clearRect(0,0,width,height)
  if(auto){
    const f=(now-auto)/1900
    point.x=width*(.06+.88*f)
    point.y=height*.36
    if(f>1||f<0)auto=0
  }
  let moving=false
  for(const l of letters){
    const x=(l.x-point.x)/em,y=(l.y-point.y)/em
    const pull=(active||auto)?Math.exp(-3.2*x*x-6.8*y*y):0
    const old=l.lift
    l.vel+=((pull-l.lift)*255-l.vel*22)*dt
    l.lift+=l.vel*dt
    l.side+=(pull*x-l.side)*(1-Math.exp(-16*dt))
    if(Math.abs(l.lift)+Math.abs(l.vel)+Math.abs(l.side)<.001&&pull<.001){
      if(old!==0)l.el.removeAttribute('style')
      l.lift=l.vel=l.side=0
      continue
    }
    moving=true
    const h=l.lift*em*.24,dx=l.side*em*.24
    l.el.style.transform='translate('+dx+'px,'+(-h)+'px) rotate('+(l.side*38-l.lift*5)+'deg)'
    const strength=Math.min(1,Math.max(0,l.lift))
    l.el.style.color='rgb('+(30+3*strength)+' '+(28+44*strength)+' '+(25+209*strength)+')'
    const shadows=[]
    for(let i=1;i<=8;i++){
      const f=i/8
      shadows.push((-dx*f*.78)+'px '+h*f+'px 0 rgba(33,72,234,'+strength*(.55-.44*f)+')')
    }
    l.el.style.textShadow=shadows.join(',')
    if(strength>.12&&dust.length<260&&Math.random()<strength*dt*100){
      for(let i=0;i<3;i++)dust.push({
        x:l.x+dx+em*(Math.random()-.5)*.32,y:l.y-h-em*.21,
        vx:em*(Math.random()-.4)*.4,vy:-em*(.14+Math.random()*.4),
        age:0,r:em*(.002+.008*Math.random()),life:.45+Math.random()*.55
      })
    }
  }
  pen.fillStyle='#2148ea'
  for(let i=dust.length-1;i>=0;i--){
    const d=dust[i]
    d.life-=dt*1.25
    if(d.life<=0){dust.splice(i,1);continue}
    d.age+=dt
    const [flight,fall]=travel(d.age,1.25)
    pen.globalAlpha=d.life
    pen.beginPath();pen.arc(d.x+d.vx*flight,d.y+d.vy*flight+em*.52*fall,d.r,0,Math.PI*2);pen.fill()
  }
  if(enabled&&(moving||dust.length||auto))raf=requestAnimationFrame(tick)
  else last=0
}
function wake(){if(enabled&&!raf)raf=requestAnimationFrame(tick)}
function move(e:PointerEvent){
  if(!enabled)return
  const r=canvas.getBoundingClientRect()
  auto=0;active=true;point.x=e.clientX-r.left;point.y=e.clientY-r.top
  wake()
}
function reset(){
  active=false;auto=0;dust.length=0
  cancelAnimationFrame(raf);last=raf=0
  pen.clearRect(0,0,width,height)
  for(const l of letters){l.el.removeAttribute('style');l.lift=l.vel=l.side=0}
}
function label(){
  toggle.ariaPressed=String(enabled)
  toggle.textContent=enabled?'Motion on':'Motion off'
  document.querySelector('#hint')!.textContent=enabled?'Sweep across the headline':'The weight of words.'
}
function intro(){auto=performance.now();wake()}
toggle.onclick=()=>{enabled=!enabled;reset();label();if(enabled)intro()}
motion.onchange=()=>{enabled=!motion.matches;reset();label()}
title.onpointermove=title.onpointerdown=move
title.onpointerleave=title.onpointercancel=()=>{active=false}
title.onpointerup=e=>{if(e.pointerType==='touch')active=false}
for(const parent of title.querySelectorAll('div,i')){
  for(const node of [...parent.childNodes]){
    if(!(node instanceof Text))continue
    const nodes=[...node.data].map(ch=>{
      if(ch===' ')return document.createTextNode(' ')
      const el=document.createElement('span')
      el.textContent=ch
      letters.push({el,x:0,y:0,lift:0,vel:0,side:0})
      return el
    })
    node.replaceWith(...nodes)
  }
}
new ResizeObserver(layout).observe(title)
layout();label()
if(enabled)intro()
