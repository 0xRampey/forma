// Format and instantiate the same calls so the displayed recipe always
// matches the running scene, including explicit zeroes for SDK defaults.
export function arcRecipe(fx,{gravity,drag,cooling}){
  const bolt={id:'arc',sparks:false}
  const sparks={count:1200,...(cooling?{}:{color:"#ffcc88"})}
  const rules={velocity:8,gravity:gravity?9.81:0,drag:drag?1.4:0,...(cooling?{cooling:4400}:{})}
  const options=o=>'{'+Object.entries(o).map(([k,v])=>k+': '+(typeof v==='string'?"'"+v+"'":v)).join(', ')+'}'
  let particles=fx.particles(sparks).emitFrom(bolt.id)
  const lines=[
    'const arc = await fx.compose(',
    '  fx.lightning('+options(bolt)+'),',
    '  fx.particles('+options(sparks)+')',
    "    .emitFrom('"+bolt.id+"')"
  ]
  for(const [method,value] of Object.entries(rules)){
    particles=particles[method](value)
    lines.push('    .'+method+'('+value+')')
  }
  lines.push(').mount(rig)')
  const plan=fx.compose(fx.lightning(bolt),particles)
  return {mount:rig=>plan.mount(rig),code:lines.join('\n')}
}
