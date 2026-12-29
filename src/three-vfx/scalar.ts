import type {Field} from 'forma'
// Built-ins accept fields and finite numbers. Custom GLSL must be explicitly wrapped.
// Shared subexpressions become locals once, even when many nodes reference them.
const snippets=new WeakMap<Field,string>()
export function shader(body:string){
  if(typeof body!=='string'||!body.trim())throw TypeError('Expected GLSL statements')
  const fn=(input:Field)=>{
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
  add:(a:string,b:string)=>`(${a}+${b})`,
  mul:(a:string,b:string)=>`(${a}*${b})`,
  bands:(a:string,b:string)=>`sin(${a}*${b})`
}
function node(op:keyof typeof ops|'shader',...args:(Field|number)[]):Field{
  const self:Field=Object.freeze({op,args:Object.freeze(args),
    add:(b:Field|number)=>node('add',self,b),mul:(b:Field|number)=>node('mul',self,b),
    pipe:(...steps:((v:Field)=>Field)[])=>steps.reduce((value,fn)=>fn(value),self),
    bands:(b:Field|number)=>node('bands',self,b)})
  return self
}
export const field=Object.freeze({x:()=>node('x'),y:()=>node('y'),z:()=>node('z'),time:()=>node('time'),latitude:()=>node('latitude'),turbulence:()=>node('turbulence')})
export function compileField(root:Field){
  const names=new Map<Field,string>(),lines:string[]=[],active=new Set<Field>()
  function visit(input:Field|number):string{
    if(typeof input==='number'&&Number.isFinite(input))return input.toExponential(8)
    const v=input as Field & {op:keyof typeof ops;args:(Field|number)[]}
    const cached=names.get(v)
    if(cached)return cached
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
    const expr=(ops[v.op] as (...args:string[])=>string)(...v.args.map(visit))
    active.delete(v)
    const name='field'+names.size
    names.set(v,name)
    lines.push('float '+name+'='+expr+';')
    return name
  }
  const result=visit(root)
  return lines.join('\n')+'\nreturn '+result+';'
}
