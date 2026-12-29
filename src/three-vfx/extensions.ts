import type {CustomLayer,CustomInstance,MountOptions,Field,Composition} from 'forma'
import {field,shader,compileField} from './scalar.ts'

// Package-local factories need no central registration. Parameters are
// numeric controls. Live inputs (for example, a pointer) stay in closures.
type ParametersMap=Record<string,number>
type Spec<P,B>={name:string;parameters?:P;build:B}
function factory<P extends ParametersMap,B,R>({name,parameters={} as P,build}:Spec<P,B>,create:(build:B,values:Readonly<P>)=>R){
  if(typeof name!=='string'||!name.trim()||typeof build!=='function')
    throw TypeError('Expected a name and build function')
  function check(values:Partial<P>){
    if(!values||typeof values!=='object'||Array.isArray(values))throw TypeError('Expected parameter object')
    for(const [key,value] of Object.entries(values)){
      if(typeof value!=='number'||!Number.isFinite(value)||!Number.isFinite(Math.fround(value)))throw RangeError('Expected finite '+key)
    }
  }
  check(parameters)
  const defaults=Object.freeze({...parameters})
  function instantiate(options:Partial<P>={}){
    check(options)
    for(const key of Object.keys(options)){
      if(!Object.hasOwn(defaults,key))throw TypeError('Unknown parameter '+key+' for '+name)
    }
    return create(build,Object.freeze({...defaults,...options}))
  }
  return Object.freeze(Object.assign(instantiate,{extensionName:name,parameters:defaults}))
}

// Keep custom parameters separate from graph options (e.g. count and speed).
// A plan holds only the builder. Every mount gets its own Three.js resources.
export function define<P extends ParametersMap>(spec:Spec<P,(values:Readonly<P>,context:MountOptions)=>CustomInstance>){
  return factory(spec,(build,params)=>{
    function descriptor(id?:string,target?:string):CustomLayer{
      return Object.freeze({
        kind:'component',type:'custom',options:Object.freeze({id}),
        refs:Object.freeze(target===undefined?[]:[target]),relation:'follow',
        createCustom:(context:MountOptions)=>build(params,context),
        as:(name:string)=>descriptor(identifier(name),target),
        follow:(name:string)=>descriptor(id,identifier(name))
      })
    }
    return descriptor()
  })
}
function identifier(name:string){
  if(typeof name!=='string'||!name.trim())throw TypeError('Expected a component id')
  return name
}

export function defineField<P extends ParametersMap>(spec:Spec<P,(params:Readonly<P>,tools:{field:typeof field;shader:typeof shader})=>Field>){
  return factory(spec,(build,params)=>{
    const result=build(params,{field,shader})
    if(typeof result?.mul!=='function')throw TypeError('Expected a scalar field graph')
    compileField(result)
    return result
  })
}

export function defineGeometry<P extends ParametersMap>(spec:Spec<P,(params:Readonly<P>)=>import('three').BufferGeometry>){
  return factory(spec,(build,params)=>Object.freeze({
    kind:'forma.geometry.v1',
    create(){
      const geometry=build(params)
      if(!geometry?.isBufferGeometry)throw TypeError('Expected a new Three.js BufferGeometry')
      if(geometry.attributes.position?.itemSize!==3||!geometry.attributes.position.count){
        geometry.dispose()
        throw TypeError('Expected 3D geometry positions')
      }
      if(!geometry.attributes.normal)geometry.computeVertexNormals()
      return geometry
    }
  }))
}

export function defineComposition<P extends ParametersMap>(spec:Spec<P,(params:Readonly<P>)=>Composition>){
  return factory(spec,(build,params)=>{
    const result=build(params)
    if(!result||result.kind!=='forma.composition.v1'||!Array.isArray(result.layers))
      throw TypeError('Expected an fx.compose() plan')
    return result
  })
}

// Composition plans share the outer graph's clock and identifier namespace.
export function composition(parts:Parameters<typeof import('forma').fx.compose>,mountPlan:(layers:Composition['layers'])=>Pick<Composition,'mount'>):Composition{
  type Part=Composition['layers'][number]|Composition
  const layers=Object.freeze(((parts as unknown[]).flat(Infinity) as Part[]).flatMap(part=>
    part?.kind==='forma.composition.v1'?part.layers:[part]))
  return Object.freeze({...mountPlan(layers),kind:'forma.composition.v1',layers})
}
