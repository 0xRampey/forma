# Forma

**A composable creative graphics SDK for the web.**

Build extraordinary real-time visuals with math, shaders and physics in a few lines of code. Built for humans and agents.

[![The Sun, liquid metal, a black hole and Jupiter rendered with Forma](docs/showcase.jpg)](https://0xrampey.github.io/forma/films.html)

[Try the live studio ↗](https://0xrampey.github.io/forma/) · [Watch the films](https://0xrampey.github.io/forma/films.html) · [Explore the gallery](https://0xrampey.github.io/forma/components.html) · [Read the guide](docs/guide.md)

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

Run `npm ci && npm run dev` with Node.js 22.12+ or 24. Open `/forma.html` to remix an effect or download it as standalone HTML.

For your own project, run `npm run build:three && npm pack ./dist-three` here. Copy the archive into your project and install it locally. The npm registry name `forma` belongs to another project.

```sh
npm install ./forma-0.1.0.tgz three@0.186.1
```

[Browser quickstart](docs/package.md) · [Agent guide](docs/agents.md) · [Examples](examples/) · [MIT license](LICENSE)
