import { describe, expect, it } from 'vitest';
import { NullEngine, Scene } from '@babylonjs/core';
import ts from 'typescript';
import { fx } from './fx';
import { primitives } from './vfx-stack';

describe('fx.compose', () => {
  it('round trips the generated module with every primitive', () => {
    const existing = fx.compose(
      fx.lightning({ bolts: 14, forks: 0, thickness: 1.45, reach: .62 }),
      fx.volume({ turbulence: 0, buoyancy: .82, density: .4, temperature: 2.1 }),
      fx.compose(fx.fire({ speed: 0 }), fx.shards({ height: -1, enabled: false })),
      fx.surge(), fx.thorn(), fx.arc(), fx.shockwave(), fx.frost(), fx.burst(),
      fx.ring(), fx.lance(), fx.orbit(), fx.sparks(), fx.halo(), fx.core(),
    );
    const shapes=fx.compose(fx.corona({spread:1.22}),fx.disk({sweep:-8}),fx.beam({length:3}),fx.hoop({width:.13}),fx.ribbon({bend:1}),fx.surface({warp:.53}));
    expect([...existing.toJSON(),...shapes.toJSON()].map(l => l.kind).sort()).toEqual(Object.keys(primitives).sort());
    for(const recipe of [shapes,existing]){
      const js = ts.transpileModule(recipe.toCode(), {compilerOptions: {
        module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
      }}).outputText;
      // Only execute the fixed test fixture above, never an imported preset.
      const mod = new Function('require', 'exports', js + '\nreturn exports;')(() => ({fx}), {});
      expect(mod.recipe.toJSON()).toEqual(recipe.toJSON());
    }
  });

  it('accepts old recipes, validates geometry and round trips nested compositions',()=>{
    const legacy={kind:'sparks',color:'#ffffff',size:1,speed:1,height:0,strength:1,enabled:true};
    expect(fx.fromJSON([legacy]).toJSON()[0].params?.count).toBe(116);
    expect(()=>fx.particles({count:513})).toThrow();
    expect(()=>fx.fromJSON([{...legacy,x:Infinity}])).toThrow();
    const part=fx.compose(fx.orb(),fx.bolt(),fx.particles({count:34}));
    const r=fx.compose(part,fx.flare({x:1,z:-1,spin:40}),fx.beam({width:.3,rotation:45}));
    expect(fx.fromJSON(JSON.parse(JSON.stringify(r))).toCode()).toBe(r.toCode());
    expect(r.toCode()).toContain('count: 34');
  });

  it('validates input and isolates editable copies', () => {
    const r = fx.compose(fx.lightning());
    r.toJSON()[0].electric!.bolts = 12;
    expect(r.toCode()).toContain('fx.lightning()');
    expect(() => fx.compose(fx.lightning({ forks: 3.5 }))).toThrow();
    expect(() => fx.fromJSON([{...fx.fire(), kind:'constructor'}])).toThrow();
    expect(() => fx.compose(...Array(17).fill(fx.core()))).toThrow();
  });

  it('mounts, updates and disposes independent instances', () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const r = fx.compose(fx.halo());
    const a = r.mount(scene);
    const b = r.mount(scene, { autoPlay: false });
    scene.onBeforeRenderObservable.notifyObservers(scene);
    expect(a.root.getChildMeshes()).toHaveLength(1);
    expect(b.root.getChildMeshes()).toHaveLength(0);
    b.sample(1);
    expect(b.root.getChildMeshes()).toHaveLength(1);
    a.setRecipe(fx.compose());
    a.sample(0);
    expect(a.root.getChildMeshes()).toHaveLength(0);
    expect(() => fx.compose(fx.volume()).mount(scene)).toThrow(/WebGPU/);
    a.dispose();
    a.dispose();
    scene.dispose();
    expect(() => b.sample(1)).toThrow(/disposed/);
    engine.dispose();
  });
});

it('reconstructs the stroke, linked light and particles after seeking',()=>{
  const scene=new Scene(new NullEngine());
  const engine=scene.getEngine();
  const recipe=fx.compose(fx.ribbon({id:'blade',arc:140}),fx.particles({emitFrom:'blade'}),fx.light({follow:'blade'}));
  expect(fx.fromJSON(JSON.parse(JSON.stringify(recipe))).toCode()).toBe(recipe.toCode());
  expect(()=>fx.compose(fx.light({follow:'missing'}))).toThrow();
  const effect=recipe.mount(scene,{autoPlay:false});
  effect.sample(.42);
  const first=scene.lights[0].getAbsolutePosition().clone();
  const sparks=scene.meshes.find(m=>m.name==='Stroke sparks')!;
  const positions=Array.from(sparks.getVerticesData('position')!);
  expect(positions.some(Boolean)).toBe(true);
  effect.sample(.86);
  expect(scene.lights[0].getAbsolutePosition().equals(first)).toBe(false);
  effect.sample(.42);
  expect(scene.lights[0].getAbsolutePosition().equals(first)).toBe(true);
  expect(Array.from(sparks.getVerticesData('position')!)).toEqual(positions);
  effect.dispose();
  expect(scene.lights.length).toBe(0);
  scene.dispose();engine.dispose();
});
