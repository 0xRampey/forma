import {ParticleEffect,createMagicOrbPreset} from 'webgpu-vfx'
import {ShaderFrames} from '@pixerate/flair'
import {loadEffect} from '@pixerate/flair/catalog/lazy'

export function particles({id='fireflies',camera,preset=createMagicOrbPreset,options={}}={}){
  return {kind:'component',type:'gpuParticles',options:{id},refs:[],createField({renderer,fields}){
    if(!renderer.backend?.isWebGPUBackend)throw Error('WebGPU VFX needs a WebGPU device')
    const object=new ParticleEffect(preset(options))
    fields.set(id,{object})
    return {object,center:object.position,radius:1,update(t,fade,dt){
      if(dt>0)object.update(renderer,dt,camera)
    },dispose(){fields.delete(id);object.dispose()}}
  }}
}

export async function backdrop(id='nebula'){
  const effect=await loadEffect(id)
  const frames=new ShaderFrames({source:effect.source,width:480,height:320})
  await frames.ready()
  return frames
}
