# VFX SDK

Beautiful, composable visual effects for the web. Preview them, customize them, copy the code.

Run `npm install` then `npm run dev` in the standalone source project. Run `npm run build` to produce a static site in dist. Serve the site over HTTPS or localhost. Volume fire requires WebGPU. All other layers work with WebGL 2.

In the lab, choose a starter or Empty stack. Select a tile to add a layer. Edit it on the right. Copy code exports an editable TypeScript recipe. The </> button includes a source download for use in a separate Babylon project. Export JSON saves the stack for reimport.

## Compose in TypeScript

Use an existing Babylon scene with a camera and a running render loop.

```ts
import { fx } from './src/fx';

const gate = fx.compose(
  fx.surface({ warp: .4, density: 4, size: .8 }),
  fx.hoop({ width: .04, tilt: 22, spin: 35 }),
);
const recipe = fx.compose(gate, fx.particles({ count: 80 }));
const effect = recipe.mount(scene);
effect.root.position.set(0, 1, 0);
// Call effect.dispose() to remove it.
```

| Building block | Factory | Controls |
| --- | --- | --- |
| Energy core | orb / core | Color and scale |
| Ribbon | ribbon | Length, width, bend |
| Forked arcs | bolt / lightning | Bolts, forks, reach, thickness |
| Sparks | particles / sparks | Count from 1 to 512 |
| Ring | hoop | Width. The older ring() creates a fire ring |
| Beam | beam | Length and width |
| Ice shards | shards | Color and scale |
| Surface | surface | Warp and density |
| Halo | flare / halo | Color and scale |
| Volume fire | volume | Temperature, density, turbulence, buoyancy |

Use x, height and z for placement in scene units. Rotation (rotation) and tilt are degrees around Z and X. Spin is degrees per effect second. All layers accept size, strength, speed and enabled. Camera-facing sprites keep facing the camera. The volume simulates gas over time and cannot seek. Use up to 16 layers per recipe. The copy button emits the canonical factory names even if an alias was used.

The SDK requires @babylonjs/core 9.32.0. The source project includes the WebGPU shader compilers in public/vendor. Babylon licensing and notices are in public. The preview API is optional and loads on demand.

## Black hole

Open `?eclipse` or choose Black hole. The composition in src/vfx-presets.ts uses a depth-writing sphere surrounded by a camera-facing corona and two separate planes of orbiting material. Each layer can be mounted on its own.

- `fx.corona({spread:1.2, turbulence:1.06})` controls the reach and irregularity of the glow. The dark center occludes objects behind it.
- `fx.disk({tilt:92, rotation:17, sweep:7, dust:1.2})` controls the inclination, screen angle, winding and dust brightness. Set dust to zero to hide the particles. Negative sweep reverses the spiral winding.

At speed 1 the animation repeats every ten seconds. Both layers work in WebGL 2 and WebGPU without external textures.
