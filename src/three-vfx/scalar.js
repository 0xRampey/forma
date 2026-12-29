// Built-ins accept fields and finite numbers. Custom GLSL must be explicitly wrapped.
// Shared subexpressions
// become locals once, no matter how many downstream nodes reference them.
const snippets=new WeakMap()
export function shader(body){
  if(typeof body!=='string'||!body.trim())throw TypeError('Expected GLSL statements')
  const fn=input=>{
    const result=node('shader',input)
    snippets.set(result,body)
    return result
  }
  return fn
}
const ops={
  latitude:()=> 'q.y',
  x:()=> 'q.x',y:()=> 'q.y',z:()=> 'q.z',time:()=> 'clock',
  turbulence:()=> 'cloud',
  add:(a,b)=>`(${a}+${b})`,
  mul:(a,b)=>`(${a}*${b})`,
  bands:(a,b)=>`sin(${a}*${b})`
}
function node(op,...args){
  const self=Object.freeze({op,args:Object.freeze(args),
    add:b=>node('add',self,b),mul:b=>node('mul',self,b),
    pipe:(...steps)=>steps.reduce((value,fn)=>fn(value),self),
    bands:b=>node('bands',self,b)})
  return self
}
export const field=Object.freeze({x:()=>node('x'),y:()=>node('y'),z:()=>node('z'),time:()=>node('time'),latitude:()=>node('latitude'),turbulence:()=>node('turbulence')})
export function compileField(root){
  const names=new Map(),lines=[],active=new Set()
  function visit(v){
    if(Number.isFinite(v))return Number(v).toExponential(8)
    if(names.has(v))return names.get(v)
    if(snippets.has(v)){
      if(active.size>=64)throw Error('Field too deep')
      active.add(v)
      const input=visit(v.args[0])
      active.delete(v)
      const name='field'+names.size
      names.set(v,name)
      lines.push('float '+name+'; { float value='+input+';\n'+snippets.get(v)+'\n'+name+'=value; }')
      return name
    }
    if(active.has(v)||active.size>=64||!v||typeof v.op!=='string'||!Object.hasOwn(ops,v.op)||!Array.isArray(v.args)||ops[v.op].length!==v.args.length)throw Error('Invalid scalar field')
    active.add(v)
    const expr=ops[v.op](...v.args.map(visit))
    active.delete(v)
    const name='field'+names.size
    names.set(v,name)
    lines.push('float '+name+'='+expr+';')
    return name
  }
  const result=visit(root)
  return lines.join('\n')+'\nreturn '+result+';'
}
