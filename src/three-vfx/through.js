import {Scene,WebGLRenderTarget,Vector2} from 'three'

// Capture one composition into a texture for a second composition.
// Both scenes share the host camera. Only the intermediate target is owned here.
export function through(input,filter){
  return {async mount(parent,{renderer,camera}={}){
    if(!renderer||!camera)throw TypeError('through needs a renderer and camera')
    const target=new WebGLRenderTarget(1,1),size=new Vector2(),scene=new Scene()
    let inside,outside,disposed=false
    function dispose(){
      if(disposed)return
      disposed=true
      inside?.dispose()
      outside?.dispose()
      target.dispose()
    }
    try{
      inside=await input.mount(scene,{renderer,camera})
      outside=await filter(target.texture).mount(parent,{renderer,camera})
    }catch(error){dispose();throw error}
    return {object:outside.object,inside:inside.object,dispose,update(dt){
      if(disposed)return
      inside.update(dt)
      outside.update(dt)
      const prev=renderer.getRenderTarget()
      if(prev)size.set(prev.width,prev.height)
      else renderer.getDrawingBufferSize(size)
      target.setSize(Math.max(1,size.x),Math.max(1,size.y))
      try{
        renderer.setRenderTarget(target)
        renderer.clear()
        renderer.render(scene,camera)
      }finally{renderer.setRenderTarget(prev)}
    }}
  }}
}
