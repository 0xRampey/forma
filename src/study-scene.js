import { fx } from 'forma'
import {Scene, PerspectiveCamera, WebGLRenderer, Vector3} from 'three'

// The gallery and README recorder use the same scene and clock.
export async function mountStudy(canvas,name){
  if(name==='black-hole'){
    const {mountHole}=await import('./study-hole.js')
    return mountHole(canvas)
  }
  const scene=new Scene(),camera=new PerspectiveCamera(38,1.5,.1,50)
  const distance=name==='metal'?5.4:4.25
  const renderer=new WebGLRenderer({canvas,antialias:true})
  const magnet=new Vector3()
  let plan
  if(name==='sun'){
    plan=fx.compose(
      fx.star({radius:1,spin:.12}),
      fx.plasma({radius:1,latitude:.35,longitude:-.14,height:.47}),
      fx.plasma({radius:1,longitude:2.93,latitude:-.29,height:.27,twist:.7})
    )
  }else if(name==='jupiter'){
    const clouds=fx.field.turbulence()
    const lat=fx.field.latitude().add(clouds.mul(.065))
    const field=lat.bands(21).add(lat.bands(53).mul(.51)).add(clouds.mul(.54))
    plan=fx.compose(fx.planet({radius:1,field,storm:true,tilt:.09}))
  }else{
    plan=fx.compose(fx.ferrofluid({radius:1,magnet,speed:.82}))
  }
  const instance=await plan.mount(scene)
  let previous=0
  return {
    resize(w,h){
      renderer.setSize(w,h,false)
      camera.aspect=w/h
      camera.position.z=distance*Math.max(1,1.12/camera.aspect)
      camera.updateProjectionMatrix()
    },
    draw(t,x=0,y=0,active=false){
      magnet.set(active?x:.55*Math.cos(t*1.45),active?y:.44*Math.sin(t*1.45),.24)
      instance.update(t-previous)
      previous=t
      instance.object.rotation.set(-y*.45,x*.8,0)
      renderer.render(scene,camera)
    },
    dispose(){instance.dispose();renderer.dispose()}
  }
}
