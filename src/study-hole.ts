import {Engine,Scene,Color4,ArcRotateCamera,Vector3} from '@babylonjs/core'
import {blackHole} from './vfx-presets'
import type {Settings,Viewer} from './widgets'

export async function mountHole(canvas:HTMLCanvasElement,settings:Settings['black-hole']):Promise<Viewer>{
  const engine=new Engine(canvas,true,{alpha:false,stencil:true})
  const scene=new Scene(engine)
  scene.clearColor=new Color4(0,0,0,1)
  scene.imageProcessingConfiguration.isEnabled=false
  const camera=new ArcRotateCamera('study',-Math.PI/2,1.34,6,Vector3.Zero(),scene)
  const hole=blackHole(settings).mount(scene,{autoPlay:false})
  function draw(t:number,x=0,y=0){
    camera.alpha=-Math.PI/2+x*.42
    camera.beta=1.34+y*.35
    engine.beginFrame()
    hole.sample(t)
    scene.render()
    engine.endFrame()
  }
  draw(0)
  await scene.whenReadyAsync()
  return {draw,configure(){hole.setRecipe(blackHole(settings))},
    resize(w,h){camera.radius=6*Math.max(1,1.45*h/w);engine.setSize(w,h)},
    dispose(){hole.dispose();scene.dispose();engine.dispose()}}
}
