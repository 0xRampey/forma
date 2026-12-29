import {TorusKnotGeometry} from 'three'
import {defineComposition,defineField,defineGeometry,fx} from 'forma-vfx/three'

export const knot=defineGeometry({
  name:'knot',parameters:{tube:0.27},
  build:({tube})=>new TorusKnotGeometry(0.84,tube,640,128,2,3)
})

export const pleats=defineField({
  name:'pleats',parameters:{frequency:16,speed:1},
  build:({frequency,speed},{field})=>field.y()
    .add(field.x().bands(3).mul(.16))
    .add(field.time().mul(.12*speed))
    .bands(frequency)
})

// The caller supplies the finish. This package has no dependency on Opal.
export function silk(material,magnet,scale=()=>1){
  return defineComposition({
    name:'silk',parameters:{depth:.065,frequency:16},
    build:({depth,frequency})=>fx.compose(
      fx.mesh(knot(),{magnet})
        .deform(pleats({frequency}),t=>depth*scale(t))
        .material(material)
    )
  })
}
