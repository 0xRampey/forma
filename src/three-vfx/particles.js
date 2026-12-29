import {trajectoryGLSL} from '../ballistics.ts'
export {travel} from '../ballistics.ts'
import * as T from 'three'
import {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'
import {field,compileField} from './scalar.js'

export function renderParticles(o,radius,source=null,drawBolt=false){
  const group=new T.Group()
  const drag=o.drag??1.5
  if(!Number.isFinite(drag)||drag<0||drag>20)throw RangeError('drag must be 0–20')
  const uniforms={clock:{value:0},radius:{value:radius},drag:{value:drag},
    gravity:{value:o.gravity??9.81},speed:{value:o.speed??7},heat:{value:o.heat??3300}}
  const arc=drawBolt||['discharge','lightning'].includes(source?.type)
  const shape=arc?2:source?.type==='fire'?3:source?1:0
  const launch=source?.options??o
  uniforms.shape={value:shape}
  uniforms.rate={value:launch.rate??11}
  uniforms.boltColor={value:new T.Color(o.color??'#498eff').convertLinearToSRGB()}
  uniforms.thickness={value:o.thickness??1}
  uniforms.wind={value:source?.options?.wind??0}
  uniforms.lifetime={value:o.lifetime??1}
  uniforms.trail={value:o.trail??.045}
  uniforms.tone={value:new T.Color(o.element?'#ffffff':o.color??'#ffffff')}
  uniforms.thermal={value:!o.element&&o.color&&!o.heat?0:1}
  uniforms.cone={value:o.cone??1}
  const math=noiseGLSL+`
    uniform float clock,radius,drag,gravity,speed,heat,rate,thickness;
    uniform vec3 boltColor;
    varying vec3 tint;
    varying float edge,alpha;
    float evaluate(vec3 q,float cloud,float clock){${compileField(arc?(launch.field??field.turbulence()):field.turbulence())}}
    vec3 bolt(float u,float t){
      float tick=floor(t*rate);
      vec3 q=vec3(u,0.,0.);
      vec3 p=vec3(6.*u,tick*.73,1.);
      float cloud=fbm4(p)+.26*fbm3(p*8.);
      float h=evaluate(q,cloud,t);
      return vec3((u*2.-1.)*radius,.86*h,.45*fbm3(p+18.))*vec3(1.,sin(3.14159*u),sin(3.14159*u));
    }
    void strip(vec3 p,vec3 dir,float width){
      vec3 view=(modelViewMatrix*vec4(p,1.)).xyz;
      edge=uv.y*2.-1.;
      vec3 across=cross(view,mat3(modelViewMatrix)*dir);
      view+=across*inversesqrt(max(1.e-12,dot(across,across)))*edge*width;
      gl_Position=projectionMatrix*vec4(view,1.);
    }
  `
  function batch(count,steps,code,lightning=false){
    const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
      side:T.DoubleSide,blending:T.AdditiveBlending,vertexShader:math+code,
      fragmentShader:lightning?`
        varying vec3 tint;
        varying float edge,alpha;
        void main(){
          float d=abs(edge);
          float core=exp(-d*d*3200.);
          vec3 light=vec3(1.7)*core+tint*(1.4*exp(-d*17.)+.19*exp(-d*4.));
          gl_FragColor=vec4(light,alpha*(1.-smoothstep(.7,1.,d)));
        }`:`varying vec3 tint;varying float edge,alpha;
        void main(){float x=abs(edge);gl_FragColor=vec4(tint,alpha*(exp(-x*12.)+.114*exp(-x*3.)));}`})
    mat.forceSinglePass=true
    const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1,steps,1),mat,count)
    mesh.frustumCulled=false
    group.add(mesh)
  }
  if(drawBolt)batch(1+(o.branches??15),148,`
    vec3 pointAt(float u,float id){
      if(id<.5)return bolt(u,clock);
      vec3 seed=hash31(id+floor(clock*rate)*17.);
      vec3 root=bolt(seed.x,clock);
      vec3 run=vec3(seed.y-.5,seed.z-.5,seed.x-.5)*2.6;
      return root+u*run+.19*sqrt(u)*vec3(fbm3(seed*13.+u*8.),fbm3(seed*8.-u*6.),0.);
    }
    void main(){
      float id=float(gl_InstanceID),u=uv.x;
      vec3 p=pointAt(u,id);
      ${o.element?`
      tint=boltColor;
      alpha=id<.5?.91+.09*cos(clock*rate*6.):.87*(1.-u);
      // A stable chord prevents overlapping ribbon triangles on sharp turns.
      vec3 chord=pointAt(1.,id)-pointAt(0.,id);
      // At grazing angles the chord projects to a point.
      if(length(cross(normalize(mat3(modelViewMatrix)*chord),normalize((modelViewMatrix*vec4(p,1.)).xyz)))<.16)
        chord=pointAt(u+.004,id)-p;
      float taper=smoothstep(0.,.045,min(u,1.-u));
      strip(p,chord,thickness*(id<.5?.46*taper:.18*(1.-.75*u)));`:`
      tint=id<.5?vec3(2.,3.8,6.):vec3(.32,.92,2.7);
      alpha=id<.5?smoothstep(0.,.09,min(u,1.-u)):.68*(1.-u);
      strip(p,pointAt(u+.001,id)-p,id<.5?.105:.049);`}
    }`,o.element)
  if(!drawBolt||o.sparks!==false)batch(o.count??(o.element?320:880),5,`
    uniform float shape,lifetime,trail,thermal,cone,wind;
    uniform vec3 tone;
    ${trajectoryGLSL}
    void main(){
      float id=float(gl_InstanceID);
      float life=lifetime*(.42+.79*hash11(id+7.));
      float cycle=clock/life+hash11(id);
      float age=fract(cycle)*life;
      float birth=clock-age;
      vec3 random=hash31(id+53.*floor(cycle));
      float source=floor(birth*5.);
      float u=.12+.76*hash11(source+3.);

      float phi=6.283185*random.x,z=2.*random.y-1.;
      vec3 dir=vec3(cos(phi)*sqrt(1.-z*z),sin(phi)*sqrt(1.-z*z),z);
      vec3 origin=shape>2.5?vec3(dir.x,0.,dir.z)*radius*.61:shape>1.5?bolt(u,birth):shape>.5?dir*radius:vec3(0.);
      vec3 aim=shape>2.5?vec3(wind*.3,1.,0.)+dir*cone:shape>1.5?dir+vec3(0.,.28,0.):shape>.5?dir:mix(vec3(0.,1.,0.),dir,cone);
      vec3 velocity=aim*speed*(.2+.79*random.z);
      float t=max(0.,age-(1.-uv.x)*trail);
      vec3 p=trajectory(origin,velocity,t,gravity,drag);
      float kelvin=300.+(heat-300.)*exp(-age*(1.8+.72*random.x));
      tint=mix(vec3(1.,.045,.004),vec3(1.,.52,.12),smoothstep(900.,2600.,kelvin));
      tint=mix(tint,vec3(1.,.94,.72),smoothstep(2500.,3800.,kelvin));
      tint=thermal>.5?tint*tone:tone;
      alpha=uv.x*(1.-smoothstep(.62,1.,age/life))*mix(.55,smoothstep(700.,1900.,kelvin),thermal)*4.;
      strip(p,trajectory(origin,velocity,t+.002,gravity,drag)-p,.028+.019*random.z);
    }`)
  return {group,update(center,t,fade){
    group.position.copy(center)
    group.scale.setScalar(fade)
    uniforms.clock.value=t
  }}
}
