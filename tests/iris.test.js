import {Scene} from 'three'
import {it,expect} from 'vitest'
import {iris} from '../examples/iris/index.js'

it('opens thirty petals across three whorls and releases their resources',async()=>{
  const scene=new Scene()
  const flower=await iris(scene)
  const rings=flower.object.children.slice(1)
  expect(rings.map(r=>r.children.length)).toEqual([13,10,7])
  const blade=rings[0].children[0].children[0]
  flower.update(1,0)
  const closed=blade.rotation.y
  flower.update(0,1)
  expect(blade.rotation.y-closed).toBeCloseTo(1.04)
  let released=0
  rings.forEach(r=>r.traverse(o=>o.geometry?.addEventListener('dispose',()=>released++)))
  flower.dispose()
  expect(released).toBe(30)
  expect(scene.children).toHaveLength(0)
})
