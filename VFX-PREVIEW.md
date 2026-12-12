# Inspect and refine a VFX SDK effect

From the vfx-sdk project with dependencies installed and Chrome available, run

```sh
node tools/fx-preview.mjs 'Storm charge' /tmp/charge-base '{"resolution":[960,540],"duration":2,"captureFrames":4}'
```

The command launches a local Vite server and headless Chrome, renders only the chosen effect, and closes both. Pick any name in `src/vfx-presets.ts` or pass a path to a Lab JSON export. Each output directory gets individual PNGs, a normalized `effect.json` for the lab, and a machine-readable `report.json`. Use fresh directories for each iteration.

1. Inspect every PNG for clipping, blown highlights, readable silhouettes and motion. Inspect warnings in the report. Check the animation in the lab for flicker between sampled frames.
2. Copy the exported recipe to a new JSON file and tune one property at a time. For a shader change, keep the recipe fixed. Keep the original run for comparison.
3. Render the candidate with identical options, then compare.

```sh
cp /tmp/charge-base/effect.json /tmp/candidate.json
# Edit the candidate before running the next command.
node tools/fx-preview.mjs /tmp/candidate.json /tmp/charge-next '{"resolution":[960,540],"duration":2,"captureFrames":4}'
node tools/fx-compare.mjs /tmp/charge-base /tmp/charge-next
```

Inspect `/tmp/charge-next/compare.html` or the matching PNG pairs. The command prints candidate minus baseline deltas. Repeat runs before drawing performance conclusions. Keep the best candidate by importing its effect.json into the lab or editing the shared preset. Neither command edits application source.

## Browser API

```ts
import { fx } from './fx';
const recipe = fx.compose(fx.lightning(), fx.sparks());
const result = await fx.preview(recipe, {
  resolution: [640, 360], captureFrames: 4, duration: 2, targetFPS: 60,
});
console.log(result.fps, result.drawCalls, result.p95FrameMs, result.gpuTimeMs);
document.querySelector('img')!.src = result.frames[0].png;
```

Use an active browser tab. Capture times are evenly spaced interval midpoints. The camera and background use lab defaults. Set rate to the lab playback multiplier. WebGL is the default except for volume fire. Select backend 'webgpu' for GPU comparisons and serve Babylon's glslang and twgsl JS/WASM pairs under /vendor or set compilerPath.

The benchmark measures requestAnimationFrame cadence after shader warmup, separately from PNG capture. FPS is display-limited. Draw calls are averages per frame and exclude compute dispatches. GPU time uses Babylon timer queries when available and is null otherwise. Set benchmark to false to skip timing. Dark, near-white and edge warnings are heuristics from downsampled frames. They cannot grade artistic quality.
