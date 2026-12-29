import * as T from 'three'
import {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'
import {field,compileField} from './scalar.ts'

let mapImage:HTMLImageElement|undefined
export async function loadEarth(){
  if(typeof Image==='undefined')return
  if(!mapImage){
    const img=new Image()
    img.src=(await import('./earth-data.png?url')).default
    await img.decode()
    mapImage=img
  }
}
const vertexShader=`
varying vec3 local,eye;
void main(){
  local=position;
  eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const common=noiseGLSL+`
varying vec3 local,eye;
uniform sampler2D atlas;
uniform float clock,clouds,lightning;
uniform vec3 sun;
vec3 rotateY(vec3 p,float a){
  p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
  return p;
}
`
const ground=common+`
void main(){
  vec3 n=normalize(local),v=normalize(eye-local);
  vec3 p=rotateY(n,clock*.105);
  vec2 uv=vec2(.5+atan(p.x,p.z)/6.283185,.5+asin(p.y)/3.141593);
  vec3 data=texture2D(atlas,uv).rgb;
  float lat=abs(p.y),land=data.r;
  float a=fbm4(p*9.),b=fbm3(p*55.+2.*a),c=snoise(p*214.);
  float desert=exp(-pow(abs(lat-.41)*5.,2.))*(.94+.53*a+.24*b);
  float ice=smoothstep(.88,.99,lat+.07*a+.028*b);
  vec3 terrain=mix(vec3(.025,.103,.033),vec3(.59,.37,.17),clamp(desert,0.,1.));
  terrain*=.97+.41*a+.35*b+.13*c;
  vec3 sea=mix(vec3(.004,.036,.135),vec3(.01,.48,.5),smoothstep(0.,.55,data.b));
  float mu=clamp(dot(n,v),0.,1.);
  float d=dot(n,sun),day=smoothstep(-.14,.65,d);
  vec3 col=mix(mix(sea,terrain,land),vec3(.79,.9,1.),ice);
  col*=.014+day*1.4;
  float spec=max(0.,dot(reflect(-sun,n),v));
  col+=vec3(1.,.85,.58)*day*(1.-land)*(pow(spec,96.)*.74+pow(spec,12.)*.13);
  vec2 jitter=vec2(snoise(p*95.),snoise(p*125.+8.))*.003;
  float urban=texture2D(atlas,uv+jitter,-1.).g;
  float cluster=smoothstep(.21,.8,snoise(p*327.)+.28*b);
  float lights=(.075*data.g+urban*cluster*1.25)*(.22+.78*land);
  col+=vec3(3.,1.36,.38)*lights*(1.-smoothstep(-.24,.06,d));
  col+=vec3(.09,.34,1.)*pow(1.-mu,2.7)*(.11+day);
  col+=vec3(.93,.21,.036)*exp(-abs(d)*18.)*(.04+.67*pow(1.-mu,3.));
  gl_FragColor=vec4(col,1.);
}`
function weather(graph:import('forma').Field){return common+`
float evaluate(vec3 q,float cloud){${compileField(graph)}}
void main(){
  vec3 n=normalize(local),p=rotateY(n,clock*.119);
  vec3 q=rotateY(p,.085*sin(p.y*15.+clock*.15));
  float a=fbm3(q*4.8+clock*.025);
  vec3 r=q*10.+vec3(a,-a,a)*2.4;
  float b=fbm4(r),c=fbm3(3.5*r+b*2.1);
  float cloud=evaluate(p,.64*a+.77*b+.38*c);
  float mass=smoothstep(.035,.69,cloud)*clouds;
  float d=dot(n,sun);
  vec3 lit=mix(vec3(.012,.023,.07),vec3(1.08,1.15,1.27),smoothstep(-.13,.75,d));
  lit+=vec3(.85,.25,.035)*exp(-abs(d)*12.);
  float phase=clock*1.45;
  vec3 seed=hash31(floor(phase)+17.);
  vec3 target=normalize(vec3(1.,seed.y-.5,seed.x-.6));
  float flash=exp(-dot(n-target,n-target)*68.)*pow(.5+.5*cos(fract(phase)*26.),6.);
  lit+=vec3(.45,.63,1.)*flash*lightning*5.*(1.-smoothstep(-.25,.2,d));
  gl_FragColor=vec4(lit*(.9+.26*c),mass);
}`}
const halo=common+`
void main(){
  vec3 ray=normalize(local-eye);
  vec3 p=eye-dot(ray,eye)*ray;
  float h=max(0.,length(p)*1.13-1.);
  float day=dot(normalize(p),sun);
  vec3 col=vec3(.09,.37,1.)*(.085+1.62*smoothstep(-.31,.51,day));
  col+=vec3(1.,.23,.035)*exp(-abs(day)*9.);
  gl_FragColor=vec4(col*exp(-h*55.)*(1.-smoothstep(.09,.13,h)),1.);
}`
export function earth(o:Record<string,any>,radius:number){
  const group=new T.Group()
  const atlas=new T.Texture(mapImage)
  atlas.wrapS=T.RepeatWrapping
  atlas.needsUpdate=true
  const uniforms={atlas:{value:atlas},clock:{value:0},clouds:{value:o.clouds??.84},
    lightning:{value:o.lightning??1},sun:{value:new T.Vector3(-.63,.28,.91).normalize()}}
  function shell(size:number,fragmentShader:string,options={}){
    const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,...options})
    const mesh=new T.Mesh(new T.SphereGeometry(1,144,96),material)
    mesh.scale.setScalar(size)
    group.add(mesh)
    return mesh
  }
  shell(1,ground).material.addEventListener('dispose',()=>atlas.dispose())
  shell(1.009,weather(o.field??field.turbulence()),{transparent:true,depthWrite:false}).renderOrder=2
  shell(1.13,halo,{transparent:true,side:T.BackSide,depthWrite:false,blending:T.AdditiveBlending}).renderOrder=3
  group.rotation.z=o.tilt??-.19
  return {group,update(center:import('three').Vector3,t:number,fade:number){
    group.position.copy(center)
    group.scale.setScalar(Math.max(.001,radius*fade))
    uniforms.clock.value=t*(o.speed??1)
  }}
}
