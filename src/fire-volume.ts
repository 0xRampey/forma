import {
  WebGPUEngine, Scene, ComputeShader, RawTexture3D, StorageBuffer, UniformBuffer,
  ShaderMaterial, ShaderLanguage, MeshBuilder, Mesh, Texture, TextureSampler,
  Constants, Vector3, Quaternion, Matrix,
} from '@babylonjs/core';
import { waitForFireKernels } from './fire-runtime';

// One GPU combustion solver, instanced for projectiles, impacts and burning
// ground. The solver is the same Eulerian scheme as the three.js lab
// (public/vendor/Three-LICENSE.txt), rewritten as raw WGSL because the game runs
// on Babylon. Everything stays on the GPU: advection, buoyancy, curl turbulence,
// Jacobi pressure passes, projection, and a per-voxel fuel/heat/soot reaction.

/** `comet` rides a projectile: source at the front, burning gas left in the world trails out the back. */
export type FireKind = 'jet' | 'burst' | 'surface' | 'comet';

export type FireTuning = { turbulence:number; temperature:number; buoyancy:number; density:number };
const neutral:FireTuning = {turbulence:1, temperature:1, buoyancy:1, density:1};

export interface FireVolumeOptions {
  grid: readonly [number, number, number];
  world: readonly [number, number, number];
  kind: FireKind;
  steps: number;
  pressure: number;
  brightness: number;
  smoke: number;
  emission: number;
  /** Focus the surface source into a rising plume for standalone emitters. */
  plume?: boolean;
  /** Retained for capture callers; all volumes initialize before use. */
  probe?: boolean;
}

const decimal = (value: number) => (Number.isInteger(value) ? value.toFixed(1) : String(value));

const header = (grid: readonly [number, number, number], world: readonly [number, number, number], source: Vector3) => `
struct Params {
  time: f32,
  dt: f32,
  ignition: f32,
  turbulence: f32,
  // New box origin minus previous origin, in texture coordinates.
  shift: vec3f,
  tuning: vec4f, // heat input, upward acceleration, fuel and soot density, plume
};
@group(0) @binding(0) var<uniform> params: Params;

const GRID = vec3f(${decimal(grid[0])}, ${decimal(grid[1])}, ${decimal(grid[2])});
const SIZE = vec3f(${decimal(world[0])}, ${decimal(world[1])}, ${decimal(world[2])});
const SOURCE = vec3f(${decimal(source.x)}, ${decimal(source.y)}, ${decimal(source.z)});

fn uvwOf(c: vec3u) -> vec3f { return (vec3f(c) + 0.5) / GRID; }
fn positionOf(uvw: vec3f) -> vec3f { return (uvw - 0.5) * SIZE; }
fn boundaryOf(uvw: vec3f) -> f32 {
  let edge = min(uvw, vec3f(1.0) - uvw);
  return smoothstep(0.0, 0.045, min(edge.x, min(edge.y, edge.z)));
}
fn outside(c: vec3u) -> bool { return any(c >= vec3u(GRID)); }
fn inside(uvw: vec3f) -> f32 {
  return select(0.0, 1.0, all(uvw >= vec3f(0.0)) && all(uvw <= vec3f(1.0)));
}
`;

const clearSource = (head: string, names: string[]) => `${head}
${names.map((name, i) => `@group(0) @binding(${i + 1}) var ${name}: texture_storage_3d<rgba16float, write>;`).join('\n')}

@compute @workgroup_size(4, 4, 4)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (outside(id)) { return; }
${names.map(name => `  textureStore(${name}, id, vec4f(0.0));`).join('\n')}
}`;

const swirlSource = (head: string) => `${head}
@group(0) @binding(1) var swirl: texture_storage_3d<rgba16float, write>;

// Same simplex potential as three.js's curlNoise (MIT). Differentiating value
// noise made broad smooth bands instead of the reference's rolling eddies.
fn permute(p: vec4f) -> vec4f {
  let q = p * p * 34.0 + p;
  return q - floor(q / 289.0) * 289.0;
}
fn noise3(v: vec3f) -> f32 {
  var i = floor(v + dot(v, vec3f(1.0 / 3.0)));
  let x0 = v - i + dot(i, vec3f(1.0 / 6.0));
  let g = step(x0.yzx, x0.xyz);
  let l = 1.0 - g;
  let i1 = min(g, l.zxy);
  let i2 = max(g, l.zxy);
  let x1 = x0 - i1 + 1.0 / 6.0;
  let x2 = x0 - i2 + 1.0 / 3.0;
  let x3 = x0 - 0.5;
  i -= floor(i / 289.0) * 289.0;
  let p = permute(permute(permute(i.z + vec4f(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4f(0.0, i1.y, i2.y, 1.0)) + i.x + vec4f(0.0, i1.x, i2.x, 1.0));
  let ns = vec3f(2.0 / 7.0, 0.5 / 7.0 - 1.0, 1.0 / 7.0);
  let j = p - 49.0 * floor(p * ns.z * ns.z);
  let xGrid = floor(j * ns.z);
  let x = xGrid * ns.x + ns.y;
  let y = floor(j - 7.0 * xGrid) * ns.x + ns.y;
  let h = 1.0 - abs(x) - abs(y);
  let b0 = vec4f(x.xy, y.xy);
  let b1 = vec4f(x.zw, y.zw);
  let sh = -step(h, vec4f(0.0));
  let a0 = b0.xzyw + (floor(b0) * 2.0 + 1.0).xzyw * sh.xxyy;
  let a1 = b1.xzyw + (floor(b1) * 2.0 + 1.0).xzyw * sh.zzww;
  var p0 = vec3f(a0.xy, h.x);
  var p1 = vec3f(a0.zw, h.y);
  var p2 = vec3f(a1.xy, h.z);
  var p3 = vec3f(a1.zw, h.w);
  let norm = inverseSqrt(vec4f(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  let m = max(0.6 - vec4f(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), vec4f(0.0));
  return 0.5 + 12.0 * dot(m * m * m, vec4f(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
fn potential(p: vec3f) -> vec3f {
  return vec3f(noise3(p * 2.0 - 1.0),
    noise3(vec3f(p.y - 19.1, p.z + 33.4, p.x + 47.2)) * 2.0 - 1.0,
    noise3(vec3f(p.z + 74.2, p.x - 124.5, p.y + 99.4) * 2.0 - 1.0));
}
fn curlAt(p: vec3f) -> vec3f {
  let e = 0.1;
  let dx = potential(p + vec3f(e, 0.0, 0.0)) - potential(p - vec3f(e, 0.0, 0.0));
  let dy = potential(p + vec3f(0.0, e, 0.0)) - potential(p - vec3f(0.0, e, 0.0));
  let dz = potential(p + vec3f(0.0, 0.0, e)) - potential(p - vec3f(0.0, 0.0, e));
  return vec3f(dy.z - dz.y, dz.x - dx.z, dx.y - dy.x) / (2.0 * e);
}

@compute @workgroup_size(4, 4, 4)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (outside(id)) { return; }
  let uvw = uvwOf(id);
  let force = clamp(curlAt(uvw * vec3f(3.5, 5.25, 3.5)), vec3f(-3.0), vec3f(3.0));
  textureStore(swirl, id, vec4f(force, 0.0));
}`;

