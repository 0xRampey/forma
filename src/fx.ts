import { shapeControls, type Controls, type ShapeParams } from './vfx-shapes';
import type { Scene } from '@babylonjs/core';
import { VfxStack, layer, readStack, type Kind, type Layer } from './vfx-stack';
import type { Electric } from './vfx-discharge';
import type { FireTuning } from './fire-volume';

type Options = Partial<Omit<Layer, 'kind' | 'id' | 'emitFrom' | 'follow' | 'electric' | 'fire' | 'params'>>;
type Playback = { rate?: number; loopSeconds?: number };
type MountOptions = Playback & { autoPlay?: boolean; onError?: (message: string) => void };

const make = (kind: Kind) => (options: Options = {}) => layer(kind, options);
type Link<K> = K extends 'ribbon' ? {id?:string} : K extends 'halo' ? {follow?:string} :
  K extends 'sparks' ? {emitFrom?:string} : {};
function configurable<K extends keyof Controls>(kind:K){
  return (options?:Options & Link<K> & Partial<Record<keyof Controls[K],number>>)=>{
    const common={...options};
    const params:ShapeParams={};
    for(const key of Object.keys(shapeControls[kind]) as (keyof ShapeParams)[]){
      const values=common as ShapeParams;
      if(values[key]!==undefined)params[key]=values[key];
      delete values[key];
    }
    return layer(kind,{...common,params});
  };
}
const factories = {
  corona:configurable('corona'),disk:configurable('disk'),
  beam:configurable('beam'),ribbon:configurable('ribbon'),surface:configurable('surface'),hoop:configurable('hoop'),
  lightning({ bolts, forks, reach, thickness, ...options }: Options & Partial<Electric> = {}) {
    const base = layer('discharge', options);
    const defaults = base.electric!;
    base.electric = { bolts: bolts ?? defaults.bolts, forks: forks ?? defaults.forks,
      reach: reach ?? defaults.reach, thickness: thickness ?? defaults.thickness };
    return base;
  },
  volume({ turbulence, temperature, buoyancy, density, ...options }: Options & Partial<FireTuning> = {}) {
    const base = layer('volume', options);
    const defaults = base.fire!;
    base.fire = { turbulence: turbulence ?? defaults.turbulence, temperature: temperature ?? defaults.temperature,
      buoyancy: buoyancy ?? defaults.buoyancy, density: density ?? defaults.density };
    return base;
  },
  fire: make('anime'), thorn: make('thorn'), surge: make('surge'), frost: make('frost'),
  core: make('core'), halo: configurable('halo'), orbit: make('orbit'), sparks: configurable('sparks'),
  arc: make('arc'), shockwave: make('pulse'), burst: make('burst'), ring: make('ring'),
  shards: make('shards'), lance: make('lance'),
};

const names = new Map(Object.entries(factories).map(([name, create]) => [create().kind, name]));
function flat({kind, electric, fire, params, ...common}: Layer) {
  return { ...common, ...electric, ...fire, ...params };
}
function line(item: Layer) {
  const defaults = flat(layer(item.kind));
  const props = Object.entries(flat(item))
    .filter(([key, value]) => value !== defaults[key as keyof typeof defaults])
    .map(([key, value]) => key + ': ' + JSON.stringify(value));
  const args = props.join(', ').length > 44 ? '{\n    ' + props.join(',\n    ') + ',\n  }'
    : props.length ? '{ ' + props.join(', ') + ' }' : '';
  const name=item.follow?'light':item.emitFrom?'particles':names.get(item.kind);
  return '  fx.' + name + '(' + args + '),';
}
function playback({ rate = 1, loopSeconds = 10 }: Playback) {
  if (!Number.isFinite(rate) || rate < 0 || !Number.isFinite(loopSeconds) || loopSeconds <= 0)
    throw Error('Invalid playback settings');
  return { rate, loopSeconds };
}

export class Composition {
  private readonly layers: Layer[];
  constructor(input: unknown) { this.layers = readStack(input); }
  toJSON() { return readStack(this.layers); }
  toCode(options: Playback = {}) {
    const { rate, loopSeconds } = playback(options);
    const args = [rate !== 1 && 'rate: ' + rate, loopSeconds !== 10 && 'loopSeconds: ' + loopSeconds].filter(Boolean);
    return [
      "import type { Scene } from '@babylonjs/core';",
      "import { fx } from './fx';", '',
      ...(this.layers.some(l => l.kind === 'volume') ? ['// Volume fire requires a WebGPU scene.'] : []),
      'export const recipe = fx.compose(', ...this.layers.map(line), ');', '',
      'export function createEffect(scene: Scene) {',
      '  return recipe.mount(scene' + (args.length ? ', { ' + args.join(', ') + ' }' : '') + ');',
      '}', '',
    ].join('\n');
  }
  mount(scene: Scene, options: MountOptions = {}) {
    const { rate, loopSeconds } = playback(options);
    function checked(recipe: Composition) {
      if (!scene.getEngine().isWebGPU && recipe.layers.some(l => l.kind === 'volume'))
        throw Error('Volume fire requires WebGPU');
      return recipe.layers;
    }
    let active = checked(this);
    const stack = new VfxStack(scene, options.onError);
    let time = 0, playing = options.autoPlay ?? true, disposed = false;
    function sample(seconds: number) {
      if (disposed) throw Error('Effect has been disposed');
      time = seconds;
      stack.sample(active, time);
    }
    const observer = scene.onBeforeRenderObservable.add(() => {
      if (playing) sample((time + Math.min(.08, scene.getEngine().getDeltaTime() / 1000) * rate) % loopSeconds);
    });
    const cleanup = scene.onDisposeObservable.add(dispose);
    function dispose() {
      if (disposed) return;
      disposed = true;
      observer.remove();
      cleanup.remove();
      stack.dispose();
    }
    return {
      root: stack.root, sample, dispose,
      play() { playing = true; },
      pause() { playing = false; },
      reset() { stack.reset(); time = 0; },
      // Keep live simulation resources while editing a layer in place.
      setRecipe(next: Composition) { active = checked(next); },
    };
  }
}

export const fx = {
  // Bind a provider locally so installing it never changes existing recipes.
  use<P extends object, Part, Result>(provider: P & { compile: (parts: Part[]) => Result }) {
    return {
      ...provider,
      compose(...parts: Part[]) { return provider.compile(parts); },
    };
  },
  ...factories,
  light:factories.halo, orb:factories.core, bolt:factories.lightning, particles:factories.sparks, flare:factories.halo,
  async preview(recipe: Composition, options?: import('./fx-preview').PreviewOptions) {
    return (await import('./fx-preview')).preview(recipe, options);
  },
  compose(...parts: (Layer | Composition)[]) {
    return new Composition(parts.flatMap(part => part instanceof Composition ? part.toJSON() : [part]));
  },
  fromJSON(input: unknown) { return new Composition(input); },
};
