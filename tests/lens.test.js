import {expect,it} from 'vitest'
import {Scene,Texture} from 'three'
import {fx} from 'vfx-sdk/three'

it('samples the host texture and leaves it alive on removal',async()=>{
  const source=new Texture(),scene=new Scene()
  let released=false
  source.addEventListener('dispose',()=>{released=true})
  const lens=await fx.compose(fx.lens({source})).mount(scene)
  lens.update(.5)
  const u=lens.object.getObjectByProperty('isMesh',true).material.uniforms
  expect(u.source.value).toBe(source)
  expect(u.clock.value).toBe(.5)
  lens.dispose()
  expect(released).toBe(false)
  expect(scene.children).toHaveLength(0)
})
it('checks the source and dispersion before mounting',()=>{
  expect(()=>fx.compose(fx.lens())).toThrow(/texture/)
  expect(()=>fx.compose(fx.lens({source:new Texture(),dispersion:-1}))).toThrow(/dispersion/)
})

it('routes plasma through the magnetic mesh and restores the host target',async()=>{
  const scene=new Scene(),magnet={x:.7,y:0,z:0}
  const host={width:100,height:80}
  let current=host
  const renderer={
    getRenderTarget:()=>current,
    setRenderTarget:t=>{current=t},
    clear(){},
    render(){expect(current).not.toBe(host)}
  }
  const effect=await fx.through(fx.compose(fx.plasma({magnet})),source=>
    fx.compose(fx.lens({source,surface:fx.ferrofluid({magnet})}))
  ).mount(scene,{renderer,camera:{}})
  effect.update(1)
  expect(current).toBe(host)
  const u=effect.object.getObjectByProperty('isMesh',true).material.uniforms
  expect(u.source.value.image.width).toBe(100)
  expect(u.pole.value.x).toBeGreaterThan(0)
  magnet.y=1
  host.width=200
  effect.update(.3)
  expect(u.source.value.image.width).toBe(200)
  expect(u.pole.value.y).toBeGreaterThan(0)
  renderer.render=()=>{throw Error('failed pass')}
  expect(()=>effect.update(.2)).toThrow(/failed pass/)
  expect(current).toBe(host)
  effect.dispose()
  expect(scene.children).toHaveLength(0)
})