const advectSource = (head: string, kind: FireKind) => `${head}
@group(0) @binding(1) var velIn: texture_3d<f32>;
@group(0) @binding(2) var velInSampler: sampler;
@group(0) @binding(3) var scalarIn: texture_3d<f32>;
@group(0) @binding(4) var scalarInSampler: sampler;
@group(0) @binding(5) var swirlTex: texture_3d<f32>;
@group(0) @binding(6) var swirlSampler: sampler;
@group(0) @binding(7) var velOut: texture_storage_3d<rgba16float, write>;

@compute @workgroup_size(4, 4, 4)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (outside(id)) { return; }
  let uvw = uvwOf(id);
  let oldUVW = uvw + params.shift;
  let velocity = textureSampleLevel(velIn, velInSampler, oldUVW, 0.0).xyz * inside(oldUVW);
  let previous = oldUVW - velocity / SIZE * params.dt;
  var next = textureSampleLevel(velIn, velInSampler, previous, 0.0).xyz * inside(previous);
  let state = textureSampleLevel(scalarIn, scalarInSampler, oldUVW, 0.0) * inside(oldUVW);
  // Hot gas rises; soot weighs it down.
  next.y += (state.g * 2.0 * params.tuning.y - state.r * 0.22) * params.dt;
  let noiseTime = params.time * 3.0;
  let noisePos = uvw + vec3f(noiseTime * 0.025, noiseTime * -0.06, noiseTime * 0.018);
  let curl = textureSampleLevel(swirlTex, swirlSampler, fract(noisePos), 0.0).xyz;
  next += curl * (state.g * 0.5 + state.r * 0.2 + 0.03) * params.turbulence * 3.0 * params.dt;
${kind === 'jet' ? `  // A narrow, fast nozzle keeps the stream a stream instead of a bright ball.
  // These radii match the scalar source so every gram of fuel lands inside the
  // driven flow; fuel injected outside it just rises as a blob.
  let local = positionOf(uvw) - SOURCE;
  let nozzle = 1.0 - smoothstep(0.18, 0.4, length(local.yz));
  let outlet = smoothstep(-0.3, -0.1, local.x) * (1.0 - smoothstep(0.25, 0.65, local.x));
  let driven = nozzle * outlet * params.ignition * min(params.dt * 28.0, 1.0);
  next = mix(next, vec3f(6.0 * params.ignition, 0.15, 0.0), driven);` : kind === 'burst' ? `  // A burst pushes outward from the contact point, then buoyancy takes over.
  let local = positionOf(uvw) - SOURCE;
  let radius = length(local);
  let radial = local / max(radius, 0.001);
  let source = 1.0 - smoothstep(0.1, 0.46, radius);
  let driven = source * params.ignition * min(params.dt * 34.0, 1.0);
  next = mix(next, radial * 7.0 * params.ignition + vec3f(0.0, 1.2, 0.0), driven);` : kind === 'comet' ? `  // A projectile's head swells gently outward; the box moving on leaves the gas behind as the tail.
  let local = positionOf(uvw) - SOURCE;
  let radius = length(local);
  let radial = local / max(radius, 0.001);
  let source = 1.0 - smoothstep(0.1, 0.44, radius);
  let driven = source * params.ignition * min(params.dt * 30.0, 1.0);
  next = mix(next, radial * 3.4 * params.ignition + vec3f(0.0, 0.5, 0.0), driven);` : `  // A surface fire feeds upward from a patch on the ground and spreads out.
  let local = positionOf(uvw) - SOURCE;
  let planar = length(local.xz);
  let radial = vec3f(local.x, 0.0, local.z) / max(planar, 0.001);
  let source = (1.0 - smoothstep(0.1, 0.85, planar)) * (1.0 - smoothstep(0.05, 0.55, abs(local.y)));
  let driven = source * params.ignition * min(params.dt * 18.0, 1.0);
  next = mix(next, radial * mix(0.9, 0.45, params.tuning.w) + vec3f(0.0, 2.4, 0.0)
      + params.tuning.w * vec3f(-radial.z * 1.6, 0.8 + sin(params.time * 5.0 + local.x * 8.0), radial.x * 1.6), driven);`}
  next *= 1.0 - params.dt * 0.18;
  // The jet starts on the box wall, so the wall damping that keeps other kinds
  // tidy would erase the stream at birth. Let it breathe at both x ends.
  let outflow = ${kind === 'jet' ? 'max(smoothstep(0.75, 0.95, uvw.x), 1.0 - smoothstep(0.04, 0.22, uvw.x))' : kind === 'comet' ? '1.0 - smoothstep(0.04, 0.22, uvw.x)' : '0.0'};
  next *= mix(boundaryOf(uvw), 1.0, outflow);
  textureStore(velOut, id, vec4f(clamp(next, vec3f(-9.0), vec3f(9.0)), 0.0));
}`;

const divergenceSource = (head: string) => `${head}
@group(0) @binding(1) var vel: texture_3d<f32>;
@group(0) @binding(2) var velSampler: sampler;
@group(0) @binding(3) var divergence: texture_storage_3d<rgba16float, write>;

fn sampleAt(uvw: vec3f) -> vec3f { return textureSampleLevel(vel, velSampler, uvw, 0.0).xyz; }

@compute @workgroup_size(4, 4, 4)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (outside(id)) { return; }
  let uvw = uvwOf(id);
  let texel = 1.0 / GRID;
  let sum =
    sampleAt(uvw + vec3f(texel.x, 0.0, 0.0)).x - sampleAt(uvw - vec3f(texel.x, 0.0, 0.0)).x +
    sampleAt(uvw + vec3f(0.0, texel.y, 0.0)).y - sampleAt(uvw - vec3f(0.0, texel.y, 0.0)).y +
    sampleAt(uvw + vec3f(0.0, 0.0, texel.z)).z - sampleAt(uvw - vec3f(0.0, 0.0, texel.z)).z;
  textureStore(divergence, id, vec4f(sum * 0.5, 0.0, 0.0, 0.0));
}`;

const jacobiSource = (head: string, pressureIn: string, divergenceIn: string, pressureOut: string) => `${head}
@group(0) @binding(1) var ${pressureIn}: texture_3d<f32>;
@group(0) @binding(2) var ${pressureIn}Sampler: sampler;
@group(0) @binding(3) var ${divergenceIn}: texture_3d<f32>;
@group(0) @binding(4) var ${divergenceIn}Sampler: sampler;
@group(0) @binding(5) var ${pressureOut}: texture_storage_3d<rgba16float, write>;

fn sampleAt(uvw: vec3f) -> f32 { return textureSampleLevel(${pressureIn}, ${pressureIn}Sampler, uvw, 0.0).x; }

@compute @workgroup_size(4, 4, 4)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (outside(id)) { return; }
  let uvw = uvwOf(id);
  let texel = 1.0 / GRID;
  let sum =
    sampleAt(uvw + vec3f(texel.x, 0.0, 0.0)) + sampleAt(uvw - vec3f(texel.x, 0.0, 0.0)) +
    sampleAt(uvw + vec3f(0.0, texel.y, 0.0)) + sampleAt(uvw - vec3f(0.0, texel.y, 0.0)) +
    sampleAt(uvw + vec3f(0.0, 0.0, texel.z)) + sampleAt(uvw - vec3f(0.0, 0.0, texel.z));
  let pressure = (sum - textureSampleLevel(${divergenceIn}, ${divergenceIn}Sampler, uvw, 0.0).x) / 6.0;
  textureStore(${pressureOut}, id, vec4f(pressure, 0.0, 0.0, 0.0));
}`;

