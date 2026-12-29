import {mandelbulb} from './mandelbulb.ts'
import {mandelbrot} from './mandelbrot.ts'
import {gravityLens} from './gravity-lens.ts'
import * as T from 'three'
import {solarLayer} from './solar.ts'
import {reaction,membrane} from './reaction.ts'
import {composeFields} from './field-mount.ts'

const param=(label:string,value:number,min:number,max:number,step:number)=>({label,value,min,max,step})
const clock=()=>param('Time scale',1,0,2,.05)
type Params=Record<string,number>
type Model={object:T.Object3D;update(t:number,dt:number,p:Params):void;changed?():void;dispose?():void}
type Study={title:string;color:string;controls:Record<string,ReturnType<typeof param>>;math:string;prompt:string;note:string}
export const phenomena:Record<string,Study>={
  sun:{title:'Sun',color:'#ffac62',controls:{
    turbulence:param('Surface warp',1,0,2,.05),height:param('Loop height',1,0,1.6,.05),speed:clock()},
    prompt:'Turn surface warp down to zero. The fine texture remains, but the larger folds straighten out.',
    math:'q = 2p + w · noise(p) · (1, −1, 1)',
    note:'A procedural illustration. Noise bends the coordinates of a second noise layer. The arches are animated curves, not a magnetic field calculation.'},
  mandelbulb:{title:'Mandelbulb',color:'#83eddb',controls:{
    power:param('Power',8,3,12,1),mist:param('Haze',.65,0,2,.05),
    lightAngle:param('Light angle',1.05,-3.14,3.14,.01),detail:param('Detail',1,.5,2,.1)},
    prompt:'Rotate the light to reveal the ridges.',
    math:'z ← sphericalPower(z, n) + c',
    note:'A finite distance estimate approximates the surface. Color is derived from the orbit.'},
  mandelbrot:{title:'Mandelbrot',color:'#62e5f5',controls:{
    x:param('Real',-.55,-3,3,.000001),y:param('Imaginary',0,-3,3,.000001),
    zoom:param('Zoom exponent',0,0,31,.01),iterations:param('Iteration limit',256,32,1024,1),
    hue:param('Palette shift',0,0,1,.01),aspect:param('Aspect',1.5,.1,10,.01)},
    prompt:'Explore the boundary between escaping and bounded orbits.',
    math:'z₀ = 0,  zₙ₊₁ = zₙ² + c',
    note:'Color shows how fast each orbit escapes. Dark pixels have not escaped within the selected iteration budget.'},
  lens:{title:'Gravity lens',color:'#93c2ff',controls:{
    mass:param('Relative mass',1,0,2.25,.01),offset:param('Source offset',.26,-1.4,1.4,.01),size:param('Galaxy size',.24,.08,.55,.01)},
    prompt:'Set the source offset to zero. The galaxy wraps into an Einstein ring. Set mass to zero to see the undistorted source.',
    math:'β = θ − M θ / |θ|²',
    note:'A point lens with fixed distances and normalized angles. The ring radius scales as √M. The galaxy and stars are procedural. This models an image plane, without black hole capture.'},
  binary:{title:'Binary stars',color:'#ffcb7b',controls:{
    ratio:param('Mass ratio',.45,.1,1,.05),distance:param('Separation',3.4,2.4,4.2,.05),speed:clock()},
    prompt:'Set the mass ratio to 1. Both stars now travel the same distance around the white center marker.',
    math:'ω² = G(m₁ + m₂) / d³',
    note:'Circular Newtonian orbits with G = 1 and m₁ = 12 in model units. Changing separation selects a new circular orbit. Star sizes and colors are illustrative.'},
  waves:{title:'Interference',color:'#60ebec',controls:{
    wavelength:param('Wavelength',.72,.32,1.5,.01),separation:param('Source gap',2.4,0,4,.05),phase:param('Phase (°)',0,0,180,5)},
    prompt:'Set the source gap to zero, then shift the phase to 180°. The waves cancel everywhere.',
    math:'h = sin(kr₁ − ωt) + sin(kr₂ − ωt + φ)',
    note:'Two equal-amplitude radial waves with k = 2π / wavelength. The model omits attenuation and reflections. Cyan marks crests and violet marks troughs.'},
  lorenz:{title:'Lorenz attractor',color:'#ff8fb1',controls:{
    rho:param('ρ · forcing',28,8,48,.5),sigma:param('σ · coupling',10,5,18,.5),beta:param('β · damping',2.67,1.5,4,.01)},
    prompt:'Lower ρ to 12. Watch the orbit settle around one lobe. Raise it to 28 to bring back irregular switching.',
    math:'ẋ = σ(y − x)\nẏ = x(ρ − z) − y\nż = xy − βz',
    note:'A numerical trajectory from one fixed starting point. Parameter changes recompute the trajectory. Blue and red mark negative and positive x. A bright pulse traces the path.'},
  reaction:{title:'Living patterns',color:'#bc9aff',controls:{
    feed:param('Feed',.037,.018,.065,.001),kill:param('Removal',.06,.045,.07,.001),speed:clock()},
    prompt:'Change feed or removal and give the pattern time to respond. Some settings erase the colony. Reset to seed it again.',
    math:'ΔB = ½∇²B + AB² − (feed + removal)B',
    note:'A Gray–Scott reaction on a periodic grid wrapped around a 3D knot. B controls raised ridges and luminous bands. The grid evolves in texture space.'}
}

