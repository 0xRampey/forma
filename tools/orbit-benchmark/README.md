# Orbit kernel benchmark

Run `node tools/orbit-benchmark/run.mjs` from the repo with Chrome, the repo dependencies, Rust and the `wasm32-unknown-unknown` target installed. It compiles into a temporary directory, serves a loopback page, runs headless Chrome, records [the measurements](results.json) and removes the temporary build.

## Measurements on Apple M4 Pro

Medians in milliseconds on arm64 macOS, Chrome 159.0.8154.113, rustc 1.96.0. Chrome reported ANGLE Metal for WebGL2 and a hardware Apple Metal adapter for WebGPU.

| Bodies | Three.js CPU | Packed JS CPU | Rust/Wasm CPU | WebGL2 GPU | WebGPU GPU |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2,600 | 0.041 | 0.017 | 0.008 | 0.30 | 0.30 |
| 26,000 | 0.238 | 0.254 | 0.154 | 0.70 | 0.60 |

The CPU columns measure one 1/120 s step, excluding setup and rendering. Each uses 64-bit math and calculates the denominator as `r² × sqrt(r²)`. The harness extracts the actual Three.js step from [orbits.ts](../../src/universe/orbits.ts). The packed JS and Rust controls also test raising r² to 1.5. At 2,600 bodies that took 0.073 ms in JS and 0.175 ms in Rust. A general power function can change the outcome considerably. One warmup and five measured trials each run 120 steps.

The GPU columns measure two steps plus a 512 × 512 additive one-pixel point render. WebGL2 uses transform feedback and a synchronous one-pixel readback. WebGPU uses a compute pass and waits for queue completion. Each gets ten warmup frames and sixty measured frames. The different synchronization costs and coarse timer prevent ranking the graphics APIs here.

All paths use identical seeded initial conditions and softened central gravity. The maximum state differences after 120 steps against the packed JS power reference were under 2e-15 for CPU and 4e-6 for GPU (32-bit). The GPU checks reported no graphics errors.

This isolates the debris kernel. The full experience also renders planets, solar shaders, history trails and a UI, handles escape and impact, and pays presentation costs. Avoid drawing full-scene frame rate conclusions from these timings.