const projectSource = (head: string) => `${head}
@group(0) @binding(1) var vel: texture_3d<f32>;
@group(0) @binding(2) var velSampler: sampler;
@group(0) @binding(3) var pressure: texture_3d<f32>;
@group(0) @binding(4) var pressureSampler: sampler;
@group(0) @binding(5) var velOut: texture_storage_3d<rgba16float, write>;

fn velocityAt(uvw: vec3f) -> vec3f { return textureSampleLevel(vel, velSampler, uvw, 0.0).xyz; }
fn pressureAt(uvw: vec3f) -> f32 { return textureSampleLevel(pressure, pressureSampler, uvw, 0.0).x; }

@compute @workgroup_size(4, 4, 4)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (outside(id)) { return; }
  let uvw = uvwOf(id);
  let texel = 1.0 / GRID;
  let gradient = vec3f(
    pressureAt(uvw + vec3f(texel.x, 0.0, 0.0)) - pressureAt(uvw - vec3f(texel.x, 0.0, 0.0)),
    pressureAt(uvw + vec3f(0.0, texel.y, 0.0)) - pressureAt(uvw - vec3f(0.0, texel.y, 0.0)),
    pressureAt(uvw + vec3f(0.0, 0.0, texel.z)) - pressureAt(uvw - vec3f(0.0, 0.0, texel.z))) * 0.5;
  textureStore(velOut, id, vec4f(velocityAt(uvw) - gradient, 0.0));
}`;

const reactSource = (head: string, kind: FireKind) => `${head}
@group(0) @binding(1) var vel: texture_3d<f32>;
@group(0) @binding(2) var velSampler: sampler;
@group(0) @binding(3) var scalarIn: texture_3d<f32>;
@group(0) @binding(4) var scalarInSampler: sampler;
@group(0) @binding(5) var scalarOut: texture_storage_3d<rgba16float, write>;

@compute @workgroup_size(4, 4, 4)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (outside(id)) { return; }
  let uvw = uvwOf(id);
  let velocity = textureSampleLevel(vel, velSampler, uvw, 0.0).xyz;
  let previous = uvw + params.shift - velocity / SIZE * params.dt;
  let old = textureSampleLevel(scalarIn, scalarInSampler, previous, 0.0) * inside(previous);
  // Soot lingers after the flame has gone, which is what makes the smoke read.
  var soot = old.r * exp(-0.22 * params.dt);
  var heat = old.g * exp(-${kind === 'jet' ? '1.9' : kind === 'burst' ? '2.1' : kind === 'comet' ? '3.4' : '1.5'} * params.dt);
  var fuel = old.b * exp(-0.7 * params.dt);
  var age = old.a + params.dt;
  let position = positionOf(uvw);
${kind === 'jet' ? `  let local = positionOf(uvw) - SOURCE;
  let source = 1.0 - smoothstep(0.22, 0.42, length(local));
  let pulse = sin(params.time * 25.0 + position.x * 13.0) * 0.45 + 0.55;
  let injected = source * params.dt * pulse * params.ignition;
  fuel += injected * 8.0;
  heat += injected * 6.0;` : kind === 'burst' ? `  let local = positionOf(uvw) - SOURCE;
  let source = 1.0 - smoothstep(0.08, 0.36, length(local));
  let pulse = sin(params.time * 17.0 + position.y * 9.0) * 0.3 + 0.7;
  let injected = source * params.dt * pulse * params.ignition * 3.2;
  fuel += injected * 5.0;
  heat += injected * 7.5;
  soot += injected * 1.1;` : kind === 'comet' ? `  let local = positionOf(uvw) - SOURCE;
  let source = 1.0 - smoothstep(0.08, 0.42, length(local));
  let pulse = sin(params.time * 31.0 + position.x * 11.0) * 0.3 + 0.7;
  let injected = source * params.dt * pulse * params.ignition * 3.6;
  fuel += injected * 5.5;
  heat += injected * 8.0;
  soot += injected * 0.35;` : `  let local = positionOf(uvw) - SOURCE;
  let planar = length(local.xz);
  let source = (1.0 - smoothstep(0.1, 0.75, planar)) * (1.0 - smoothstep(0.02, 0.45, abs(local.y)));
  let pulse = sin(params.time * 10.0 + position.x * 7.0 + position.z * 5.0) * 0.35 + 0.65;
  let tongues = 0.83 + 0.38 * sin(local.x * 10.0 + local.z * 4.0 + params.time * 4.0);
  let bed = 1.0 - smoothstep(0.32, 0.97, planar);
  let feed = bed * (1.0 - smoothstep(0.04, 0.43, abs(local.y))) * tongues;
  let injected = mix(source * pulse, feed, params.tuning.w) * params.dt * params.ignition;
  fuel += injected * 4.5 * params.tuning.z;
  heat += injected * 4.4 * params.tuning.x;
  soot += injected * 0.8 * params.tuning.z;`}
  let burning = smoothstep(0.1, 0.28, heat);
  let consumed = min(fuel, fuel * burning * params.dt * 4.2);
  fuel -= consumed;
  heat += consumed * 2.4 * params.tuning.x;
  soot += consumed * ${kind === 'jet' ? '0.5' : kind === 'burst' ? '1.3' : kind === 'comet' ? '0.7' : '1.7'};
  age = mix(age, 0.0, clamp(injected * 12.0, 0.0, 1.0));
  // The jet's nozzle is on the wall; damping there would delete the fuel the
  // moment it is injected, leaving only what drifts inward.
  let boundary = ${kind === 'jet' || kind === 'comet' ? 'mix(boundaryOf(uvw), 1.0, 1.0 - smoothstep(0.0, 0.35, uvw.x))' : 'boundaryOf(uvw)'};
  textureStore(scalarOut, id, vec4f(
    clamp(soot, 0.0, 6.0), clamp(heat, 0.0, 4.0), clamp(fuel, 0.0, 3.0), age) * boundary);
}`;

const vertexSource = /* wgsl */ `
attribute position: vec3f;
uniform worldViewProjection: mat4x4f;
varying vLocal: vec3f;

@vertex fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.vLocal = vertexInputs.position;
  vertexOutputs.position = uniforms.worldViewProjection * vec4f(vertexInputs.position, 1.0);
}`;

