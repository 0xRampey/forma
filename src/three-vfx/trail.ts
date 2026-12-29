import * as T from 'three'

// Sample the same analytic motion at earlier times so scrubbing and replay agree.
export function trail(o:Record<string,any>,source:Record<string,any>){
  const count=o.count??144
  const positions=new T.BufferAttribute(new Float32Array(count*3),3)
  const colors=new T.BufferAttribute(new Float32Array(count*3),3)
  const color=new T.Color(o.color??'#ffc57b')
  for(let i=0;i<count;i++){
    const strength=(1-i/count)**2*(o.strength??1)
    colors.setXYZ(i,color.r*strength,color.g*strength,color.b*strength)
  }
  const geo=new T.BufferGeometry().setAttribute('position',positions).setAttribute('color',colors)
  const mat=new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const mesh=new T.Line(geo,mat),p=new T.Vector3(),base=new T.Vector3(...(source.position??[0,0,0]))
  return {mesh,update(time:number,fade:number,center:import('three').Vector3){
    mat.opacity=fade
    source.motion(time,p.copy(base))
    mesh.position.subVectors(center,p)
    for(let i=0;i<count;i++){
      source.motion(time-(o.duration??2)*i/count,p.copy(base))
      positions.setXYZ(i,p.x,p.y,p.z)
    }
    positions.needsUpdate=true
  }}
}
