import {it,expect} from 'vitest'
import {Scene,Group} from 'three'
import {fx} from 'vfx-sdk/three'

it('attaches fire and sparks to a moving anchor and releases its mask once',async()=>{
  const parent=new Group()
  const effect=await fx.compose(
    fx.particles({count:8}).emitFrom('flame'),
    fx.fire({id:'flame',motion:(t,p)=>p.set(t,1,0)})
  ).mount(parent)
  let disposed=0
  const mesh=effect.object.children[0].children[0]
  mesh.material.uniforms.fireTex.value.addEventListener('dispose',()=>disposed++)
  effect.update(.5)
  expect(mesh.position.x).toBe(.5)
  expect(effect.object.children[1].children[0].position.x).toBe(.5)
  effect.dispose()
  effect.dispose()
  expect(disposed).toBe(1)
  expect(parent.children).toHaveLength(0)
})

it('validates controls and supports still anime flames',async()=>{
  for(const opts of [{style:'unknown'},{radius:0},{speed:-1},{wind:2},{style:'anime',wind:.3}]){
    expect(()=>fx.compose(fx.fire(opts))).toThrow()
  }
  const effect=await fx.compose(fx.fire({style:'anime',speed:0})).mount(new Scene())
  effect.update(2)
  expect(effect.object.children[0].children[0].material.uniforms.clock.value).toBe(0)
  effect.dispose()
})
