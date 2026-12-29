type Make=(magnet:import('three').Vector3,source:import('three').Texture)=>import('forma').Composition
// Kept self-contained so the offline HTML can use exactly the studio player.
export async function player(T:typeof import('three'),canvas:HTMLCanvasElement,compose:Make,report:(fps:number)=>void=()=>{}){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.setClearColor(0x000000,0)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.1,50)
  const magnet=new T.Vector3(.36,.15,0),target=magnet.clone()
  const pattern=document.createElement('canvas')
  const source=new T.CanvasTexture(pattern)
  source.colorSpace=T.SRGBColorSpace
  let draw=true,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
  let effect:import('forma').Instance,time=2,active=false,serial=0
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(1700000/(w*h))))
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    camera.position.z=Math.max(h<450?8.85:7.55,6.3/camera.aspect)
    camera.setViewOffset(w,h,0,.043*h,w,h)
    camera.updateProjectionMatrix()
    source.dispose()
    pattern.width=w*2;pattern.height=h*2
    const ctx=pattern.getContext('2d')!
    ctx.scale(2,2)
    const grad=ctx.createLinearGradient(0,0,w,h)
    grad.addColorStop(0,'#080808');grad.addColorStop(.5,'#272727');grad.addColorStop(1,'#050505')
    ctx.fillStyle=grad;ctx.fillRect(0,0,w,h)
    ctx.fillStyle='#fafafa';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font=Math.min(w*.16,h*.15)+'px Times New Roman'
    ctx.fillText('Forma',w/2,h*.457)
    source.needsUpdate=true
    draw=true
  }
  resize()
  new ResizeObserver(resize).observe(canvas)
  async function replace(make:Make){
    const id=++serial
    const next=await make(magnet,source).mount(scene,{renderer,camera})
    if(id!==serial){next.dispose();return}
    effect?.dispose()
    effect=next
    effect.update(time)
    draw=true
  }
  await replace(compose)
  function move(e:PointerEvent){
    const r=canvas.getBoundingClientRect()
    target.set(e.clientX-r.left-r.width*.5,r.top+r.height*.457-e.clientY,.05)
      .multiplyScalar(3/Math.min(r.width,r.height)).clampLength(0,e.buttons ? .96 : .52)
    active=true
  }
  canvas.onpointermove=canvas.onpointerdown=move
  canvas.onpointerup=(e:PointerEvent)=>e.pointerType==='touch'?active=false:move(e)
  canvas.onpointercancel=canvas.onpointerleave=()=>active=false
  let last=0,start=0,frames=0,visible=true
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;start=0}).observe(canvas)
  function frame(now:number){
    requestAnimationFrame(frame)
    if(!visible||(!playing&&!draw)){last=0;return}
    const dt=last&&playing?Math.min(.06,(now-last)/1000):0
    last=now
    time+=dt
    if(!active)target.set(.38*Math.cos(time*.55),.38*Math.sin(time*.55),0)
    magnet.lerp(target,1-Math.exp(-9*dt))
    effect.update(dt)
    renderer.render(scene,camera)
    draw=false
    if(!start){start=now;frames=0}
    else if(++frames&&now-start>=1000){
      report(Math.round(frames*1000/(now-start)))
      start=now;frames=0
    }
  }
  requestAnimationFrame(frame)
  return {replace,get playing(){return playing},toggle(){playing=!playing;start=0;return playing}}
}
