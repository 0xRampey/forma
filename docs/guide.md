# Forma guide

## Why Forma?

Think shadcn/ui for creative graphics. Start with a working recipe, copy the code and change any layer.

- **Beautiful by default.** Start with a turbulent star, a refractive lens or liquid metal.
- **Composable.** Share a mathematical field across geometry, color and motion.
- **Interactive.** Bind effects to a pointer, scroll position or application state with `fx.bind()`.
- **Extensible.** Wrap your own Three.js objects and shaders in [custom components](package.md#custom-components) with `fx.define()`.
- **Agent-friendly.** Give a coding agent the [integration guide](agents.md), [typed API](../declarations/three.d.ts) and a recipe to remix.
- **Three.js native.** Keep your scene, camera, renderer and animation loop.

## Try the studio

Use Node.js 22.12+ or 24 and npm. Run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open `/materials.html` on the Vite server to compare three finishes and three motions on one sculpture. Pause to hold the pose while changing the shared input. The [component gallery](../examples/components.html) contains the original recipes.

The homepage features Sun, Liquid Metal, Black Hole, Jupiter and Arc Forge. Adjust a slider and copy the URL to share your settings. **Reset** restores the selected scene. **View code** shows its current recipe.

Sun, Jupiter, Liquid Metal and Arc Forge use the Three.js SDK. Black Hole uses the repository's Babylon.js adapter, which is separate from the Three.js tarball.

[Try the Sun with solar wind](https://0xrampey.github.io/forma/?view=sun&wind=0.75). A particle layer attached to a star with `.emitFrom('sun')` samples the same procedural heat field as the surface at the time of emission. Hotter regions launch brighter, faster particles. Surface turbulence also drives the spread of both plasma loops. This is a visual model. Width scales the default trail width, opacity ranges from 0 to 1, and curl adds an angle of `curl * age²` radians around the emitter's Y axis.

The SDK and showcase use TypeScript. Vite transforms source modules during development. The production build checks types and ships JavaScript to the browser. The offline HTML exports include compiled JavaScript and GLSL.

Visit `/forma.html?view=arc-forge` on that server, or select **Arc Forge** on the homepage. Compare the bare electrodes with the arc mounted in the same Three.js group. Pause and toggle gravity, drag and cooling to isolate each change at the same instant. **Download HTML** saves the scene and current recipe for offline use.

## A Universe Written in Mathematics

Open [the interactive tour](https://0xrampey.github.io/forma/universe.html) or `/universe.html` in development. Drag on the star, pull back to the planetary system and change stellar mass. Use **Inside the model** to see how the scene works and copy its JavaScript module with the current controls. The module exposes `input` and `plan`. The host supplies a Three.js scene, camera, renderer and animation loop. See [the player](../src/universe/player.ts) for camera framing, pointer bindings and color management.

- Set `fx.planet({lightPosition: [0, 0, 0]})` to light a moving planet and its rings from a point in the same coordinate system. Omitting the option retains studio lighting.
- Give `fx.plasma()` getters for `longitude`, `latitude`, `height` and `opacity` to move and fade an arch without rebuilding its geometry. Angles are radians.
- Gravity uses fixed steps and softened central attraction. The Sun, metal and electrical channel are procedural approximations. Flow uses the two-dimensional fluid solver. Copying a recipe captures the controls. Running positions, prior strokes and accumulated fluid state stay in the player.

Read the [orbit timing comparison](../tools/orbit-benchmark/README.md) for a local CPU and GPU experiment.

## See what's possible

<img src="../public/forma/ferro.jpg" alt="Chrome ferrofluid" width="32%"> <img src="../public/forma/prism.jpg" alt="Refractive typography" width="32%"> <img src="../public/forma/fusion.jpg" alt="Magnetic solar glass" width="32%">

Open these paths on the running development server.

| Showcase | What to try | Path |
| --- | --- | --- |
| Sun | Orbit the plasma loops as they rise from the surface | `/components.html?recipe=solar` |
| Tidal Capture | Change the separation to start and stop plasma transfer | `/forma.html?view=tidal` |
| Jupiter | Follow the Great Red Spot through turbulent cloud bands | `/components.html?recipe=jupiter` |
| Ferrofluid | Pull liquid metal toward the pointer | `/ferro.html` |
| Prism | Refract text through a moving lens | `/prism.html` |
| Living Silk | Look through the folds of a continuous ribbon | `/components.html?recipe=silk` |
| Mandelbrot Universe | Zoom into a fractal boundary | `/mandelbrot.html` |
| Solar glass | Route one composition through another | `/fusion.html` |

## Install the local SDK

After `npm ci`, run `npm run release:local` with Chrome installed to test the SDK and generate `release/forma-0.1.0.zip`. Unzip the kit. Open `Start.html` offline or copy the tarball into a separate application and install it.

```sh
npm install three@0.186.1 ./forma-0.1.0.tgz
```

```js
import {fx, chrome} from 'forma'

const effect = await fx.compose(
  fx.text('HELLO').material(chrome())
).mount(scene)

// Inside the host animation loop
effect.update(deltaSeconds)

// On teardown, call effect.dispose()
```

See the [complete browser setup](package.md), [material authoring example](#author-a-typography-material) and [extension guide](#publishable-compositions-fields-and-geometry). The SDK includes TypeScript declarations for the root and all five subpaths. The host supplies a compatible Three.js scene, renderer and camera.

## Verify a release candidate

```sh
npm test
npm run build
npm run check:package
npm run check:browser
```

The package check builds and installs a tarball in a temporary directory, compiles a strict TypeScript consumer and exercises the scene lifecycle. The browser check uses installed Chrome and the production build. It serves the preview locally and tests all eight HTML exports offline.

**Release status** — Forma is available as an MIT-licensed local package. See [release notes](release.md) for attribution and outstanding checks.

## Quality principles

**Every new primitive should earn its place through a spectacular composition.**
Before adding one to the public SDK, we ask four questions.

- **Beauty** — Does it look compelling on its own with the default settings?
- **Motion** — Does it move smoothly and convincingly as the camera angle and frame rate change?
- **Composability** — Can the same primitive serve two unrelated effects, like sparks from an electrical arc and molten rock from a volcano?
- **Expressiveness** — Can a developer or an agent direct the effect with a few lines of readable code and minimal tuning?

## Additional experiments

The [gallery](https://0xrampey.github.io/forma/#gallery) features original procedural studies. Each recipe uses the public `forma` API. Look for a model that explains the motion, such as gravity and drag in Gold rain, turbulent cloud bands on Jupiter or a trefoil curve in Living Silk. The visuals are artistic models. Earth also uses a geographic data map.

The spell browser, Babylon composer, Cinema, Fire, Elements and Deep bloom are development experiments. Run `npm run dev` to access their local example pages. The public site omits these demos.

## Add effects to an existing Three.js scene

Run `npm run build:three` followed by `node tools/check-three.mjs` (requires Chrome).
Install the resulting folder with `npm install /absolute/path/to/forma/dist-three`
in a project with Three.js 0.186.1. Use the `forma` entry point for these examples.
The showcase Copy code button targets this build. Use the copied effect like this.

```js
import {fx} from 'forma'

const effect = fx.compose(
  fx.star({id:'sun',radius:1}),
  fx.plasma({latitude:.5}).follow('sun')
)
const instance = await effect.mount(scene) // or any Three.js Group
// Inside the host animation loop, before renderer.render(scene, camera)
instance.update(deltaSeconds)
// On removal, call instance.dispose()
```

The host owns the renderer, lights, camera and post-processing. Standard materials
need lighting. Bloom and stage grading are optional and affect the result.
Each instance has its own clock. Supplying a timeline loops it after the specified
duration. Without one, time advances continuously. Use a pure motion function with
`fx.trail({duration:3}).follow('id')` as in the Orrery recipe. The trail samples
earlier times including negative inputs. The SDK build omits the 100-spell browser,
the Babylon composer and the showcase. Earth data loads on demand.

## Compose for the local experimental stage

The following stage examples use the workspace import `forma/stage`. Run them inside this repository on an HTML page with a sized canvas. The distributed `forma` library excludes the experimental stage.

```js
import { fx, spellStage } from 'forma/stage'

const effect = fx.compose(
  fx.gravity({id: 'well', position: [1.82, 3, 0], mu: 20, radius: .74}),
  fx.star({id: 'sun', position: [-2.18, 3, 0], radius: 1.17}).pulledBy('well'),
  fx.horizon().follow('well'),
  fx.disk().follow('well'),
  fx.stream({spin: .7}).connect('sun', 'well')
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
| `fx.crystal` | Grows faceted instances along a curve using `.growFrom(id)`. Add `.material('glacial')` for a moving freeze front and cellular fracture. |
| `fx.frostField` | Spreads a frost pattern over a horizontal plane. Set radius, duration, opacity and seed. |
| `fx.frostVeil` | Wraps mist around an open cylinder. Set radius, height, speed (radians per second), duration and opacity. |
| `fx.filaments` | Draws jittered strands along a curve or between anchors. |
| `fx.growth` | Grows a disk of crystals from the center outward. |
| `fx.surface` | Places a GLSL effect on a plane. Supply `paint` as the body of `vec4 paint(vec2 p, float t)`. |
| `fx.volume` | Samples noise inside a sphere for a translucent cloud. |
| `fx.shatter` | Releases a burst of fragments. Chain and crystal also accept `.shatter({at: 3})`. |

To extend the renderer, use `fx.object(factory).follow('cast.impact')`. Return a fresh Three.js Object3D or an object with `object`, `update({time,fade,cast})` and `dispose()`. The factory owns its resources. See [the shader canvas](../src/three-vfx/surfaces.ts), [the orbit factory](../src/three-vfx/orbit.ts) and [the component recipes](../src/three-vfx/recipes.ts).

### Scope

- The Three.js stage supports one clock or one registry spell per composition and one active stage per document. The registry shares uniforms and settings. Use `stage.set(...)` to swap effects.
- A spell exposes `cast`, `cast.origin` and `cast.impact`. The 100 registry entries use lazy-loaded classes. The lab uses a procedural environment.
- The Cyclone profile and fire tornado use a dedicated Three.js stage in [lab.ts](../src/three-vfx/lab.ts). Their tube recipes use that stage's create/render API. The [Babylon composer](../VFX.md) has its own layer format. Recipes are backend-specific.
- Run `npm test` for unit checks and `npm run build` for a static site in dist. Serve dist at the origin root. The browser needs WebGL 2. Babylon volume fire requires WebGPU.

## Credits

The [Three.js VFX runtime](../src/three-vfx/vendor/README.md) is adapted under its [MIT license](../src/three-vfx/vendor/LICENSE). The chain reuses Soul Tether's geometry builder and Ghost Iron material. The crystal geometry and Glacial Crown materials come from the same upstream project. [Winter’s eye and Glacial crown](../src/three-vfx/recipes.ts) show how to reuse them along different paths. For glacial crystals, `duration` staggers the starts, `rise` controls each freeze, and `.shatter({at})` uses seconds since the layer’s delay elapsed. Adjust `facets`, `taper`, `bend`, `width` and vertical `lift` for shape and orientation, or `color`, `core` and `glow` for shading. Keep the notices with redistributed copies. Forma uses the MIT license.

## Cinematic effects

Open [Cinema](../examples/cinema.html) to replay six original anime effects, scrub the timeline and copy a sequence. Each cue contains a start time, effect name, duration in seconds and optional settings. The clock maps playback seconds to scene seconds. Repeat a scene time to freeze the background while effects keep running.

```js
import { cinemaStage, sequence } from 'forma/stage'

const stage = cinemaStage(document.querySelector('canvas'))
const shot = sequence({
  duration: 3,
  clock: [[0,0], [1,1], [1.2,1], [3,2.8]],
  cues: [[1,'impactFrame',.08], [1.08,'lightning',.55], [1.1,'shockwave',.8]]
})
stage.sample(shot, 1.23, true)
```

Call sample with elapsed seconds on each animation frame. The third argument softens flashes and disables camera shake and chromatic separation. Pass a custom `background(ctx, sceneTime)` to `cinemaStage(canvas, {background})` to draw your own 1600 × 900 Canvas2D plate. This module uses Three.js for keyframe interpolation and the final WebGL grading pass. It runs independently of the 3D spell stage. See [the six recipes](../src/cinema/recipes.ts).

### Absolute Zero

See the [stage test fixtures](../tests/fixtures/stage-recipes.ts) for the complete freeze and shatter sequence.
Use `fx.orb({id:'drop'}).material('liquidGlass').freeze({at:2,duration:1}).shatter({at:4})`
for a translucent shell with simulated highlights and animated triangular faces.
Attach `fx.crystal().material('glacial').growInside('drop')` for radial growth.
The anchor supplies a center and radius. The glass shader does not refract the scene.

For reproducible feedback use a dedicated stage with its animation loop stopped.
After `await stage.set(effect)`, call the following.

```js
const report = await stage.preview({
  times: [.48, 1.8, 3.9, 4.95, 5.5, 6.3],
  angles: [.37, 2.1],
  benchmark: 7
})
console.log(report.warnings, report.fps, report.p95FrameMs)
```

Preview restarts playback, samples ascending times in seconds at each yaw in radians,
and returns PNG data URLs with brightness, clipping and border measurements in
`report.frames`. The border check includes scenery. The optional benchmark replays
the effect separately and measures browser frame intervals for the specified seconds.

### Living Silk and Moon jelly

Open `/components.html?recipe=silk` for the [ribbon recipe](../src/three-vfx/recipes.ts).
`fx.ribbon` folds a strip around a trefoil. Use integer `twist` for a closed seam.
`fx.bell` contracts and lifts its anchor. Use `fx.streamers({attachRim:true}).follow('bell')`
to follow the scalloped rim with the inherited radius. Leave out `attachRim` for
a free curtain. All three use procedural mesh animation and accept `color`, `accent`,
`opacity`, `speed`, `spin` and `tilt`. The samples replay after an hour.

### Sun

Open `/components.html?recipe=solar` for a procedural star with four animated plasma loops.
`fx.star({id:'sun'})` includes a surface and atmosphere. Place each
`fx.plasma({latitude:.58,longitude:-.28,height:.66}).follow('sun')` in radians.
Height and width are fractions of the anchor radius. Match spin across layers to
keep the loops attached. The showcase hides the floor with `stage.view(1.52,.21,3.32,false)`.

### Procedural fields for orbs

See `/components.html?recipe=gaia` for a surface shaped and colored by the same field.

```js
const skin = fx.noise(2.4).warp(.58).flow(.56)
  .cellular(3.7).displace(.055)
  .palette('lagoon').fresnel(3).emission(1.8)
const effect = fx.compose(fx.orb({position:[0,3,0]}).material(skin))
```

Each call returns an immutable recipe. The settings control frequency, coordinate
warping, time rate, cell density (zero selects continuous veins), radial displacement,
color, rim exponent and luminous intensity. Use `lagoon`, `opal` or an array of
four six-digit hex colors for shadows, body, veins and rim. Inspect `.spec` to see
the values. Order is fixed in the shader. Repeating a setter replaces its value.
This first version supports opaque orbs and simulates depth through shading.

### Gas giants

Open `/components.html?recipe=saturn` and `/components.html?recipe=jupiter`. Drag to orbit or zoom in on the storm.
The planet material evaluates a scalar graph at each surface point.

```js
const lat = fx.field.latitude()
const cloud = fx.field.turbulence().mul(.05)
const bent = lat.add(cloud).bands(22)
const mottled = lat.bands(22).add(cloud)
const effect = fx.compose(fx.planet({position:[0,3,0],field:bent,storm:true}))
```

Latitude is normalized local height. Turbulence is animated noise. Bands applies
a sine to its input multiplied by the supplied frequency. Shared nodes compile
once. The graph controls the cloud pattern on a planet. Ring density, shadows,
storm geometry and auroras use custom shader code. These scenes use artistic
colors and accelerated motion. The ringed example rocks slightly to reveal depth.

### Arc bloom and Earth

Open `/components.html?recipe=arc` for an electrical discharge with ballistic sparks, or
`/components.html?recipe=earth` for a rotating globe. Both accept the scalar graph via `field`.
For a discharge, x runs from 0 to 1 along the arc and time is sampled at launch.
For Earth the coordinates are the unit surface normal and the field sets cloud cover.

Spark positions integrate gravity and linear drag from the launch point. Speed is
in scene units per second, gravity in units per second squared and drag in inverse
seconds. Set drag to zero for a parabola. The shader approximates the short-time
limit to avoid subtracting nearly equal values. Exponential cooling drives a stylized
color ramp. This models glowing particles, not electrical breakdown or chemistry.

Earth uses [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/)
public-domain 1:50m land polygons and populated places. Rebuild the packed land,
city and coastal masks with `python3 src/three-vfx/earth-map.py` (Pillow and curl).
The terrain colors, weather, atmospheric glow and light intensities are illustrative.

### Particle motion

```js
const sparks = fx.particles({count:880}).velocity(7).gravity(9.81).drag(1.5).cooling(3300)
const effect = fx.compose(
  fx.discharge({id:'arc',sparks:false}),
  sparks.emitFrom('arc')
)
```

With no source the emitter launches from a point. Set cone between 0 (up) and
1 (all directions). A discharge supplies its curve, and other anchors supply a
spherical envelope using their radius. Particles move in emitter space, so moving
the anchor translates the entire spray. Cooling sets the initial temperature.
Use `/components.html?recipe=fountain` and `/components.html?recipe=arc` to compare these controls.

Glacial Crown supports gravity and drag in its shatter options. The Babylon
ice shards use the same GLSL trajectory function. Heaven Splitter uses the CPU
equivalent with distances measured in canvas pixels.

### Tidal fields

- `fx.tides()` starts a finite star on the negative X axis, moving in the XZ plane. Set its initial `distance` (4.3), `radius` (1.1), `rate` (.32 simulation seconds per second), `binding` (.9) and `spin` (0 to 1, fraction of circular speed). The starting separation must exceed both radii added together. Use a timeline to replay. Integration stops at 25 simulation seconds.
- `fx.star().follow('flow')` follows the core and responds to its remaining mass and tidal strain. `fx.plasma().shedFrom('flow')` renders strips and particles from the same field. Each visual layer is optional.
- `fx.blackHole().fedBy('flow')` brightens as debris loses energy in the disk. For a standalone disk, use `fx.blackHole().follow('well')`. Set `doppler` from 0 to 1 to adjust the brightness difference between approaching and receding gas.
- `fx.spacetime().follow('well')` draws an optional lensed background of stars. Both optical layers sample precomputed Schwarzschild light paths. Lensing applies to the disk and generated sky. Other scene meshes use the host camera.
- Read `effect.fields.get('flow')` as `TideState` for live `mass`, `strain`, `shed`, `captured`, `luminosity`, `shock` and `sinceRupture`. The last value counts playback seconds after the core is gone. The others are normalized. Use them to drive your own lights or UI.

The solver tracks 14,336 gas parcels under Newtonian gravity, discretized drag and local momentum exchange. The breakup threshold, material colors, capture radius and heating are artistic models. The apparent shadow radius doubles as a capture scale. This illustration omits relativistic fluid dynamics and magnetic fields.

### Tidal capture and Caldera

[Tidal Capture](https://0xrampey.github.io/forma/?view=tidal) uses one gravity field for the star, disk and stream. At the default separation, lower **Gravity** to 4 to halt transfer. Raise it to 20 and change **Orbital speed** to bend the flow.

- `fx.star({id: 'sun', binding: .55}).pulledBy('well')` preserves the star's own position. The difference in gravitational acceleration at the near surface and center stretches the star along their shared axis. Higher binding resists this deformation.
- `fx.stream({spin: .7}).connect('sun', 'well')` samples that surface. Spin ranges from 0 to 1 and sets sideways launch speed as a fraction of local circular speed. The solver integrates 112 paths by default, using inverse-square gravity and drag near the disk. Changes to separation, spin or gravity rebuild those trajectories. Between changes the shader carries the star's heat down the stream using time of flight.
- `fx.horizon().follow('well')` and `fx.disk().follow('well')` share the capture radius. The disk rotates faster near its inner edge.

This steady-flow illustration holds both bodies in place and replenishes the star. The bulge, overflow threshold and light bending are visual approximations. It omits fluid collisions and relativistic dynamics.

### Chain field operations and custom GLSL

```js
const ripple = fx.shader('value = .5 + .5 * sin(value);')
const flare = fx.shader('value = .68 + 1.6 * pow(value, 5.);')
const heat = fx.field.x().add(fx.field.time().mul(-2)).pipe(ripple, flare)
```

Pass the same heat node as `field: heat` to a disk and tracers. Each step edits a
local float named `value`. The scalar graph supplies `q` (local coordinates),
`clock` (seconds) and `cloud` (the host's noise or particle seed). Steps run in
order. Use trusted GLSL only. This does not parse, sandbox or combine entire
shader programs.

Open `/components.html?recipe=caldera` for two particle populations over a procedural volcano.
The ash plume combines instanced camera-facing sheets with an animated field.
The particle paths use gravity and drag without terrain collisions.

### Tracer motion

`fx.tracers()` interpolates between consecutive 90 Hz simulation states for
smooth display at independent refresh rates. The positions used by physics stay
separate from the displayed positions. `spin` sets initial rotation and `shear`
varies the initial velocity across the cloud. `exposure` controls streak length
in seconds, `width` controls thickness and `strength` controls brightness.
Streaks approximate motion blur and have a screen-space size limit.

## Shared fluid motion

Open [Crosscurrents](../examples/flow.html) through the dev server. Disable Auto jets, clear the field and drag to stir it. Each layer can be hidden independently while the simulation runs.

```js
import {fx} from 'forma'
import {fluid, smoke, embers} from 'forma/fluid'

const effect = await fx.compose(
  fluid({id:'wind', enableVorticity:true, curlStrength:12}, smoke(), embers())
).mount(scene, {renderer})

const wind = effect.fields.get('wind')
wind.splat(.5, .5, 180, 0)
// In the host render loop, before rendering the scene
effect.update(deltaSeconds)
// On unmount, call effect.dispose()
```

The optional entry bundles [three-fluid-fx](https://github.com/artcodev/three-fluid-fx) 0.1.0 (MIT). Use a Three.js WebGLRenderer with WebGL 2 and floating-point render targets. The field occupies a local XY plane two units high and twice the configured aspect wide. Splat coordinates run from 0 to 1 with the origin at bottom left. The last two arguments add horizontal and vertical velocity. The solver transports smoke density and the embers sample its velocity. Both are passive, with no force back onto the field. Custom layers receive the same velocity and density uniform objects. Keep those references because their textures swap each step. See [the implementation](../src/three-vfx/fluid.ts) and [the demo recipe](../src/flow-recipe.ts).

[Tidal garden](../examples/tide.html) uses the same solver with four different responses.
The [recipe](../src/tide-recipe.ts) sends one moving impulse source into the water.
Rooted fronds bend along the local current, bubbles rise while drifting with it,
mist follows the density field and light shafts warp with velocity. The last
effect is stylized. No optical simulation or two-way plant forces are involved.
Run `npm run build:three && node tools/check-three.mjs` to compare each layer
in still water and moving water at the same instant in Chrome.

## One growing pattern, two materials

[Metamorphosis](../examples/reaction.html) maps a periodic Gray–Scott simulation onto a
3D knot. Drag to seed the field, pause growth, then switch between Living
pearl and Molten basalt. The materials share the same concentrations and
interpret them as raised tissue or recessed fissures. The field runs in UV
space. The basalt appearance is artistic, with no heat or fracture solver.

The [copyable recipe](../src/reaction-recipe.ts) uses the optional
`forma/reaction` entry. Supply a Three.js WebGLRenderer with floating-point
render targets. Call `effect.update(deltaSeconds)` before drawing, use
`skin.seed(u,v)` to inject a spot on the next step and call `effect.dispose()`
when done. A custom membrane geometry factory must return a fresh UV-mapped
geometry that the layer can dispose. Bloom belongs to the demo renderer.

## Fire for Three.js

[Try Fire](../examples/fire.html) or [compare the two styles](../examples/fire.html#compare).
Use the standalone Three.js entry with your existing WebGLRenderer, scene, camera and render loop.

```js
import {fx} from 'forma'

const fire = await fx.compose(fx.fire()).mount(scene)
// Each frame, before renderer.render(scene, camera)
fire.update(deltaSeconds)
// When removing the effect
// fire.dispose()
```

Use `style:'anime'` for the camera-facing cel shader. The default volume uses
32 samples per ray, a generated radial profile and turbulence from
[@wolffo/three-fire](https://github.com/typeWolffo/THREE.Fire) 1.4.0 (MIT).
The SDK adapts the ray traversal, wind and color response. This is procedural
rendering without a fluid solver. Keep the camera outside the volume.
The base is at the local origin, with height 3 and radius 0.96.
Adjust height, radius, speed, strength, color, seed and position. Wind
ranges from -1 to 1 along local X and applies to the volume only.
For independent embers, compose a second component.

```js
const campfire = await fx.compose(
  fx.fire({id:'flame', wind:.35}),
  fx.particles({count:95, speed:5.2, gravity:0, drag:1.6,
    heat:3900, cone:.33, trail:.02, lifetime:1}).emitFrom('flame')
).mount(scene)
```

## Lightning and ice

Open [Lightning](../examples/elements.html#lightning) or [Ice](../examples/elements.html#ice) in
the local showcase. Adjust the controls and copy the resulting recipe. Both
effects work with the same Three.js WebGLRenderer setup as [Fire](../examples/fire.html).

```js
import {fx} from 'forma'

const effect = await fx.compose(
  fx.lightning({position:[0,3.5,0]}),
  fx.ice()
).mount(scene)

// Before rendering each frame
effect.update(deltaSeconds)
// When the effect is removed
// effect.dispose()
```

- Lightning runs along local X. Its radius is half the bolt length (3 by
  default). Set branches (0–48), thickness, rate (strikes per second), color,
  or sparks. For a separate spark layer, use `fx.lightning({id:'bolt', sparks:false})`
  and `fx.particles().emitFrom('bolt')`. Custom scalar fields work as in
  `fx.discharge()`.
- Ice grows along local Y. Adjust radius, count, duration in seconds, size,
  color and core. Disable the frost field or veil with `frost:false` or
  `veil:false`. The cluster remains until removed. Use
  `fx.ice().shatter({at:3.6})` for a one-shot break or include
  `fx.timeline({seconds:5.6})` in the composition to loop the entire scene.

## Interactive phenomena

Open [the showcase](../examples/phenomena.html) through the dev server. Each tab has
an experiment, a model description and a copyable Three.js recipe.
Choose `sun`, `lens`, `binary`, `waves`, `lorenz` or `reaction`.

```js
import {phenomenon, phenomena} from 'forma/phenomena'

const model = await phenomenon('lens', {mass: 1, offset: 0.3})
  .mount(scene, {renderer})
const {min, max, step} = phenomena.lens.controls.offset
Object.assign(slider, {min, max, step, value: 0.3})
slider.oninput = () => model.set('offset', Number(slider.value))

// Before each render
model.update(deltaSeconds)
// When removing the model
// model.dispose()
```

Use an existing Three.js WebGLRenderer and perspective camera looking at the
origin. The reaction grid also requires floating-point render targets.
Control values and metadata are in model units. Each mount owns its state.
The lens uses the thin point-mass model from
[Narayan and Bartelmann](https://www.columbia.edu/~mm21/exp_files/glnarayan.pdf).
Its galaxy and backdrop are synthetic. The Sun is an illustration, the
binary assumes circular orbits, and the waves omit attenuation. Lorenz
trajectories use a fixed-step fourth-order Runge–Kutta integrator.

## Mandelbrot explorer

[Start a dive](../examples/mandelbrot.html) or jump to one of six destinations. Drag to
pan, pinch or scroll to zoom around the pointer, and use Share view for a URL
containing the center, magnification, iteration limit and palette. The copied
recipe sets up an orthographic camera for an existing scene and renderer.

The `mandelbrot` entry in `forma/phenomena` takes `x`, `y`, `zoom` (base-2
exponent, 0–31), `iterations` (32–1024), `hue` (0–1) and `aspect` (width
divided by height). The complex plane spans 3 / 2^zoom vertically. A CPU
reference orbit lets the GPU iterate pixel offsets at deep zoom. This finite
precision escape-time visualization can misclassify points near the boundary.
Dark pixels may need more iterations. Stationary views render on demand.

## Mandelbulb

[Open the 3D explorer](../examples/mandelbulb.html). Start a guided flight, drag to
orbit, scroll to zoom or double-click a surface to move the orbit center.
The viewer lowers its pixel budget during movement and redraws at higher
resolution when still. Share view preserves the controls and camera.

```js
import {phenomenon} from 'forma/phenomena'

const bulb = await phenomenon('mandelbulb', {power:8, mist:.65}).mount(scene)
camera.position.set(1.15,.76,3.38)
camera.lookAt(0,0,0)
bulb.set('lightAngle', 1.2)
renderer.render(scene,camera)
// bulb.dispose() on removal
```

The Three.js WebGL 2 shader estimates distance to a spherical-power fractal,
marches rays to the surface, and writes the hit depth for other scene objects.
It approximates soft shadows, ambient occlusion and atmospheric haze. The
surface is limited to 13 iterations and 148 ray steps. Extreme close-ups can
show gaps or noise. Orbit controls and the camera safety check belong to the
viewer. The SDK leaves camera placement to the host.

## Supernova

Open [Supernova](../examples/supernova.html) on the dev server. Drag to orbit, scrub to seven seconds, then use **Remix** to isolate the gas, adjust its brightness and copy the resulting recipe. A bright flash occurs four seconds into each 15-second cycle.

```js
import {fx} from 'forma'

const nova = await fx.compose(
  fx.collapsingStar(),
  fx.shockwave(),
  fx.polarJets(),
  fx.ejecta({heat: 1.2})
).mount(scene)

// Inside your render loop, before rendering
nova.update(deltaSeconds)

// When removing the effect, call nova.dispose()
```

The four layers share a timeline. Each can also run alone. Use `fx.supernova()` for the default combination. The expansion multiplier `energy` applies to the shockwave, jets and gas. The brightness multiplier `heat` applies to the gas. Both default to 1 and accept values above 0 through 3.

The host viewer supplies the starfield and pulls a 42° perspective camera from about 6 to 24 units away. This is a stylized interpretation of stellar collapse with compressed timing.

## Author a typography material

Open [the typography demo](../examples/type.html) in the dev server. Chrome, Glass and Onyx use the same public factory as the [Opal example package](../examples/opal/index.js). A local module or a package can export its own factory without registration.

```js
import {defineMaterial} from 'forma'

export const satin = defineMaterial({
  name: 'satin',
  parameters: {speed: 0.5},
  shader: `
    vec3 shade(Surface s) {
      float light = 0.5 + 0.5 * sin(s.position.x * 7.0 + s.time * param_speed);
      return vec3(0.15, 0.03, 0.28) + vec3(0.7, 0.32, 0.55) * light * s.normal.z;
    }
  `
})
```

Save that module as `satin.js`. In your scene, import it like any other JavaScript function.

```js
import {fx, chrome, glass, onyx} from 'forma'
import {satin} from './satin.js'

const word = fx.text('FORMA').material(satin({speed: 1.2}))
const instance = await fx.compose(word).mount(scene)
// Call instance.update(deltaSeconds) before rendering and instance.dispose() on removal.
```

To swap the finish, replace the argument with `chrome({shine: 1})`, `glass({speed: 0.45})` or `onyx({glow: 1})`. String aliases such as `.material('onyx')` still work. Custom materials are passed by value, so a package can use the same name without overriding a built-in.

The SDK supplies the text mask, deformation, output color conversion and these GLSL inputs.

| Surface member | Meaning |
| --- | --- |
| `vec2 position`, `vec2 uv` | Local position in em units about the text center and normalized plane coordinates |
| `vec3 normal`, `vec3 reflection` | Shading vectors for the deformed text |
| `float distanceToEdge` | Signed distance in em units, positive inside the glyph |
| `float time` | Local effect time in seconds |
| `vec3 pointer` | Smoothed magnet position in em units and strength in z |

Return linear RGB from `vec3 shade(Surface s)`. Named parameters are finite numbers exposed as GLSL float uniforms prefixed with `param_`. Defaults are available on the factory's `.parameters` property. Materials work on `fx.text` and `fx.mesh`. GLSL compilation happens at render time.

For an independent package, declare `forma` as a peer dependency and export your factory from an ES module. The Opal example is private and local. Run `npm run build:three` and `node tools/check-three.mjs` to exercise it against the built package in Chrome.

## Publishable compositions, fields and geometry

[Silk](../examples/silk.html) combines the [Silk package](../examples/silk/index.js) with the separate [Opal package](../examples/opal/index.js). Both are local examples. Use the Three.js entry point in your own module. No registration is required.

```js
import {TorusGeometry} from 'three'
import {defineGeometry, defineField, defineComposition, fx, chrome} from 'forma'

const torus = defineGeometry({
  name: 'torus',
  build: () => new TorusGeometry(1, 0.35, 96, 256)
})
const wave = defineField({
  name: 'wave',
  parameters: {frequency: 12},
  build: ({frequency}, {field}) =>
    field.y().add(field.time().mul(0.1)).bands(frequency)
})
const ripple = defineComposition({
  name: 'ripple',
  parameters: {depth: 0.05},
  build: ({depth}) => fx.compose(
    fx.mesh(torus()).deform(wave(), depth).material(chrome())
  )
})

const effect = await fx.compose(ripple({depth: 0.08})).mount(scene)
// Call effect.update(deltaSeconds) before rendering, then effect.dispose() on removal.
```

- Composition factories return mountable plans. Nest ordinary component plans inside `fx.compose()` to share a clock and resolve references across boundaries. IDs must be unique and the graph accepts one timeline. Render passes such as `fx.through()` stay outside the component graph. Field-only fluid simulations keep their own mounting API.
- Field factories return scalar expressions that can be reused with `fx.planet({field: wave()})` or `fx.mesh(...).deform(wave(), amount)`. The amount accepts a number or a function of elapsed seconds. Mesh evaluation uses local coordinates and procedural noise. Planet evaluation uses the planet's warped coordinates and atmospheric turbulence.
- Geometry factories must return a fresh Three.js BufferGeometry per mount with three-component positions. The SDK computes missing normals and disposes the geometry on removal. Dense meshes make smoother folds. Mesh materials receive local XY, UV, view-space shading directions and a silhouette-facing factor in place of glyph edge distance.
- Factory parameters are finite numbers. Capture materials, textures and live input objects in closures. Use peer dependencies on Three.js and the SDK when distributing a package.

The [solar glass recipe](../src/fusion-demo.ts) uses the composition API. The [planet renderer](../src/three-vfx/planets.ts) uses the geometry and scalar field APIs. Run `npm test`, then `npm run build:three` and `node tools/check-three.mjs` to verify the browser examples against the standalone build.

### Share a live input between a mesh and a page

Pass the same source function to several bindings. Each mounted composition reads
it once per update, including the initial zero-time update. All sources are read
before callbacks run, then the mesh updates. Callbacks may update external
objects, so give independent mounts separate targets.

```js
const pulse = seconds => 0.5 + 0.5 * Math.sin(seconds)
const pointer = { x: 0, y: 0, z: 0 }
const plan = fx.compose(
  fx.bind(pulse, value => { pointer.z = value }),
  fx.bind(pulse, value => { meter.value = value }),
  fx.ferrofluid({ magnet: pointer })
)
```

Here `meter` is an HTML meter element. See [Glasshouse](../examples/glasshouse.html) for
a canvas drawing and a mesh responding to the same motion.

### Custom Three.js components

Use `fx.define()` to package a group, its animation and its cleanup. The
[solar prominence component](../examples/prominences/index.js) uses only public
imports. Its six active regions share one geometry and one clock per mount.

```js
import {fx} from 'forma'
import {prominences} from './examples/prominences/index.js'

const sun = await fx.compose(
  fx.star({id:'sun', radius:2.24}),
  prominences({flow:1 / 0.7}).follow('sun')
).mount(scene)

// In the render loop
sun.update(deltaSeconds * 0.7)
```

The flow multiplier keeps the plasma moving in real time while the star runs
at 70% speed. Call `sun.dispose()` on teardown. See the
[component contract](package.md#custom-components) for authoring details.
