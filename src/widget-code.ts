import {encounterSeconds,type Settings,type Study} from './widgets'

export function recipeText(name:Study,settings:Settings){
  if(name==='black-hole'){
    const {tilt,dust,strength}=settings[name]
    return `// Forma's Babylon.js adapter, in the source repository
import { fx } from 'forma/babylon'

const dust = ${dust}
const tilt = ${tilt}
const glow = ${strength}
const hole = fx.compose(
  fx.corona({color:'#ff4108', spread:1.2, turbulence:1.06}),
  fx.disk({color:'#ff873b', tilt, rotation:17, dust,
    spread:.95, sweep:7, strength:glow}),
  fx.disk({color:'#9861ff', tilt:tilt + 2, rotation:17,
    dust:dust * .4, spread:1.26, sweep:-5,
    strength:glow * 32 / 79, size:1.12})
).mount(scene)`
  }
  const header="import { fx } from 'forma'\n\n"
  const loop='\n\n// In your Three.js render loop, with dt in seconds\neffect.update(dt)'
  if(name==='disruption'){
    const {mu,binding,spin}=settings.disruption
    return header+`// For the full orbit, use a perspective camera facing -Z.
// Start near (0, 0, 9) at a 38° vertical field of view.
const effect = await fx.compose(
  fx.timeline({seconds:${encounterSeconds}}),
  fx.gravity({id:'well', radius:.76, mu:${mu}}),
  fx.tides({id:'flow', binding:${binding}, spin:${spin}})
    .follow('well'),
  fx.star({spin:.13}).follow('flow'),
  fx.plasma({strength:1}).shedFrom('flow'),
  fx.spacetime({stars:.68}).follow('well'),
  fx.blackHole({doppler:.82}).fedBy('flow')
).mount(scene)
effect.object.position.set(1.55, -.26, 0)
effect.object.rotation.set(.42, 0, -.26, 'ZXY')`+loop
  }
  if(name==='tidal'){
    const {mu,distance,spin}=settings.tidal
    return header+`const d = ${distance} / 2
const effect = await fx.compose(
  fx.gravity({id:'well', radius:.74, mu:${mu},
    position:[d-.18,0,0]}),
  fx.star({id:'sun', radius:1.17, spin:.12,
    position:[-d-.18,0,0]}).pulledBy('well'),
  fx.plasma({longitude:2.92, latitude:-.27,
    height:.32}).follow('sun'),
  fx.horizon().follow('well'),
  fx.disk({strength:.74}).follow('well'),
  fx.stream({spin:${spin}}).connect('sun','well')
).mount(scene)
effect.object.rotation.set(.54, 0, -.205, 'ZXY')`+loop
  }
  if(name==='sun'){
    const {spin,height,turbulence,wind}=settings.sun
    return header+`const turbulence = ${turbulence}
const spread = .1 + turbulence * .08
const effect = await fx.compose(
  fx.star({id:'sun', radius:1, spin:${spin}, turbulence}),
  fx.plasma({latitude:.35, longitude:-.14,
    height:${height}, spread}).follow('sun'),
  fx.plasma({latitude:-.29, longitude:2.93,
    height:.27, twist:.7, spread}).follow('sun'),
  fx.particles({count:2048, trail:.21, width:.29,
    opacity:.36, curl:.21})
    .emitFrom('sun')
    .velocity(${wind} * (.45 + .8 * turbulence))
    .gravity(0).drag(.75).cooling(3400)
).mount(scene)`+loop
  }
  if(name==='metal'){
    const {strength,speed,peaks}=settings.metal
    return header+`// Move the pole by updating magnet.x and magnet.y.
const magnet = {x:.55, y:0, z:.24}
const effect = await fx.compose(
  fx.ferrofluid({radius:1, magnet,
    strength:${strength}, peaks:${peaks}, speed:${speed}})
).mount(scene)`+loop
  }
  const {storm,tilt,speed}=settings.jupiter
  return header+`const clouds = fx.field.turbulence()
const lat = fx.field.latitude().add(clouds.mul(.065))
const field = lat.bands(21)
  .add(lat.bands(53).mul(.51))
  .add(clouds.mul(.54))
const effect = await fx.compose(
  fx.planet({radius:1, field, tilt:${tilt},
    storm:${storm}, speed:${speed}})
).mount(scene)`+loop
}