const fragmentSource = (world: readonly [number, number, number], steps: number, kind: FireKind) => /* wgsl */ `
varying vLocal: vec3f;
uniform boxInverse: mat4x4f;
uniform brightness: f32;
uniform smoke: f32;
uniform emission: f32;
uniform time: f32;
uniform cameraPosition: vec3f;
var sim: texture_3d<f32>;
var swirl: texture_3d<f32>;
var simSampler: sampler;

fn boundaryOf(uvw: vec3f) -> f32 {
  let edge = min(uvw, vec3f(1.0) - uvw);
  // A wide fade: smoke must die out well before it reaches the box wall,
  // otherwise the volume ends in a straight, visible edge.
  return smoothstep(0.0, 0.16, min(edge.x, min(edge.y, edge.z)));
}

// Match the lab's ACES exposure and sRGB output. ShaderMaterial does not apply
// three.js's display transform; sending raw linear light made gold look brown.
fn displayLight(light: vec3f) -> vec3f {
  let inputMatrix = mat3x3f(
    vec3f(0.59719, 0.07600, 0.02840),
    vec3f(0.35458, 0.90834, 0.13383),
    vec3f(0.04823, 0.01566, 0.83777));
  let outputMatrix = mat3x3f(
    vec3f(1.60475, -0.10208, -0.00327),
    vec3f(-0.53108, 1.10813, -0.07276),
    vec3f(-0.07367, -0.00605, 1.07602));
  let exposed = inputMatrix * (max(light, vec3f(0.0)) * (0.9 / 0.6));
  let a = exposed * (exposed + 0.0245786) - 0.000090537;
  let b = exposed * (0.983729 * (exposed + 0.4329510)) + 0.238081;
  let mapped = clamp(outputMatrix * (a / b), vec3f(0.0), vec3f(1.0));
  return mix(mapped * 12.92, 1.055 * pow(mapped, vec3f(1.0 / 2.4)) - 0.055, step(vec3f(0.0031308), mapped));
}

@fragment fn main(input: FragmentInputs) -> FragmentOutputs {
  let origin = (uniforms.boxInverse * vec4f(uniforms.cameraPosition, 1.0)).xyz;
  let direction = normalize(fragmentInputs.vLocal - origin);
  let a = (vec3f(-0.5) - origin) / direction;
  let b = (vec3f(0.5) - origin) / direction;
  let near = min(a, b);
  let far = max(a, b);
  let entry = max(max(near.x, near.y), max(near.z, 0.0));
  let exit = min(far.x, min(far.y, far.z));
  if (exit <= entry) { discard; }
  let step = (exit - entry) / ${steps}.0;
  let opticalStep = step * length(direction * vec3f(${decimal(world[0])}, ${decimal(world[1])}, ${decimal(world[2])}));
  let jitter = fract(sin(dot(fragmentInputs.position.xy, vec2f(12.9898, 78.233))) * 43758.5453);
  var distance = entry + step * jitter;
  var transmission = 1.0;
  var fireLight = vec3f(0.0);
  var smokeLight = vec3f(0.0);
  for (var i: i32 = 0; i < ${steps}; i = i + 1) {
    let p = origin + direction * distance;
    let uvw = p + vec3f(0.5);
    // The box starts at the hand, so its near end sits just in front of the
    // lens. Fading there stops the flame smearing a thin wash over the view.
    let cameraGap = length((p - origin) * vec3f(${decimal(world[0])}, ${decimal(world[1])}, ${decimal(world[2])}));
    let nearFade = smoothstep(0.15, 0.9, cameraGap);
    let state = textureSampleLevel(sim, simSampler, uvw, 0.0);
    // A jet thins out at its far end instead of ending in a wall of smoke.
    // Contacts fade spherically before reaching the cubic simulation boundary.
    let envelope = ${kind === 'burst' ? '1.0 - smoothstep(0.30, 0.49, length(p))' : kind === 'comet' ? 'smoothstep(0.0, 0.4, uvw.x)' : '1.0'};
    let edge = envelope * boundaryOf(uvw) * (1.0 - ${kind === 'jet' ? '1.0' : '0.0'} * smoothstep(0.76, 0.98, uvw.x));
    let density = state.r * edge;
    // The swirl field is what breaks the flame into curling tongues; without
    // it the volume reads as one soft blob.
    // Mirror the non-periodic curl texture. A plain fract() wrap creates a
    // sharp seam through the middle of the flame at uvw = 0.5.
    let flowUV = uvw * 2.0 + vec3f(uniforms.time * 0.025, uniforms.time * -0.07, 0.0);
    let detailUV = vec3f(1.0) - abs(2.0 * fract(flowUV * 0.5) - vec3f(1.0));
    let plume = textureSampleLevel(swirl, simSampler, detailUV, 0.0).x;
    // Give impacts and surface fire the same tip breakup as the jet.
    let detail = mix(0.28, 1.12, smoothstep(-0.85, 0.85, plume));
    let temperature = state.g * edge * detail;
    let heat = clamp(temperature * 0.72, 0.0, 1.0);
    // Deep orange first, then gold; white is reserved for the hottest core.
    var color = mix(vec3f(0.55, 0.012, 0.001), vec3f(1.0, 0.19, 0.007), smoothstep(0.04, 0.32, heat));
    color = mix(color, vec3f(1.0, 0.62, 0.025), smoothstep(0.3, 0.65, heat));
    color = mix(color, vec3f(1.0, 0.72, 0.16), smoothstep(0.82, 1.0, heat));
    // A high floor keeps the faint outer haze out: only gas hot enough to read
    // as flame emits, instead of every wisp tinting the screen brown.
    let fire = smoothstep(0.18, 0.45, temperature) * (temperature / (temperature + 0.8));
    let shadowDensity = textureSampleLevel(sim, simSampler, clamp(uvw + vec3f(-0.055, 0.06, 0.035), vec3f(0.0), vec3f(1.0)), 0.0).r;
    let shadow = exp(-shadowDensity * 1.3);
    let smokeColor = mix(vec3f(0.08, 0.1, 0.12), vec3f(0.46, 0.5, 0.52), shadow);
    // Soot only darkens where it is thick. Gating on density keeps the thin
    // outer wisps from laying a grey veil over the whole arena.
    let sootGate = smoothstep(0.5, 1.4, density);
    let smokeExtinction = density * uniforms.smoke * 0.65 * sootGate;
    let extinction = nearFade * (smokeExtinction + temperature * 0.06);
    let opacity = 1.0 - exp(-extinction * opticalStep);
    smokeLight += transmission * smokeColor * opacity * smokeExtinction / max(smokeExtinction + temperature * 0.06, 0.0001);
    fireLight += nearFade * transmission * color * fire * opticalStep * uniforms.emission * uniforms.brightness;
    transmission *= 1.0 - opacity;
    distance += step;
  }
  let alpha = clamp(1.0 - transmission, 0.0, 1.0);
  // Premultiplied radiance: flame adds light, soot attenuates the scene.
  // Tone-map smoke before premultiplying to keep faint wisps faint.
  let smokeColor = displayLight(smokeLight / max(alpha, 0.0001)) * alpha;
  fragmentOutputs.color = vec4f(min(displayLight(fireLight) + smokeColor, vec3f(1.0)), alpha);
}`;

const readbackSource = (head: string, grid: readonly [number, number, number]) => `${head}
@group(0) @binding(1) var src: texture_3d<f32>;
@group(0) @binding(2) var srcSampler: sampler;
@group(0) @binding(3) var<storage, read_write> out: array<vec4f>;

@compute @workgroup_size(4, 4, 4)
fn main(@builtin(global_invocation_id) id: vec3u) {
  if (outside(id)) { return; }
  const CELLS_X = ${grid[0]}u;
  const CELLS_Y = ${grid[1]}u;
  let state = textureSampleLevel(src, srcSampler, uvwOf(id), 0.0);
  out[id.x + id.y * CELLS_X + id.z * CELLS_X * CELLS_Y] = state;
}`;

type Buffers = { scalarA: RawTexture3D; scalarB: RawTexture3D };

let volumesCreated = 0;

export class FireVolume {
  private constructor(
    private scene: Scene,
    private engine: WebGPUEngine,
    private options: FireVolumeOptions,
    private box: Mesh,
    private material: ShaderMaterial,
    private textures: RawTexture3D[],
    private params: UniformBuffer,
    private kernels: {
      clear: ComputeShader[];
      swirl: ComputeShader;
      advect: ComputeShader;
      divergence: ComputeShader;
      jacobiAB: ComputeShader;
      jacobiBA: ComputeShader;
      project: ComputeShader;
      react: ComputeShader;
    },
    private fields: Buffers & {
      velocityA: RawTexture3D; velocityB: RawTexture3D;
      divergence: RawTexture3D; pressureA: RawTexture3D; pressureB: RawTexture3D;
    },
    private sampler: TextureSampler,
    private headerText: string,
  ) {}

  private ignition = 0;
  private time = 0;
  private steps = 0;
  private active = false;
  private idle = 0;
  private errors: string[] = [];
  private enabled = true;
  private currentScalar: RawTexture3D | undefined;
  private readback: { kernel: ComputeShader; buffer: StorageBuffer } | undefined;
  private readsA = true;
  private previousPosition: Vector3 | undefined;

