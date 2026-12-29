import {it,expect} from 'vitest'
import {wind,water} from '../examples/bay/index.js'
import {Scene} from 'three'
it('shares wind travel with the water without resetting on a gust',async()=>{
  const air=wind(),scene=new Scene()
  const light={value:.45}
  const bay=await water(air,light)().mount(scene)
  air.update(.1,0)
  expect(air.sample(.5)).toBe(0)
  air.update(.5,1)
  const t=air.signal.x
  expect(t).toBeGreaterThan(0)
  air.update(.1,0)
  expect(air.signal.x).toBeGreaterThan(t)
  bay.update(.1)
  const signal=bay.object.getObjectByProperty('isMesh',true).material.uniforms.pointer.value
  expect(signal.x).toBe(air.signal.x)
  expect(signal.y).toBe(.45)
  light.value=1.25
  bay.update(0)
  expect(signal.y).toBe(1.25)
  expect(signal.x).toBe(air.signal.x)
  bay.dispose()
  expect(scene.children).toHaveLength(0)
})
