import {describe,expect,it} from 'vitest'
import {Scene,Vector3,Mesh,ShaderMaterial} from 'three'
import {fx} from 'forma'
import {step,orbits} from '../src/universe/orbits'
import {sun} from '../src/universe/sun'
import {jets} from '../src/universe/current'

describe('The universe tour',()=>{
  it('keeps a circular orbit stable and responds to a change in central mass',()=>{
    const p=new Vector3(3,0,0),v=new Vector3(0,0,Math.sqrt(11/3))
    for(let i=0;i<3600;i++)step(p,v,11,1/120)
    expect(Math.abs(p.length()-3)).toBeLessThan(.005)
    for(let i=0;i<120;i++)step(p,v,18,1/120)
    expect(p.length()).toBeLessThan(2.8)
  })
  it('releases a nested solar system and responds to pointer-driven flares',async()=>{
    const scene=new Scene()
    const input={longitude:0,latitude:0,eruption:0,wind:.42}
    const view=await fx.compose(sun(input),orbits()).mount(scene)
    const loops:ShaderMaterial[]=[]
    scene.traverse(node=>{
      const m=(node as Mesh).material as ShaderMaterial
      if(m?.uniforms?.longitude&&m.uniforms.opacity.value===0)loops.push(m)
    })
    expect(loops).toHaveLength(1)
    Object.assign(input,{longitude:1.5,latitude:-.45,eruption:.85})
    view.update(1/60)
    expect(loops[0].uniforms.longitude.value).toBe(1.5)
    expect(loops[0].uniforms.latitude.value).toBe(-.45)
    expect(loops[0].uniforms.opacity.value).toBeGreaterThan(.7)
    view.dispose()
    expect(scene.children).toHaveLength(0)
  })
  it('shares stellar lighting between the globe and rings',async()=>{
    const source:[number,number,number]=[0,0,0]
    const scene=new Scene()
    const view=await fx.compose(fx.planet({rings:true,lightPosition:source,position:[3,0,0]})).mount(scene)
    const keys:Vector3[]=[]
    scene.traverse(node=>{
      const key=((node as Mesh).material as ShaderMaterial)?.uniforms?.key?.value
      if(key)keys.push(key)
    })
    expect(keys).toHaveLength(2)
    expect(keys[0]).toBe(keys[1])
    expect(keys[0].x).toBeCloseTo(-1)
    source[0]=6
    view.update(.4)
    expect(keys[0].x).toBeCloseTo(1)
    view.dispose()
  })
  it('keeps the fluid sources within mobile and desktop viewports',()=>{
    for(const [aspect,x,y] of [[.45,.5,.704],[1.6,.655,.536]]){
      const pairs:number[][]=[]
      for(let i=0;i<120;i++)jets({splat:(...v)=>pairs.push(v)},i/12,aspect,1,x,y)
      expect(pairs.every(([u,v])=>u>=0&&u<=1&&v>=0&&v<=1)).toBe(true)
    }
  })
})
