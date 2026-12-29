import * as T from 'three'
import {settings} from './vendor/config/settings.js'
import {createGlacierMaterial} from './vendor/materials/GlacierMaterial.js'
import {createFrostFieldMaterial,createFrostVeilMaterial} from './vendor/materials/FrostFieldMaterial.js'

const smooth=(x:number)=>T.MathUtils.smoothstep(x,0,1)

export function iceGeometry(o:Record<string,any>){
  const c=settings.glacier
  return {seed:o.seed??3.9,sides:o.facets??c.facets,taper:o.taper??c.taper,
    roughness:o.roughness??c.roughness,bend:o.bend??c.bend}
}

// The shader reveals the blade in local space. Keep its instance matrix full size.
export function iceMaterial(geometry:import('three').BufferGeometry,attr:(fn:(i:number)=>number)=>T.InstancedBufferAttribute,seed:(i:number)=>number,o:Record<string,any>){
  const material=createGlacierMaterial()
  geometry.setAttribute('aSeed',attr(seed))
  const animated=['aBirth','aGrow','aShatter'].map(name=>{
    const a=attr(()=>0).setUsage(T.DynamicDrawUsage)
    geometry.setAttribute(name,a)
    return a
  })
  const [birth,grow,shatter]=animated
  return {material,
    set(i:number,age:number,breakAge:number){
      birth.setX(i,age<0?0:1-smooth(age/.35))
      grow.setX(i,smooth(age/Math.max(.001,o.rise??.5)))
      shatter.setX(i,smooth(breakAge/.82))
    },
    sync(){
      for(const a of animated)a.needsUpdate=true
      material.userData.sync()
      const u=material.uniforms
      if(o.color!=null)u.uColorGlass.value.set(o.color)
      if(o.core!=null)u.uColorCore.value.set(o.core)
      u.uGlow.value*=o.glow??1
    }}
}

export function frostLayer(type:string,o:Record<string,any>,radius:number){
  const field=type==='frostField', c=settings.glacier
  const mat=field?createFrostFieldMaterial():createFrostVeilMaterial()
  const mesh=new T.Mesh(field?new T.PlaneGeometry(1,1).rotateX(-Math.PI/2):
    new T.CylinderGeometry(1,1,1,72,12,true),mat)
  mesh.renderOrder=field?7:9
  const state={freeze:0,fade:0,radius,quadSize:(radius+c.fieldBoundary+.8)*2,seed:o.seed??.63}
  return {mesh,update(center:import('three').Vector3,t:number,fade:number){
    state.freeze=smooth(t/Math.max(.001,o.duration??1))
    state.fade=fade
    mat.userData.sync(state)
    mat.uniforms.uOpacity.value*=o.opacity??1
    mesh.position.copy(center)
    if(field){
      mesh.position.y+=c.fieldHeight
      mesh.scale.set(state.quadSize,1,state.quadSize)
    }else{
      const h=(o.height??c.veilHeight)*state.freeze
      mesh.position.y+=h/2
      mesh.scale.set(radius,h,radius)
      mesh.rotation.y=state.seed+t*(o.speed??c.veilSpin*2*Math.PI)
    }
  }}
}
