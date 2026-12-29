import * as T from 'three'
import {solarLayer} from './solar.ts'
import {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'

const smooth=(t:number,a:number,b:number)=>T.MathUtils.smoothstep(t,a,b)
export const novaParts=['star','jets','shock','debris']
export function novaClock(t:number,energy=1){
  const age=Math.max(0,t-4)
  const collapse=smooth(t,2.3,3.94)
  return {
    age,collapse,
    radius:(1.32+.13*Math.sin(4*t)+.2*smooth(t,0,2))*(1-collapse)+.052*collapse,
    front:energy*(.95*(1-Math.exp(-age*6))+1.53*Math.log1p(age*.94)),
    pulse:Math.exp(-Math.abs(t-4.04)*(t<4.04?18:3.8)),
    fade:1-smooth(t,13,15)
  }
}
const glow={transparent:true,depthWrite:false,blending:T.AdditiveBlending}
const common=noiseGLSL+`
uniform float age,clock,front,fade,collapse,pulse,energy,heat;
varying vec3 colorOut;
varying float glowSize;
vec3 randomDir(float index){
  vec2 uv=hash21(index);
  float phi=6.283185*uv.x;
  float h=2.*uv.y-1.;
  return vec3(sqrt(max(.0,1.-h*h))*vec2(cos(phi),sin(phi)),h);
}
`
const sparkle=`
varying vec3 colorOut;
varying float glowSize;
void main(){
  vec2 d=gl_PointCoord-.5;
  float r=dot(d,d);
  float light=exp(-r*27.)+.17*exp(-r*13.);
  gl_FragColor=vec4(colorOut,light*glowSize);
}`

// The same displacement drives the rim and both particle shells.
const shell=`
vec3 eject(vec3 n,float layer,out float f,out float wave){
  float t=age*.074;
  vec3 p=n*3.7;
  float a=fbm3(p+vec3(.0,t,.0));
  float b=fbm3(2.1*p+a*1.45+t*.42);
  float c=fbm3(6.4*p+b*2.3-t*.31);
  f=b*.77+c*.32;
  wave=a;
  float lobe=1.+.14*cos(5.*n.y+.4)+.28*n.y*n.y;
  float r=front*(layer+.25*a+.135*b+.052*c)*lobe;
  return n*r;
}`
const debris=common+shell+`
void main(){
  float id=float(gl_VertexID)+12.;
  vec3 seed=hash31(id*1.171);
  vec3 n=randomDir(id);
  float f,a;
  float layer=seed.x<.62?.88:.68;
  vec3 p=eject(n,layer,f,a);
  float filament=exp(-abs(f+.18*a)*19.);
  p+=n*(seed.z-.5)*front*(.009+.045*abs(a));
  if(seed.x>.95)p*=.48+seed.y*1.12;
  float hot=smoothstep(-.35,.39,f+.3*a);
  vec3 cold=mix(vec3(.036,.28,.85),vec3(.09,1.,.91),hot);
  vec3 warm=mix(vec3(1.,.14,.026),vec3(1.,.59,.16),hot);
  float red=smoothstep(.59,.92,layer+.72*a-.12*n.y);
  vec3 pigment=mix(cold,warm,red);
  colorOut=mix(pigment,vec3(1.,.62,.22),exp(-age*1.38));
  float brightness=.022+.105*filament+.027*hot;
  glowSize=brightness*smoothstep(.5,2.3,age)*fade*heat*(.4+seed.y);
  if(seed.x>.95)glowSize*=1.7;
  vec4 view=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*view;
  gl_PointSize=clamp((2.+seed.y*3.6+filament*2.5)*9./-view.z,1.,13.);
}`
const jet=common+`
void main(){
  float id=float(gl_VertexID)+13.;
  vec3 s=hash31(id);
  float signY=mod(id,2.)*2.-1.;
  float u=fract(s.x+age*(.28+.12*s.z));
  float y=u*min(7.,age*5.8)*energy;
  float phi=6.283185*s.y+y*2.8-age*3.;
  float bend=(.05+.12*sin(y*1.5-age*3.))*y*.22;
  float w=(.022+.064*y)*pow(s.z,1.7)*(.66+.34*sin(4.*y-age*5.));
  vec3 p=vec3(w*cos(phi)+bend,signY*y,w*sin(phi)+.11*sin(y-age)*y);
  colorOut=mix(vec3(.88,.97,1.),vec3(.046,.29,1.),s.z);
  glowSize=.32*(1.-u)*smoothstep(0.,.2,age)*exp(-age*.48)*fade;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  gl_PointSize=2.+4.*s.z;
}`
const sparks=common+`
varying float edge;
void main(){
  float id=float(gl_InstanceID)+18.;
  vec3 s=hash31(id);
  vec3 n=randomDir(id);
  float r=front*(.7+1.6*s.y);
  float lengthScale=(.018+.53*exp(-age*1.25))*r;
  vec4 p=modelViewMatrix*vec4(n*(r-lengthScale*(1.-uv.x)),1.);
  edge=uv.y*2.-1.;
  vec3 dir=mat3(modelViewMatrix)*n;
  p.xyz+=normalize(cross(p.xyz,dir))*edge*(.003+.011*s.z);
  gl_Position=projectionMatrix*p;
  colorOut=mix(vec3(.1,.55,1.),vec3(1.,.48,.12),s.x);
  glowSize=uv.x*uv.x*fade*smoothstep(0.,.33,front)*exp(-age*.38)*1.55;
}`
const disk=common+shell+`
varying vec3 n,v;
void main(){
  float f,a;
  vec3 p=eject(position,.91,f,a);
  n=position;
  v=(modelViewMatrix*vec4(p,1.)).xyz;
  colorOut=mix(vec3(.04,.56,1.),vec3(1.,.28,.03),smoothstep(-.22,.32,a));
  glowSize=(.09+exp(-abs(f)*17.))*fade*smoothstep(.63,2.65,age);
  gl_Position=projectionMatrix*vec4(v,1.);
}`
const cloth=noiseGLSL+`
varying vec3 colorOut,n,v;
varying float glowSize;
uniform float age,heat;
void main(){
  vec3 N=normalize(cross(dFdx(v),dFdy(v)));
  float silhouette=pow(1.-abs(dot(N,normalize(v))),2.);
  float wisps=fbm3(14.*n+fbm3(n*4.+age*.06)*3.);
  float veins=exp(-abs(wisps)*13.);
  gl_FragColor=vec4(colorOut*(.24+veins),glowSize*(.24+silhouette*1.25)*heat);
}`
const flare=`
varying vec2 v;
uniform float pulse,age,front,collapse,fade,clock;
void main(){
  float r=length(v);
  float burst=exp(-r*1.48)*pulse*3.;
  float core=exp(-r*6.)*collapse*(1.2+exp(-age));
  float ray=exp(-abs(v.y)*32.-abs(v.x)*.75);
  float streak=ray*(pulse*3.+collapse*.39);
  float ring=exp(-abs(r-front*1.62)*24.)*smoothstep(0.,.4,front)*exp(-age*.83);
  vec3 rgb=vec3(.36,.69,1.)*(burst+core)+vec3(.4,.64,1.)*ring;
  rgb+=vec3(1.,.77,.55)*(streak+burst*.6);
  rgb+=vec3(.28,.49,1.)*exp(-r*1.8)*collapse;
  gl_FragColor=vec4(rgb,fade*(1.-smoothstep(5.,7.,r)));
}`
export function supernova({energy=1,heat=1,star=true,shock=true,jets=true,debris:gas=true}={}){
  const object=new T.Group(),body=new T.Group(),zero=new T.Vector3()
  object.add(body)
  const u:Record<string,T.IUniform<number>>={}
  for(const key of ['age','clock','front','fade','collapse','pulse','energy','heat'])u[key]={value:0}
  const material=(vertexShader:string,fragmentShader:string,extra={})=>new T.ShaderMaterial({
    ...glow,uniforms:u,vertexShader,fragmentShader,...extra})
  function attach(o:T.Object3D){o.frustumCulled=false;body.add(o)}
  function cloud(count:number,shader:string){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(count*3),3))
    attach(new T.Points(geo,material(shader,sparkle)))
  }
  if(gas){
    cloud(144000,debris)
    const skin=new T.Mesh(new T.SphereGeometry(1,240,150),material(disk,cloth,{side:T.DoubleSide}))
    skin.material.forceSinglePass=true
    attach(skin)
  }
  if(jets)cloud(18000,jet)
  if(shock){
    const trails=new T.InstancedMesh(new T.PlaneGeometry(1,1),material(sparks,`
      varying vec3 colorOut;varying float edge,glowSize;
      void main(){gl_FragColor=vec4(colorOut,glowSize*exp(-abs(edge)*4.));}`,{side:T.DoubleSide}),1600)
    trails.material.forceSinglePass=true
    attach(trails)
    object.add(new T.Mesh(new T.PlaneGeometry(14,14),material(`
      varying vec2 v;
      void main(){
        v=position.xy;
        vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        p.xy+=v*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*p;
      }`,flare)))
  }
  const layers:ReturnType<typeof solarLayer>[]=[]
  if(star){
    layers.push(solarLayer('star',{spin:.24,speed:1.7},1))
    for(const [longitude,latitude] of [[0,.6],[3,-.4],[.2,-.8],[2.8,.35]])
      layers.push(solarLayer('plasma',{spin:.24,longitude,latitude,count:82,height:.47,speed:1.7},1))
    for(const layer of layers)object.add(layer.group)
  }
  return {object,update(time:number){
    const t=time%15,state=novaClock(t,energy)
    const values:Record<string,number>={...state,energy,heat,clock:t}
    for(const key in u)u[key].value=values[key]
    body.visible=t>4&&t<15
    body.rotation.set(.32+.23*Math.sin(t*.55),t*.14,-.32)
    for(const layer of layers){
      layer.group.visible=t<4
      layer.update(zero,t,state.radius*state.fade*smooth(t,0,.62))
    }
  }}
}
