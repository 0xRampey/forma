import {it,expect} from 'vitest'
import {Scene} from 'three'
import {phenomenon,lorenzStep} from 'vfx-sdk/phenomena'

it('holds the binary center fixed, preserves separation and follows the circular period',async()=>{
  const scene=new Scene()
  const model=await phenomenon('binary',{distance:3,ratio:.5}).mount(scene)
  const [a,b]=model.object.children
  const period=2*Math.PI/Math.sqrt(18/27)
  model.update(period/4)
  expect(a.position.x).toBeCloseTo(0)
  expect(b.position.z).toBeCloseTo(2)
  expect(a.position.distanceTo(b.position)).toBeCloseTo(3)
  expect(a.position.z+.5*b.position.z).toBeCloseTo(0)
  model.set('ratio',1)
  expect(a.position.length()).toBeCloseTo(b.position.length())
  model.set('speed',0)
  const old=a.position.clone()
  model.update(10)
  expect(a.position.equals(old)).toBe(true)
  model.dispose()
  model.dispose()
  expect(scene.children).toHaveLength(0)
})
it('keeps Lorenz equilibria stationary and converges for low forcing',()=>{
  const p={rho:12,beta:2.67,sigma:10}
  const x=Math.sqrt(p.beta*(p.rho-1))
  expect(lorenzStep([x,x,11],p)).toEqual([x,x,11])
  let v=[.1,0,0]
  for(let j=0;j<20000;j++)v=lorenzStep(v,p)
  expect(Math.abs(v[0])).toBeCloseTo(x,4)
})
it('cancels coincident waves with opposite phases and updates existing uniforms',async()=>{
  const model=await phenomenon('waves').mount(new Scene())
  const u=model.object.material.uniforms
  model.set('separation',0)
  model.set('phase',180)
  expect(u.gap.value).toBe(0)
  for(const r of [.1,.5,1.2]){
    const a=u.k.value*r
    expect(Math.sin(a)+Math.sin(a+u.phase.value)).toBeCloseTo(0,8)
  }
  expect(()=>model.set('phase',190)).toThrow()
  expect(()=>model.set('feed',1)).toThrow()
  model.dispose()
})
it('keeps controls local when a recipe is mounted twice',async()=>{
  const scene=new Scene(),recipe=phenomenon('sun')
  const a=await recipe.mount(scene),b=await recipe.mount(scene)
  const warp=m=>m.object.children[0].children[0].material.uniforms.turbulence.value
  a.set('turbulence',0)
  expect(warp(a)).toBe(0)
  expect(warp(b)).toBe(1)
  a.dispose()
  b.dispose()
})

it('preserves distinct nearby centers and releases the orbit texture',async()=>{
  const scene=new Scene()
  const fractal=await phenomenon('mandelbrot',{zoom:30,x:-.7436454913754926,y:.13181830628210275}).mount(scene)
  const u=fractal.object.material.uniforms
  expect(u.span.value).toBeCloseTo(3/2**30,14)
  const orbit=u.orbit.value,old=orbit.image.data.slice()
  fractal.set('x',-.7436454913754926+1.e-11)
  expect(old[4]).toBe(orbit.image.data[4])
  expect(old.some((n,i)=>n!==orbit.image.data[i])).toBe(true)
  let releases=0
  orbit.addEventListener('dispose',()=>releases++)
  fractal.dispose()
  expect(releases).toBe(1)
  expect(scene.children.length).toBe(0)
})

import {bulbDistance} from '../src/three-vfx/mandelbulb.js'
it('keeps the guided camera outside the estimated surface',()=>{
  for(let i=0;i<=1000;i++){
    const f=i/1000,a=.33+2.8*f,b=.21+.47*Math.sin(2*Math.PI*f),r=3.65-2.58*Math.sin(Math.PI*f)
    const distance=bulbDistance(Math.sin(a)*Math.cos(b)*r,Math.sin(b)*r,Math.cos(a)*Math.cos(b)*r)
    expect(distance).toBeGreaterThan(.03)
  }
})
it('updates Mandelbulb controls in place and releases geometry',async()=>{
  const scene=new Scene()
  const model=await phenomenon('mandelbulb').mount(scene)
  const material=model.object.material
  model.set('power',6)
  expect(material.uniforms.power.value).toBe(6)
  expect(()=>model.set('detail',0)).toThrow()
  let releases=0
  model.object.geometry.addEventListener('dispose',()=>releases++)
  model.dispose()
  model.dispose()
  expect(releases).toBe(1)
  expect(scene.children).toHaveLength(0)
})