  static async create(scene: Scene, engine: WebGPUEngine, options: FireVolumeOptions): Promise<FireVolume | undefined> {
    if (!engine.isWebGPU) return undefined;
    const [gx, gy, gz] = options.grid;
    const [wx, wy, wz] = options.world;
    const source = options.kind === 'jet'
      ? new Vector3(-wx / 2 + 0.5, 0, 0)
      : options.kind === 'comet'
        ? new Vector3(wx / 2 - COMET_HEAD, 0, 0)
        : options.kind === 'surface'
        ? new Vector3(0, -wy / 2 + (options.plume ? 0.48 : 0.16), 0)
        : Vector3.Zero();
    const head = header(options.grid, options.world, source);

    const sampler = new TextureSampler().setParameters(
      Constants.TEXTURE_CLAMP_ADDRESSMODE,
      Constants.TEXTURE_CLAMP_ADDRESSMODE,
      Constants.TEXTURE_CLAMP_ADDRESSMODE,
      1,
      Texture.BILINEAR_SAMPLINGMODE,
    );
    const textures: RawTexture3D[] = [];
    const storage = (name: string) => {
      const texture = new RawTexture3D(
        null, gx, gy, gz,
        Constants.TEXTUREFORMAT_RGBA, scene,
        false, false, Texture.BILINEAR_SAMPLINGMODE,
        Constants.TEXTURETYPE_HALF_FLOAT,
        Constants.TEXTURE_CREATIONFLAG_STORAGE,
      );
      texture.name = `${name} ${volumesCreated}`;
      textures.push(texture);
      return texture;
    };
    const velocityA = storage('fire velocity A');
    const velocityB = storage('fire velocity B');
    const scalarA = storage('fire scalar A');
    const scalarB = storage('fire scalar B');
    const divergence = storage('fire divergence');
    const pressureA = storage('fire pressure A');
    const pressureB = storage('fire pressure B');
    const swirl = storage('fire swirl');

    const params = new UniformBuffer(engine, undefined, true, `fire volume params ${volumesCreated}`);
    params.addUniform('time', 1);
    params.addUniform('dt', 1);
    params.addUniform('ignition', 1);
    params.addUniform('turbulence', 1);
    params.addUniform('shift', 3);
    params.addUniform('tuning', 4);
    params.update();

    const make = (name: string, sourceText: string, mapping: Record<string, { group: number; binding: number }>, withParams = true) => {
      // Automatic layout only: Babylon 9.32's explicit-layout parser reads
      // `texture_storage_3d` as a 2D view and rejects the pipeline. Automatic
      // layout drops unread bindings, so only kernels that use `params` bind it.
      const kernel = new ComputeShader(`${name} ${volumesCreated}`, engine, { computeSource: sourceText }, {
        bindingsMapping: withParams ? { params: { group: 0, binding: 0 }, ...mapping } : mapping,
      });
      if (withParams) kernel.setUniformBuffer('params', params);
      return kernel;
    };

    const clearA = make('fire clear a', clearSource(head, ['velocityA', 'velocityB', 'scalarA', 'scalarB']), {
      velocityA: { group: 0, binding: 1 }, velocityB: { group: 0, binding: 2 },
      scalarA: { group: 0, binding: 3 }, scalarB: { group: 0, binding: 4 },
    }, false);
    clearA.setStorageTexture('velocityA', velocityA);
    clearA.setStorageTexture('velocityB', velocityB);
    clearA.setStorageTexture('scalarA', scalarA);
    clearA.setStorageTexture('scalarB', scalarB);

    const clearB = make('fire clear b', clearSource(head, ['divergence', 'pressureA', 'pressureB']), {
      divergence: { group: 0, binding: 1 }, pressureA: { group: 0, binding: 2 },
      pressureB: { group: 0, binding: 3 },
    }, false);
    clearB.setStorageTexture('divergence', divergence);
    clearB.setStorageTexture('pressureA', pressureA);
    clearB.setStorageTexture('pressureB', pressureB);

    const swirlKernel = make('fire swirl fill', swirlSource(head), { swirl: { group: 0, binding: 1 } }, false);
    swirlKernel.setStorageTexture('swirl', swirl);

    const advect = make('fire advect', advectSource(head, options.kind), {
      velIn: { group: 0, binding: 1 }, velInSampler: { group: 0, binding: 2 },
      scalarIn: { group: 0, binding: 3 }, scalarInSampler: { group: 0, binding: 4 },
      swirlTex: { group: 0, binding: 5 }, swirlSampler: { group: 0, binding: 6 },
      velOut: { group: 0, binding: 7 },
    });
    advect.setTexture('velIn', velocityA, false);
    advect.setTextureSampler('velInSampler', sampler);
    advect.setTexture('scalarIn', scalarA, false);
    advect.setTextureSampler('scalarInSampler', sampler);
    advect.setTexture('swirlTex', swirl, false);
    advect.setTextureSampler('swirlSampler', sampler);
    advect.setStorageTexture('velOut', velocityB);

    const divergenceKernel = make('fire divergence', divergenceSource(head), {
      vel: { group: 0, binding: 1 }, velSampler: { group: 0, binding: 2 },
      divergence: { group: 0, binding: 3 },
    }, false);
    divergenceKernel.setTexture('vel', velocityB, false);
    divergenceKernel.setTextureSampler('velSampler', sampler);
    divergenceKernel.setStorageTexture('divergence', divergence);

    const jacobiAB = make('fire jacobi ab', jacobiSource(head, 'pressureA', 'divergence', 'pressureB'), {
      pressureA: { group: 0, binding: 1 }, pressureASampler: { group: 0, binding: 2 },
      divergence: { group: 0, binding: 3 }, divergenceSampler: { group: 0, binding: 4 },
      pressureB: { group: 0, binding: 5 },
    }, false);
    jacobiAB.setTexture('pressureA', pressureA, false);
    jacobiAB.setTextureSampler('pressureASampler', sampler);
    jacobiAB.setTexture('divergence', divergence, false);
    jacobiAB.setTextureSampler('divergenceSampler', sampler);
    jacobiAB.setStorageTexture('pressureB', pressureB);

    const jacobiBA = make('fire jacobi ba', jacobiSource(head, 'pressureB', 'divergence', 'pressureA'), {
      pressureB: { group: 0, binding: 1 }, pressureBSampler: { group: 0, binding: 2 },
      divergence: { group: 0, binding: 3 }, divergenceSampler: { group: 0, binding: 4 },
      pressureA: { group: 0, binding: 5 },
    }, false);
    jacobiBA.setTexture('pressureB', pressureB, false);
    jacobiBA.setTextureSampler('pressureBSampler', sampler);
    jacobiBA.setTexture('divergence', divergence, false);
    jacobiBA.setTextureSampler('divergenceSampler', sampler);
    jacobiBA.setStorageTexture('pressureA', pressureA);

    const project = make('fire project', projectSource(head), {
      vel: { group: 0, binding: 1 }, velSampler: { group: 0, binding: 2 },
      pressure: { group: 0, binding: 3 }, pressureSampler: { group: 0, binding: 4 },
      velOut: { group: 0, binding: 5 },
    }, false);
    project.setTexture('vel', velocityB, false);
    project.setTextureSampler('velSampler', sampler);
    project.setTexture('pressure', pressureA, false);
    project.setTextureSampler('pressureSampler', sampler);
    project.setStorageTexture('velOut', velocityA);

    const react = make('fire react', reactSource(head, options.kind), {
      vel: { group: 0, binding: 1 }, velSampler: { group: 0, binding: 2 },
      scalarIn: { group: 0, binding: 3 }, scalarInSampler: { group: 0, binding: 4 },
      scalarOut: { group: 0, binding: 5 },
    });
    react.setTexture('vel', velocityA, false);
    react.setTextureSampler('velSampler', sampler);
    react.setStorageTexture('scalarOut', scalarB);
    react.setTexture('scalarIn', scalarA, false);
    react.setTextureSampler('scalarInSampler', sampler);

    const material = new ShaderMaterial(`fire volume material ${volumesCreated}`, scene, {
      vertexSource, fragmentSource: fragmentSource(options.world, options.steps, options.kind),
    }, {
      attributes: ['position'],
      uniforms: ['worldViewProjection', 'boxInverse', 'brightness', 'smoke', 'emission', 'time', 'cameraPosition'],
      samplers: ['simSampler'],
      needAlphaBlending: true,
      shaderLanguage: ShaderLanguage.WGSL,
    });
    material.setTexture('sim', scalarA);
    material.setTexture('swirl', swirl);
    material.setTextureSampler('simSampler', sampler);
    material.setFloat('brightness', options.brightness);
    material.setFloat('smoke', options.smoke);
    material.setFloat('emission', options.emission);
    material.setFloat('time', 0);
    material.setMatrix('boxInverse', Matrix.Identity());
    material.backFaceCulling = true;
    material.cullBackFaces = false; // March the exit face, even from inside.
    material.disableDepthWrite = true;
    material.alphaMode = Constants.ALPHA_PREMULTIPLIED_PORTERDUFF;
    material.needDepthPrePass = false;

    const box = MeshBuilder.CreateBox(`fire volume ${options.kind} ${volumesCreated}`, { size: 1 }, scene);
    box.material = material;
    box.scaling.set(wx, wy, wz);
    box.rotationQuaternion = Quaternion.Identity();
    box.isPickable = false;
    box.alwaysSelectAsActiveMesh = true;
    box.setEnabled(false);

    const volume = new FireVolume(
      scene, engine, options, box, material, textures, params,
      {
        clear: [clearA, clearB], swirl: swirlKernel, advect, divergence: divergenceKernel,
        jacobiAB, jacobiBA, project, react,
      },
      { velocityA, velocityB, scalarA, scalarB, divergence, pressureA, pressureB },
      sampler,
      head,
    );
    for (const kernel of [clearA, clearB, swirlKernel, advect, divergenceKernel, jacobiAB, jacobiBA, project, react]) {
      kernel.onError = (_effect, message) => volume.errors.push(`${kernel.name}: ${message}`);
    }
    volumesCreated++;
    // Initialize every instance, including pooled impacts and ground fires.
    // Poll with a deadline: dispatchWhenReady's retry timer otherwise survives
    // a timeout and can access textures after they have been disposed.
    try {
      await waitForFireKernels([clearA, clearB, swirlKernel, advect, divergenceKernel,
        jacobiAB, jacobiBA, project, react], () => volume.errors);
      const groups = [Math.ceil(gx / 4), Math.ceil(gy / 4), Math.ceil(gz / 4)] as const;
      for (const kernel of [clearA, clearB, swirlKernel]) {
        if (!kernel.dispatch(...groups)) throw new Error('Could not initialize ' + kernel.name);
      }
    } catch (error) {
      volume.dispose();
      throw error;
    }
    volume.currentScalar = scalarA;
    return volume;
  }

