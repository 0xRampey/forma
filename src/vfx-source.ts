// Loaded only on download. Keep the exported source identical to the lab's runtime.
const modules = import.meta.glob<string>([
  './fx.ts', './fx-preview.ts', './vfx-stack.ts', './vfx-anime-fire.ts', './vfx-discharge.ts',
  './vfx-crystal.ts', './vfx-inferno.ts', './fire-runtime.ts', './fire-volume.ts',
  './vfx-celestial.ts', './vfx-stroke.ts', './vfx-ring.ts', './vfx-shapes.ts',
], { eager: true, query: '?raw', import: 'default' });

const instructions = `Install @babylonjs/core (tested with 9.32.0). Copy the files together into
your TypeScript project. With a Babylon Scene and render loop already set up:

import { createEffect } from './effect';
const effect = createEffect(scene);
effect.root.position.set(0, 1, 0);
// Optional: effect.root.parent = mesh;
effect.pause();
effect.play();
// Call effect.dispose() when you remove the effect.

Edit effect.ts to remix the recipe. Multiple effects can share one set of
runtime files. Volume fire requires WebGPU. The lab camera, background and
scene image processing are left to your app.
`;

// A small POSIX tar of flat UTF-8 source files, with fixed ASCII filenames.
export function sourceArchive(code: string) {
  const files: Record<string,string> = { 'effect.ts': code, 'README.txt': instructions };
  for (const [path, source] of Object.entries(modules)) files[path.slice(2)] = source;
  const bytes = new TextEncoder();
  const blocks: BlobPart[] = [];
  for (const [name, content] of Object.entries(files)) {
    const data = bytes.encode(content);
    const header = new Uint8Array(512);
    const write = (offset: number, text: string) => header.set(bytes.encode(text), offset);
    write(0, name);
    write(100, '0000644\0' + '0000000\0' + '0000000\0');
    write(124, data.length.toString(8).padStart(11, '0'));
    write(136, '00000000000\0        0');
    write(257, 'ustar\0' + '00');
    const checksum = header.reduce((n, b) => n + b, 0);
    write(148, checksum.toString(8).padStart(6, '0') + '\0 ');
    blocks.push(header, data, new Uint8Array((512 - data.length % 512) % 512));
  }
  return new Blob([...blocks, new Uint8Array(1024)], {type:'application/x-tar'});
}
