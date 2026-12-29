// Structural descriptors cross package boundaries, including separate SDK
// copies. No global registry, import side effects or instanceof checks.
const kind='forma.material.v1'
const identifier=/^[a-zA-Z][a-zA-Z0-9_]*$/

function checkParameters(values:Record<string,number|undefined>){
  if(!values||typeof values!=='object'||Array.isArray(values))throw TypeError('Expected a parameter object')
  for(const [key,value] of Object.entries(values)){
    if(!identifier.test(key)||key.includes('__'))throw TypeError('Invalid parameter name '+key)
    if(typeof value!=='number'||!Number.isFinite(value)||!Number.isFinite(Math.fround(value)))throw RangeError('Expected a finite float for '+key)
  }
}
function checkShader(shader:string){
  if(typeof shader!=='string'||! /\bvec3\s+shade\s*\(\s*Surface\s+\w+\s*\)/.test(shader))
    throw TypeError('Material shader must define vec3 shade(Surface s)')
}
export function defineMaterial<P extends Record<string,number>>({name,parameters={} as P,shader}:{name:string;parameters?:P;shader:string}){
  if(typeof name!=='string'||!name.trim())throw TypeError('Expected a material name')
  checkParameters(parameters)
  checkShader(shader)
  const defaults=Object.freeze({...parameters})
  function create(overrides:Partial<P>={}){
    checkParameters(overrides)
    for(const key of Object.keys(overrides)){
      if(!Object.hasOwn(defaults,key))throw TypeError('Unknown parameter '+key+' for '+name)
    }
    return Object.freeze({kind,name,shader,parameters:Object.freeze({...defaults,...overrides})})
  }
  return Object.freeze(Object.assign(create,{materialName:name,parameters:defaults}))
}
export function validateMaterial(value:import('forma').Material){
  if(value?.kind!==kind)throw TypeError('Invalid text material. Pass a built-in name or a material instance.')
  checkParameters(value.parameters)
  checkShader(value.shader)
  return value
}
export function materialSource(definition:import('forma').Material,uniforms:Record<string,import('three').IUniform>){
  const floats=Object.entries(definition.parameters).map(([key,value])=>{
    uniforms['param_'+key]={value}
    return 'uniform float param_'+key+';'
  })
  return `
    struct Surface {
      vec2 position;
      vec2 uv;
      vec3 normal;
      vec3 reflection;
      float distanceToEdge;
      float time;
      vec3 pointer;
    };
    ${floats.join('\n')}
    ${definition.shader}
  `
}
