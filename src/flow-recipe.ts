export type Wind={object:import('three').Object3D;splat(x:number,y:number,dx:number,dy:number,options?:unknown):void}
import {fx} from 'forma'
import {fluid, smoke, embers} from 'forma/fluid'

export async function currents(scene:import('three').Scene, renderer:import('three').WebGLRenderer) {
  return fx.compose(
    fluid({id:'wind', aspect:1.5, enableVorticity:true, curlStrength:12, densityDissipation:.989, splatRadius:.0007},
      smoke({color:'#39e6ec', shadow:'#642bec'}),
      embers({side:192,color:'#ff700b'})
    )
  ).mount(scene, {renderer})
}

export function drive(wind:Wind,t:number){
  const a=t*.85+.52*Math.sin(t*1.6)
  for(const sign of [-1,1]){
    const x=sign*.36*Math.cos(a),y=sign*.36*Math.sin(a)
    wind.splat(.5+x/1.5,.5+y, -216*x+126*y, -126*x-216*y)
  }
}