const origin=new T.Vector3()
function stars(binary:boolean){
  const object=new T.Group()
  const layers:ReturnType<typeof solarLayer>[]=[]
  function add(type:string,radius:number,options={}){
    const s=solarLayer(type,options,radius)
    object.add(s.group)
    layers.push(s)
    return s
  }
  const a=add('star',binary?.61:1.78)
  let b:ReturnType<typeof solarLayer>,phase=0
  const rings:T.LineLoop[]=[]
  if(binary){
    b=add('star',.39,{color:'#54b5ff'})
    const marker=new T.Mesh(new T.SphereGeometry(.037,16,12),new T.MeshBasicMaterial())
    object.add(marker)
    for(const color of [0xff9345,0x67caff]){
      const points=Array.from({length:256},(_,i)=>new T.Vector3(Math.cos(i*Math.PI/128),0,Math.sin(i*Math.PI/128)))
      const ring=new T.LineLoop(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color,transparent:true,opacity:.44}))
      rings.push(ring)
      object.add(ring)
    }
  }else{
    for(const [longitude,latitude,height,twist] of [[-.28,.58,.64,1.4],[2.84,-.33,.39,.72],[1.34,.33,.27,1.4],[4.36,-.87,.42,.4]]){
      const s=add('plasma',1.78,{longitude,latitude,height,twist,count:96})
      s.base=height
    }
  }
  const point=new T.Vector3(),other=new T.Vector3()
  return {object,update(t:number,dt:number,p:Params){
    if(binary){
      phase+=dt*Math.sqrt(12*(1+p.ratio)/p.distance**3)
      const rb=p.distance/(1+p.ratio),ra=rb*p.ratio
      rings[0].scale.setScalar(ra)
      rings[1].scale.setScalar(rb)
      point.set(Math.cos(phase),0,Math.sin(phase))
      a.update(other.copy(point).multiplyScalar(-ra),t,1)
      b.update(point.multiplyScalar(rb),t,1)
    }else{
      for(const s of layers){
        s.update(origin,t,1)
        const u=s.uniforms
        if(s===a)u.turbulence.value=p.turbulence
        else u.height.value=s.base*p.height
      }
    }
  }}
}

function waves(){
  const uniforms={time:{value:0},k:{value:0},gap:{value:0},phase:{value:0}}
  const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
    vertexShader:`
    uniform float time,k,gap,phase;
    varying float h;
    varying vec2 grid;
    varying vec3 pos;
    void main(){
      grid=position.xz;
      vec2 s=vec2(gap*.5,0.);
      h=sin(k*length(grid+s)-time)+sin(k*length(grid-s)-time+phase);
      pos=(modelViewMatrix*vec4(position+vec3(0.,.115*h,0.),1.)).xyz;
      gl_Position=projectionMatrix*vec4(pos,1.);
    }`,
    fragmentShader:`
    varying float h;
    varying vec2 grid;
    varying vec3 pos;
    uniform float gap;
    void main(){
      vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
      float rim=pow(1.-abs(dot(normalize(-pos),n)),3.);
      vec3 c=vec3(.024,.065,.135)+vec3(.14,.93,.94)*pow(max(h*.5,0.),1.6)
        +vec3(.44,.17,.98)*pow(max(-h*.5,0.),1.6);
      c+=rim*vec3(.14,.35,.52)+.23*pow(max(0.,dot(n,normalize(vec3(-.3,.6,.8)))),24.);
      float d=length(vec2(abs(grid.x)-gap*.5,grid.y));
      c+=vec3(1.,.72,.24)*exp(-d*14.)*2.;
      float edge=1.-smoothstep(2.25,3.25,length(grid));
      gl_FragColor=vec4(mix(vec3(.012,.016,.035),c,edge),1.);
    }`})
  const object=new T.Mesh(new T.PlaneGeometry(6.6,6.6,288,288).rotateX(-Math.PI/2),mat)
  return {object,update(t:number,dt:number,p:Params){
    uniforms.time.value=t*3.2
    uniforms.k.value=2*Math.PI/p.wavelength
    uniforms.phase.value=p.phase*Math.PI/180
    uniforms.gap.value=p.separation
  }}
}