  get snapshot() {
    return {
      kind: this.options.kind,
      enabled: this.enabled,
      active: this.active,
      steps: this.steps,
      ignition: this.ignition,
      grid: [...this.options.grid],
      cells: this.options.grid[0] * this.options.grid[1] * this.options.grid[2],
      errors: [...this.errors],
    };
  }

  /** Dev only: copy the gas field to a storage buffer and return its totals. */
  async readFields() {
    const [gx, gy, gz] = this.options.grid;
    const [wx] = this.options.world;
    const cells = gx * gy * gz;
    if (!this.currentScalar) return { soot: 0, heat: 0, fuel: 0, heatCenter: null, forwardHeat: 0 };
    if (!this.readback) {
      const kernel = new ComputeShader('fire readback', this.engine, { computeSource: readbackSource(this.headerText, this.options.grid) }, {
        bindingsMapping: { src: { group: 0, binding: 1 }, srcSampler: { group: 0, binding: 2 }, out: { group: 0, binding: 3 } },
      });
      const buffer = new StorageBuffer(this.engine, cells * 16);
      kernel.setTexture('src', this.currentScalar, false);
      kernel.setTextureSampler('srcSampler', this.sampler);
      kernel.setStorageBuffer('out', buffer);
      this.readback = { kernel, buffer };
    }
    this.readback.kernel.setTexture('src', this.currentScalar, false);
    await this.readback.kernel.dispatchWhenReady(Math.ceil(gx / 4), Math.ceil(gy / 4), Math.ceil(gz / 4));
    const bytes = await this.readback.buffer.read(0, cells * 16, undefined, true);
    const values = new Float32Array(bytes.buffer, bytes.byteOffset, cells * 4);
    let soot = 0, heat = 0, fuel = 0, heatX = 0, forwardHeat = 0;
    for (let i = 0; i < cells; i++) {
      const cellSoot = values[i * 4], cellHeat = values[i * 4 + 1], cellFuel = values[i * 4 + 2];
      soot += cellSoot; heat += cellHeat; fuel += cellFuel;
      if (cellHeat > 0) {
        const x = i % gx;
        const worldX = ((x + 0.5) / gx - 0.5) * wx;
        heatX += cellHeat * worldX;
        if (worldX > -wx / 2 + 1.5) forwardHeat += cellHeat;
      }
    }
    return {
      soot, heat, fuel,
      heatCenter: heat > 0 ? heatX / heat : null,
      forwardHeat,
    };
  }

  /** Point the volume along `aim`; bursts and surface fires stay axis-aligned. */
  place(position: Vector3, aim?: Vector3) {
    if (aim) {
      // A jet's SOURCE is half a metre inside the rear face, a comet's just inside the front. Offset
      // once, here, so that source (not the box wall) lands exactly at the caller's position.
      Quaternion.FromUnitVectorsToRef(Vector3.Right(), aim, this.box.rotationQuaternion!);
      const offset = this.options.kind === 'comet' ? -(this.options.world[0] / 2 - COMET_HEAD) : this.options.world[0] / 2 - 0.5;
      this.box.position.copyFrom(position).addInPlace(aim.scale(offset));
    } else {
      this.box.position.copyFrom(position);
      this.box.rotationQuaternion!.copyFromFloats(0, 0, 0, 1);
    }
  }

  hide() {
    this.box.setEnabled(false);
    this.active = false;
  }

  /** Move and scale a lab emitter with its parent without advecting the local gas. */
  attach(parent: import('@babylonjs/core').TransformNode) {
    this.box.parent = parent;
    this.box.alphaIndex = 1;
  }

