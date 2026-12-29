import {fx} from 'forma'
import {Scene, PerspectiveCamera, WebGLRenderer, Vector3} from 'three'
import {defaults,studyRecipe,type Settings,type Study,type Viewer} from './widgets.ts'

// Keep the geometry and shader programs alive while the user scrubs a control.
export async function mountStudy(canvas:HTMLCanvasElement,name:Study,settings:Settings=defaults()):Promise<Viewer>{
  if(name==='black-hole'){
    const {mountHole}=await import('./study-hole.ts')
    return mountHole(canvas,settings[name])
  }
  const scene=new Scene(),camera=new PerspectiveCamera(38,1.5,.1,50)
  const distance=name==='metal'?5.4:4.25
  const renderer=new WebGLRenderer({canvas,antialias:true})
  const magnet=new Vector3()
  const plan=studyRecipe(fx,name,settings,magnet)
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
