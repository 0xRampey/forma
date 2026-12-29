# Forma

**A composable creative graphics SDK for the web.**

Build extraordinary real-time visuals with math, shaders and physics in a few lines of code. Built for humans and agents.

<a href="https://0xrampey.github.io/forma/studies.html#sun"><img width="49%" src="docs/motion/sun.webp" alt="Sun"></a><a href="https://0xrampey.github.io/forma/studies.html#metal"><img width="49%" src="docs/motion/metal.webp" alt="Liquid metal"></a>
<a href="https://0xrampey.github.io/forma/studies.html#black-hole"><img width="49%" src="docs/motion/black-hole.webp" alt="Black hole"></a><a href="https://0xrampey.github.io/forma/studies.html#jupiter"><img width="49%" src="docs/motion/jupiter.webp" alt="Jupiter"></a>

[Live showcase ↗](https://0xrampey.github.io/forma/) · [Interactive widget](https://0xrampey.github.io/forma/?view=widget) · [Gallery](https://0xrampey.github.io/forma/#gallery) · [Read the guide](docs/guide.md)

<details>
<summary>120 FPS videos</summary>

[Sun](docs/motion/sun.mp4) · [Liquid metal](docs/motion/metal.mp4) · [Black hole](docs/motion/black-hole.mp4) · [Jupiter](docs/motion/jupiter.mp4)

</details>

## Add a Sun to your Three.js scene

```js
import { fx } from 'forma'

const sun = await fx.compose(
  fx.star({ radius: 1, spin: 0.12 }),
  fx.plasma({ radius: 1 })
).mount(scene)
```

Call `sun.update(deltaSeconds)` each frame and `sun.dispose()` when you're done.

## Get started

Run `npm ci && npm run dev` with Node.js 22.12+ or 24. Open `/forma.html?view=widget` to remix an effect or download it as standalone HTML.

For your own project, run `npm run build:three && npm pack ./dist-three` here. Copy the archive into your project and install it locally. The npm registry name `forma` belongs to another project.

```sh
npm install ./forma-0.1.0.tgz three@0.186.1
```

[Browser quickstart](docs/package.md) · [Agent guide](docs/agents.md) · [Examples](examples/) · [MIT license](LICENSE)
