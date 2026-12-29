import {it,expect} from 'vitest'
import {fx} from 'vfx-sdk/three'

it('allows the three finishes with the same text and magnet',()=>{
  const magnet={x:0,y:0,z:1}
  const word=fx.text('FORMA',{magnet})
  for(const finish of ['chrome','glass','onyx']){
    const styled=word.material(finish)
    expect(styled.options.magnet).toBe(magnet)
    expect(()=>fx.compose(styled)).not.toThrow()
  }
  expect(word.options.material).toBeUndefined()
  expect(()=>fx.compose(word.material('paper'))).toThrow(/material/)
  expect(()=>fx.compose(fx.text('  '))).toThrow(/characters/)
})

import {defineMaterial,chrome,glass,onyx} from 'vfx-sdk/three'
import {opal} from '../examples/opal/index.js'

it('accepts independent material instances without a registry',()=>{
  for(const factory of [chrome,glass,onyx,opal]){
    const m=factory()
    expect(m.name).toBe(factory.materialName)
    expect(()=>fx.compose(fx.text('WAVE').material(m))).not.toThrow()
    expect(()=>fx.compose(fx.orb().material(m))).toThrow(/fx.text/)
  }
  const custom=defineMaterial({name:'chrome',shader:'vec3 shade(Surface s){return vec3(param_rate);}',parameters:{rate:1}})
  expect(custom({rate:0}).parameters.rate).toBe(0)
  expect(custom().parameters.rate).toBe(1)
  expect(()=>custom({rate:Infinity})).toThrow(/finite/)
  expect(()=>custom({typo:1})).toThrow(/Unknown/)
  expect(()=>defineMaterial({name:'bad',shader:'void main(){}'})).toThrow(/shade/)
  expect(()=>defineMaterial({...custom(),parameters:{'x-y':1}})).toThrow(/parameter name/)
})
