// A field-only graph needs no legacy shader materials, cast clock or anchors.
export function composeFields(T,parts){
  const ids=new Set()
  for(const part of parts){
    const id=part?.options?.id
    if(!id||typeof id!=='string'||ids.has(id)||!part.createField)throw Error('Invalid or duplicate field '+id)
    ids.add(id)
  }
  return {async mount(parent,{renderer}={}){
    if(!parent?.isObject3D)throw TypeError('Expected a Three.js scene or group')
    const object=new T.Group(),nodes=[],fields=new Map()
    let time=0,disposed=false
    function update(dt){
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
