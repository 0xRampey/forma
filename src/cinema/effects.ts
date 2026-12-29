type DrawingContext=CanvasRenderingContext2D & {_ice?:HTMLCanvasElement;_split?:HTMLCanvasElement}
import {travel} from '../ballistics.ts'
import {W,H,random as rnd,glow,polygon,circle} from './landscape.ts'
const tau=Math.PI*2,clamp=(x:number)=>Math.max(0,Math.min(1,x)),ease=(x:number)=>1-(1-clamp(x))**3
const white='#fffbea'
function line(c:DrawingContext,color:string,w:number,points:[number,number][]){
  c.beginPath();c.lineWidth=w;c.strokeStyle=color
  for(const p of points)c.lineTo(...p)
  c.stroke()
}
function streak(c:DrawingContext,x:number,y:number,length:number,width:number,angle:number,col:string){
  c.save();c.translate(x,y);c.rotate(angle)
  polygon(c,col,[[-length,0],[-length*.17,-width],[length*.22,0],[-length*.22,width]])
  c.restore()
}
function bolt(c:DrawingContext,x:number,y:number,X:number,Y:number,w:number,seed:number,color:string,fork=true){
  const dx=X-x,dy=Y-y
  let a=x,b=y
  for(let i=1;i<=14;i++){
    const u=i/14,j=(rnd(seed+i*32)-.5)*.16*Math.sin(Math.PI*u)
    const ex=x+dx*u+dy*j,ey=y+dy*u-dx*j
    const size=w*(1-u*.8)
    line(c,color+'55',size*4,[[a,b],[ex,ey]])
    line(c,color,size*1.65,[[a,b],[ex,ey]])
    line(c,white,size*.44,[[a,b],[ex,ey]])
    if(fork&&i%5===0)bolt(c,a,b,a+dx*.22+dy*.16,b+dy*.22-dx*.16,w*.35,seed+i,color,false)
    a=ex;b=ey
  }
}
function rays(c:DrawingContext,t:number,color:string,count:number,reach:number){
  for(let i=0;i<count;i++){
    const a=rnd(i+11)*tau, r=rnd(i+70)
    c.save();c.rotate(a)
    const len=reach*(.4+.75*r)
    const inner=(.04+rnd(i*22)*.35)*len+t*300
    polygon(c,color,[[inner,0],[inner+.3*len,-1-r*r*12],[len+inner,0],[inner+len*.54,2+r*4]])
    c.restore()
  }
}
export const effects={
  impactFrame(c:DrawingContext,t:number,u:number,{color}:import('./index').CueOptions & {color:string}){
    c.fillStyle='#0c0817';c.fillRect(-800,-450,W,H)
    rays(c,0,white,140,850)
    rays(c,0,color,47,630)
    circle(c,0,0,97,'#090916')
    for(let i=0;i<13;i++)streak(c,0,0,130+rnd(i)*350,14,rnd(i*44)*tau,white)
    circle(c,0,0,28,'#090916')
  },
  lightning(c:DrawingContext,t:number,u:number,{color,count=7,vertical=false}:import('./index').CueOptions & {color:string}){
    const tick=Math.floor(t*9)
    c.globalAlpha*=Math.min(1,(1-u)*2.5)
    for(let i=0;i<count;i++){
      const a=(i+rnd(i+21)*.4)*tau/count+tick*.07
      const len=(.52+rnd(i+2)*.55)*670
      bolt(c,0,0,vertical?(rnd(i+tick)*2-1)*340:Math.cos(a)*len,
        vertical?-540:Math.sin(a)*len,6+8*rnd(i+tick),i*125+tick,color)
    }
    glow(c,0,0,430,color,.69);glow(c,0,0,95,white)
  },
  shockwave(c:DrawingContext,t:number,u:number,{color,flat=.33}:import('./index').CueOptions & {color:string}){
    c.scale(1,flat);c.globalAlpha*=1-u
    const r=45+ease(u)*850
    for(let i=0;i<3;i++){
      c.save();c.rotate(i*.15+t)
      c.beginPath();c.arc(0,0,r*(1-i*.06),0,tau)
      c.strokeStyle=i===0?white:color;c.lineWidth=(1-u)*(i===0?10:4);c.stroke()
      c.restore()
    }
  },
  sparks(c:DrawingContext,t:number,u:number,{color,count=120,physics,angle=-.31}:import('./index').CueOptions & {color:string}){
    if(physics){
      const [flight,fall]=travel(t,physics.drag)
      for(let i=1;i<=count;i++){
        const s=(rnd(i+42)-.5)*1480,side=i%2?1:-1
        const a=angle+side*1.57+(rnd(i+15)-.5)*1.25
        const v=physics.speed*(.22+.78*rnd(i+91))
        const vx=Math.cos(a)*v,vy=Math.sin(a)*v
        const x=s*Math.cos(angle)+vx*flight,y=s*Math.sin(angle)+vy*flight+physics.gravity*fall
        c.save();c.globalAlpha*=Math.pow(1-u,1.35)
        streak(c,x,y,4+v*.075*(1-u),1+rnd(i)*2,Math.atan2(vy*Math.exp(-physics.drag*t)+physics.gravity*flight,vx*Math.exp(-physics.drag*t)),i%3?color:white)
        if(i%5===0)glow(c,x,y,18,color,.64)
        c.restore()
      }
      return
    }
    for(let i=1;i<=count;i++){
      const a=rnd(i+300)*tau,r=(80+rnd(i+10)*790)*(1-(1-u)**2)
      const x=Math.cos(a)*r,y=Math.sin(a)*r*.8+u*u*220
      c.save();c.globalAlpha*=Math.min(1,2*(1-u))
      streak(c,x,y,8+(.5+rnd(i))*83*(1-u),1+3*rnd(i),a,i%3?color:white)
      if(i%6===0)glow(c,x,y,22,color,.54)
      c.restore()
    }
  },
  slash(c:DrawingContext,t:number,u:number,{color,angle=-.31}:import('./index').CueOptions & {color:string}){
    c.rotate(angle)
    const x=-1030+2060*ease(t/.23)
    c.globalAlpha*=1-u**2
    glow(c,x,0,720,color,.87,.12)
    glow(c,0,0,1200,color,.85,.046)
    for(let i=0;i<16;i++){
      const y=(rnd(i)-.5)*130*(1-u)
      streak(c,x,y,800+1320*rnd(i+77),rnd(i+38)*3,-y*.00024,color+'a0')
    }
    streak(c,x,0,2070,10*(1-u)+1,0,white)
    streak(c,x,0,145,8,Math.PI/2,white)
  },
  split(c:DrawingContext,t:number,u:number,{color,angle=-.31}:import('./index').CueOptions & {color:string}){
    const gap=68*ease(u*5)*(1-ease((u-.68)/.32))
    const source=c.canvas
    // Cache before moving both halves so the second sample stays pristine.
    const sheet=c._split??=document.createElement('canvas')
    if(sheet.width!==W){sheet.width=W;sheet.height=H}
    sheet.getContext('2d')!.drawImage(source,0,0)
    c.fillStyle='#070521';c.fillRect(-800,-450,W,H)
    c.rotate(angle)
    glow(c,0,0,1250,color,.73,.115)
    for(const side of [-1,1]){
      c.save();c.translate(side*gap*.7,side*gap*.5)
      c.beginPath();c.rect(-1300,0,2600,side*1600);c.clip()
      c.rotate(-angle);c.drawImage(sheet,-860,-483.75,1720,967.5)
      c.rotate(angle)
      glow(c,0,0,1380,color,.8,.043)
      c.fillStyle=white;c.fillRect(-1100,-4,2200,8)
      c.restore()
    }
  },
  freeze(c:DrawingContext,t:number,u:number,{color}:import('./index').CueOptions & {color:string}){
    const r=ease(u*3.5)*1050*(1-ease((u-.78)/.22))
    if(r<1)return
    const sheet=c._ice??=document.createElement('canvas')
    if(sheet.width!==W){sheet.width=W;sheet.height=H}
    sheet.getContext('2d')!.drawImage(c.canvas,0,0)
    c.save();c.beginPath();c.arc(0,0,r,0,tau);c.clip()
    c.filter='grayscale(1) contrast(1.18)';c.drawImage(sheet,-800,-450);c.filter='none'
    c.fillStyle='#30689945';c.fillRect(-800,-450,W,H)
    c.restore()
    for(let i=0;i<2;i++){
      c.beginPath();c.arc(0,0,r-i*r*.025,0,tau);c.strokeStyle=i?color:white;c.lineWidth=i?2:6;c.stroke()
    }
    const size=286*smooth(t/.44)*smooth((1-u)*5)
    c.globalAlpha*=.88
    for(let i=0;i<60;i++){
      c.rotate(tau/60);c.fillStyle=i%5?color:white
      c.fillRect(size,0,size*(i%5?.055:.115),i%5?3:7)
    }
    if(size>0){
      c.strokeStyle=color+'b0';c.lineWidth=2
      c.beginPath();c.arc(0,0,size*.985,0,tau);c.stroke()
    }
    for(const a of [1.55-.7*ease(t/.6)+4*ease((u-.8)/.2),-2.12]){
      streak(c,0,0,size*.92,6,a,color)
    }
    glow(c,0,0,72,color)
  },
  gather(c:DrawingContext,t:number,u:number,{color,count=360}:import('./index').CueOptions & {color:string}){
    c.globalAlpha*=smooth(u*6)*smooth((1-u)*10)
    for(let i=0;i<count;i++){
      const f=(rnd(i*10)+u*(1+rnd(i+3)*2))%1
      const r=55+940*(1-f)**2
      const a=i*2.39996+f*f
      const x=r*Math.cos(a),y=r*Math.sin(a)*.84
      streak(c,x,y,(1-f)*39+2,1+2*rnd(i+55),a+Math.PI-f*.46,i%4?color:white)
      if(i%4===0)glow(c,x,y,24,color,.75)
    }
  },
  core(c:DrawingContext,t:number,u:number,{color,size=150,collapse=false}:import('./index').CueOptions & {color:string}){
    const r=size*(collapse?1-.93*smooth(u):.03+.97*ease(u))*(1+.035*Math.sin(t*26))
    glow(c,0,0,r*3.8,color,.88)
    const body=c.createRadialGradient(-r*.24,-r*.23,r*.05,0,0,r)
    body.addColorStop(0,white);body.addColorStop(.3,color);body.addColorStop(.87,'#172250');body.addColorStop(1,color)
    circle(c,0,0,r,body)
    c.save();c.beginPath();c.arc(0,0,r,0,tau);c.clip()
    c.globalCompositeOperation='lighter'
    for(let i=0;i<85;i++){
      const lat=(i/85-.5)*2
      const phase=t*3+lat*4+rnd(i)*tau
      const w=r*Math.sqrt(1-lat*lat)
      c.strokeStyle=i%4?color+'66':white+'aa';c.lineWidth=1+rnd(i+50)*3
      c.beginPath();c.ellipse(0,lat*r,w,w*.23,.34,phase,phase+.2+1.8*rnd(i));c.stroke()
    }
    c.restore()
    glow(c,0,0,r*.76,white,.63)
    for(let i=0;i<8;i++){
      c.save();c.rotate(t*(i%2?1:-1)+i*2.3)
      c.strokeStyle=i%3?white:color;c.lineWidth=1+r*.01
      c.beginPath();c.ellipse(0,0,r*(1.06+rnd(i)*.48),r*(.25+rnd(i)*.78),0,t*i*.1,t*i*.1+2.7);c.stroke()
      c.restore()
    }
  },
  eruption(c:DrawingContext,t:number,u:number,{color}:import('./index').CueOptions & {color:string}){
    c.globalAlpha*=1-u
    const r=14+ease(u*1.8)*425
    glow(c,0,0,r*2.4,color)
    for(let i=0;i<55;i++){
      const a=rnd(i+5)*tau,l=r*(.5+.93*rnd(i+40))
      streak(c,0,0,l,8+38*rnd(i+18),a,i%3?color:white)
    }
    for(let i=0;i<32;i++){
      const a=i*2.4,d=r*(.25+.38*rnd(i+47))
      const x=d*Math.cos(a),y=d*Math.sin(a)
      circle(c,x,y,r*(.05+.14*rnd(i)),i%3?color:white)
    }
    circle(c,0,0,r*.54*(1-u),white)
    glow(c,0,0,r,white)
  }
}
function smooth(t:number){t=clamp(t);return t*t*(3-2*t)}
