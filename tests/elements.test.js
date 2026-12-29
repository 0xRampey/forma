import {expect,it} from 'vitest'
import {Scene} from 'three'
import {fx} from 'vfx-sdk/three'

it('creates a bolt with independent branches, rate and optional spark emitter',async()=>{
  const scene=new Scene()
  const effect=await fx.compose(
    fx.particles({count:12}).emitFrom('bolt'),
    fx.lightning({id:'bolt',branches:7,rate:8,sparks:false,position:[1,2,3]})
  ).mount(scene)
  effect.update(1)
  const [bolt,sparks]=effect.object.children.map(n=>n.children[0])
  expect(bolt.children).toHaveLength(1)
  expect(bolt.children[0].count).toBe(8)
  expect(sparks.children[0].material.uniforms.rate.value).toBe(8)
  expect(sparks.position.toArray()).toEqual([1,2,3])
  effect.dispose()
  expect(scene.children).toHaveLength(0)
})

it('keeps ice layers local and disposes each geometry once',async()=>{
  const scene=new Scene()
  const effect=await fx.compose(
    fx.ice({id:'a',position:[-2,0,0]}),
    fx.ice({id:'b',position:[2,0,0],frost:false,veil:false,count:13}).shatter({at:2}),
    fx.timeline({seconds:5})
  ).mount(scene)
  const [a,b]=effect.object.children
  expect(a.children).toHaveLength(3)
  expect(b.children).toHaveLength(1)
  const mesh=b.children[0].children[0]
  expect(mesh.count).toBe(13)
  effect.update(1.6)
  const before=mesh.instanceMatrix.array.slice()
  effect.update(1)
  expect(mesh.instanceMatrix.array).not.toEqual(before)
  effect.update(4)
  expect(mesh.instanceMatrix.array).toEqual(before)
  let releases=0
  effect.object.traverse(n=>n.geometry?.addEventListener('dispose',()=>releases++))
  effect.dispose()
  effect.dispose()
  expect(releases).toBe(4)
  expect(scene.children).toHaveLength(0)
})

it('rejects invalid element controls',()=>{
  for(const part of [fx.lightning({branches:-1}),fx.lightning({rate:0}),fx.lightning({thickness:NaN}),
    fx.ice({count:0}),fx.ice({duration:-1}),fx.ice().shatter({at:1,drag:-1})]){
    expect(()=>fx.compose(part)).toThrow()
  }
})
