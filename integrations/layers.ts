import type {WebGPURenderer,Camera} from 'three/webgpu'
type ParticleSettings={id?:string;camera?:Camera;preset?:typeof createMagicOrbPreset;options?:Parameters<typeof createMagicOrbPreset>[0]}
import {ParticleEffect,createMagicOrbPreset} from 'webgpu-vfx'
import {ShaderFrames} from '@pixerate/flair'
import {loadEffect} from '@pixerate/flair/catalog/lazy'

export function particles({id='fireflies',camera,preset=createMagicOrbPreset,options={}}:ParticleSettings={}){
  return {kind:'component',type:'gpuParticles',options:{id},refs:[],createField({renderer,fields}:{renderer:WebGPURenderer;fields:Map<string,unknown>}){
    if(!('isWebGPUBackend' in renderer.backend))throw Error('WebGPU VFX needs a WebGPU device')
    const object=new ParticleEffect(preset(options))
    fields.set(id,{object})
    return {object,center:object.position,radius:1,update(t:number,fade:number,dt:number){
      if(dt>0)object.update(renderer,dt,camera)
    },dispose(){fields.delete(id);object.dispose()}}
  }}
}

export async function backdrop(id='nebula'){
  const effect=await loadEffect(id)
  if(!('source' in effect))throw Error('Expected a shader backdrop')
  const frames=new ShaderFrames({source:effect.source,width:480,height:320})
  await frames.ready()
  return frames
}
