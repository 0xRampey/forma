import {fx} from './index.ts'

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
  const drift=(side:number)=>(t:number,p:import('three').Vector3)=>{p.x=side*(3.3+Math.sin(t*1.1));p.y=2.7+side*Math.sin(t*1.65)}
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
export function silk(){
  return fx.compose(
    fx.timeline({seconds:3600}),
    fx.ribbon({position:[0,3,0],radius:2.55,width:1.26,tilt:.73,twist:2,spin:.14,speed:.68})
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
export function solar(){
  return fx.compose(
    fx.timeline({seconds:3600}),
    fx.star({id:'sun',position:[0,3.25,0],radius:2.24}),
    fx.plasma({longitude:-.28,latitude:.58,height:.66,count:118}).follow('sun'),
    fx.plasma({longitude:2.84,latitude:-.33,height:.37,twist:.72}).follow('sun'),
    fx.plasma({longitude:1.34,latitude:.33,height:.27,span:.2,opacity:.17}).follow('sun'),
    fx.plasma({longitude:4.36,latitude:-.87,height:.42,span:.21,twist:.4}).follow('sun')
  )
}
export function bloom(){
  return fx.compose(
    fx.timeline({seconds:3600}),
    fx.orb({position:[0,3,0],radius:2.22,color:'#35ffc9',pulse:.17}).material('membrane')
  )
}
export function gaia(){
  const skin = fx.noise(2.4).warp(.58).flow(.56)
    .cellular(3.7).displace(.055)
    .palette('lagoon').fresnel(3).emission(1.8)
  return fx.compose(
    fx.timeline({seconds:3600}),
    fx.orb({position:[0,3,0],radius:2.22}).material(skin)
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
export function saturn(){
  const lat = fx.field.latitude()
  const clouds = fx.field.turbulence()
  const belts = lat.bands(19).add(lat.bands(83).mul(.26))
  return fx.compose(
    fx.timeline({seconds:3600}),
    fx.planet({position:[0,3,0],radius:1.53,tilt:-.37,rings:true,
      field:belts.add(clouds.mul(.25)),
      palette:['#987551','#d6b982','#fff1c4']})
  )
}
export function jupiter(){
  const clouds = fx.field.turbulence()
  const lat = fx.field.latitude().add(clouds.mul(.065))
  const belts = lat.bands(21).add(lat.bands(53).mul(.51))
  return fx.compose(
    fx.timeline({seconds:3600}),
    fx.planet({position:[0,3,0],radius:2.53,tilt:.09,storm:true,
      field:belts.add(clouds.mul(.54))})
  )
}
export function earth(){
  const weather = fx.field.turbulence()
    .add(fx.field.y().bands(28).mul(.09))
  return fx.compose(
    fx.timeline({seconds:3600}),
    fx.earth({position:[0,3,0],radius:2.45,field:weather,clouds:.9,lightning:1})
  )
}
export function arc(){
  const current = fx.field.turbulence()
    .add(fx.field.x().bands(15).mul(.15))
  return fx.compose(
    fx.timeline({seconds:3600}),
    fx.discharge({id:'arc',position:[0,3.4,0],radius:3.8,field:current,sparks:false}),
    fx.particles({count:880}).emitFrom('arc')
      .velocity(7).gravity(9.81).drag(1.5).cooling(3300)
  )
}
export function fountain(){
  return fx.compose(
    fx.timeline({seconds:3600}),
    fx.particles({position:[0,0,0],count:1600,cone:.44,trail:.115,lifetime:2.6})
      .velocity(17).gravity(9.81).drag(.72).cooling(4200)
  )
}
export function orrery(){
  const orbit = (r:number,s:number,a:number) => (t:number,p:import('three').Vector3) => {
    const u = a+s*t
    p.set(r*Math.cos(u),3+.12*r*Math.sin(u),r*Math.sin(u))
  }
  return fx.compose(
    fx.timeline({seconds:3600}),
    fx.star({id:'sun',position:[0,3,0],radius:1.13}),
    fx.plasma({latitude:.5,height:.6}).follow('sun'),
    fx.orb({id:'ember',radius:.19,color:'#ff621d',motion:orbit(2.1,1.15,.8)}),
    fx.earth({id:'blue',radius:.48,motion:orbit(3.6,.58,3)}),
    fx.planet({id:'giant',radius:.55,rings:true,tilt:-.45,motion:orbit(5.3,.29,-.44)}),
    fx.trail({duration:3}).follow('ember'),
    fx.trail({duration:6,color:'#48caff'}).follow('blue'),
    fx.trail({duration:12}).follow('giant')
  )
}
export function tidal(){
  const ripple = fx.shader('value = 0.5 + 0.5 * sin(value);')
  const flare = fx.shader('value = 0.68 + 1.6 * pow(value, 5.0);')
  const heat = fx.field.turbulence().mul(6)
    .add(fx.field.x().mul(2)).add(fx.field.time().mul(-2))
    .pipe(ripple, flare)
  return fx.compose(
    fx.timeline({seconds:14}),
    fx.horizon({id:'hole',position:[-1,3,0],radius:1.38}),
    fx.disk({field:heat,tilt:-.12,pitch:-.18,strength:1.12}).follow('hole'),
    fx.gravity({id:'pull',mu:12}).follow('hole'),
    fx.tracers({field:heat,count:16000,radius:1.05,shear:.27,fadeAt:13,exposure:.135,width:.055,strength:.55,position:[5,.76,0],
      velocity:[-.32,.55,-1.44],drag:.68}).attractedTo('pull')
  )
}
export function caldera(){
  const ash = fx.field.turbulence().mul(1.3)
  return fx.compose(
    fx.timeline({seconds:3600}),
    fx.volcano({radius:7,height:3}),
    fx.plume({position:[0,3,0],radius:5,height:5.7,field:ash}),
    fx.particles({position:[0,3,0],count:1480,cone:.46,trail:.098,lifetime:2})
      .velocity(14).gravity(9.81).drag(.7).cooling(3700),
    fx.particles({position:[0,3,0],count:810,cone:.68,trail:.07,lifetime:2})
      .velocity(9).gravity(9.81).drag(.55).cooling(2800)
  )
}

export function fire(){
  return fx.compose(fx.fire())
}
export function lightning(){
  return fx.compose(fx.lightning())
}
export function frost(){
  return fx.compose(fx.ice())
}
