export {defineComposition,defineField,defineGeometry} from './extensions.js'
export {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'
import {composition,define} from './extensions.js'
export {defineMaterial} from './material.js'
export {chrome,glass,onyx} from './finishes.js'
import {through} from './through.js'
import {composeFields} from './field-mount.js'
import {Group,Vector3} from 'three'
import {components,graph,orderComponents} from './components.js'
import {field,shader} from './scalar.js'
import {noise} from './fields.js'
import {loadEarth} from './earth.js'

// Standalone renderer adapter. The host retains its camera, lights and render loop.
function compose(...parts){
  return composition(parts,compile)
}
// One read per source identity per update, even across nested compositions.
function bind(source,apply){
  if(typeof source!=='function'||typeof apply!=='function')throw TypeError('Expected a source and a binding callback')
  return Object.freeze({kind:'binding',source,apply})
}
function compile(layers){
  const bindings=layers.filter(p=>p?.kind==='binding')
  layers=layers.filter(p=>p?.kind!=='binding')
  if(bindings.length&&layers.some(p=>p?.createField)&&layers.every(p=>p?.createField))
    throw TypeError('Bindings require a component composition')
  if(layers.length&&layers.every(p=>p?.createField))return composeFields({Group},layers)
  const clocks=layers.filter(p=>p?.kind==='clock')
  const nodes=layers.filter(p=>p?.kind==='component')
  if(clocks.length>1||nodes.length+clocks.length!==layers.length)throw Error('Expected components and at most one timeline')
  const duration=clocks[0]?.seconds??Infinity
  const sorted=orderComponents(nodes,new Set(['cast','cast.origin','cast.impact']))
  const plan=graph(sorted,{id:'cast'})
  return {async mount(parent,{renderer}={}){
    if(!parent?.isObject3D)throw TypeError('Expected a Three.js scene or group')
    if(nodes.some(p=>p.type==='earth'))await loadEarth()
    const environment={registerShadowCasterWithPatch(material,patch){material.onBeforeCompile=patch}}
    const fields=new Map()
    const layer=plan.factory({environment,renderer,fields})
    const cast={position:new Vector3(),origin:new Vector3(),pointAt:(_,out)=>out.set(0,0,0)}
    const clock={value:0}
    layer.object.traverse(node=>{
      const u=node.material?.uniforms??node.material?.userData?.uniforms
      if(u?.uTime)u.uTime=clock
    })
    const samples=new Map()
    let disposed=false
    function update(delta){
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
export const fx={...components,define,noise,field,shader,compose,bind,through,timeline({seconds=8}={}){
  if(!Number.isFinite(seconds)||seconds<=0)throw RangeError('Expected a positive duration')
  return {kind:'clock',seconds}
}}
