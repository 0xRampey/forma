export {defineComposition,defineField,defineGeometry} from './extensions.ts'
export {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'
import {composition,define} from './extensions.ts'
export {defineMaterial} from './material.ts'
export {chrome,glass,onyx} from './finishes.ts'
import {through} from './through.ts'
import {composeFields} from './field-mount.ts'
import {Group,Vector3} from 'three'
import {components,graph,orderComponents} from './components.ts'
import {field,shader} from './scalar.ts'
import {noise} from './fields.ts'
import {loadEarth} from './earth.ts'

// Standalone renderer adapter. The host retains its camera, lights and render loop.
function compose(...parts:Parameters<typeof import('forma').fx.compose>){
  return composition(parts,compile)
}
// One read per source identity per update, even across nested compositions.
function bind<T>(source:(t:number,dt:number)=>T,apply:(v:T)=>void){
  if(typeof source!=='function'||typeof apply!=='function')throw TypeError('Expected a source and a binding callback')
  return Object.freeze({kind:'binding',source,apply})
}
function compile(inputs:import('forma').Composition['layers']){
  type Bound={kind:'binding';source:(time:number,delta:number)=>unknown;apply:(v:unknown)=>void}
  const layers=inputs.filter(p=>p?.kind!=='binding')

  const bindings=inputs.filter(p=>p?.kind==='binding') as Bound[]
  if(layers.length&&layers.every(p=>p&&'createField' in p)){
    if(bindings.length)throw TypeError('Bindings require a component composition')
    return composeFields({Group},layers)
  }
  const clocks=layers.filter(p=>p?.kind==='clock')
  const nodes=layers.filter(p=>p?.kind==='component') as unknown as import('./components').Part[]
  if(clocks.length>1||nodes.length+clocks.length!==layers.length)throw Error('Expected components and at most one timeline')
  const duration=clocks[0]?.seconds??Infinity
  const sorted=orderComponents(nodes,new Set(['cast','cast.origin','cast.impact']))
  const plan=graph(sorted,{id:'cast'})
  return {async mount(parent:import('three').Object3D,{renderer}:import('forma').MountOptions={}){
    if(!parent?.isObject3D)throw TypeError('Expected a Three.js scene or group')
    if(nodes.some(p=>p.type==='earth'))await loadEarth()
    const environment={registerShadowCasterWithPatch(material:import('three').Material,patch:import('three').Material['onBeforeCompile']){material.onBeforeCompile=patch}}
    const fields=new Map()
    const layer=plan.factory({environment,renderer,fields})
    const cast={position:new Vector3(),origin:new Vector3(),pointAt:(_:number,out:import('three').Vector3)=>out.set(0,0,0)}
    const clock={value:0}
    layer.object.traverse(child=>{
      const node=child as import('three').Mesh<import('three').BufferGeometry,import('three').ShaderMaterial>
      const u=node.material?.uniforms??node.material?.userData?.uniforms
      if(u?.uTime)u.uTime=clock
    })
    const samples=new Map()
    let disposed=false
    function update(delta:number){
      if(disposed)return
      if(!Number.isFinite(delta)||delta<0)throw RangeError('Expected nonnegative seconds')
      clock.value=(clock.value+delta)%duration
      if(bindings.length){
        samples.clear()
        for(const {source} of bindings)
          if(!samples.has(source))samples.set(source,source(clock.value,delta))
        for(const {source,apply} of bindings)apply(samples.get(source))
      }
      layer.update({delta,time:clock.value,cast,fade:1})
    }
    function dispose(){
      if(disposed)return
      disposed=true
      layer.object.removeFromParent()
      layer.dispose()
    }
    try{update(0);parent.add(layer.object)}catch(error){dispose();throw error}
    return {object:layer.object,update,dispose,fields}
  }}
}
export const fx:typeof import('forma').fx={...components,define,noise,field,shader,compose,bind,through,timeline({seconds=8}={}){
  if(!Number.isFinite(seconds)||seconds<=0)throw RangeError('Expected a positive duration')
  return {kind:'clock',seconds}
}}
