import {describe,it,expect} from 'vitest'
import {fx,ABILITIES} from 'forma/stage'
import {Scene} from 'three'
import * as fixtures from './fixtures/stage-recipes.ts'
import * as recipes from '../src/three-vfx/recipes.ts'
import {studies} from '../src/catalog.ts'

describe('fx.compose',()=>{
  it('loads all 100 spell classes',{timeout:20000},async()=>{
    expect(ABILITIES).toHaveLength(100)
    for(const ability of ABILITIES)expect(await fx.spell(ability.id).descriptor.load()).toBeTypeOf('function')
  })
  it('validates references before rendering',()=>{
    expect(()=>fx.compose(fx.chain().follow('missing'))).toThrow(/Unknown/)
    expect(()=>fx.compose(fx.path({id:'a'}).follow('a'))).toThrow(/Circular/)
    expect(()=>fx.compose(fx.orb({id:'a'}),fx.orb({id:'a'}))).toThrow(/duplicate/)
    expect(()=>fx.compose(fx.chain().connect('x'))).toThrow(/two anchors/)
  })
  it('has a native recipe for each gallery entry',()=>{
    expect(Object.keys(recipes).sort()).toEqual(Object.keys(studies).sort())
  })
  for(const [name,demo] of Object.entries(recipes))it(name+' mounts directly in a Three.js scene',async()=>{
    const scene=new Scene()
    const effect=await demo().mount(scene)
    expect(scene.children).toContain(effect.object)
    for(const dt of [.05,1.6,1.5,1.6]){
      effect.update(dt)
      effect.object.traverse(node=>{
        if(node.isInstancedMesh)expect(node.instanceMatrix.array.every(Number.isFinite)).toBe(true)
      })
    }
    effect.dispose()
    expect(scene.children).toHaveLength(0)
  })
  for(const demo of Object.values(fixtures))it(demo.name+' samples and releases all meshes',async()=>{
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
  it('keeps ice timing and material overrides local to each layer',async()=>{
    const effect=fx.compose(
      fx.crystal({count:3,core:'#ff0000',duration:0}).material('glacial').shatter({at:1}),
      fx.crystal({count:3,core:'#0000ff',delay:2}).material('glacial')
    )
    const {cast,links}=await effect.mount({scene:new Scene(),environment:{}})
    cast.spawn()
    const meshes=[]
    cast.group.traverse(node=>{if(node.isInstancedMesh)meshes.push(node)})
    const [first,second]=meshes
    for(let i=0;i<90;i++){
      cast.update(1/60)
      links.update()
    }
    expect(first.material.uniforms.uColorCore.value.getHex()).toBe(0xff0000)
    expect(second.material.uniforms.uColorCore.value.getHex()).toBe(0x0000ff)
    expect(first.geometry.attributes.aGrow.getX(0)).toBe(1)
    expect(first.geometry.attributes.aShatter.getX(0)).toBeGreaterThan(0)
    expect(second.geometry.attributes.aGrow.getX(0)).toBe(0)
    links.dispose()
    cast.dispose()
  })
  it('resolves forward references and nested arrays',()=>{
    expect(()=>fx.compose([fx.chain().orbit('core')],fx.orb({id:'core'}))).not.toThrow()
  })
})

describe('procedural fields',()=>{
  it('branches without changing the original and validates inputs',()=>{
    const base=fx.noise().flow(0)
    const gold=base.cellular(3).emission(2)
    expect(base.spec.cellular).toBe(0)
    expect(gold.spec).toMatchObject({cellular:3,flow:0,emission:2})
    expect(()=>base.palette('missing')).toThrow()
    expect(()=>base.warp(NaN)).toThrow()
    expect(()=>fx.compose(fx.chain().material(base))).toThrow(/orb/)
  })
})

describe('planet fields',()=>{
  it('shares nodes and preserves the order of bands and turbulence',async()=>{
    const {compileField}=await import('../src/three-vfx/scalar.ts')
    const lat=fx.field.latitude(),cloud=fx.field.turbulence()
    const bent=lat.add(cloud.mul(.05)).bands(22)
    const mottled=lat.bands(22).add(cloud.mul(.05))
    expect(compileField(bent)).not.toBe(compileField(mottled))
    expect(compileField(bent.add(mottled)).match(/=cloud;/g)).toHaveLength(1)
    expect(()=>compileField(lat.mul(NaN))).toThrow()
    expect(()=>compileField({op:'custom',args:[]})).toThrow()
  })
})

describe('spark trajectory',()=>{
  it('matches numerical integration with and without air resistance',async()=>{
    const {travel}=await import('../src/three-vfx/discharge.ts')
    for(const drag of [0,.001,1.5,5]){
      let y=0,v=6
      const dt=.00001
      for(let i=0;i<80000;i++){
        y+=v*dt
        v-=dt*(9.81+drag*v)
      }
      const [a,b]=travel(.8,drag)
      expect(Math.abs(y-(6*a-9.81*b))).toBeLessThan(.0001)
    }
  })
})

describe('particle emitters',()=>{
  it('shares a motion recipe between point and sphere emitters',async()=>{
    const sparks=fx.particles({count:24}).velocity(4).gravity(0).drag(.4).cooling(3000)
    const recipe=fx.compose(sparks,sparks.emitFrom('ball'),fx.orb({id:'ball',radius:2}))
    const {cast,links}=await recipe.mount({scene:new Scene(),environment:{}})
    cast.spawn()
    cast.update(.5)
    links.update()
    const shapes=[]
    cast.group.traverse(m=>{
      if(!m.isInstancedMesh)return
      const u=m.material.uniforms
      shapes.push(u.shape.value)
      expect(u.speed.value).toBe(4)
      expect(u.gravity.value).toBe(0)
      if(u.shape.value===1)expect(u.radius.value).toBe(2)
    })
    expect(shapes).toEqual([0,1])
    links.dispose()
    cast.dispose()
    expect(()=>fx.compose(sparks.drag(-1))).toThrow()
    expect(()=>fx.compose(sparks.emitFrom('missing'))).toThrow()
  })
})

describe('standalone Three.js',()=>{
  it('mounts separate clocks without replacing the host scene',async()=>{
    const {fx}=await import('forma')
    const scene=new Scene()
    const recipe=fx.compose(fx.orb({id:'sun',motion:(t,p)=>p.set(t,0,0)}),fx.trail().follow('sun'))
    const a=await recipe.mount(scene),b=await recipe.mount(scene)
    a.update(2)
    b.update(1)
    expect(a.object.children[0].children[0].position.x).toBe(2)
    expect(b.object.children[0].children[0].position.x).toBe(1)
    a.dispose()
    a.dispose()
    expect(scene.children).toEqual([b.object])
    b.dispose()
    expect(scene.children).toHaveLength(0)
  })
})

describe('composing math with shaders',()=>{
  it('emits a shared chain once and in order',async()=>{
    const {compileField}=await import('../src/three-vfx/scalar.ts')
    const v=fx.field.x().pipe(fx.shader('value=sin(value);'),fx.shader('value*=value;'))
    const glsl=compileField(v.add(v))
    expect(glsl.match(/sin\(value\)/g)).toHaveLength(1)
    expect(glsl.indexOf('sin(value)')).toBeLessThan(glsl.indexOf('value*=value'))
    expect(()=>fx.shader('')).toThrow()
  })
  it('replays the tracer cloud deterministically and captures it',async()=>{
    const {fx}=await import('forma')
    const scene=new Scene()
    const sim=await fx.compose(fx.timeline({seconds:14}),
      fx.gravity({id:'g',radius:1.38,mu:12}),
      fx.tracers({count:16000,radius:1.05,position:[5,.76,0],velocity:[-.32,.55,-1.44],drag:.68}).attractedTo('g')
    ).mount(scene)
    const positions=sim.object.children[1].children[0].geometry.attributes.position.array
    sim.update(5)
    const first=positions.slice()
    expect(first.some(x=>x!==0)).toBe(true)
    sim.update(8)
    expect(positions.every(x=>x===0)).toBe(true)
    sim.update(6)
    expect(positions.every((x,i)=>x===first[i])).toBe(true)
    sim.dispose()
  })
})

describe('tracer presentation',()=>{
  it('interpolates fractional samples and preserves deterministic rewind',async()=>{
    const {tracers}=await import('../src/three-vfx/gravity.ts')
    const {Vector3}=await import('three')
    const cloud=tracers({count:4},{center:new Vector3(),radius:1,options:{mu:12}})
    function frame(t){
      cloud.update(t)
      return cloud.mesh.geometry.attributes.position.array.slice()
    }
    const a=frame(1/90),mid=frame(1/60),b=frame(2/90)
    expect(mid).not.toEqual(a)
    mid.forEach((v,i)=>expect(v).toBeCloseTo((a[i]+b[i])/2,5))
    frame(6)
    expect(frame(1/60)).toEqual(mid)
    expect(frame(2/90)).toEqual(b)
    cloud.mesh.geometry.dispose()
    cloud.mesh.material.dispose()
  })
  it('rejects unsafe widths and negative exposures',()=>{
    for(const opts of [{width:0},{exposure:-1},{spin:NaN}]){
      expect(()=>fx.compose(fx.gravity({id:'g'}),fx.tracers(opts).attractedTo('g'))).toThrow(/Invalid/)
    }
  })
})
