type FieldInstance={object:import('three').Object3D;update(t:number,fade:number,dt:number):void;dispose():void}
// A field-only graph needs no legacy shader materials, cast clock or anchors.
export function composeFields(T:Pick<typeof import('three'),'Group'>,parts:readonly Pick<import('forma').Simulation,'options'|'createField'>[]){
  const ids=new Set()
  for(const part of parts){
    const id=part?.options?.id
    if(!id||typeof id!=='string'||ids.has(id)||!part.createField)throw Error('Invalid or duplicate field '+id)
    ids.add(id)
  }
  return {async mount(parent:import('three').Object3D,{renderer}:{renderer?:import('three').WebGLRenderer|import('three/webgpu').WebGPURenderer}={}){
    if(!parent?.isObject3D)throw TypeError('Expected a Three.js scene or group')
    const object=new T.Group(),nodes:FieldInstance[]=[],fields=new Map()
    let time=0,disposed=false
    function update(dt:number){
      if(disposed)return
      if(!Number.isFinite(dt)||dt<0)throw RangeError('Expected nonnegative seconds')
      time+=dt
      for(const node of nodes)node.update(time,1,dt)
    }
    function dispose(){
      if(disposed)return
      disposed=true
      object.removeFromParent()
      nodes.forEach(n=>n.dispose())
    }
    try{
      for(const part of parts){
        const node=part.createField({fields,renderer})
        nodes.push(node)
        object.add(node.object)
      }
      update(0)
      parent.add(object)
    }catch(e){dispose();throw e}
    return {object,fields,update,dispose}
  }}
}
