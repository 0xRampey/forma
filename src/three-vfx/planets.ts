import * as T from 'three'
import {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'

import {compileField} from './scalar.ts'
import {defineField,defineGeometry} from './extensions.ts'

export const latitudeBands=defineField({
  name:'latitude-bands',parameters:{frequency:24},
  build:({frequency},{field})=>field.latitude().bands(frequency)
})
export const globe=defineGeometry({
  name:'globe',build:()=>new T.SphereGeometry(1,144,88)
})
const common=noiseGLSL+`
varying vec3 local,eye;
uniform vec3 key;
uniform float clock,storm,rings,flatten;
float density(float r){
  float belt=smoothstep(1.2,1.32,r)*(1.-smoothstep(2.25,2.27,r));
  float fine=snoise(vec3(r*126.,2.,0.))*.055+snoise(vec3(r*45.,4.,0.))*.095
    +.054*sin(146.*r)+.06*sin(48.*r);
  float bands=.22+.62*smoothstep(1.48,1.54,r)-.25*smoothstep(1.96,2.,r);
  float gap=smoothstep(1.89,1.9,r)*(1.-smoothstep(1.975,1.99,r));
  return belt*clamp(bands+fine-.74*gap-.39*exp(-abs(r-2.16)*260.),0.,1.);
}
`
const vertexShader=`
varying vec3 local,eye;
void main(){
  local=position;
  eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const ringShader=common+`
void main(){
  float r=length(local);
  float d=density(r);
  vec3 dir=normalize(key/vec3(1.,flatten,1.));
  float shadow=length(local-dir*min(0.,dot(dir,local)));
  float lit=.09+.91*smoothstep(.96,1.03,shadow);
  vec3 c=mix(vec3(.32,.25,.2),vec3(.96,.85,.69),d);
  gl_FragColor=vec4(c*lit,d);
}`
function surface(graph:import('forma').Field){return common+`
uniform vec3 low,mid,high;
float evaluate(vec3 q,float cloud){
  ${compileField(graph)}
}
void main(){
  vec3 n=normalize(local),v=normalize(eye-local);
  vec3 q=n;
  float angle=clock*.084+.21;
  mat2 rot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
  q.xz=rot*q.xz;
  vec2 xy=vec2(q.x+.15,q.y+.32);
  float dist=length(xy*vec2(3.8,7.8));
  float spot=storm*smoothstep(.5,.8,q.z);
  float turn=spot*2.8*exp(-dist*dist*.68);
  q.xy+=vec2(-xy.y,xy.x*.4)*turn;
  float shear=.23*sin(q.y*13.)+.085*sin(q.y*38.);
  float phase=shear*(1.+.35*sin(.23*clock))+.16*storm*snoise(q*4.+clock*.05);
  q.xz=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*q.xz;
  vec3 p=q*vec3(5.,13.,5.);
  float a=fbm3(p+clock*.035);
  float b=fbm3(p*2.45+vec3(a,-a,a)*1.42);
  float dust=fbm3(p*6.+b*2.);
  float cloud=.71*a+.45*b+.17*dust;
  float billow=fbm3(p*1.7+vec3(b,a,b)*2.5);
  cloud+=.38*billow;
  float f=evaluate(q,cloud);
  float h=clamp(.49+.32*f+.06*dust+.09*billow,0.,1.);
  h=mix(.29+.58*h,h,storm);
  vec3 color=mix(low,mid,smoothstep(.0,.57,h));
  color=mix(color,high,smoothstep(.54,1.,h));
  color=mix(color,vec3(.24,.36,.44),smoothstep(.68,.99,abs(n.y))*.74);
  float d=dist+.085*cloud;
  vec2 swirl=xy*vec2(3.8,7.8);
  float curl=3.7*d+clock*.35;
  swirl=mat2(cos(curl),sin(curl),-sin(curl),cos(curl))*swirl;
  float cyclone=fbm3(vec3(swirl*3.8,clock*.16));
  vec3 core=mix(vec3(.31,.025,.009),vec3(.94,.3,.09),.42+.23*sin(d*24.+cyclone*4.)+.57*cyclone+.1*dust);
  color=mix(color,high,spot*(1.-smoothstep(.95,1.24,d)));
  color=mix(color,core,spot*(1.-smoothstep(.72,1.,d)));
  float mu=max(0.,dot(n,v));
  float day=smoothstep(-.17,.86,dot(n,key));
  float t=abs(key.y)<.00001?0.:-n.y*flatten/key.y;
  float eclipse=t>0.?density(length(n.xz+t*key.xz))*rings:0.;
  float rim=pow(1.-mu,3.);
  vec3 col=color*(.022+day*1.25*(1.-.94*eclipse))*(.7+.3*mu);
  col+=vec3(.4,.51,.66)*rim*(.05+day*.77);
  // Emission in the magnetic ovals stays visible on the night side.
  float oval=abs(n.y+.04*n.x+.022*a)-.864;
  float rays=fbm3(n*vec3(51.,4.,51.)+clock*.55);
  float aurora=exp(-abs(oval)*105.)*(.7+.65*rays)+
    exp(-abs(oval)*29.)*max(0.,rays+.1);
  col+=vec3(.075,.64,1.4)*aurora*pow(1.-day,3.)*(.54+.3*sin(2.*clock+3.*n.x));
  col+=vec3(.065,.18,.39)*pow(rim,2.)*(1.-day);
  gl_FragColor=vec4(col,1.);
}`}
export function planet(o:NonNullable<Parameters<typeof import('forma').fx.planet>[0]> & {palette?:string[];rings?:boolean;flatten?:number},radius:number){
  const group=new T.Group(), inverse=new T.Quaternion()
  const [low,mid,high]=o.palette??['#653422','#d78e59','#fff1cd']
  const uniforms={clock:{value:0},key:{value:new T.Vector3(-.8,.47,.66).normalize()},
    flatten:{value:o.flatten??.94},rings:{value:o.rings?1:0},storm:{value:o.storm?1:0},
    low:{value:new T.Color(low)},mid:{value:new T.Color(mid)},high:{value:new T.Color(high)}}
  const shader=(fragmentShader:string,options:T.ShaderMaterialParameters={})=>new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,...options})
  const body=new T.Mesh(globe().create(),shader(surface(o.field??latitudeBands())))
  body.scale.y=o.flatten??.94
  group.add(body)
  if(o.rings)group.add(new T.Mesh(new T.RingGeometry(1.19,2.28,240).rotateX(-Math.PI/2),
    shader(ringShader,{transparent:true,depthWrite:false,side:T.DoubleSide})))
  group.rotation.z=o.tilt??0
  return {group,update(center:import('three').Vector3,t:number,fade:number){
    group.position.copy(center)
    group.scale.setScalar(Math.max(.001,radius*fade))
    group.rotation.z=o.tilt??0
    uniforms.storm.value=Number(o.storm??0)
    uniforms.clock.value=t*(o.speed??1)
    if(o.rings){
      uniforms.key.value.set(-.74,-.34,.91).normalize()
      group.rotation.x=.18*Math.sin(.43*t)
    }else uniforms.key.value.set(-.59,.36,.94).normalize()
    // The disk and the globe sample one light direction in local coordinates.
    if(o.lightPosition){
      const key=uniforms.key.value.fromArray(o.lightPosition).sub(center)
      if(key.lengthSq()<1e-10)key.set(0,0,1)
      key.normalize().applyQuaternion(inverse.copy(group.quaternion).invert())
    }
  }}
}
