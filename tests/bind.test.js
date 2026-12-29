import {it,expect,vi} from 'vitest'
import {Scene} from 'three'
import {fx} from 'vfx-sdk/three'
it('samples once before applying nested bindings per mount and frame',async()=>{
  const source=vi.fn((t,dt)=>t+dt)
  const a=vi.fn(),b=vi.fn()
  const plan=fx.compose(fx.bind(source,a),fx.compose(fx.bind(source,b)))
  const instance=await plan.mount(new Scene())
  instance.update(.25)
  expect(source).toHaveBeenCalledTimes(2)
  expect(a).toHaveBeenLastCalledWith(.5)
  expect(b).toHaveBeenLastCalledWith(.5)
  instance.dispose()
  instance.update(1)
  expect(source).toHaveBeenCalledTimes(2)
  const second=await plan.mount(new Scene())
  expect(b).toHaveBeenLastCalledWith(0)
  second.dispose()
})
