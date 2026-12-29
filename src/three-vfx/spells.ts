import { Group, Vector3 } from 'three'
import { getAbility, ABILITIES, SCHOOLS } from './vendor/abilities/registry.js'
import { retainDistortion, releaseDistortion } from './vendor/core/Layers.js'
import { bindProfile } from './followers.ts'

export { ABILITIES, SCHOOLS }
export function spell(id:string,{as='cast',tune={}}={}){
  const descriptor=getAbility(id)
  if(!descriptor) throw new RangeError('Unknown spell '+id)
  for(const [key,value] of Object.entries(tune)){
    if(typeof (descriptor.settings as Record<string,unknown>)[key]!=='number'||!Number.isFinite(value))throw new Error('Invalid numeric spell setting '+key)
  }
  return {kind:'spell',descriptor,id:as,tune}
}

// Return a fresh Object3D or {object, update, dispose}. The factory owns its
// resources. Shared geometry and materials are never disposed implicitly.
export function object(factory:(ctx:Record<string,any>)=>any){
  if(typeof factory!=='function') throw new TypeError('Expected a Three.js object factory')
  return {follow:(target:string)=>({kind:'object',target,factory})}
}

export function compileSpell(parts:Record<string,any>[]){
  const base=parts.find(p=>p.kind==='spell')
  if(!base)throw new Error('Expected a spell')
  const baseId=base.id
  const followers=parts.filter(p=>p!==base)
  const targets=new Set([base.id,base.id+'.origin',base.id+'.impact'])
  if(followers.some(p=>!targets.has(p.target))) throw new Error('Choose a spell, .origin or .impact attachment')
  return {
    descriptor:base.descriptor,
    tune:base.tune,
    load:()=>base.descriptor.load(),
    async mount(ctx:Record<string,any>){
      const Type=await base.descriptor.load()
      const cast=new Type(ctx)
      const links=attach(cast,ctx)
      ctx.scene.add(cast.group)
      return {cast,links}
    },
    attach
  }
  function attach(cast:Record<string,any>,ctx:Record<string,any>){
    const group=new Group(), impact=new Vector3(), nodes:{part:Record<string,any>;anchor:Vector3;effect:Record<string,any>;distortion:boolean;root?:Group}[]=[]
    function dispose(){
      for(const {effect,distortion} of nodes){
        effect.dispose?.()
        if(distortion) releaseDistortion()
      }
      nodes.length=0
      group.removeFromParent()
    }
    try {
      for(const part of followers){
        const anchor=new Vector3()
        const profile={
          pointAt(u:number,out:import('three').Vector3){out.copy(anchor);out.y+=u*2.5;return out},
          radiusAt(u:number){return .45+.56*u}
        }
        const distortion=part.kind==='distortion'
        let effect,root
        if(part.kind==='object'){
          const result=part.factory(ctx)
          effect=result?.isObject3D ? {object:result} : result
          if(!effect?.object?.isObject3D) throw new TypeError('Expected a Three.js Object3D')
          root=new Group()
          effect.object.traverse((node:import('three').Object3D)=>node.layers.set(1))
          root.add(effect.object)
          group.add(root)
        }else effect=bindProfile(group,profile,[part] as Parameters<typeof bindProfile>[2],{vectorPass:true})
        if(distortion) retainDistortion()
        nodes.push({part,anchor,effect,distortion,root})
      }
    }catch(e){dispose();throw e}
    cast.group.add(group)
    return {
      update(){
        cast.pointAt(1,impact)
        const fade=cast.phase==='fade'?Math.max(0,1-cast.fadeTime/cast.fadeDuration):1
        for(const {part,anchor,effect,root} of nodes){
          const hit=part.target===baseId+'.impact'
          anchor.copy(hit?impact:part.target===baseId?cast.position:cast.origin)
          const time=hit?cast.impactTime+cast.fadeTime:cast.age
          const amount=fade*Math.min(1,time*10)
          if(root){
            root.visible=amount>0
            root.position.copy(anchor)
            effect.update?.({time,fade:amount,cast})
          }else effect.update(time,amount)
        }
      },dispose
    }
  }
}

// A timeline has the same anchor contract as an ability, with no visual layer.
// All attached objects receive the same elapsed seconds, including after replay.
export function timeline({as='cast',seconds=8}={}){
  if(!Number.isFinite(seconds)||seconds<=0)throw new RangeError('Invalid duration')
  class Clock {
    element:string
    group:Group
    origin:Vector3
    position:Vector3
    age=0
    impactTime=0
    fadeTime=0
    fadeDuration:number
    phase='idle'
    constructor(){
      this.element='@clock'
      this.group=new Group()
      this.origin=new Vector3()
      this.position=new Vector3()
      this.fadeDuration=.5
    }
    pointAt(u:number,out:import('three').Vector3){return out.copy(this.position)}
    spawn(){this.age=this.impactTime=this.fadeTime=0;this.phase='impact';this.group.visible=true}
    update(dt:number){
      this.age+=dt
      this.impactTime=Math.min(this.age,seconds)
      this.fadeTime=Math.max(0,this.age-seconds)
      if(this.fadeTime>0)this.phase=this.fadeTime<this.fadeDuration?'fade':'done'
    }
    get isActive(){return this.phase==='impact'||this.phase==='fade'}
    get isFinished(){return this.phase==='done'}
    destroy(){this.phase='idle';this.group.visible=false}
    dispose(){this.group.removeFromParent()}
  }
  return {kind:'spell',id:as,tune:{},descriptor:{id:'@clock',settings:{},cast:'zone',load:async()=>Clock}}
}
