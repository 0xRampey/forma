# VFX SDK

**A composable VFX SDK for humans and AI agents.**

Beautiful effects out of the box. Expressive primitives when you want to go further. Raw shaders when you need complete control.

Think shadcn/ui for visual effects.

## Run locally

Use Node.js 22.12+ or Node 24 with npm. Tested locally with Node 26.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. The home page has three animated recipes and a copy button. The spell browser lives at `/vfx-lab.html?spell=glacier&remix=astral`. The Babylon composer lives at `/vfx-lab.html`.

## Compose for Three.js

In this repo, create a module and load it from an HTML page with a sized canvas. The package name resolves locally through package.json. For another Vite project, use `npm install /absolute/path/to/vfx-sdk`. This is a local package, not an npm release.

```js
import { fx, spellStage } from 'vfx-sdk'

const effect = fx.compose(
  fx.timeline({seconds: 6}),
  fx.orb({id: 'core', position: [0, 2, 0]}),
  fx.chain({id: 'seal', count: 26}).wrap('core').tighten(2),
  fx.crystal({delay: 2}).growFrom('seal'),
  fx.filaments({delay: 3}).follow('seal'),
)

const stage = spellStage(document.querySelector('canvas'))
await stage.set(effect)
let previous = performance.now()
function draw(now) {
  stage.tick(Math.min(.05, (now - previous) / 1000))
  stage.render()
  previous = now
  requestAnimationFrame(draw)
}
requestAnimationFrame(draw)
```

### How to direct an effect

Give each shared object an ID. References resolve independently of declaration order. Duplicate IDs, missing references and circular dependencies fail at composition time. Group reusable parts in arrays and pass them to `fx.compose`. Time is in seconds, angles in radians and distances in scene units.

| Component | What it does |
| --- | --- |
| `fx.orb` | Creates a shaded spherical anchor. Supply `motion(time, center)` to move it. |
| `fx.path` | Provides a curve without drawing it. Supply `sample(u, time, out)` returning a Vector3. |
| `fx.chain` | Instances alternating links. Wrap, orbit, spiral, follow a path or connect two anchors. |
| `fx.crystal` | Grows faceted instances along a curve using `.growFrom(id)`. |
| `fx.filaments` | Draws jittered strands along a curve or between anchors. |
| `fx.growth` | Grows a disk of crystals from the center outward. |
| `fx.surface` | Places a GLSL effect on a plane. Supply `paint` as the body of `vec4 paint(vec2 p, float t)`. |
| `fx.volume` | Samples noise inside a sphere for a translucent cloud. |
| `fx.shatter` | Releases a burst of fragments. Chain and crystal also accept `.shatter({at: 3})`. |

To extend the renderer, use `fx.object(factory).follow('cast.impact')`. Return a fresh Three.js Object3D or an object with `object`, `update({time,fade,cast})` and `dispose()`. The factory owns its resources. See [the shader canvas](src/three-vfx/surfaces.js), [the orbit factory](src/three-vfx/orbit.js) and [three complete recipes](src/three-vfx/recipes.js).

### Scope

- The Three.js stage supports one clock or one registry spell per composition and one active stage per document. The registry shares uniforms and settings. Use `stage.set(...)` to swap effects.
- A spell exposes `cast`, `cast.origin` and `cast.impact`. The 100 registry entries use lazy-loaded classes. The lab uses a procedural environment.
- The Cyclone profile and fire tornado use a dedicated Three.js stage in [lab.js](src/three-vfx/lab.js). Their tube recipes use that stage's create/render API. The [Babylon composer](VFX.md) has its own layer format. Recipes are backend-specific.
- Run `npm test` for unit checks and `npm run build` for a static site in dist. Serve dist at the origin root. The browser needs WebGL 2. Babylon volume fire requires WebGPU.

## Credits

The [Three.js VFX runtime](src/three-vfx/vendor/README.md) is adapted under its [MIT license](src/three-vfx/vendor/LICENSE). The chain reuses Soul Tether's geometry builder and Ghost Iron material. The crystal geometry comes from the same upstream project. Keep the notices with redistributed copies. This working repository has no project-wide license selected yet.

## Cinematic effects

Open [Cinema](cinema.html) to replay six original anime effects, scrub the timeline and copy a sequence. Each cue contains a start time, effect name, duration in seconds and optional settings. The clock maps playback seconds to scene seconds. Repeat a scene time to freeze the background while effects keep running.

```js
import { cinemaStage, sequence } from 'vfx-sdk'

const stage = cinemaStage(document.querySelector('canvas'))
const shot = sequence({
  duration: 3,
  clock: [[0,0], [1,1], [1.2,1], [3,2.8]],
  cues: [[1,'impactFrame',.08], [1.08,'lightning',.55], [1.1,'shockwave',.8]]
})
stage.sample(shot, 1.23, true)
```

Call sample with elapsed seconds on each animation frame. The third argument softens flashes and disables camera shake and chromatic separation. Pass a custom `background(ctx, sceneTime)` to `cinemaStage(canvas, {background})` to draw your own 1600 × 900 Canvas2D plate. This module uses Three.js for keyframe interpolation and the final WebGL grading pass. It runs independently of the 3D spell stage. See [the six recipes](src/cinema/recipes.js).
