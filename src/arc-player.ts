import type {Group,BufferGeometry,Material} from 'three'
import type {Instance} from 'forma'
type ArcMount=(rig:Group)=>Promise<Instance>
// The host owns all the ordinary Three.js geometry, lighting and camera.
// Keep this module self-contained for downloaded HTML.
export async function arcPlayer(T:typeof import('three'), canvas:HTMLCanvasElement, mount:ArcMount, report:(fps:number)=>void=()=>{}){
  const renderer=new T.WebGLRenderer({canvas,antialias:true})
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(34,1,.1,100)
  const rig=new T.Group()
  scene.add(rig)
  // Strip lights reflected in the machined metal.
  const map=document.createElement('canvas')
  map.width=512;map.height=256
  const ctx=map.getContext('2d')!
  const gradient=ctx.createLinearGradient(0,0,0,256)
  for(const [at,color] of [
    [0,'#4b5267'],[.17,'#cad9ed'],[.23,'#151922'],[.39,'#07090f'],
    [.42,'#7d98bd'],[.46,'#fcffff'],[.49,'#13141b'],[.64,'#040409'],
    [.69,'#526982'],[.74,'#171922'],[.88,'#b2b8c0'],[1,'#080911']
  ] as const)gradient.addColorStop(at,color)
  ctx.fillStyle=gradient;ctx.fillRect(0,0,512,256)
  const env=new T.CanvasTexture(map)
  env.mapping=T.EquirectangularReflectionMapping
  env.colorSpace=T.SRGBColorSpace
  const metal=(color:number)=>new T.MeshBasicMaterial({color,envMap:env})
  const steel=metal(0xffffff),brass=metal(0xff975c),gunmetal=metal(0x656774)
  function electrode(sign:number){
    const pole=new T.Group()
    pole.position.x=sign*3
    pole.rotation.z=-sign*Math.PI/2
    function add(geometry:BufferGeometry,material:Material,y:number){
      const obj=new T.Mesh(geometry,material)
      obj.position.y=y
      pole.add(obj)
    }
    function cylinder(y:number,h:number,r:number,material:Material,top=r){
      add(new T.CylinderGeometry(top,r,h,64),material,y+h/2)
    }
    add(new T.SphereGeometry(.21,48,32),steel,.18)
    cylinder(.3,.65,.15,steel,.32)
    cylinder(.92,.16,.36,brass)
    cylinder(1.08,4,.47,gunmetal)
    for(let j=0;j<12;j++){
      const y=1.1+j*.15
      cylinder(y,.085,.53,steel)
      cylinder(y+.085,.038,.51,brass)
    }
    cylinder(2.9,.3,.57,steel,.7)
    cylinder(3.2,4,.7,gunmetal)
    return pole
  }
  const leftElectrode=electrode(-1),rightElectrode=electrode(1)
  rig.add(leftElectrode,rightElectrode)
  let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
  let visible=true,dirty=true,enabled=true,last=0,start=0,frames=0,elapsed=1.8
  let effect:Instance,revision=0,tx=0,ty=0
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(1800000/(w*h))))
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    camera.position.z=Math.max(10,17/camera.aspect)
    camera.setViewOffset(w,h,0,.057*h,w,h)
    camera.updateProjectionMatrix()
    dirty=true
  }
  resize()
  new ResizeObserver(resize).observe(canvas)
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;start=0;dirty=true}).observe(canvas)
  async function replace(nextMount:ArcMount){
    const id=++revision
    const next=await nextMount(rig)
    if(id!==revision){next.dispose();return}
    effect?.dispose()
    effect=next
    effect.update(elapsed)
    effect.object.visible=enabled
    dirty=true
  }
  await replace(mount)
  function move(e:PointerEvent){
    const r=canvas.getBoundingClientRect()
    tx=((e.clientX-r.left)/r.width-.5)*1.15
    ty=((e.clientY-r.top)/r.height-.5)*.68
    dirty=true
  }
  canvas.onpointerdown=canvas.onpointermove=move
  canvas.onpointerleave=canvas.onpointercancel=()=>{tx=ty=0;dirty=true}
  function frame(now:number){
    requestAnimationFrame(frame)
    if(!visible||(!playing&&!dirty)){last=0;return}
    const dt=last&&playing?Math.min(.06,(now-last)/1000):0
    last=now
    if(enabled)elapsed+=dt
    const blend=playing?1-Math.exp(-dt*10):1
    rig.rotation.y+=(tx-rig.rotation.y)*blend
    rig.rotation.z+=(ty-rig.rotation.z)*blend
    if(enabled)effect.update(dt)
    renderer.render(scene,camera)
    dirty=false
    if(!playing)return
    if(!start){start=now;frames=0}
    else if(++frames&&now-start>=1000){
      report(Math.round(frames*1000/(now-start)))
      start=now;frames=0
    }
  }
  requestAnimationFrame(frame)
  return {
    replace,
    get playing(){return playing},
    toggle(){playing=!playing;start=0},
    setEnabled(value:boolean){
      enabled=value
      effect.object.visible=value
      dirty=true
    }
  }
}
