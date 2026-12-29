import {it,expect} from 'vitest'
import {Scene, Group} from 'three'
import {fx} from 'forma'
import {controls,defaults,restoreControls,studyRecipe,type Widget} from '../src/widgets'
import {recipeText} from '../src/widget-code'
import {arcRecipe} from '../src/arc-recipe'
import {blackHole} from '../src/vfx-presets'
import {fx as babylon} from '../src/fx'

it('shares only finite values inside the slider range and rounds them to the UI step',()=>{
  const settings=defaults()
  restoreControls('sun',settings,new URLSearchParams('wind=.743&spin=NaN&height=-5&turbulence=&__proto__=x'))
  expect(settings.sun).toEqual({...defaults().sun,wind:.75})
  for(const id of Object.keys(controls) as Widget[]){
    const values=Object.entries(controls[id]).map(([k,v])=>[k,String(v.max)])
    restoreControls(id,settings,new URLSearchParams(values))
    for(const [key,max] of values)expect(settings[id][key]).toBe(Number(max))
  }
})

it('updates the photosphere, both loops and wind together at the same paused instant',async()=>{
  const settings=defaults(),scene=new Scene()
  const live=await studyRecipe(fx,'sun',settings,{x:0,y:0,z:0}).mount(scene)
  live.update(1.5)
  const [surface,first,second,wind]=live.object.children.map(n=>n.children[0])
  expect(wind.visible).toBe(false)
  Object.assign(settings.sun,{turbulence:1.5,wind:.8,height:.66,spin:-.1})
  live.update(0)
  expect(wind.visible).toBe(true)
  const uniforms=layer=>layer.children[0].material.uniforms
  expect(uniforms(wind).surfaceWarp.value).toBe(uniforms(surface).turbulence.value)
  expect(uniforms(wind).surfaceSpin.value).toBe(-.1)
  expect(uniforms(wind).speed.value).toBeCloseTo(.8*(.45+.8*1.5))
  expect(uniforms(wind).clock.value).toBe(1.5)
  expect(uniforms(first).height.value).toBe(.66)
  for(const loop of [first,second])expect(uniforms(loop).spread.value).toBeCloseTo(.22)
  live.dispose()
  expect(scene.children).toHaveLength(0)
})

it('validates custom particle trail parameters',()=>{
  for(const options of [{curl:Infinity},{width:0},{opacity:1.1}]){
    expect(()=>fx.compose(fx.particles(options))).toThrow(RangeError)
  }
})

// Execute only this project's generated snippets with a recording mount.
const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor
const snapshot=plan=>JSON.parse(JSON.stringify(plan.layers))
for(const id of ['sun','metal','jupiter','black-hole','tidal','disruption','arc-forge'] as const){
  it('copies the live '+id+' parameters as executable JavaScript',async()=>{
    const settings=defaults()
    for(const [key,spec] of Object.entries(controls[id]))settings[id][key]=spec.min
    settings.sun.wind=.75
    const arc=id==='arc-forge'?arcRecipe(fx,{gravity:true,drag:true,cooling:true},settings[id]):undefined
    const code=arc?.code??recipeText(id,settings)
    const adapter=id==='black-hole'?babylon:fx
    const object=new Group()
    const record={...adapter,compose:(...parts)=>({mount:()=>{
      const plan=adapter.compose(...parts)
      return id==='tidal'||id==='disruption'?{layers:plan.layers,object}:plan
    }})}
    const run=new AsyncFunction('fx','scene','rig',code.replace(/^import .*$/m,'').split('// In your Three.js')[0]+'\nreturn '+(arc?'arc':id==='black-hole'?'hole':'effect'))
    const copied=await run(record,{}, {})
    if(id==='tidal')expect(object.rotation.toArray()).toEqual([.54,0,-.205,'ZXY'])
    if(id==='black-hole')expect(copied.toJSON()).toEqual(blackHole(settings[id]).toJSON())
    else if(id==='arc-forge'){
      const scene=new Scene()
      const live=await arc!.mount(scene)
      const replay=await copied.mount(scene)
      live.update(.75)
      replay.update(.75)
      const uniforms=instance=>instance.object.children[1].children[0].children[0].material.uniforms
      expect(uniforms(live)).toEqual(uniforms(replay))
      live.dispose()
      replay.dispose()
    }else{
      expect(snapshot(copied)).toEqual(snapshot(studyRecipe(fx,id,settings,{x:.55,y:0,z:.24})))
    }
  })
}