  step(dt: number, ignition: number, tuning: FireTuning = neutral) {
    if (!this.enabled) { this.box.setEnabled(false); return; }
    this.ignition = ignition;
    this.active = ignition > 0.001;
    this.idle = this.active ? 0 : this.idle + dt;
    // Keep the box alive while the smoke clears, then stop paying for it.
    if (!this.active && this.idle > 1.4) { this.box.setEnabled(false); return; }
    this.box.setEnabled(true);
    this.box.computeWorldMatrix(true);
    this.box.getWorldMatrix().invertToRef(this.inverse);
    this.material.setMatrix('boxInverse', this.inverse);
    this.material.setVector3('cameraPosition', this.scene.activeCamera!.globalPosition);
    this.material.setFloat('time', this.time);

    // Still refresh the ray origin and inverse transform when orbiting a paused effect.
    if (this.options.plume && dt === 0 && this.steps > 0) return;
    this.params.updateFloat('time', this.time);
    this.params.updateFloat('dt', dt);
    this.params.updateFloat('ignition', ignition);
    this.params.updateFloat('turbulence', tuning.turbulence);
    this.params.updateFloat4('tuning', tuning.temperature, tuning.buoyancy, tuning.density, this.options.plume ? 1 : 0);
    const position = this.box.position;
    // The solver shifts in box axes; a box aimed along a shot must rotate the world move into them.
    const worldShift = this.previousPosition ? position.subtract(this.previousPosition) : Vector3.Zero();
    const shift = worldShift.applyRotationQuaternion(Quaternion.Inverse(this.box.rotationQuaternion!));
    this.params.updateFloat3('shift', shift.x / this.options.world[0], shift.y / this.options.world[1], shift.z / this.options.world[2]);
    this.params.update();
    this.previousPosition = position.clone();

    const [gx, gy, gz] = this.options.grid;
    const groups = Math.ceil(gx / 4), y = Math.ceil(gy / 4), z = Math.ceil(gz / 4);
    this.kernels.advect.dispatch(groups, y, z);
    this.kernels.divergence.dispatch(groups, y, z);
    for (let i = 0; i < this.options.pressure; i++) {
      (i % 2 ? this.kernels.jacobiBA : this.kernels.jacobiAB).dispatch(groups, y, z);
    }
    this.kernels.project.dispatch(groups, y, z);
    this.kernels.react.dispatch(groups, y, z);

    // The reaction wrote into the opposite scalar buffer; make it the texture
    // both the next reaction and the renderer read, then swap.
    this.readsA = !this.readsA;
    const read = this.readsA ? this.fields.scalarA : this.fields.scalarB;
    const write = this.readsA ? this.fields.scalarB : this.fields.scalarA;
    this.kernels.react.setTexture('scalarIn', read, false);
    this.kernels.react.setStorageTexture('scalarOut', write);
    this.kernels.advect.setTexture('scalarIn', read, false);
    this.material.setTexture('sim', read);
    this.currentScalar = read;
    this.time += dt;
    this.steps++;
  }

  private inverse = Matrix.Identity();

  setEnabled(value: boolean) {
    this.enabled = value;
    if (!value) this.box.setEnabled(false);
  }

  get isEnabled() { return this.enabled; }

  clear() {
    const [gx, gy, gz] = this.options.grid;
    const groups = Math.ceil(gx / 4);
    this.kernels.clear[0].dispatch(groups, Math.ceil(gy / 4), Math.ceil(gz / 4));
    this.kernels.clear[1].dispatch(groups, Math.ceil(gy / 4), Math.ceil(gz / 4));
    this.readsA = true;
    this.kernels.react.setTexture('scalarIn', this.fields.scalarA, false);
    this.kernels.react.setStorageTexture('scalarOut', this.fields.scalarB);
    this.kernels.advect.setTexture('scalarIn', this.fields.scalarA, false);
    this.material.setTexture('sim', this.fields.scalarA);
    this.currentScalar = this.fields.scalarA;
    this.ignition = 0; this.time = 0; this.steps = 0; this.idle = 0;
    this.previousPosition = undefined;
    this.hide();
  }

  dispose() {
    this.box.dispose();
    this.material.dispose();
    for (const texture of this.textures) texture.dispose();
    this.params.dispose();
    this.readback?.buffer.dispose();
  }
}

export const JET: Omit<FireVolumeOptions, 'probe'> = {
  grid: [48, 24, 24], world: [5, 2.8, 2.8], kind: 'jet',
  steps: 64, pressure: 6, brightness: 0.8, smoke: 0.12, emission: 3.1,
};
export const BURST: Omit<FireVolumeOptions, 'probe'> = {
  grid: [24, 24, 24], world: [1.3, 1.3, 1.3], kind: 'burst',
  steps: 32, pressure: 2, brightness: 0.5, smoke: 0.2, emission: 1.8,
};
/** Metres from a comet box's front face to its source: the fireball's head. */
const COMET_HEAD = 0.45;
export const COMET: Omit<FireVolumeOptions, 'probe'> = {
  grid: [48, 20, 20], world: [3.6, 1.5, 1.5], kind: 'comet',
  steps: 48, pressure: 4, brightness: 0.9, smoke: 0.14, emission: 3.4,
};
/** The great fireball: one comet about twice the size, its own slot so shots never steal it. */
export const GREAT_COMET: Omit<FireVolumeOptions, 'probe'> = {
  grid: [56, 28, 28], world: [6.4, 3.0, 3.0], kind: 'comet',
  steps: 56, pressure: 4, brightness: 0.9, smoke: 0.16, emission: 3.6,
};
const SURFACE: Omit<FireVolumeOptions, 'probe'> = {
  grid: [24, 18, 24], world: [1.5, 1.0, 1.5], kind: 'surface',
  steps: 24, pressure: 2, brightness: 0.85, smoke: 0.25, emission: 4.0,
};

const BURST_POOL = 4;
const COMET_POOL = 3;
const SURFACE_POOL = 4;
const BURST_TTL = 1.1;

export interface FireHandle {
  move(position: Vector3): void;
  setStrength(strength: number): void;
  dispose(): void;
}

type BurstSlot = {
  volume: FireVolume;
  active: boolean;
  follow: boolean;
  age: number;
  ttl: number;
  strength: number;
  position: Vector3;
  generation: number;
  acquired: number;
};

type CometSlot = {
  volume: FireVolume;
  active: boolean;
  strength: number;
  position: Vector3;
  aim: Vector3;
  generation: number;
  acquired: number;
  /** Seconds since the shot ended: the head stops feeding and the tail burns out in place. */
  dying: number;
  /** The great fireball's slot. */
  great: boolean;
};

type SurfaceSlot = {
  volume: FireVolume;
  active: boolean;
  acquired: number;
  generation: number;
};

/**
 * A bounded pool for contacts, projectile wakes and burning ground. Hand
 * gathering uses the compact flame shader, never a damage-free forward jet.
 */
export class FireVolumes {
  private constructor(
    private bursts: BurstSlot[],
    private surfaces: SurfaceSlot[],
    private comets: CometSlot[],
  ) {}

  private enabled = true;
  private acquisition = 0;

  static async create(scene: Scene, engine: WebGPUEngine): Promise<FireVolumes | undefined> {
    if (!engine.isWebGPU) return undefined;
    const created: FireVolume[] = [];
    try {
      // Settle all siblings before cleanup so a failed allocation cannot leak
      // another volume which finishes initialization after the rejection.
      const allocate = async (options: FireVolumeOptions) => {
        const volume = await FireVolume.create(scene, engine, options);
        if (!volume) throw new Error('The fire volume pool could not start');
        created.push(volume);
        return volume;
      };
      const allocations = await Promise.allSettled([
        ...Array.from({ length: BURST_POOL }, () => allocate(BURST)),
        ...Array.from({ length: SURFACE_POOL }, () => allocate(SURFACE)),
        ...Array.from({ length: COMET_POOL }, () => allocate(COMET)),
        allocate(GREAT_COMET),
      ]);
      const failed = allocations.find(entry => entry.status === 'rejected');
      if (failed?.status === 'rejected') throw failed.reason;
      const volumes = allocations.map(entry => (entry as PromiseFulfilledResult<FireVolume>).value);
      const bursts = volumes.slice(0, BURST_POOL), surfaces = volumes.slice(BURST_POOL, BURST_POOL + SURFACE_POOL);
      const comets = volumes.slice(BURST_POOL + SURFACE_POOL);
      return new FireVolumes(
        bursts.map((volume) => ({ volume: volume!, active: false, follow: false, age: 0, ttl: BURST_TTL, strength: 1, position: new Vector3(), generation: 0, acquired: 0 })),
        surfaces.map((volume) => ({ volume: volume!, active: false, acquired: 0, generation: 0 })),
        comets.map((volume, i) => ({ volume: volume!, active: false, strength: 1, position: new Vector3(), aim: Vector3.Right(), generation: 0, acquired: 0, dying: -1, great: i === COMET_POOL })),
      );
    } catch (error) {
      for (const volume of created) volume.dispose();
      throw error;
    }
  }

