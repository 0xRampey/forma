# Forma

**A composable creative graphics SDK for the web.**

Build extraordinary real-time visuals with math, shaders and physics in a few lines of code. Built for humans and agents.

<a href="https://0xrampey.github.io/forma/?view=sun"><img width="49%" src="docs/motion/sun.webp" alt="Sun"></a><a href="https://0xrampey.github.io/forma/?view=metal"><img width="49%" src="docs/motion/metal.webp" alt="Liquid metal"></a>
<a href="https://0xrampey.github.io/forma/?view=black-hole"><img width="49%" src="docs/motion/black-hole.webp" alt="Black hole"></a><a href="https://0xrampey.github.io/forma/?view=jupiter"><img width="49%" src="docs/motion/jupiter.webp" alt="Jupiter"></a>

[Live showcase ↗](https://0xrampey.github.io/forma/) · [Arc Forge](https://0xrampey.github.io/forma/?view=arc-forge) · [Gallery](https://0xrampey.github.io/forma/#gallery) · [Read the guide](docs/guide.md)

<details>
<summary>120 FPS videos</summary>

[Sun](docs/motion/sun.mp4) · [Liquid metal](docs/motion/metal.mp4) · [Black hole](docs/motion/black-hole.mp4) · [Jupiter](docs/motion/jupiter.mp4)

</details>

## Add a Sun to your Three.js scene

```js
import { fx } from 'forma'

const sun = await fx.compose(
  fx.star({ id: 'sun', radius: 1, spin: 0.12 }),
  fx.plasma().follow('sun'),
  fx.particles({ width: 0.3, curl: 0.2 })
    .emitFrom('sun').velocity(0.8).gravity(0)
).mount(scene)
```

[Try solar wind](https://0xrampey.github.io/forma/?view=sun&wind=0.75). The same heat pattern lights the star and drives the particles.

Call `sun.update(deltaSeconds)` each frame and `sun.dispose()` when you're done.

[Watch the Sun break apart](https://0xrampey.github.io/forma/?view=disruption). One `fx.tides()` field drives the star’s shape, the escaping plasma and the disk’s glow. [Copy the composition](docs/guide.md#tidal-disruption) or compare it with [steady transfer](https://0xrampey.github.io/forma/?view=tidal).

## Get started

Run `npm ci && npm run dev` with Node.js 22.12+ or 24. Open `/forma.html?view=arc-forge` to remix an effect or download it as standalone HTML.

For your own project, run `npm run build:three && npm pack ./dist-three` here. Copy the archive into your project and install it locally. The npm registry name `forma` belongs to another project.

```sh
npm install ./forma-0.1.0.tgz three@0.186.1
```

[Browser quickstart](docs/package.md) · [Agent guide](docs/agents.md) · [Examples](examples/) · [MIT license](LICENSE)
