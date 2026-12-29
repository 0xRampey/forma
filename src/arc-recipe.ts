// Format and instantiate the same calls so the displayed recipe always
// matches the running scene, including explicit zeroes for SDK defaults.
import type {Group} from 'three'
import type {Settings} from './widgets'
export type Switches=Record<'gravity'|'drag'|'cooling',boolean>
export function arcRecipe(fx:typeof import('forma').fx,{gravity,drag,cooling}:Switches,values:Settings['arc-forge']){
  const bolt={id:'arc',sparks:false}
  const sparks={count:1200,...(cooling?{}:{color:"#ffcc88"})}
  const rules={velocity:values.speed,gravity:gravity?values.gravity:0,drag:drag?values.drag:0,...(cooling?{cooling:values.cooling}:{})}
  const options=(o:Record<string,unknown>)=>'{'+Object.entries(o).map(([k,v])=>k+': '+(typeof v==='string'?"'"+v+"'":v)).join(', ')+'}'
  let particles=fx.particles(sparks).emitFrom(bolt.id)
  const lines=[
    'const arc = await fx.compose(',
    '  fx.lightning('+options(bolt)+'),',
    '  fx.particles('+options(sparks)+')',
    "    .emitFrom('"+bolt.id+"')"
  ]
  for(const [method,value] of Object.entries(rules)){
    particles=particles[method as keyof typeof rules](value)
    lines.push('    .'+method+'('+value+')')
  }
  lines.push(').mount(rig)')
  const plan=fx.compose(fx.lightning(bolt),particles)
  return {mount:(rig:Group)=>plan.mount(rig),code:lines.join('\n')}
}
