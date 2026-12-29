import {expect,it} from 'vitest'
import {Scene,Vector3} from 'three'
import {fx,type TideState} from 'forma'
import {TidalFlow} from '../src/three-vfx/tides'
import {lightPaths,shadowRadius} from '../src/three-vfx/geodesics'

const well=()=>({center:new Vector3(),radius:.76,options:{mu:20}})
const flow=()=>new TidalFlow({id:'flow'},well())

it('strips a finite core, transfers heat and leaves a cooling disk',()=>{
  const sim=flow()
  sim.update(0)
  expect(sim.mass).toBe(1)
  expect(sim.luminosity).toBe(0)
  let m=1,c=0
  for(let i=1;i<=28;i++){
    sim.update(i*.5)
    expect(sim.mass).toBeLessThanOrEqual(m)
    expect(sim.captured).toBeGreaterThanOrEqual(c)
    expect(sim.position.every(Number.isFinite)).toBe(true)
    expect(sim.energy.every(Number.isFinite)).toBe(true)
    m=sim.mass;c=sim.captured
    if(i===9){
      expect(sim.strain).toBeGreaterThan(.6)
      expect(m).toBeGreaterThan(0)
      expect(m).toBeLessThan(.75)
      expect(sim.emission.some(e=>e>0)).toBe(true)
    }
    if(i===14){
      expect(m).toBe(0)
      expect(sim.sinceRupture).toBeGreaterThan(0)
      expect(sim.luminosity).toBeGreaterThan(.75)
      expect(sim.shock).toBeGreaterThan(.5)
    }
  }
  expect(sim.captured).toBeGreaterThan(.5)
  expect(sim.luminosity).toBeLessThan(.6)
})

it('reproduces the same frame on a seek, across frame rates and after a live parameter edit',()=>{
  const a=flow(),b=flow()
  a.update(5.25)
  for(let j=0;j<=315;j++)b.update(j/60)
  expect(b.position.every((x,i)=>x===a.position[i])).toBe(true)
  b.update(10)
  b.update(5.25)
  expect(b.position.every((x,i)=>x===a.position[i])).toBe(true)
  b.options.binding=1.55
  b.update(5.25)
  expect(b.mass).toBeGreaterThan(a.mass)
  b.options.binding=.9
  b.update(5.25)
  expect(b.shock).toEqual(a.shock)
})

it('solves escaping and captured rays on opposite sides of the shadow',()=>{
  const bends=new Float32Array(1024)
  const grid=lightPaths(1024,256,bends)
  expect(grid.every(u=>u>=0&&u<=1)).toBe(true)
  expect(bends[400]).toBe(0)
  expect(bends[457]).toBeGreaterThan(bends[656])
  expect(bends[656]).toBeGreaterThan(bends[1023])
  const b=4.5*shadowRadius
  const u=Math.max(...grid.subarray(1023*256))
  expect(u*u*(1-u)).toBeCloseTo(1/(b*b),5)
})

it('mounts standalone optics, shares a live field, loops, and frees lookup textures',async()=>{
  const scene=new Scene()
  const gravity=fx.gravity({id:'g',mu:20,radius:.76})
  const standalone=await fx.compose(gravity,fx.blackHole().follow('g')).mount(scene)
  expect(standalone.fields.size).toBe(0)
  standalone.dispose()
  const plan=fx.compose(fx.timeline({seconds:14}),fx.blackHole().fedBy('f'),
    fx.star().follow('f'),fx.spacetime().follow('g'),fx.plasma().shedFrom('f'),
    fx.tides({id:'f'}).follow('g'),gravity)
  const live=await plan.mount(scene)
  const state=live.fields.get('f') as TideState
  expect(Object.isFrozen(state)).toBe(true)
  let disposed=0
  live.object.traverse(node=>{
    if('material' in node){
      const u=(node.material as import('three').ShaderMaterial).uniforms
      for(const name of ['paths','deflection']){
        u?.[name]?.value.addEventListener('dispose',()=>disposed++)
      }
    }
  })
  live.update(7)
  expect(state.mass).toBe(0)
  expect(state.captured).toBeGreaterThan(.1)
  live.update(7)
  expect(state.mass).toBe(1)
  expect(state.captured).toBe(0)
  live.dispose()
  live.dispose()
  expect(disposed).toBe(2)
  expect(live.fields.size).toBe(0)
  expect(scene.children).toHaveLength(0)
})

it('rejects invalid tidal relationships and unstable parameters',()=>{
  const g=fx.gravity({id:'g'})
  expect(()=>fx.compose(g,fx.plasma().shedFrom('g'))).toThrow(/flow/)
  expect(()=>fx.compose(g,fx.blackHole().fedBy('g'))).toThrow(/flow/)
  expect(()=>fx.compose(fx.tides({id:'s'}).follow('missing'))).toThrow(/gravity/)
  expect(()=>fx.compose(g,fx.spacetime({stars:-1}).follow('g'))).toThrow(/stars/)
  expect(()=>fx.compose(g,fx.blackHole({doppler:2}).follow('g'))).toThrow(/black hole/)
  for(const bad of [{rate:0},{binding:Infinity},{spin:-1},{distance:1}]){
    expect(()=>fx.compose(g,fx.tides({id:'s',...bad}).follow('g'))).toThrow(RangeError)
  }
})
