import * as T from 'three'
import {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'

const bounds={noise:[.1,24],warp:[0,4],flow:[-4,4],cellular:[0,20],displace:[0,.35],fresnel:[.2,10],emission:[0,8]}
const palettes={
  lagoon:['#031128','#128682','#ffac36','#77ffdf'],
  opal:['#11072d','#7735b2','#7ffffb','#f8b6ff']
}
function field(values:Record<string,unknown>):import('forma').Noise{
  const spec=Object.freeze(values)
  const api:Record<string,any>={kind:'field',spec,palette(name:keyof typeof palettes|string[]){
    const colors=Array.isArray(name)?name:palettes[name]
    if(!Array.isArray(colors)||colors.length!==4||!colors.every(c=>/^#[0-9a-f]{6}$/i.test(c)))throw Error('Expected a named palette or four hex colors')
    return field({...spec,palette:Object.freeze([...colors])})
  }}
  for(const [key,[min,max]] of Object.entries(bounds)){
    api[key]=(value:number)=>{
      if(!Number.isFinite(value)||value<min||value>max)throw RangeError(key+' must be '+min+' to '+max)
      return field({...spec,[key]:value})
    }
  }
  return Object.freeze(api) as import('forma').Noise
}
export function noise(scale=2.8){
  return field({warp:.55,flow:.45,cellular:0,displace:.035,fresnel:3,emission:1.3})
    .noise(scale).palette('lagoon')
}

const common=noiseGLSL+`
uniform float clock,frequency,warpAmount;
varying vec3 local,P;
vec3 distort(vec3 n){
  vec3 q=n*frequency+vec3(.18,.09,-.13)*clock;
  return q+warpAmount*vec3(fbm3(q),fbm3(q+7.1),fbm3(q-5.7));
}
`
const vertexShader=common+`
uniform float height;
void main(){
  local=normalize(position);
  float wave=fbm3(distort(local));
  vec4 p=modelViewMatrix*vec4(local*(1.+wave*height),1.);
  P=p.xyz;
  gl_Position=projectionMatrix*p;
}`
const fragmentShader=common+`
uniform vec3 deep,body,lightColor,edgeColor;
uniform float cells,exponent,gain;
float cellGap(vec3 p){
  vec2 d=vec2(10.);
  for(int i=0;i<27;i++){
    vec3 offset=vec3(i%3,(i/3)%3,i/9)-1.;
    vec3 seed=hash31(dot(floor(p)+offset,vec3(1.,31.,701.)));
    vec3 r=offset+.5+.34*sin(6.283*seed+clock*.22)-fract(p);
    float h=dot(r,r);
    d=vec2(min(d.x,h),min(d.y,max(d.x,h)));
  }
  return sqrt(d.y)-sqrt(d.x);
}
void main(){
  vec3 n=normalize(local),V=normalize(-P);
  vec3 N=normalize(cross(dFdx(P),dFdy(P)));
  float facing=clamp(abs(dot(N,V)),0.,1.);
  float rim=pow(1.-facing,exponent);
  vec3 p=distort(n);
  float f=fbm3(p);
  float detail=fbm3(3.*p+1.4*f);
  float line=abs(detail+.33*f);
  if(cells>0.)line=cellGap(n*cells+(p-n*frequency)*.58);
  float phase=5.*n.y+f*1.7-clock*3.4;
  float pulse=pow(.5+.5*cos(phase),5.);
  float fire=(exp(-line*46.)+.22*exp(-line*9.))*(.22+1.8*pulse);
  float sun=max(0.,dot(N,normalize(vec3(-.5,.72,.44))));
  float shine=pow(max(0.,dot(N,normalize(vec3(-.35,.48,.8)))),42.);
  float mass=smoothstep(-.45,.85,f+.36*detail);
  vec3 col=mix(deep,body,mass)*(.28+sun*.87);
  col+=lightColor*gain*fire*(.32+.68*facing);
  col+=edgeColor*(rim*.93+.11*mass*mass+shine*.53);
  gl_FragColor=vec4(col,1.);
}`
export function fieldOrb(o:Record<string,any>,radius:number){
  const s=o.material.spec
  const uniforms:Record<string,T.IUniform>={}
  for(const [k,value] of Object.entries({clock:0,frequency:s.noise,warpAmount:s.warp,
    height:s.displace,cells:s.cellular,exponent:s.fresnel,gain:s.emission}))uniforms[k]={value}
  const keys=['deep','body','lightColor','edgeColor']
  keys.forEach((key,i)=>uniforms[key]={value:new T.Color(s.palette[i])})
  const mesh=new T.Mesh(new T.IcosahedronGeometry(1,65),new T.ShaderMaterial({vertexShader,fragmentShader,uniforms}))
  return {mesh,update(center:import('three').Vector3,t:number,fade:number){
    mesh.position.copy(center)
    mesh.rotation.y=t*(o.spin??.12)
    mesh.scale.setScalar(radius*fade)
    uniforms.clock.value=t*s.flow
  }}
}
