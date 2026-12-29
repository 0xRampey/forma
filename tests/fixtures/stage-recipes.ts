import {fx} from 'forma/stage'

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
export function ice(){
  return fx.compose(
    fx.timeline({seconds:6}),
    fx.orb({id:'eye',position:[0,3,0],radius:1.42,color:'#3158b0'}),
    fx.path({id:'rim',tilt:-.58,speed:.62,gap:-.09}).orbit('eye'),
    fx.crystal({count:48,size:1.52,width:.29,lift:0,glow:.28,core:'#418eff',duration:1.75}).material('glacial').growFrom('rim').shatter({at:4.2})
  )
}
export function crown(){
  return fx.compose(
    fx.timeline({seconds:6}),
    fx.frostField({id:'lake',radius:4.2,opacity:.62,duration:1.25}),
    fx.path({id:'rim',radius:2.3,speed:0}).orbit('lake'),
    fx.crystal({count:38,size:2.45,lift:5,glow:.38,delay:.65,duration:1.1}).material('glacial').growFrom('rim').shatter({at:3.65,drag:.8,gravity:9.81}),
    fx.frostVeil({height:2.6,delay:1.1}).follow('rim')
  )
}
export function zero(){
  return fx.compose(
    fx.timeline({seconds:7}),
    fx.orb({id:'drop',radius:1.85,position:[0,2.7,0]}).material('liquidGlass').freeze({at:2.1,duration:1.8}).shatter({at:4.5}),
    fx.crystal({count:110,size:1.55,width:.22,glow:.31,core:'#427bff',delay:.6,duration:2.4}).material('glacial').growInside('drop').shatter({at:3.9,speed:.56}),
    fx.orb({radius:.24,color:'#85eeff',strength:1.65}).follow('drop'),
    fx.volume({radius:.76,color:'#38ccff',strength:1.3}).follow('drop')
  )
}
export function jelly(){
  return fx.compose(
    fx.timeline({seconds:3600}),
    fx.bell({id:'bell',position:[0,4.45,0],radius:1.45}),
    fx.streamers({count:48,attachRim:true,width:.057,length:4.35,speed:2.1}).follow('bell'),
    fx.streamers({count:7,radius:.39,width:.43,length:3.85,speed:2.1}).follow('bell')
  )
}
export function opal(){
  const skin = fx.noise(.84).warp(.38).flow(.38)
    .displace(.24).palette('opal')
    .fresnel(2.2).emission(1.4)
  return fx.compose(
    fx.timeline({seconds:3600}),
    fx.orb({position:[0,3,0],radius:2.22}).material(skin)
  )
}
