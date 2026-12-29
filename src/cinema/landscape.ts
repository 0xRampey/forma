// Original ink landscape for the demo. Cache static planes between frames.
export const W=1600,H=900
export const random=(i:number)=>{const x=Math.sin(i*62.783+15)*43758.54;return x-Math.floor(x)}
export function polygon(c:CanvasRenderingContext2D,color:string,points:[number,number][]){
  c.fillStyle=color;c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.closePath();c.fill()
}
export function circle(c:CanvasRenderingContext2D,x:number,y:number,r:number,color:string|CanvasGradient){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
}
export function glow(c:CanvasRenderingContext2D,x:number,y:number,r:number,color:string,alpha=1,ratio=1){
  if(r<=0)return
  c.save();c.translate(x,y);c.scale(1,ratio);c.globalCompositeOperation='lighter'
  c.globalAlpha*=Math.max(0,Math.min(1,alpha))
  const g=c.createRadialGradient(0,0,0,0,0,r)
  g.addColorStop(0,color);g.addColorStop(.23,color+'88');g.addColorStop(1,color+'00')
  circle(c,0,0,r,g);c.restore()
}
function gradient(c:CanvasRenderingContext2D,stops:[number,string][]){
  const g=c.createLinearGradient(0,0,0,H)
  for(const [p,col] of stops)g.addColorStop(p,col)
  return g
}
function gate(c:CanvasRenderingContext2D,x:number,y:number,s:number){
  const ink='#100f25'
  c.save();c.translate(x,y);c.scale(s,s)
  for(const i of [-1,1]){
    c.save();c.scale(i,1)
    polygon(c,ink,[[163,0],[197,0],[169,-335],[143,-335]])
    polygon(c,'#793448',[[163,0],[167,0],[148,-333],[143,-333]])
    c.fillStyle=ink;c.fillRect(155,-42,51,48);c.fillRect(131,-301,49,24)
    c.beginPath();c.moveTo(0,-345);c.quadraticCurveTo(201,-345,272,-378)
    c.lineTo(248,-342);c.quadraticCurveTo(185,-316,0,-317);c.fill()
    c.fillStyle='#ed835e';c.beginPath();c.moveTo(0,-346);c.quadraticCurveTo(201,-346,272,-379)
    c.quadraticCurveTo(185,-339,0,-343);c.fill()
    c.strokeStyle=ink;c.lineWidth=6;c.beginPath();c.moveTo(0,-152);c.quadraticCurveTo(78,-152,151,-193);c.stroke()
    for(let j=0;j<3;j++){
      c.save();c.translate(27+43*j,-155-j*j*5);c.rotate(-.24)
      polygon(c,ink,[[0,0],[10,0],[5,16],[14,16],[4,38],[5,23],[-3,23]])
      c.restore()
    }
    c.restore()
  }
  c.fillStyle=ink;c.fillRect(-212,-254,424,17);c.fillRect(-18,-319,36,66)
  c.fillRect(-32,-326,64,12);c.fillRect(-47,-351,94,8)
  c.restore()
}
export function landscape(){
  const plate=document.createElement('canvas');plate.width=W;plate.height=H
  const c=plate.getContext('2d')!
  c.fillStyle=gradient(c,[[0,'#101231'],[.25,'#55396c'],[.46,'#e46a73'],[.64,'#ffbd7a'],[.68,'#c55467'],[1,'#090f2a']])
  c.fillRect(0,0,W,H)
  for(let i=0;i<320;i++)circle(c,W*random(i),random(i+8)*320,random(i+7)*1.35,'#ffe8dc77')
  glow(c,1060,372,480,'#ff5326',.59)
  circle(c,1060,372,113,'#fff0bd')
  for(let i=0;i<65;i++){
    const x=random(30+i)*1960-200,y=50+random(i+112)*405,w=35+random(i+6)*290
    polygon(c,i%3?'#391d5340':'#ff96724a',[[x-w,y+8],[x,y-4],[x+w,y-14],[x+w*.35,y+3],[x-10,y+7],[x-w*.6,y+13]])
  }
  for(let l=0;l<4;l++){
    const path:[number,number][]=[[0,585]]
    for(let x=0;x<=W;x+=4){
      const y=475+l*37+Math.sin(x*.009+l)*41+Math.cos(x*.024-l)*10+random(x+l)*11-120*Math.pow(Math.abs(x-860)/860,2)
      path.push([x,y])
    }
    polygon(c,['#aa4863','#743460','#3c254c','#201936'][l],[...path,[W,585]])
  }
  gate(c,720,582,.81)
  for(let i=0;i<90;i++){
    const x=random(i+40)*W,y=585-5*random(i)
    if(Math.abs(x-720)>175)polygon(c,'#191431',[[x-85,y+6],[x,y-random(i+30)*18],[x+80,y+7]])
  }
  c.save();c.translate(0,1170);c.scale(1,-1);c.globalAlpha=.71;c.drawImage(plate,0,270,W,315,0,270,W,315);c.restore()
  for(let i=0;i<1900;i++){
    const y=random(i+30),x=random(i)*W
    c.fillStyle=Math.abs(x-1060)<random(i+220)*145?'#ffce8677':i%3?'#17122c77':'#ff9fa437'
    c.fillRect(x,585+y*315,random(i+45)*(18+90*y),.7+y*2.1)
  }
  const ink='#090c1d'
  for(let s=0;s<2;s++){
    c.save()
    if(s){c.translate(W,0);c.scale(-1,1)}
    for(let i=0;i<65;i++){
      const x=random(i+33)*590,y=700+Math.sqrt(x)*8+random(i)*58
      polygon(c,ink,[[x-130,925],[x-93,y],[x-21,y-13],[x+100,y+18],[x+185,925]])
      for(let j=0;j<9;j++){
        const len=random(i*17+j)*145*(1-x/680)
        polygon(c,ink,[[x,y],[x+len*.23,y-len*.75],[x+len*.54,y-len],[x+5,y]])
      }
    }
    c.restore()
  }
  return (ctx:CanvasRenderingContext2D,t:number)=>{
    ctx.drawImage(plate,0,0)
    for(let i=0;i<52;i++){
      const y=595+random(i+250)*286
      ctx.drawImage(plate,0,y,W,2,Math.sin(i+t*2)*11,y,W,2)
    }
    for(let i=0;i<72;i++){
      const x=(random(i)*W+t*(30+random(i+31)*88))%(W+60)-30
      const y=(random(i+23)*H+t*22+Math.sin(t*2+i)*32+H)%H
      ctx.save();ctx.translate(x,y);ctx.rotate(i+t*2.6);ctx.scale(1+random(i)*2,.85)
      polygon(ctx,i%4?'#ff918cbb':'#ffccaa',[[0,0],[3,-2],[7,0],[2,2]])
      ctx.restore()
    }
  }
}
