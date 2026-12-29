import {it,expect,vi} from 'vitest'
import {Group,Scene} from 'three'
import {fx} from 'vfx-sdk/three'
import {prominences} from '../examples/prominences/index.js'

it('mounts solar sheets independently and follows the moving and scaling Sun',async()=>{
  const scene=new Scene()
  const plan=fx.compose(
    prominences({flow:2}).follow('sun'),
    fx.star({id:'sun',radius:2,scale:t=>1+t,motion:(t,p)=>p.set(t,3,0)})
  )
  const a=await plan.mount(scene),b=await plan.mount(scene)
  const sheets=instance=>instance.object.children[1].children[0]
  const group=sheets(a),other=sheets(b)
  expect(group.children).toHaveLength(6)
  a.update(1)
  expect(group.parent.position.toArray()).toEqual([1,3,0])
  expect(group.scale.x).toBe(4)
  expect(group.children[0].material.uniforms.time.value).toBe(2)
  expect(other.children[0].material.uniforms.time.value).toBe(0)
  expect(other.children[0].geometry).not.toBe(group.children[0].geometry)
  const release=vi.fn()
  group.children[0].geometry.addEventListener('dispose',release)
  for(const mesh of group.children)mesh.material.addEventListener('dispose',release)
  a.dispose();a.dispose()
  expect(release).toHaveBeenCalledTimes(7)
  b.dispose()
  expect(scene.children).toHaveLength(0)
})
it('resolves named custom layers and rejects bad inputs before allocating',async()=>{
  const build=vi.fn(()=>({object:new Group()}))
  const layer=fx.define({name:'test',parameters:{gain:1},build})
  expect(()=>layer({missing:1})).toThrow(/Unknown/)
  expect(()=>layer({gain:NaN})).toThrow(/finite/)
  expect(()=>fx.compose(layer().follow('bad'))).toThrow(/Unknown/)
  expect(()=>fx.compose(layer().as('a').follow('a'))).toThrow(/Circular/)
  expect(build).not.toHaveBeenCalled()
  const instance=await fx.compose(layer().follow('first'),layer().as('first')).mount(new Scene())
  expect(build).toHaveBeenCalledTimes(2)
  instance.dispose()
})
it('releases earlier components on a failed mount',async()=>{
  const dispose=vi.fn(),scene=new Scene()
  const ok=fx.define({name:'ok',build:()=>({object:new Group(),dispose})})
  const bad=fx.define({name:'bad',build:()=>({object:{}})})
  await expect(fx.compose(ok(),bad()).mount(scene)).rejects.toThrow(/Object3D/)
  expect(dispose).toHaveBeenCalledOnce()
  expect(scene.children).toHaveLength(0)
})
