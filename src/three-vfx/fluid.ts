type Child={object:T.Object3D;step?(delta:number):void;update?(seconds:number):void;dispose():void}
export type LayerInput={renderer:T.WebGLRenderer;velocity:{value:T.Texture};density:{value:T.Texture};aspect:number}
import * as T from 'three'
import {FluidSimulation} from 'three-fluid-fx'

export {fronds,shafts} from './fronds.ts'

const vertexShader=`
varying vec2 v;
void main(){
  v=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const additive={transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}

export function smoke({color='#32dfea',shadow='#5221be',gain=1}={}){
  return ({density}:LayerInput)=>{
    const material=new T.ShaderMaterial({...additive,vertexShader,
      uniforms:{density,gain:{value:gain},hot:{value:new T.Color(color)},cold:{value:new T.Color(shadow)}},
      fragmentShader:`
      varying vec2 v;
      uniform sampler2D density;
      uniform vec3 hot,cold;uniform float gain;
      void main(){
        float d=max(0.,gain*texture2D(density,v).b);
        float rim=min(1.,length(vec2(dFdx(d),dFdy(d)))*4.);
        float haze=1.-exp(-d*1.6);
        vec3 tint=mix(cold*.45,hot,smoothstep(.08,1.25,d));
        vec3 light=tint*haze*.38+hot*rim*.45+vec3(.58,.84,1.)*smoothstep(1.8,7.,d);
        gl_FragColor=vec4(light,1.);
        #include <colorspace_fragment>
      }`})
    const object=new T.Mesh(new T.PlaneGeometry(2,2),material)
    object.name='smoke'
    return {object,dispose(){object.geometry.dispose();material.dispose()}}
  }
}

export function bubbles({side=22,color='#75efff',rise=.13}={}){
  if(!Number.isFinite(rise)||rise<=0)throw RangeError('Expected positive rise')
  return particles(side,color,rise)
}

export function embers({side=128,color='#ff9c35'}={}){
  return particles(side,color,0)
}

function particles(side:number,color:string,rise:number){
  if(!Number.isInteger(side)||side<1||side>512)throw RangeError('side must be 1–512')
  return ({renderer,velocity,density}:LayerInput)=>{
    // One particle per texel. Store position in RG and age in B.
    const target=()=>new T.WebGLRenderTarget(side,side,{type:T.FloatType,depthBuffer:false,
      minFilter:T.NearestFilter,magFilter:T.NearestFilter})
    let read=target(),write=target(),first=true
    const state:{value:T.Texture|null}={value:null},dt={value:0},init={value:true}
    const pass=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms:{state,dt,init,velocity,density,rise:{value:rise}},depthTest:false,depthWrite:false,
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position,1.);}',
      fragmentShader:`
      varying vec2 v;
      uniform sampler2D state,velocity,density;
      uniform float dt,rise;
      uniform bool init;
      void main(){
        vec2 seed=fract(sin(vec2(dot(v,vec2(91.7,133.1)),dot(v,vec2(37.3,89.2))))*15413.7);
        vec3 p=init?vec3(seed,fract(dot(seed,vec2(19.1,31.7)))):texture2D(state,v).xyz;
        if(rise>0.){
          if(p.y>1.||abs(p.x-.5)>.5)p.xy=vec2(seed.x,0.);
          p.y+=dt*rise*(.5+p.z);
        }else p.z+=dt*.32;
        if(p.z>=1.||any(greaterThan(abs(p.xy-.5),vec2(.5)))) p=vec3(seed,0.);
        // Match the solver's density advection in dye texels per second.
        vec2 stepUV=dt/vec2(textureSize(density,0));
        vec2 mid=p.xy+.5*stepUV*texture2D(velocity,p.xy).xy;
        p.xy+=stepUV*texture2D(velocity,mid).xy;
        gl_FragColor=vec4(p,1.);
      }`}))
    pass.frustumCulled=false
    const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(side*side*3),3))
    const material=new T.ShaderMaterial({...additive,
      defines:rise?{BUBBLE:1}:{},uniforms:{state,velocity,density,tint:{value:new T.Color(color)}},
      vertexShader:`
      uniform sampler2D state,velocity,density;
      varying float power;
      void main(){
        int n=textureSize(state,0).x;
        vec3 p=texelFetch(state,ivec2(gl_VertexID%n,gl_VertexID/n),0).xyz;
        float speed=length(texture2D(velocity,p.xy).xy);
        float d=texture2D(density,p.xy).b;
        float size=fract(float(gl_VertexID)*.618034);
        power=smoothstep(1.,22.,speed)*smoothstep(.002,.19,d)*sin(p.z*3.14159);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p.xy*2.-1.,0.,1.);
        #ifdef BUBBLE
        power=(.34+.55*p.z)*smoothstep(0.,.1,p.y)*(1.-smoothstep(.9,1.,p.y));
        gl_PointSize=4.+20.*pow(p.z,6.);
        #else
        gl_PointSize=3.+14.*pow(size,5.);
        #endif
      }`,
      fragmentShader:`
      uniform vec3 tint;
      varying float power;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float r=dot(q,q);
        #ifdef BUBBLE
        float rim=exp(-52.*abs(r-.155));
        float glint=exp(-95.*dot(q+vec2(.18,.23),q+vec2(.18,.23)));
        gl_FragColor=vec4(tint+glint,power*(rim*.65+glint+.1*exp(-9.*r)));
        #else
        gl_FragColor=vec4(tint+vec3(.3,.23,.1)*exp(-90.*r),power*(exp(-65.*r)+.18*exp(-14.*r)));
        #endif
        #include <colorspace_fragment>
      }`})
    const object=new T.Points(geometry,material)
    object.name=rise?'bubbles':'embers'
    object.frustumCulled=false
    object.renderOrder=1
    return {object,step(seconds:number){
      dt.value=seconds
      init.value=first
      const previous=renderer.getRenderTarget()
      try{renderer.setRenderTarget(write);renderer.render(pass,camera)}
      finally{renderer.setRenderTarget(previous)}
      first=false
      state.value=write.texture
      ;[read,write]=[write,read]
    },dispose(){
      for(const item of [geometry,material,pass.geometry,pass.material,read,write])item.dispose()
    }}
  }
}

export function fluid({id='flow',aspect=1,...options}={},...layers:((input:LayerInput)=>Child)[]){
  if(!Number.isFinite(aspect)||aspect<=0)throw RangeError('Expected positive aspect')
  return {kind:'component',type:'fluid',options:{id},refs:[],createField({renderer,fields}:{renderer:T.WebGLRenderer;fields:Map<string,unknown>}){
    if(!renderer||!('isWebGLRenderer' in renderer))throw Error('Pass {renderer} with a Three.js WebGLRenderer to mount')
    const sim=new FluidSimulation(renderer,{densityDissipation:.981,velocityDissipation:.987,
      splatRadius:.0015,...options})
    sim.resize(aspect*1000,1000)
    const velocity={value:sim.velocityTexture},density={value:sim.densityTexture}
    const object=new T.Group(),children:Child[]=[]
    object.scale.x=aspect
    const field={object,velocity,density,splat(x:number,y:number,dx:number,dy:number,options:Record<string,number>){
      if(![x,y,dx,dy].every(Number.isFinite))throw RangeError('Invalid splat')
      sim.addSplat(x,y,dx,dy,options)
    }}
    function dispose(){
      fields.delete(id)
      children.forEach(child=>child.dispose())
      sim.dispose()
    }
    try{
      for(const layer of layers){
        const child=layer({renderer,velocity,density,aspect})
        children.push(child)
        object.add(child.object)
      }
    }catch(error){dispose();throw error}
    fields.set(id,field)
    return {object,center:object.position,radius:1,dispose,update(_:number,fade:number,delta:number){
      // Upstream caps each step at 1/60. Bound catch-up after a suspended tab.
      if(!delta)return
      const steps=Math.min(4,Math.ceil(delta*60))
      const dt=Math.min(1/60,delta/steps)
      for(let i=0;i<steps;i++){
        sim.step(dt)
        velocity.value=sim.velocityTexture
        density.value=sim.densityTexture
        for(const child of children)child.step?.(dt)
      }
    }}
  }}
}
