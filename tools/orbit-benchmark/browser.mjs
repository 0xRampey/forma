import { Vector3 } from '/three.js'
import { step } from '/step.js'
const dt = 1 / 120,
  mu = 11
function initial(n) {
  let seed = 762
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const a = new Float64Array(n * 6)
  for (let i = 0; i < n; i++) {
    const r = 2.9 + 0.56 * random(),
      phase = random() * Math.PI * 2,
      tilt = (random() - 0.5) * 0.104
    const p = new Vector3(r, 0, 0),
      v = new Vector3(0, 0, Math.sqrt(mu / r))
    for (const q of [p, v]) {
      q.applyAxisAngle(new Vector3(0, 1, 0), phase)
      q.applyAxisAngle(new Vector3(1, 0, 0), tilt)
    }
    a.set([...p, ...v], i * 6)
  }
  return a
}
function packed(a, steps) {
  for (let s = 0; s < steps; s++)
    for (let i = 0; i < a.length; i += 6) {
      let k = (-0.5 * dt * mu) / Math.pow(a[i] ** 2 + a[i + 1] ** 2 + a[i + 2] ** 2 + 0.0025, 1.5)
      for (let j = 0; j < 3; j++) {
        a[i + j + 3] += a[i + j] * k
        a[i + j] += a[i + j + 3] * dt
      }
      k = (-0.5 * dt * mu) / Math.pow(a[i] ** 2 + a[i + 1] ** 2 + a[i + 2] ** 2 + 0.0025, 1.5)
      for (let j = 0; j < 3; j++) a[i + j + 3] += a[i + j] * k
    }
}
function power(r2) {
  return r2 * Math.sqrt(r2)
}
function packedSqrt(a, steps) {
  for (let s = 0; s < steps; s++)
    for (let i = 0; i < a.length; i += 6) {
      let k = (-0.5 * dt * mu) / power(a[i] ** 2 + a[i + 1] ** 2 + a[i + 2] ** 2 + 0.0025)
      for (let j = 0; j < 3; j++) {
        a[i + j + 3] += a[i + j] * k
        a[i + j] += a[i + j + 3] * dt
      }
      k = (-0.5 * dt * mu) / power(a[i] ** 2 + a[i + 1] ** 2 + a[i + 2] ** 2 + 0.0025)
      for (let j = 0; j < 3; j++) a[i + j + 3] += a[i + j] * k
    }
}
function diff(a, b) {
  let max = 0,
    sum = 0
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i])
    max = Math.max(max, d)
    sum += d * d
  }
  return { maxAbs: max, rms: Math.sqrt(sum / a.length) }
}
function stats(a) {
  a.sort((a, b) => a - b)
  return { medianMs: a[Math.floor(a.length / 2)], minMs: a[0], maxMs: a.at(-1) }
}
function padded(a) {
  const b = new Float32Array((a.length / 6) * 8)
  for (let i = 0; i < a.length / 6; i++) {
    b.set(a.subarray(i * 6, i * 6 + 3), i * 8)
    b.set(a.subarray(i * 6 + 3, i * 6 + 6), i * 8 + 4)
  }
  return b
}
function unpack(a) {
  const b = new Float64Array((a.length / 8) * 6)
  for (let i = 0; i < a.length / 8; i++) {
    b.set(a.subarray(i * 8, i * 8 + 3), i * 6)
    b.set(a.subarray(i * 8 + 4, i * 8 + 7), i * 6 + 3)
  }
  return b
}
function shader(gl, type, src) {
  let s = gl.createShader(type)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
  return s
}
function program(gl, vs, fs, tf) {
  let p = gl.createProgram()
  gl.attachShader(p, shader(gl, gl.VERTEX_SHADER, vs))
  gl.attachShader(p, shader(gl, gl.FRAGMENT_SHADER, fs))
  if (tf) gl.transformFeedbackVaryings(p, ['outP', 'outV'], gl.INTERLEAVED_ATTRIBS)
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p))
  return p
}
async function webgl(n, input, reference) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const gl = canvas.getContext('webgl2', { antialias: false })
  if (!gl) return { unavailable: true }
  let ext = gl.getExtension('WEBGL_debug_renderer_info')
  const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
  const fs = '#version 300 es\nprecision highp float;out vec4 color;void main(){color=vec4(1.,.8,.6,.42);}'
  const update = program(
    gl,
    `#version 300 es
precision highp float;layout(location=0)in vec4 p;layout(location=1)in vec4 v;out vec4 outP;out vec4 outV;void main(){vec3 q=p.xyz,w=v.xyz;float k=-.5*(1./120.)*11./pow(dot(q,q)+.0025,1.5);w+=q*k;q+=w*(1./120.);k=-.5*(1./120.)*11./pow(dot(q,q)+.0025,1.5);w+=q*k;outP=vec4(q,0);outV=vec4(w,0);}`,
    fs,
    true,
  )
  const draw = program(
    gl,
    '#version 300 es\nlayout(location=0)in vec4 p;void main(){gl_Position=vec4(p.x/5.,p.z/5.,0,1);gl_PointSize=1.;}',
    fs,
  )
  const data = padded(input)
  const buffers = [0, 1].map(() => {
    const b = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, b)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_COPY)
    return b
  })
  const vaos = buffers.map((b) => {
    const vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, b)
    for (let j = 0; j < 2; j++) {
      gl.enableVertexAttribArray(j)
      gl.vertexAttribPointer(j, 4, gl.FLOAT, false, 32, j * 16)
    }
    return vao
  })
  let index = 0
  const pixel = new Uint8Array(4)
  function frame() {
    for (let s = 0; s < 2; s++) {
      gl.useProgram(update)
      gl.bindVertexArray(vaos[index])
      gl.bindBuffer(gl.ARRAY_BUFFER, null)
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, buffers[1 - index])
      gl.enable(gl.RASTERIZER_DISCARD)
      gl.beginTransformFeedback(gl.POINTS)
      gl.drawArrays(gl.POINTS, 0, n)
      gl.endTransformFeedback()
      gl.disable(gl.RASTERIZER_DISCARD)
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null)
      index = 1 - index
    }
    gl.useProgram(draw)
    gl.bindVertexArray(vaos[index])
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE)
    gl.drawArrays(gl.POINTS, 0, n)
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
  }
  for (let i = 0; i < 10; i++) frame()
  for (const b of buffers) {
    gl.bindBuffer(gl.ARRAY_BUFFER, b)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data)
  }
  index = 0
  const times = []
  for (let i = 0; i < 60; i++) {
    let t = performance.now()
    frame()
    times.push(performance.now() - t)
  }
  const out = new Float32Array(data.length)
  gl.bindBuffer(gl.ARRAY_BUFFER, buffers[index])
  gl.getBufferSubData(gl.ARRAY_BUFFER, 0, out)
  const error = gl.getError()
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return { renderer, ...stats(times), differenceAfter120Steps: diff(unpack(out), reference), glError: error }
}
async function webgpu(n, input, reference) {
  if (!navigator.gpu) return { unavailable: 'navigator.gpu absent' }
  const adapter = await navigator.gpu.requestAdapter()
  if (!adapter) return { unavailable: 'no adapter' }
  const device = await adapter.requestDevice()
  const errors = []
  device.addEventListener('uncapturederror', (e) => errors.push(e.error.message))
  const data = padded(input)
  const buffers = [0, 1].map(() => {
    const b = device.createBuffer({
      size: data.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST,
    })
    device.queue.writeBuffer(b, 0, data)
    return b
  })
  const compute = device.createComputePipeline({
    layout: 'auto',
    compute: {
      module: device.createShaderModule({
        code: `struct Body {p:vec4f,v:vec4f};@group(0)@binding(0)var<storage,read>a:array<Body>;@group(0)@binding(1)var<storage,read_write>b:array<Body>;@compute @workgroup_size(64)fn main(@builtin(global_invocation_id)id:vec3u){let i=id.x;if(i>=${n}u){return;}var p=a[i].p.xyz;var v=a[i].v.xyz;var k=-.5*(1./120.)*11./pow(dot(p,p)+.0025,1.5);v+=p*k;p+=v*(1./120.);k=-.5*(1./120.)*11./pow(dot(p,p)+.0025,1.5);v+=p*k;b[i]=Body(vec4f(p,0),vec4f(v,0));}`,
      }),
      entryPoint: 'main',
    },
  })
  const groups = buffers.map((b, i) =>
    device.createBindGroup({
      layout: compute.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: b } },
        { binding: 1, resource: { buffer: buffers[1 - i] } },
      ],
    }),
  )
  const module = device.createShaderModule({
    code: `struct Body {p:vec4f,v:vec4f};@group(0)@binding(0)var<storage,read>a:array<Body>;@vertex fn vs(@builtin(vertex_index)i:u32)->@builtin(position)vec4f{return vec4f(a[i].p.x/5.,a[i].p.z/5.,0,1);}@fragment fn fs()->@location(0)vec4f{return vec4f(1,.8,.6,.42);}`,
  })
  const render = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module, entryPoint: 'vs' },
    fragment: {
      module,
      entryPoint: 'fs',
      targets: [
        {
          format: 'rgba8unorm',
          blend: {
            color: { srcFactor: 'src-alpha', dstFactor: 'one', operation: 'add' },
            alpha: { srcFactor: 'one', dstFactor: 'one', operation: 'add' },
          },
        },
      ],
    },
    primitive: { topology: 'point-list' },
  })
  const draws = buffers.map((b) =>
    device.createBindGroup({
      layout: render.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: b } }],
    }),
  )
  const texture = device.createTexture({
    size: [512, 512],
    format: 'rgba8unorm',
    usage: GPUTextureUsage.RENDER_ATTACHMENT,
  })
  const view = texture.createView()
  let index = 0
  async function frame() {
    const enc = device.createCommandEncoder()
    for (let s = 0; s < 2; s++) {
      const pass = enc.beginComputePass()
      pass.setPipeline(compute)
      pass.setBindGroup(0, groups[index])
      pass.dispatchWorkgroups(Math.ceil(n / 64))
      pass.end()
      index = 1 - index
    }
    const pass = enc.beginRenderPass({
      colorAttachments: [{ view, clearValue: [0, 0, 0, 0], loadOp: 'clear', storeOp: 'store' }],
    })
    pass.setPipeline(render)
    pass.setBindGroup(0, draws[index])
    pass.draw(n)
    pass.end()
    device.queue.submit([enc.finish()])
    await device.queue.onSubmittedWorkDone()
  }
  for (let i = 0; i < 10; i++) await frame()
  for (const b of buffers) device.queue.writeBuffer(b, 0, data)
  index = 0
  const times = []
  for (let i = 0; i < 60; i++) {
    let t = performance.now()
    await frame()
    times.push(performance.now() - t)
  }
  const read = device.createBuffer({
    size: data.byteLength,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
  })
  const enc = device.createCommandEncoder()
  enc.copyBufferToBuffer(buffers[index], 0, read, 0, data.byteLength)
  device.queue.submit([enc.finish()])
  await read.mapAsync(GPUMapMode.READ)
  const out = new Float32Array(read.getMappedRange()).slice()
  read.unmap()
  const result = {
    adapter: {
      vendor: adapter.info.vendor,
      architecture: adapter.info.architecture,
      device: adapter.info.device,
      description: adapter.info.description,
      isFallbackAdapter: adapter.info.isFallbackAdapter,
    },
    ...stats(times),
    differenceAfter120Steps: diff(unpack(out), reference),
    errors,
  }
  device.destroy()
  return result
}
window.benchmark = async () => {
  const { instance } = await WebAssembly.instantiateStreaming(fetch('/kernel.wasm'))
  const { memory, advance, __heap_base } = instance.exports
  const ptr = Number(__heap_base.value)
  memory.grow(Math.ceil((ptr + 26000 * 6 * 8 - memory.buffer.byteLength) / 65536))
  const results = []
  for (const n of [2600, 26000]) {
    console.log('Benchmark count', n)
    const input = initial(n),
      reference = input.slice()
    packed(reference, 120)
    const objects = []
    for (let i = 0; i < n; i++)
      objects.push({
        p: new Vector3(...input.slice(i * 6, i * 6 + 3)),
        v: new Vector3(...input.slice(i * 6 + 3, i * 6 + 6)),
      })
    const reset = () =>
      objects.forEach((b, i) => {
        b.p.fromArray(input, i * 6)
        b.v.fromArray(input, i * 6 + 3)
      })
    const wasmState = new Float64Array(memory.buffer, ptr, n * 6)
    const cpu = {}
    for (const mode of ['threeVector3', 'packedJS', 'packedSqrt', 'rustWasm', 'rustSqrt']) {
      const times = []
      let out
      for (let trial = -1; trial < 5; trial++) {
        reset()
        const a = input.slice()
        wasmState.set(input)
        let start = performance.now()
        if (mode === 'threeVector3') {
          for (let s = 0; s < 120; s++) for (const b of objects) step(b.p, b.v, mu, dt)
        } else if (mode === 'packedJS') packed(a, 120)
        else if (mode === 'packedSqrt') packedSqrt(a, 120)
        else if (mode === 'rustSqrt') instance.exports.advance_sqrt(ptr, n, 120, mu, dt)
        else advance(ptr, n, 120, mu, dt)
        const elapsed = performance.now() - start
        if (trial >= 0) times.push(elapsed)
        out =
          mode === 'threeVector3'
            ? Float64Array.from(objects.flatMap((b) => [...b.p, ...b.v]))
            : mode.startsWith('packed')
              ? a
              : wasmState.slice()
      }
      cpu[mode] = {
        ...stats(times),
        msPer120HzStep: stats(times).medianMs / 120,
        differenceAfter120Steps: diff(out, reference),
      }
    }
    let gl, gpu
    try {
      gl = await webgl(n, input, reference)
    } catch (e) {
      gl = { error: String(e) }
    }
    try {
      gpu = await webgpu(n, input, reference)
    } catch (e) {
      gpu = { error: String(e) }
    }
    results.push({ particles: n, cpu, webgl2: gl, webgpu: gpu })
  }
  return {
    environment: { userAgent: navigator.userAgent, hardwareConcurrency: navigator.hardwareConcurrency },
    method: {
      cpu: '120 steps per trial; 1 warmup + 5 measured trials; resets outside timer; f64; no rendering',
      gpu: '2 compute steps plus one 512x512 additive point render per frame; 10 warmup + 60 measured frames, WebGL synchronous 1px readback / WebGPU queue completion each frame; f32; excludes state readback/compile; GPU API elapsed latency, not GPU timestamp',
      gpuCaveat:
        'Both APIs draw 1px points; API shader paths differ. No language inference. Browser headless no presentation/vsync.',
    },
    results,
  }
}
