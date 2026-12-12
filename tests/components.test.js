import {describe,it,expect} from 'vitest'
import {fx,ABILITIES} from 'vfx-sdk'
import {Scene} from 'three'
import {seal,conduit,garden} from '../src/three-vfx/recipes.js'

describe('fx.compose',()=>{
  it('loads all 100 spell classes',async()=>{
    expect(ABILITIES).toHaveLength(100)
    for(const ability of ABILITIES)expect(await fx.spell(ability.id).descriptor.load()).toBeTypeOf('function')
  })
  it('validates references before rendering',()=>{
    expect(()=>fx.compose(fx.chain().follow('missing'))).toThrow(/Unknown/)
    expect(()=>fx.compose(fx.path({id:'a'}).follow('a'))).toThrow(/Circular/)
    expect(()=>fx.compose(fx.orb({id:'a'}),fx.orb({id:'a'}))).toThrow(/duplicate/)
    expect(()=>fx.compose(fx.chain().connect('x'))).toThrow(/two anchors/)
  })
  for(const demo of [seal,conduit,garden])it(demo.name+' samples and releases all meshes',async()=>{
    const ctx={scene:new Scene(),environment:{registerShadowCasterWithPatch(){}}}
    const {cast,links}=await demo().mount(ctx)
    cast.spawn()
    for(const dt of [.05,1.6,1.5,1.6]){
      cast.update(dt)
      links.update()
      cast.group.traverse(node=>{
        if(node.isInstancedMesh)expect(node.instanceMatrix.array.every(Number.isFinite)).toBe(true)
      })
    }
    links.dispose()
    cast.dispose()
    expect(ctx.scene.children).toHaveLength(0)
  })
  it('resolves forward references and nested arrays',()=>{
    expect(()=>fx.compose([fx.chain().orbit('core')],fx.orb({id:'core'}))).not.toThrow()
  })
})
