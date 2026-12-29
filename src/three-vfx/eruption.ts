import * as T from 'three'
import {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'
import {compileField,field} from './scalar.ts'

const mountain=noiseGLSL+`
uniform float clock;
varying vec3 p;
varying float ridge;
void main(){
  float a=uv.x*6.283185;
  vec2 dir=vec2(cos(a),sin(a));
  float f=uv.y;
  float h=pow(f,1.65);
  ridge=fbm4(vec3(dir*6.,f*3.));
  float r=mix(1.,.078,f)+ridge*.085*(1.-f*.8);
  p=vec3(dir.x*r,h+.065*ridge+.011*snoise(vec3(dir*31.,f*4.)),dir.y*r);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const lava=noiseGLSL+`
varying vec3 p;varying float ridge;
uniform float clock,burst;
void main(){
  vec3 n=normalize(cross(dFdx(p),dFdy(p)));
  vec3 q=vec3(normalize(p.xz)*4.,p.y*2.8);
  float grain=fbm4(p*34.);
  float river=abs(fbm3(q)+.063*grain);
  float hot=smoothstep(.1,.9,p.y+.29*ridge+.08*grain);
  float flow=fbm3(3.*q+vec3(0.,0.,clock*2.));
  float l=exp(-river*32.)*hot*(.72+.48*flow);
  l+=exp(-abs(p.y-1.)*26.);
  float moon=max(0.,dot(n,normalize(vec3(-.7,.4,-.2))));
  vec3 col=vec3(.035,.047,.083)*(.12+moon)*(.89+.5*grain);
  col+=vec3(.21,.022,.003)*hot*hot*(1.+grain);
  col+=vec3(2.8,.22,.009)*l+vec3(1.,.68,.1)*l*l*burst;
  gl_FragColor=vec4(col,1.);
}`
function smoke(graph:import('forma').Field){return noiseGLSL+`
varying vec2 coord;
varying float age,seed;
uniform float clock,burst;
float evaluate(vec3 q,float cloud){${compileField(graph)}}
void main(){
  vec3 q=vec3(coord*1.9,seed*18.+age*1.6);
  float f=fbm4(q);
  float d=evaluate(q,f+.4*fbm3(q*3.+f*2.));
  float density=1.-smoothstep(.38,1.,length(coord)+d*.32);
  float light=clamp(.39+d*.38+coord.y*.38-coord.x*.24,.0,1.);
  vec3 col=mix(vec3(.008,.006,.013),vec3(.15,.14,.18),light);
  float fire=exp(-age*5.4)*(.7+d*.58-.35*coord.y)*burst;
  col+=vec3(2.6,.18,.008)*fire+vec3(1.,.64,.14)*fire*fire;
  gl_FragColor=vec4(col,density*.64*(1.-smoothstep(.53,1.,age)));
}`}
export function eruption(type:string,o:Record<string,any>,radius:number){
  const uniforms={clock:{value:0},burst:{value:1}}
  let mesh
  if(type==='volcano'){
    const mat=new T.ShaderMaterial({uniforms,vertexShader:mountain,fragmentShader:lava,side:T.DoubleSide})
    mesh=new T.Mesh(new T.PlaneGeometry(1,1,320,96),mat)
  }else{
    const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
      vertexShader:`
        uniform float clock;
        varying vec2 coord;
        varying float age,seed;
        void main(){
          float id=float(gl_InstanceID);
          seed=fract(sin(id*71.4)*2831.);
          age=fract(clock*.18+id*.6180339);
          float w=sqrt(age);
          vec3 p=vec3(.35*age*age+.17*w*cos(id*13.+age*6.),age,.14*w*sin(id*3.+age*4.));
          vec4 v=modelViewMatrix*vec4(p,1.);
          coord=uv*2.-1.;
          v.xy+=coord*length(modelMatrix[0].xyz)*(.05+w*(.13+.18*seed));
          gl_Position=projectionMatrix*v;
        }`,fragmentShader:smoke(o.field??field.turbulence())})
    mesh=new T.InstancedMesh(new T.PlaneGeometry(),mat,o.count??48)
    mesh.renderOrder=1
  }
  mesh.frustumCulled=false
  return {mesh,update(center:import('three').Vector3,t:number,fade:number){
    mesh.position.copy(center)
    mesh.scale.set(radius,o.height??radius,radius).multiplyScalar(fade)
    uniforms.clock.value=t
    uniforms.burst.value=1.+.42*Math.sin(t*4.)+.14*Math.sin(t*13.)
  }}
}
