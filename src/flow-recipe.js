import {fx} from 'vfx-sdk/three'
import {fluid, smoke, embers} from 'vfx-sdk/fluid'

export async function currents(scene, renderer) {
  return fx.compose(
    fluid({id:'wind', aspect:1.5, enableVorticity:true, curlStrength:12, densityDissipation:.989, splatRadius:.0007},
      smoke({color:'#39e6ec', shadow:'#642bec'}),
      embers({side:192,color:'#ff700b'})
    )
  ).mount(scene, {renderer})
}

export function drive(wind,t){
  const a=t*.85+.52*Math.sin(t*1.6)
  for(const sign of [-1,1]){
    const x=sign*.36*Math.cos(a),y=sign*.36*Math.sin(a)
    wind.splat(.5+x/1.5,.5+y, -216*x+126*y, -126*x-216*y)
  }
}