  get snapshot() {
    const volumes = [...this.bursts.map(slot => slot.volume), ...this.surfaces.map(slot => slot.volume), ...this.comets.map(slot => slot.volume)];
    return {
      enabled: this.enabled,
      mode: 'gather-release',
      initialized: volumes.length,
      steps: volumes.reduce((sum, volume) => sum + volume.snapshot.steps, 0),
      errors: volumes.flatMap(volume => volume.snapshot.errors),
      bursts: this.bursts.filter(slot => slot.active && !slot.follow).length,
      trails: this.bursts.filter(slot => slot.active && slot.follow).length,
      surfaces: this.surfaces.filter(slot => slot.active).length,
      comets: this.comets.filter(slot => slot.active).length,
      /** Where each live comet's head is, for look-dev captures. */
      cometHeads: this.comets.filter(slot => slot.active).map(slot => ({ x: slot.position.x, y: slot.position.y, z: slot.position.z, dying: slot.dying })),
    };
  }

  async readFields() {
    const volumes = [...this.bursts.map(slot => slot.volume), ...this.surfaces.map(slot => slot.volume), ...this.comets.map(slot => slot.volume)];
    const fields = await Promise.all(volumes.map(volume => volume.readFields()));
    return fields.reduce((sum, field) => ({ soot: sum.soot + field.soot, heat: sum.heat + field.heat, fuel: sum.fuel + field.fuel }), { soot: 0, heat: 0, fuel: 0 });
  }

  get isEnabled() { return this.enabled; }

  setEnabled(value: boolean) {
    this.enabled = value;
    for (const slot of this.bursts) slot.volume.setEnabled(value);
    for (const slot of this.surfaces) slot.volume.setEnabled(value);
    for (const slot of this.comets) slot.volume.setEnabled(value);
  }

  /** Step world-space effects. Charging alone never emits a forward jet. */
  update(dt: number) {
    if (!this.enabled) return;

    for (const slot of this.bursts) {
      if (!slot.active) { slot.volume.hide(); continue; }
      if (!slot.follow) {
        slot.age += dt;
        if (slot.age >= slot.ttl) { slot.active = false; slot.volume.hide(); continue; }
      }
      slot.volume.place(slot.position);
      const fade = slot.follow ? 1 : Math.max(0, 1 - slot.age / slot.ttl);
      // A contact is an impulse, not a miniature flamethrower for its full TTL.
      const emission = slot.follow || slot.age < 0.12 ? slot.strength * fade * fade : 0;
      slot.volume.step(dt, emission);
    }

    for (const slot of this.surfaces) {
      if (!slot.active) { slot.volume.hide(); continue; }
      slot.volume.step(dt, 0.85);
    }

    for (const slot of this.comets) {
      if (!slot.active) { slot.volume.hide(); continue; }
      if (slot.dying >= 0) {
        // The shot is gone: hold the box still and let the tail burn out instead of vanishing.
        slot.dying += dt;
        if (slot.dying > 0.5) { slot.active = false; slot.volume.hide(); continue; }
        slot.volume.step(dt, 0);
        continue;
      }
      slot.volume.place(slot.position, slot.aim);
      slot.volume.step(dt, slot.strength);
    }
  }

  /** A short, outward blast at a contact point. */
  burst(position: Vector3, strength = 1) {
    if (!this.enabled) return;
    const slot = this.bursts.find((entry) => !entry.active) ?? this.bursts.reduce((a, b) => (a.acquired < b.acquired ? a : b));
    slot.active = true; slot.follow = false; slot.age = 0; slot.ttl = BURST_TTL;
    slot.strength = strength; slot.position.copyFrom(position); slot.generation++;
    slot.acquired = ++this.acquisition;
    slot.volume.clear();
    slot.volume.place(position);
  }

  /**
   * A comet volume aimed along a fire projectile: a burning head with the flame it sheds trailing
   * behind. Without an aim (or with every comet busy) it falls back to a small burst-sized follower.
   */
  follow(position: Vector3, aim?: Vector3, great = false): FireHandle {
    const pool = this.comets.filter((entry) => entry.great === great);
    const comet = aim && (pool.find((entry) => !entry.active) ?? pool.find((entry) => entry.dying >= 0));
    if (comet) {
      comet.active = true; comet.dying = -1; comet.strength = 1; comet.generation++;
      comet.acquired = ++this.acquisition;
      comet.position.copyFrom(position); comet.aim.copyFrom(aim!).normalize();
      const generation = comet.generation;
      comet.volume.clear();
      comet.volume.place(comet.position, comet.aim);
      return {
        move: (next) => { if (comet.generation === generation) comet.position.copyFrom(next); },
        setStrength: (value) => {
          if (comet.generation === generation) comet.strength = Math.max(0, Math.min(2, value));
        },
        dispose: () => { if (comet.generation === generation && comet.dying < 0) comet.dying = 0; },
      };
    }
    const slot = this.bursts.find((entry) => !entry.active) ?? this.bursts.reduce((a, b) => (a.acquired < b.acquired ? a : b));
    slot.active = true; slot.follow = true; slot.age = 0; slot.ttl = Infinity;
    slot.strength = 0.55; slot.position.copyFrom(position); slot.generation++;
    slot.acquired = ++this.acquisition;
    const generation = slot.generation;
    slot.volume.clear();
    slot.volume.place(position);
    return {
      move: (next) => { if (slot.generation === generation) slot.position.copyFrom(next); },
      setStrength: (value) => {
        if (slot.generation === generation) slot.strength = Math.max(0, Math.min(2, value));
      },
      dispose: () => {
        if (slot.generation !== generation) return;
        slot.active = false;
        slot.volume.hide();
      },
    };
  }

  /** A sustained fire on a ground patch. The caller owns the lifetime. */
  burn(position: Vector3): FireHandle {
    const free = this.surfaces.find((entry) => !entry.active);
    const slot = free ?? this.surfaces.reduce((a, b) => (a.acquired < b.acquired ? a : b));
    slot.active = true; slot.acquired = ++this.acquisition; slot.generation++;
    const generation = slot.generation;
    const center = position.add(new Vector3(0, SURFACE.world[1] / 2, 0));
    slot.volume.clear();
    slot.volume.place(center);
    return {
      move: () => {},
      setStrength: () => {},
      dispose: () => {
        if (slot.generation !== generation) return;
        slot.active = false;
        slot.volume.hide();
      },
    };
  }

  clear() {
    for (const slot of this.bursts) { slot.active = false; slot.volume.clear(); }
    for (const slot of this.surfaces) { slot.active = false; slot.volume.clear(); }
    for (const slot of this.comets) { slot.active = false; slot.volume.clear(); }
  }

  dispose() {
    for (const slot of this.bursts) slot.volume.dispose();
    for (const slot of this.surfaces) slot.volume.dispose();
    for (const slot of this.comets) slot.volume.dispose();
  }
}
