import {expect,it} from 'vitest'
import {Scene,BufferGeometry,BoxGeometry} from 'three'
import {fx,defineGeometry,defineComposition,defineField} from 'vfx-sdk/three'
import {silk,knot,pleats} from '../examples/silk/index.js'
import {opal} from '../examples/opal/index.js'

it('nests compositions and resolves references across the boundary',async()=>{
  const star=defineComposition({name:'star',parameters:{radius:1},build:({radius})=>
    fx.compose(fx.star({radius,id:'core'}))})
  const group=defineComposition({name:'group',build:()=>fx.compose(star(),fx.plasma().follow('core'))})
  const scene=new Scene()
  const effect=await fx.compose(fx.plasma().follow('core'),group()).mount(scene)
  expect(effect.object.children).toHaveLength(3)
  effect.update(.2)
  effect.dispose()
  expect(scene.children).toHaveLength(0)
  expect(()=>fx.compose(star(),star())).toThrow(/duplicate/)
  expect(()=>star({radiuss:1})).toThrow(/Unknown/)
  expect(()=>star({radius:NaN})).toThrow(/finite/)
  expect(()=>defineComposition({name:'bad',build:()=>null})()).toThrow(/plan/)
})
it('lets separate packages share a field and a material with per-mount resources',async()=>{
  const scene=new Scene()
  let depth=1
  const plan=silk(opal(),{},()=>depth)({depth:.1})
  const a=await plan.mount(scene),b=await plan.mount(scene)
  const mesh=i=>i.object.getObjectByProperty('isMesh',true)
  // Compare identity directly so the matcher never diffs the full vertex buffers.
  expect(mesh(a).geometry === mesh(b).geometry).toBe(false)
  const values=mesh(a).material.uniforms
  expect(values.deformation.value).toBe(.1)
  depth=0
  a.update(.5)
  expect(values.deformation.value).toBe(0)
  let released=0
  mesh(a).geometry.addEventListener('dispose',()=>released++)
  a.dispose();a.dispose()
  expect(released).toBe(1)
  b.dispose()
  const wave=pleats().mul(.2)
  const shared=await fx.compose(fx.planet({field:wave}),fx.mesh(knot()).deform(wave)).mount(scene)
  shared.dispose()
  expect(scene.children).toHaveLength(0)
})
it('validates outputs and cleans up a partial mount',async()=>{
  expect(()=>defineField({name:'bad',build:()=>1})()).toThrow(/scalar/)
  expect(()=>fx.compose(fx.mesh({}))).toThrow(/geometry/)
  const scene=new Scene()
  let released=false
  const good=defineGeometry({name:'good',build(){
    const g=new BoxGeometry()
    g.addEventListener('dispose',()=>{released=true})
    return g
  }})
  const bad=defineGeometry({name:'empty',build:()=>new BufferGeometry()})
  await expect(fx.compose(fx.mesh(good()),fx.mesh(bad())).mount(scene)).rejects.toThrow(/positions/)
  expect(released).toBe(true)
  expect(scene.children).toHaveLength(0)
})
