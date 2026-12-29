import * as T from 'three'
import {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'
import {lightTexture} from './geodesics.ts'
import type {TidalFlow,Well} from './tides.ts'
import type {BlackHoleOptions} from 'forma'

// The projected radius is the apparent shadow. Rays start parallel to the
// camera-to-well axis. Intersect both sides of the disk in the geodesic plane.
const vertexShader=`
varying vec3 eye,offset;
void main(){
  vec3 view=modelViewMatrix[3].xyz;
  mat3 inv=mat3(inverse(modelViewMatrix));
  eye=normalize(inv*(-view));
  float radius=length(modelViewMatrix[0].xyz);
  offset=inv*vec3(position.xy*radius,0.);
  offset-=eye*dot(offset,eye);
  vec3 plane=view+vec3(position.xy*radius,0.);
  #ifndef SKY
    plane*=1.-radius*1.03/length(view);
  #endif
  gl_Position=projectionMatrix*vec4(plane,1.);
}`
const fragmentShader=noiseGLSL+`
varying vec3 eye,offset;
uniform highp sampler2D paths;
uniform float clock,heat,shock,power,doppler;
uniform vec3 hotspot,tint;
float inverseRadius(float b,float phi){
  vec2 ij=vec2(phi*40.58451,sqrt(max(0.,(b-.25)/4.25))*1023.);
  ivec2 a=clamp(ivec2(floor(ij)),ivec2(0),ivec2(254,1022));
  vec2 f=fract(ij);
  float x0=texelFetch(paths,a,0).r,x1=texelFetch(paths,a+ivec2(1,0),0).r;
  float y0=texelFetch(paths,a+ivec2(0,1),0).r,y1=texelFetch(paths,a+ivec2(1,1),0).r;
  if(max(max(x0,x1),max(y0,y1))>.61)return 0.;
  return mix(mix(x0,x1,f.x),mix(y0,y1,f.x),f.y);
}
vec3 disk(vec3 rhat,float u,float order){
  if(u<.093||u>.35)return vec3(0.);
  float r=.3849/u;
  float boundary=smoothstep(1.10,1.28,r)*(1.-smoothstep(1.52,4.,r));
  float angle=atan(rhat.z,rhat.x);
  float orbit=clock*1.47/pow(r,1.5);
  float a=angle+orbit+2.3*r;
  vec3 c=vec3(cos(a),sin(a),r);
  float n=fbm3(c*vec3(2.4,2.4,10.));
  float detail=snoise(c*vec3(7.,7.,34.)+n*1.12);
  float fibres=sin(r*102.+n*4.+detail*.6);
  float density=pow(max(.02,.76+.77*n+.38*detail+.14*fibres),2.);
  float inner=exp(-abs(r-1.28)*7.);
  vec3 tangent=vec3(rhat.z,0.,-rhat.x);
  float beta=sqrt(.5*u/(1.-u));
  float v=clamp(dot(tangent,eye)*beta,-.65,.65)*doppler;
  float beam=pow(sqrt(1.-beta*beta*doppler*doppler)/(1.-v),2.6);
  float impact=pow(max(0.,dot(rhat,hotspot)),7.)*shock;
  // False color separates the cooler disk from newly deposited material.
  vec3 cold=vec3(.25,.44,.95);
  vec3 warm=mix(cold,tint,clamp(heat+.06+impact,0.,1.));
  vec3 hot=mix(vec3(.41,.77,1.),vec3(1.,.69,.32),smoothstep(.065,.73,heat+.36*impact))+max(v,0.)*vec3(.04,.27,1.15);
  vec3 gas=mix(warm,hot,clamp(inner*.58+impact*.8+heat*.16+v*.6,0.,1.));
  float emissivity=(.13+density+inner*.76)*boundary*exp(-1.28*(r-1.28));
  return gas*emissivity*beam*(.84+heat*.77+impact*.41)*order;
}
void main(){
  float b=length(offset);
  if(b<.27||b>=4.45)discard;
  vec3 dir=offset/b;
  float phi=atan(-eye.y,dir.y);
  if(phi<0.)phi+=3.14159265;
  vec3 hit=eye*cos(phi)+dir*sin(phi);
  vec3 color=disk(hit,inverseRadius(b,phi),1.);
  if(b<1.6&&b>.98)color+=disk(-hit,inverseRadius(b,phi+3.14159265),.73);
  color*=smoothstep(.27,.48,b);
  float ring=abs(b-1.);
  float halo=(exp(-ring*12.)*.23+exp(-ring*2.8)*.155)*smoothstep(.81,1.09,b);
  float aa=max(.0075,fwidth(b));
  float line=exp(-ring*1.33/aa)*min(1.,.013/aa);
  float boost=1.+.51*doppler*dot(vec3(dir.z,0.,-dir.x),eye);
  vec3 fire=mix(vec3(.25,.55,1.),vec3(1.,.38,.098),clamp(heat*1.36+.06,0.,1.));
  color+=boost*(fire*halo+mix(vec3(.65,.84,1.),vec3(1.,.79,.51),heat)*line*1.45)*(.92+heat*1.33);
  color+=.17*fire*length(color)*exp(-ring);
  // Broaden only at the point of impact. Keep the silhouette visible.
  vec3 projected=hotspot-eye*dot(hotspot,eye);
  float plume=length(offset-1.37*projected);
  color+=vec3(1.,.34,.1)*shock*exp(-plume*3.2)*smoothstep(.94,1.24,b)*.76;
  gl_FragColor=vec4(1.-exp(-color*power*vec3(1.,.88,.82)),1.);
}`

export function blackHole(o:BlackHoleOptions,well:Well,flow?:TidalFlow){
  const group=new T.Group(),paths=lightTexture()
  const uniforms={paths:{value:paths},power:{value:1},tint:{value:new T.Color(o.color??'#ff832c')},
    clock:{value:0},heat:{value:0},shock:{value:0},hotspot:{value:new T.Vector3()},doppler:{value:1}}
  const lens=new T.Mesh(new T.PlaneGeometry(10,10),new T.ShaderMaterial({uniforms,
    vertexShader,fragmentShader,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  lens.material.addEventListener('dispose',()=>paths.dispose())
  lens.frustumCulled=false
  group.add(new T.Mesh(new T.SphereGeometry(.999,128,72),new T.MeshBasicMaterial({color:0})),lens)
  return {group,update(t:number,fade:number){
    group.position.copy(well.center)
    group.scale.setScalar(well.radius)
    uniforms.clock.value=t*(o.speed??1)
    uniforms.power.value=(o.strength??1)*fade
    uniforms.doppler.value=o.doppler??1
    uniforms.heat.value=flow?.luminosity??.35
    uniforms.shock.value=flow?.shock??0
    if(flow)uniforms.hotspot.value.copy(flow.impact).normalize()
  }}
}

// A separate sky layer samples the outgoing direction of escaping rays.
// Distant rays outside the table use the first-order weak-field limit.
export function spacetime(o:{stars?:number},well:Well){
  const deflection=lightTexture(true)
  const uniforms={deflection:{value:deflection},stars:{value:0}}
  const material=new T.ShaderMaterial({uniforms,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
    defines:{SKY:1},vertexShader,
    fragmentShader:noiseGLSL+`
      varying vec3 eye,offset;
      uniform highp sampler2D deflection;
      uniform float stars;
      float sky(vec3 ray,float frequency){
        vec3 cell=floor(ray*frequency);
        vec3 p=fract(ray*frequency)-.5;
        float k=hash13(cell);
        float r=length(p);
        return pow(k,24.)*(exp(-r*r*93.)+exp(-r*r*11.)*.09);
      }
      void main(){
        float b=length(offset);
        if(b<1.04)discard;
        float j=clamp(sqrt((b-.25)/4.25)*1023.,0.,1022.99);
        float bend=mix(texelFetch(deflection,ivec2(0,int(j)),0).r,
                       texelFetch(deflection,ivec2(0,int(j)+1),0).r,fract(j));
        bend=mix(bend,.7698/b,smoothstep(3.,4.5,b));
        vec3 ray=-eye*cos(bend)-normalize(offset)*sin(bend);
        float fade=(1.-smoothstep(.008,.048,length(fwidth(ray))))*smoothstep(1.08,1.42,b);
        vec3 col=vec3(.59,.68,1.)*sky(ray,155.)+vec3(1.,.78,.59)*sky(ray,99.);
        gl_FragColor=vec4(col*stars*fade,1.);
      }`
  })
  material.addEventListener('dispose',()=>deflection.dispose())
  const mesh=new T.Mesh(new T.PlaneGeometry(48,48),material)
  mesh.renderOrder=-5
  return {mesh,update(fade:number){
    mesh.position.copy(well.center)
    mesh.scale.setScalar(well.radius)
    uniforms.stars.value=(o.stars??1)*fade
  }}
}
