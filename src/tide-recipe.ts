import {fx} from 'forma'
import {fluid, smoke, bubbles, fronds, shafts} from 'forma/fluid'

export async function currents(scene:import('three').Scene, renderer:import('three').WebGLRenderer) {
  return fx.compose(
    fluid({id:'wind', aspect:1.5, enableVorticity:true,
      curlStrength:13, densityDissipation:.974, splatRadius:.002},
      shafts(),
      smoke({color:'#177ca4', shadow:'#231c6d', gain:.24}),
      fronds({height:.55}),
      bubbles({rise:.12})
    )
  ).mount(scene, {renderer})
}

// A single traveling source drives all three layers.
export function drive(field:Record<string,any>,t:number){
  const a=t*.94
  field.splat(.5+.39*Math.sin(a), .31+.13*Math.sin(2*a),
    105*Math.cos(a), 35*Math.cos(2*a))
}