// Fixed-step RK4. Keep the equations separate from the path renderer.
export function lorenzStep([x,y,z]:number[],{sigma,rho,beta}:Params,h=.005){
  const f=(a:number,b:number,c:number)=>[sigma*(b-a),a*(rho-c)-b,a*b-beta*c]
  const next=(v:number[],s:number)=>f(x+s*v[0],y+s*v[1],z+s*v[2])
  const a=f(x,y,z),b=next(a,h/2),c=next(b,h/2),d=next(c,h)
  return [x,y,z].map((v,i)=>v+h*(a[i]+2*b[i]+2*c[i]+d[i])/6)
}
function lorenz(){
  const count=30000
  const geometry=new T.BufferGeometry()
  const position=new T.BufferAttribute(new Float32Array(3*count),3)
  geometry.setAttribute('position',position)
  const uniforms={head:{value:0}}
  const material=new T.ShaderMaterial({uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
    uniform float head;
    varying vec3 light;
    void main(){
      float s=float(gl_VertexID)/30000.;
      float d=fract(head-s);
      float pulse=exp(-180.*d);
      light=mix(vec3(.11,.42,.98),vec3(1.,.18,.12),smoothstep(-1.3,1.3,position.x))*(.32+.31*(1.-d)+pulse*3.);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:'varying vec3 light;void main(){gl_FragColor=vec4(light,1.);}'})
  const object=new T.Line(geometry,material)
  object.frustumCulled=false
  let dirty=true
  return {object,changed(){dirty=true},update(t:number,dt:number,p:Params){
    uniforms.head.value=(t*.08)%1
    if(!dirty)return
    dirty=false
    let v=[.1,0,0]
    for(let i=0;i<count;i++){
      v=lorenzStep(v,p)
      position.setXYZ(i,v[0]*.084,(v[2]-p.rho*.88)*.084,v[1]*.05)
    }
    position.needsUpdate=true
  }}
}

export function phenomenon(id:string,initial:Params={}){
  if(!Object.hasOwn(phenomena,id))throw RangeError('Unknown phenomenon')
  const controls=phenomena[id].controls
  initial={...initial}
  function check(key:string,value:number){
    const spec=controls[key]
    if(!Object.hasOwn(controls,key)||!Number.isFinite(value)||value<spec.min||value>spec.max)throw RangeError('Invalid '+key)
  }
  for(const [key,value] of Object.entries(initial))check(key,value)
  return {async mount(parent:T.Object3D,{renderer}:import('forma').MountOptions={}){
    if(!parent?.isObject3D)throw TypeError('Expected a Three.js scene or group')
    const p=Object.fromEntries(Object.entries(controls).map(([key,s])=>[key,initial[key]??s.value]))
    let t=0,disposed=false,model:Model
    if(id==='reaction'){
      const live=await composeFields(T,[reaction({},membrane())]).mount(parent,{renderer})
      const skin=live.fields.get('skin')
      model={object:live.object,update(_,dt){skin.rates(p.feed,p.kill);live.update(dt);live.object.rotation.y+=dt*.18},dispose:live.dispose}
    }else{
      model=id==='mandelbulb'?mandelbulb():id==='mandelbrot'?mandelbrot():id==='lens'?gravityLens():id==='waves'?waves():id==='lorenz'?lorenz():stars(id==='binary')
      parent.add(model.object)
    }
    function update(delta:number){
      if(disposed)return
      if(!Number.isFinite(delta)||delta<0)throw RangeError('Invalid delta')
      const dt=delta*(p.speed??1)
      t+=dt
      model.update(t,dt,p)
    }
    function set(key:string,value:number){
      check(key,value)
      if(disposed)return
      p[key]=value
      model.changed?.()
      update(0)
    }
    function dispose(){
      if(disposed)return
      disposed=true
      if(model.dispose)return model.dispose()
      model.object.removeFromParent()
      model.object.traverse(child=>{const o=child as T.InstancedMesh<T.BufferGeometry,T.Material>;o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()})
    }
    update(0)
    return {object:model.object,update,set,dispose}
  }}
}
