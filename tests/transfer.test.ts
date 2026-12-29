import {expect,it} from 'vitest'
import {Scene} from 'three'
import {fx} from 'forma'
import {tide,tidalBulge,trajectory} from '../src/three-vfx/transfer'
import {defaults,studyRecipe} from '../src/widgets'

it('resists weak gravity and increases the facing bulge as the star approaches',()=>{
  const pull=(d:number)=>tide(d,1.17,20,.55)
  expect(tide(4,1.17,4,.55)).toBe(0)
  expect(pull(4)).toBeGreaterThan(pull(5))
  expect(pull(4)).toBeLessThan(pull(3.5))
  expect(tidalBulge(1.9,1.17,.74,1)).toBe(0)
})

it('accelerates infalling plasma and bends it according to launch momentum',()=>{
  function trace(spin:number,mu:number){
    const path:{r:number;z:number;age:number}[]=[]
    trajectory(4,1.17,.74,mu,.42,spin,0,0,176,(_,__,z,age,r)=>path.push({r,z,age}))
    return path
  }
  const slow=trace(.2,20),fast=trace(.7,20)
  expect(fast[30].z).toBeGreaterThan(slow[30].z)
  expect(slow[30].r-slow[31].r).toBeGreaterThan(slow[0].r-slow[1].r)
  expect(fast[30].age).toBeLessThan(trace(.7,10)[30].age)
  expect(Math.min(...slow.map(p=>p.r))).toBeLessThan(.74)
  expect(fast.every(p=>Number.isFinite(p.r)&&p.r>0)).toBe(true)
})

it('updates the same star, disk and stream while paused and reuses stable paths',async()=>{
  const settings=defaults(),scene=new Scene()
  const live=await studyRecipe(fx,'tidal',settings,{x:0,y:0,z:0}).mount(scene)
  live.update(1.5)
  const [,star,,,disk,stream]=live.object.children.map(n=>n.children[0])
  const pull=star.children[0].material.uniforms.pull.value
  const clock=disk.children[0].material.uniforms.clock
  const speed=clock.value
  const buffer=stream.geometry.attributes.position
  const version=buffer.version
  expect(stream.visible).toBe(true)
  expect(pull.length()).toBeGreaterThan(0)
  live.update(.1)
  expect(buffer.version).toEqual(version)
  settings.tidal.mu=4
  live.update(0)
  expect(stream.visible).toBe(false)
  expect(pull.length()).toBe(0)
  expect(clock.value).toBeLessThan(speed)
  settings.tidal.mu=20
  settings.tidal.distance=3.7
  live.update(0)
  expect(stream.visible).toBe(true)
  expect(buffer.version).toBeGreaterThan(version)
  expect(stream.geometry.attributes.position).toBe(buffer)
  expect(stream.position.x-star.position.x).toBeCloseTo(3.7)
  live.dispose()
  expect(scene.children).toHaveLength(0)
})

it('rejects conflicting fields, missing gravity and invalid transfer settings',()=>{
  const well=fx.gravity({id:'well'}),star=fx.star({id:'sun'}).pulledBy('well')
  expect(()=>fx.compose(star,fx.orb({id:'well'}))).toThrow(/gravity/)
  expect(()=>fx.compose(well,fx.star({binding:0}).pulledBy('well'))).toThrow(/binding/)
  expect(()=>fx.compose(well,star,fx.gravity({id:'other'}),fx.stream().connect('sun','other'))).toThrow(/same gravity/)
  expect(()=>fx.compose(well,star,fx.stream({spin:1.1}).connect('sun','well'))).toThrow(/spin/)
})
