import * as T from 'three'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {CycloneAbility} from './vendor/abilities/aether/CycloneAbility.js'
import {ParticleEngine} from './vendor/particles/ParticleEngine.js'
import {LightPool} from './vendor/effects/LightPool.js'
import {BurstSystem} from './vendor/effects/BurstSphere.js'
import {frame} from './vendor/core/FrameUniforms.js'
import {stream} from './vendor/random.js'

export function stage(canvas:HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({canvas, antialias:false})
  renderer.toneMapping = T.ACESFilmicToneMapping
  let bloom
  const output = new OutputPass()
  output.renderToScreen = true
  const camera = new T.PerspectiveCamera(39,1,.1,400)
  const depth = new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  const color = new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType})
  const refracted = color.clone()
  const far = new T.Color(0xffffff)
  const packed = new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  Object.assign(frame.uSceneDepth,{value:depth.texture})
  let yaw = .32, distance = 16
  canvas.onpointerdown = (e:PointerEvent) => canvas.setPointerCapture(e.pointerId)
  canvas.onpointermove = (e:PointerEvent) => { if(canvas.hasPointerCapture(e.pointerId)) yaw -= e.movementX*.009 }
  canvas.onwheel = (e:WheelEvent) => {
    e.preventDefault()
    distance = T.MathUtils.clamp(distance*Math.exp(e.deltaY*.001),8,29)
  }
  const plane = new T.Mesh(new T.PlaneGeometry(180,180),new T.MeshStandardMaterial({color:0x495264,roughness:.8}))
  plane.rotation.x = -Math.PI/2
  const grid = new T.GridHelper(100,100,0x737b8b,0x737b8b)
  grid.material.transparent = true
  grid.material.opacity = .21
  grid.position.y = .004
  const pad = new T.Group()
  pad.add(plane,grid,new T.HemisphereLight(0xc9deff,0x474262,1.25))
  for(const r of [5,5.08,8]){
    const ring = new T.Mesh(new T.RingGeometry(r,r+.022,160),new T.MeshBasicMaterial({color:0x91a1be,transparent:true,opacity:.45}))
    ring.rotation.x = -Math.PI/2
    ring.position.y = .008
    pad.add(ring)
  }
  function create(recipe?:Record<string,any>) {
    const scene = new T.Scene()
    scene.background = new T.Color(0x141828)
    scene.fog = new T.FogExp2(0x141828,.041)
    scene.add(pad.clone())
    const particles = new ParticleEngine(scene), lights = new LightPool(scene), bursts = new BurstSystem(scene)
    const ctx = {scene,particles,lights,bursts,shake:{add(){},rumble(){}},flash:{trigger(){}}}
    const cast = stream(41)(()=>recipe ? recipe.mount(ctx) : new CycloneAbility(ctx))
    if(!recipe) scene.add(cast.group)
    let random:ReturnType<typeof stream>
    function reset(){
      if(cast.isActive || cast.isFinished) cast.destroy()
      bursts.clear()
      lights.reset()
      particles.reset()
      random = stream(214)
      frame.uTime.value = 0
      random(()=>cast.spawn(new T.Vector3(0,0,7.2),new T.Vector3(0,0,-1),7.2))
    }
    reset()
    return {scene, reset, config:cast.config,
      tick(time:number,dt:number){
        frame.uTime.value=time
        frame.uDelta.value=dt
        random(()=>{
          cast.update(dt)
          if(cast.isFinished) cast.destroy()
          bursts.update(dt)
          lights.update(dt)
        })
      },
      flush(){particles.flush()},
      dispose(){
        if(cast.isActive) cast.destroy()
        cast.dispose()
        particles.dispose()
        lights.dispose()
        bursts.dispose()
      }
    }
  }
  function render(pair:Record<string,any>){
    const scale = Math.min(devicePixelRatio,1.5)
    const w = Math.max(1,Math.floor(canvas.clientWidth*scale/pair.length)), h = Math.max(1,Math.floor(canvas.clientHeight*scale))
    if(canvas.width!==pair.length*w || canvas.height!==h) renderer.setSize(pair.length*w,h,false)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    const radius=distance*Math.max(1,1.34/camera.aspect)
    camera.position.set(Math.sin(yaw)*radius,pair.length===1?7:11,Math.cos(yaw)*radius)
    camera.lookAt(0,3.55,0)
    color.setSize(w,h)
    depth.setSize(w,h)
    frame.uResolution.value.set(w,h)
    for (const [i,view] of pair.entries()){
      view.flush()
      camera.layers.set(0)
      const background = view.scene.background
      view.scene.background=far
      view.scene.overrideMaterial=packed
      renderer.setRenderTarget(depth)
      renderer.render(view.scene,camera)
      view.scene.background=background
      view.scene.overrideMaterial=null
      camera.layers.enable(1)
      renderer.setRenderTarget(color)
      renderer.render(view.scene,camera)
      renderer.setViewport(i*w,0,w,h)
      renderer.setScissor(i*w,0,w,h)
      renderer.setScissorTest(true)
      let input=color
      if(view.scene.getObjectByProperty('name','HeatHaze')){
        refracted.setSize(w,h)
        renderer.setRenderTarget(refracted)
        renderer.copyTextureToTexture(color.texture,refracted.texture)
        view.scene.userData.refraction=color.texture
        camera.layers.set(2)
        renderer.autoClear=false
        renderer.clearDepth()
        view.scene.background=null
        renderer.render(view.scene,camera)
        view.scene.background=background
        renderer.autoClear=true
        input=refracted
      }
      if(pair.length===1){
        bloom ??= new UnrealBloomPass(new T.Vector2(w,h),.21,.45,.75)
        if(bloom.resolution.x!==w || bloom.resolution.y!==h){
          bloom.setSize(w,h)
          bloom.resolution.set(w,h)
        }
        bloom.render(renderer,null,input)
      }
      output.render(renderer,input,input,0,false)
      renderer.setScissorTest(false)
    }
  }
  return {create,render}
}
