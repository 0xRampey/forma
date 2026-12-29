import {field,shader,compileField} from './scalar.js'

// Package-local factories need no central registration. Parameters are
// numeric controls. Live inputs (for example, a pointer) stay in closures.
function factory({name,parameters={},build},create){
  if(typeof name!=='string'||!name.trim()||typeof build!=='function')
    throw TypeError('Expected a name and build function')
  function check(values){
    if(!values||typeof values!=='object'||Array.isArray(values))throw TypeError('Expected parameter object')
    for(const [key,value] of Object.entries(values)){
      if(!Number.isFinite(value)||!Number.isFinite(Math.fround(value)))throw RangeError('Expected finite '+key)
    }
  }
  check(parameters)
  const defaults=Object.freeze({...parameters})
  function instantiate(options={}){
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
export function define(spec){
  return factory(spec,(build,params)=>{
    function descriptor(id,target){
      return Object.freeze({
        kind:'component',type:'custom',options:Object.freeze({id}),
        refs:Object.freeze(target===undefined?[]:[target]),relation:'follow',
        createCustom:context=>build(params,context),
        as:name=>descriptor(identifier(name),target),
        follow:name=>descriptor(id,identifier(name))
      })
    }
    return descriptor()
  })
}
function identifier(name){
  if(typeof name!=='string'||!name.trim())throw TypeError('Expected a component id')
  return name
}

export function defineField(spec){
  return factory(spec,(build,params)=>{
    const result=build(params,{field,shader})
    if(typeof result?.mul!=='function')throw TypeError('Expected a scalar field graph')
    compileField(result)
    return result
  })
}

export function defineGeometry(spec){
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

export function defineComposition(spec){
  return factory(spec,(build,params)=>{
    const result=build(params)
    if(!result||result.kind!=='forma.composition.v1'||!Array.isArray(result.layers))
      throw TypeError('Expected an fx.compose() plan')
    return result
  })
}

// Composition plans share the outer graph's clock and identifier namespace.
export function composition(parts,mountPlan){
  const layers=Object.freeze(parts.flat(Infinity).flatMap(part=>
    part?.kind==='forma.composition.v1'?part.layers:[part]))
  return Object.freeze({...mountPlan(layers),kind:'forma.composition.v1',layers})
}
