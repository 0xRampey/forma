# Forma VFX

Compose procedural graphics in an existing Three.js scene or start with a blank page.

Open **Start.html** from the release kit offline. Edit the recipe near the top and reload. For a project with an ESM bundler, copy the archive into the project and run

```sh
npm install ./forma-vfx-0.1.0.tgz three@0.186.1
```

Paste this into your browser entry module. Use a WebGL 2 capable browser.

```js
import * as THREE from 'three'
import {fx} from 'forma-vfx'

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100)
camera.position.z = 6
const renderer = new THREE.WebGLRenderer({antialias: true})
renderer.setSize(480, 480)
document.body.append(renderer.domElement)

const effect = await fx.compose(fx.ferrofluid({radius: 1})).mount(scene)
let previous = performance.now()
renderer.setAnimationLoop(now => {
  effect.update(Math.max(0, now - previous) / 1000)
  previous = now
  renderer.render(scene, camera)
})
// Call on unmount
function dispose() {
  renderer.setAnimationLoop(null)
  effect.dispose()
  renderer.dispose()
  renderer.domElement.remove()
}
```

Use JavaScript or TypeScript with ESM resolution. Three.js stays with the host. The package includes declarations for all five subpaths. The public extension factories live in `forma-vfx/three`. The other subpaths are `fluid`, `phenomena`, `reaction` and `volume`.

The distribution includes third-party license files for Three.js VFX, three-fire and three-fluid-fx. The Earth texture derives from Natural Earth vectors. No project-wide license has been selected for this preview.

### Custom components

```js
const halo = fx.define({
  name: 'halo',
  parameters: { speed: 0.5 },
  build({ speed }) {
    const geometry = new THREE.TorusGeometry(1.1, 0.01, 8, 128)
    const material = new THREE.MeshBasicMaterial({ color: 0xff9254 })
    const object = new THREE.Mesh(geometry, material)
    return {
      object,
      update({ time, radius, fade }) {
        object.rotation.x = time * speed
        object.scale.setScalar(radius * fade)
      },
      dispose() {
        geometry.dispose()
        material.dispose()
      }
    }
  }
})
const plan = fx.compose(fx.star({ id: 'sun' }), halo().follow('sun'))
```

Each mount calls `build(params, {renderer})` synchronously with frozen numeric
parameters and the optional host renderer. Return a fresh, unattached Three.js
object in `{object, update?, dispose?}`. The component owns its resources.
`.as(id)` names a layer. `.follow(id)` moves its parent group to the target
center, preserving local transforms. The frame passed to `update` is reused.
Read its timeline time and delta in seconds, target radius (default 1), and
fade including the target’s animated scale during the callback. Rotation and scale are under your control.
