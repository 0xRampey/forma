import {fx} from 'forma'

export function discharge(input={speed:6, pole:{x:0,y:.6,z:0}}){
  const channel=fx.field.turbulence().mul(.8)
    .add(fx.field.x().bands(15).mul(.12))
  const electrode=(sign:number)=>fx.ferrofluid({
    position:[sign*2.69,0,0],radius:.62,peaks:.85,
    color:'#97c6ff',magnet:{
      x:-sign*.95, get y(){return input.pole.y*.44}, z:.2
    }
  })
  return fx.compose(
    electrode(1),electrode(-1),
    fx.lightning({id:'bolt',radius:2.15,branches:17,
      field:channel,rate:6,color:'#759eff',sparks:false}),
    fx.particles({count:1850,trail:.065,heat:3900,
      drag:1.6,gravity:9.81,width:.54,
      get speed(){return input.speed}
    }).emitFrom('bolt')
  )
}
