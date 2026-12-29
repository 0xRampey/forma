import {it,expect} from 'vitest'
import {Scene} from 'three'
import {fx} from 'vfx-sdk/three'
import {novaClock} from '../src/three-vfx/nova.js'

it('collapses before the expanding front launches',()=>{
  expect(novaClock(4).radius).toBeLessThan(.06)
  expect(novaClock(4).front).toBe(0)
  expect(novaClock(7).front).toBeGreaterThan(novaClock(5).front)
  expect(novaClock(7,2).front).toBeCloseTo(2*novaClock(7).front)
  expect(novaClock(15).fade).toBe(0)
})
it('mounts and releases independent layers',async()=>{
  const scene=new Scene()
  const nova=await fx.compose(fx.collapsingStar(),fx.shockwave(),fx.polarJets(),fx.ejecta()).mount(scene)
  nova.update(1)
  nova.update(6)
  expect(scene.children.length).toBeGreaterThan(0)
  nova.dispose()
  expect(scene.children).toHaveLength(0)
  expect(()=>fx.compose(fx.ejecta({heat:NaN}))).toThrow(/heat/)
  expect(()=>fx.compose(fx.shockwave({energy:0}))).toThrow(/energy/)
})
