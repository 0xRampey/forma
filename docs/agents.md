# Forma VFX for coding agents

Read README.md and three.d.ts for the installed version. Start with a single visible layer. Import {fx} from 'forma-vfx'. The /three subpath shares that instance. Use /fluid, /reaction, /volume and /phenomena for specialized models.

- Reuse the host Three.js scene and render loop. Await plan.mount(scene, {renderer}) once. Call effect.update(deltaSeconds) before rendering. Dispose the instance on unmount, including mounts that resolve after teardown.
- Use fx.compose(fx.star({radius:1}), fx.plasma({radius:1})) for a sun. Share one mutable magnet vector between interactive layers. Use fx.define for custom objects and release owned geometry and materials in dispose.
- Honor reduced motion. Check wide and narrow canvases, console shader errors, animation and repeated mount/dispose. Leave the host camera, canvas and renderer intact.
- The offline starter embeds a subset. Use the npm archive for Earth, simulations and external extensions. Studio spell and Babylon APIs are outside this package.
