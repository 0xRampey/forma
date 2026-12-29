import { PerspectiveCamera, Vector3, DataTexture, EquirectangularReflectionMapping } from 'three'
import {Renderer} from './vendor/core/Renderer.js'
import {frame} from './vendor/core/FrameUniforms.js'
import {Environment} from './vendor/world/Environment.js'
import {Ground} from './vendor/world/Ground.js'
import {ParticleEngine} from './vendor/particles/ParticleEngine.js'
import {LightPool} from './vendor/effects/LightPool.js'
import {DecalSystem} from './vendor/effects/GroundDecals.js'
import {FissureSystem} from './vendor/effects/GroundFissures.js'
import {BurstSystem} from './vendor/effects/BurstSphere.js'
import {CameraShake} from './vendor/effects/CameraShake.js'
import {ScreenFlash} from './vendor/effects/ScreenFlash.js'
import {PostProcessing} from './vendor/postprocessing/PostProcessing.js'
import {sceneHooks} from './vendor/vfx/SceneHooks.js'

// One stage per document. The upstream frame uniforms and world hooks are shared.
export function spellStage(canvas:HTMLCanvasElement,{zoom=1,elevation=.46,focus=1.9}={}){
  const renderer=new Renderer(canvas),gl=renderer.gl
  gl.setPixelRatio(Math.min(1.25,devicePixelRatio))
  gl.setSize(canvas.clientWidth,canvas.clientHeight,false)
  const camera=new PerspectiveCamera(42,1,.1,400)
  camera.layers.enable(1)
  const environment=new Environment(renderer,camera),scene=environment.scene
  const ground=new Ground(environment)
  scene.add(ground.mesh)
  // Procedural studio reflection probe. No remote HDR or character downloads.
  const pixels=new Uint8Array(128*64*4)
  for(let y=0;y<64;y++)for(let x=0;x<128;x++){
    const a=Math.exp(-(((x-69)/11)**2+((y-38)/9)**2))
    pixels.set([12+195*a+y*.4,14+178*a+y*.6,23+146*a+y,255],(y*128+x)*4)
  }
  const probe=new DataTexture(pixels,128,64)
  probe.mapping=EquirectangularReflectionMapping
  probe.needsUpdate=true
  Object.assign(frame.uEnvMap,{value:probe})
  environment.loadEnvironment(probe)
  const rig={shakeOffset:new Vector3(),shakeRoll:0}
  const particles=new ParticleEngine(scene),lights=new LightPool(scene),decals=new DecalSystem(scene),
    fissures=new FissureSystem(scene),bursts=new BurstSystem(scene),shake=new CameraShake(rig),flash=new ScreenFlash()
  const ctx={camera,scene,environment,particles,lights,decals,fissures,bursts,shake,flash}
  const post=new PostProcessing(renderer,scene,camera)
  sceneHooks.install({scene,environment,ground,grade:post.gradePass.uniforms,renderer})
  let yaw=.37,distance=15/zoom,pitch=elevation,active:Record<string,any>|null=null,recipe:Record<string,any>,elapsed=0,tail=0,request=0
  const origin=new Vector3(),direction=new Vector3(1,0,0)
  function resize(){
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    gl.setSize(w,h,false)
    post.setSize(w,h,gl.getPixelRatio())
  }
  resize()
  new ResizeObserver(resize).observe(canvas)
  canvas.onpointerdown=(e:PointerEvent)=>canvas.setPointerCapture(e.pointerId)
  canvas.onpointermove=(e:PointerEvent)=>{
    if(canvas.hasPointerCapture(e.pointerId)){
      yaw-=e.movementX*.008
      pitch=Math.min(1.45,Math.max(.07,pitch+e.movementY*.007))
    }
  }
  canvas.onwheel=(e:WheelEvent)=>{e.preventDefault();distance=Math.min(35,Math.max(5,distance*Math.exp(e.deltaY*.001)))}
  function clear(){
    if(active?.cast.isActive||active?.cast.isFinished) active.cast.destroy()
    for(const pool of [particles,lights,shake,flash])pool.reset()
    for(const pool of [decals,fissures,bursts])pool.clear()
  }
  // Upstream reads live settings by id. Only override values for this stage,
  // and restore them on a recipe swap, including same-spell edits.
  let restore=()=>{}
  function tune(next:Record<string,any>){
    restore()
    const values=next.descriptor.settings
    const defaults=Object.fromEntries(Object.keys(next.tune).map(key=>[key,values[key]]))
    Object.assign(values,next.tune)
    restore=()=>Object.assign(values,defaults)
  }
  function replay(){
    if(!active)return
    clear()
    elapsed=tail=0
    frame.uTime.value=0
    const {settings,cast}=recipe.descriptor
    const length=Math.min(settings.range??10,Math.max(settings.minRange??0,8))
    origin.set(cast==='zone'?-length:-length*.5,0,0)
    active.cast.spawn(origin,direction,length)
    active.links.update()
  }
  async function set(next:Record<string,any>){
    const token=++request
    await next.load()
    if(token!==request)return false
    if(active && next.descriptor.id!=='@clock' && active.cast.element===next.descriptor.id){
      tune(next)
      const links=next.attach(active.cast,ctx)
      active.links.dispose()
      active.links=links
      recipe=next
      active.links.update()
      return true
    }
    if(active){
      clear()
      active.links.dispose()
      active.cast.dispose()
      active.cast.group.removeFromParent()
      active=null
    }
    tune(next)
    recipe=next
    active=await next.mount(ctx)
    replay()
    return true
  }
  function tick(dt:number,loop=true){
    if(!active)return
    const {cast,links}=active
    if(loop&&tail>.75) replay()
    elapsed+=dt
    frame.uTime.value=elapsed
    frame.uDelta.value=dt
    environment.update()
    ground.update(elapsed)
    if(cast.isActive){
      cast.update(dt)
      links.update()
      if(cast.isFinished)cast.destroy()
    }else tail+=dt
    particles.flush()
    for(const system of [decals,fissures,bursts,lights,shake,flash])system.update(dt)
  }
  function render(){
    const d=distance*Math.max(1,1.38/camera.aspect)
    const horizontal=Math.cos(pitch)*d
    camera.position.set(Math.sin(yaw)*horizontal,2+Math.sin(pitch)*d,Math.cos(yaw)*horizontal)
    camera.lookAt(0,focus,0)
    camera.position.add(rig.shakeOffset)
    camera.rotateZ(rig.shakeRoll)
    renderer.syncSettings()
    gl.info.reset()
    gl.shadowMap.needsUpdate=true
    post.sync(elapsed,flash)
    sceneHooks.apply()
    post.render()
  }
  // Use a dedicated, paused stage. Sampling resets the timeline and advances it in order.
  async function preview({times=[1,2,3],angles=[yaw],benchmark=0,targetFPS=60}={}){
    if(!active||!times.length||!angles.length||!angles.every(Number.isFinite)||
      !times.every((t,i)=>Number.isFinite(t)&&t>=0&&t<=60&&(!i||t>=times[i-1]))||
      !Number.isFinite(benchmark)||benchmark<0||benchmark>30)throw Error('Invalid stage preview')
    const {capture,frameWarnings}=await import('../frame-feedback.ts')
    const frames=[],intervals=[],original=yaw
    replay()
    try{
      for(const t of times){
        while(elapsed<t)tick(Math.min(1/60,t-elapsed),false)
        for(yaw of angles){
          render()
          frames.push({...capture(canvas,t),yaw})
        }
      }
    }finally{yaw=original}
    const warnings=frameWarnings(frames)
    if(benchmark){
      replay()
      const next=()=>new Promise<number>(resolve=>requestAnimationFrame(resolve))
      let start=await next(),now=start
      while(now-start<benchmark*1000){
        tick((intervals.at(-1)??16.67)/1000)
        render()
        const end=await next()
        intervals.push(end-now)
        now=end
      }
    }
    intervals.sort((a,b)=>a-b)
    const samples=intervals.length
    const fps=samples?1000*samples/intervals.reduce((a,b)=>a+b,0):null
    if(fps!==null&&fps<targetFPS*.98)warnings.push('Below target frame rate')
    return {frames,warnings,samples,fps,p95FrameMs:intervals[Math.ceil(samples*.95)-1]??null,
      resolution:[canvas.width,canvas.height]}
  }
  return {preview,set,tick,render,replay,view(z:number,angle:number,y:number,floor=true){ground.mesh.visible=floor;distance=15/z; pitch=angle;focus=y},get elapsed(){return elapsed},get phase(){return active?.cast.phase}}
}
