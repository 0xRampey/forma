import {fx,type TideState} from 'forma'
import {Scene, PerspectiveCamera, WebGLRenderer, Vector3} from 'three'
import {defaults,encounterSeconds,studyRecipe,type Settings,type Study,type Viewer} from './widgets.ts'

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
  const flow=instance.fields.get('flow') as TideState|undefined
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
      const dt=t-previous
      instance.update(dt<0&&name==='disruption'?encounterSeconds+dt:dt)
      previous=t
      if(name==='disruption'&&flow){
        // Track the actual breakup even when controls change its timing.
        const track=Math.min(1,Math.max(0,(flow.shed-.56)*.75+flow.sinceRupture*.245))
        const u=track*track*(3-2*track)
        camera.position.z=Math.max(7.2,12.7/camera.aspect)*(1.-.29*u)
        instance.object.rotation.set(.42-y*.27+.048*Math.sin(.7*t),x*.25-.62*flow.shed-.06*Math.sin(.59*t),-.26+.35*u,'ZXY')
        instance.object.position.set(1.55*(1-u),-.26*(1-u),0)
      }else if(name==='tidal'){
        camera.position.z=Math.max(7,11.4/camera.aspect)*(1+(settings.tidal.distance-4)*.11)
        instance.object.rotation.set(.54-y*.4,x*.5,-.205,'ZXY')
      }else instance.object.rotation.set(-y*.45,x*.8,0)
      renderer.render(scene,camera)
    },
    dispose(){instance.dispose();renderer.dispose()}
  }
}
