import {execFileSync} from 'node:child_process'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
const cwd=mkdtempSync(join(tmpdir(),'forma-consumer-'))
const run=(command,args)=>execFileSync(command,args,{cwd,encoding:'utf8',stdio:['ignore',command==='npm'?'pipe':'inherit','inherit']})
try{
  const tgz=run('npm',['pack',resolve('dist-three'),'--silent']).trim()
  writeFileSync(join(cwd,'package.json'),'{"private":true,"type":"module"}')
  run('npm',['install','--ignore-scripts','--no-fund','--no-audit','--prefer-offline','./'+tgz,'three@0.186.1'])
  writeFileSync(join(cwd,'consumer.ts'),`
import {Scene,TorusGeometry,Group} from 'three'
import {fx as rootFx} from 'forma'
import {fx,defineField,defineGeometry,defineComposition,defineMaterial,chrome} from 'forma/three'
import {volume} from 'forma/volume'
import {reaction,membrane} from 'forma/reaction'
import {phenomenon} from 'forma/phenomena'
import {smoke,fluid} from 'forma/fluid'
if(rootFx!==fx) throw Error('Duplicate SDK instance')
const wave=defineField({name:'wave',parameters:{speed:1},build:({speed},{field})=>field.y().add(field.time().mul(speed))})
const knot=defineGeometry({name:'knot',build:()=>new TorusGeometry()})
const ink=defineMaterial({name:'ink',shader:'vec3 shade(Surface s){return vec3(0.);}'})
const make=defineComposition({name:'ripples',parameters:{depth:.1},build:({depth})=>
  fx.compose(fx.mesh(knot()).deform(wave(),depth).material(chrome()))})
const scene=new Scene()
const tide=await fx.compose(
  fx.gravity({id:'g',mu:20,radius:.76}),
  fx.tides({id:'t',binding:.9}).follow('g'),
  fx.star().follow('t'),
  fx.plasma().shedFrom('t'),
  fx.spacetime().follow('g'),
  fx.blackHole({doppler:.8}).fedBy('t')
).mount(scene)
tide.update(7)
if((tide.fields.get('t') as import('forma').TideState).mass!==0)throw Error('Tidal capture failed')
tide.dispose()
const halo=fx.define({name:'halo',parameters:{gain:1},build({gain}){
  const object=new Group()
  return {object,update({time,radius}){object.scale.setScalar(radius*gain*time)}}
}})
const instance=await fx.compose(make({depth:.05}),fx.star({id:'sun'}),halo({gain:2}).follow('sun')).mount(scene)
instance.update(.5)
instance.dispose()
if(scene.children.length)throw Error('Failed to release mesh')
fx.text('TYPE').material(ink())
fx.compose(volume())
fx.compose(reaction({},membrane()))
fx.compose(fluid({},smoke()))
phenomenon('sun')
fx.compose(fx.planet({storm:.4,tilt:.2}),fx.ferrofluid({peaks:1.2}),fx.particles({curl:.3,width:.4}))
if(false){
  // @ts-expect-error numeric storm control
  fx.planet({storm:'large'})
  // @ts-expect-error numeric magnetic peaks
  fx.ferrofluid({peaks:'high'})
  // @ts-expect-error component parameters are numeric
  halo({gain:'large'})
  // @ts-expect-error numeric parameters only
  make({depth:'high'})
  // @ts-expect-error geometry requires a real factory
  fx.mesh('knot')
}
`)
  run(fileURLToPath(new URL('../node_modules/.bin/tsc',import.meta.url)),['consumer.ts','--strict','--target','ES2022','--module','NodeNext'])
  run('node',['consumer.js'])
  console.log('Packed consumer passed strict TypeScript, five imports and scene lifecycle')
}finally{rmSync(cwd,{recursive:true,force:true})}
