import {fx} from 'forma'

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
export function gaia(){
  const skin = fx.noise(2.4).warp(.58).flow(.56)
    .cellular(3.7).displace(.055)
    .palette('lagoon').fresnel(3).emission(1.8)
  return fx.compose(
    fx.timeline({seconds:3600}),
    fx.orb({position:[0,3,0],radius:2.22}).material(skin)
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
export function silk(){
  return fx.compose(
    fx.timeline({seconds:3600}),
    fx.ribbon({position:[0,3,0],radius:2.55,width:1.26,tilt:.73,twist:2,spin:.14,speed:.68})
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
export function bloom(){
  return fx.compose(
    fx.timeline({seconds:3600}),
    fx.orb({position:[0,3,0],radius:2.22,color:'#35ffc9',pulse:.17}).material('membrane')
  )
}
export function fountain(){
  return fx.compose(
    fx.timeline({seconds:3600}),
    fx.particles({position:[0,0,0],count:1600,cone:.44,trail:.115,lifetime:2.6})
      .velocity(17).gravity(9.81).drag(.72).cooling(4200)
  )
}
export function tidal(){
  return fx.compose(
    fx.timeline({seconds:3600}),
    fx.gravity({id:'well',position:[1.82,3,0],radius:.74,mu:20}),
    fx.star({id:'sun',position:[-2.18,3,0],radius:1.17,spin:.12}).pulledBy('well'),
    fx.plasma({longitude:2.92,latitude:-.27,height:.32}).follow('sun'),
    fx.horizon().follow('well'),
    fx.disk({strength:.74}).follow('well'),
    fx.stream({spin:.7}).connect('sun','well')
  )
}
