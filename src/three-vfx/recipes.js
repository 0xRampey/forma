import {fx} from './index.js'

export function seal(){
  return fx.compose(
    fx.timeline({seconds:6}),
    fx.orb({id:'core',position:[0,2.5,0],radius:1.72,color:'#3487ee'}),
    fx.chain({id:'seal',count:26,tilt:-.95,speed:.72,gap:.28}).wrap('core').tighten(1.9).shatter({at:4.3}),
    fx.crystal({count:34,size:.77,delay:1.65,duration:1.45}).growFrom('seal').shatter({at:4.3}),
    fx.filaments({count:2,delay:2.8,jitter:.18}).follow('seal'),
    fx.shatter({count:98,size:.33,delay:4.3,duration:0}).follow('core')
  )
}
export function conduit(){
  const drift=side=>(t,p)=>{p.x=side*(3.3+Math.sin(t*1.1));p.y=2.7+side*Math.sin(t*1.65)}
  return fx.compose(
    fx.orb({id:'sun',radius:.82,color:'#ff701a',motion:drift(-1)}),
    fx.orb({id:'moon',radius:.82,color:'#66ddff',motion:drift(1)}),
    fx.chain({id:'bridge',count:17,sag:1.45}).connect('sun','moon').tighten(2.5),
    fx.filaments({color:'#ff8943',count:3,jitter:.26}).follow('bridge'),
    fx.volume({radius:1.6,color:'#ff560d'}).follow('sun'),
    fx.volume({radius:1.6,color:'#36acff'}).follow('moon')
  )
}
export function garden(){
  return fx.compose(
    fx.timeline({seconds:5}),
    fx.surface({radius:5,speed:.38}),
    fx.growth({radius:4.25,count:160,duration:1.5,size:.78,color:'#419dcf'}),
    fx.path({id:'spire',radius:1.55,height:2,turns:2,position:[0,2,0]}).spiral(),
    fx.crystal({count:68,color:'#93ffff',delay:1,size:1.1,duration:1.9}).growFrom('spire'),
    fx.filaments({delay:1.7,jitter:.09}).follow('spire')
  )
}
