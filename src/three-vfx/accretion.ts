import {compileField} from './scalar.ts'
import * as T from 'three'
import {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'

const glow={transparent:true,depthWrite:false,blending:T.AdditiveBlending}
const vertexShader=`
varying vec3 p;
void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
export function accretion(type:string,o:Record<string,any>,radius:number,a:Record<string,any>,b:Record<string,any>){
  const group=new T.Group()
  const uniforms={clock:{value:0},power:{value:1},tint:{value:new T.Color(o.color??'#ff7336')},
    start:{value:new T.Vector3()},size:{value:b?.radius??radius},end:{value:new T.Vector3()}}
  if(type==='horizon'){
    group.add(new T.Mesh(new T.SphereGeometry(1,128,64),new T.MeshBasicMaterial({color:0})))
    const halo=new T.Mesh(new T.SphereGeometry(1,96,64),new T.ShaderMaterial({...glow,uniforms,
      side:T.FrontSide,vertexShader:`
      varying vec3 p,eye;
      void main(){p=position;eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:noiseGLSL+`
      varying vec3 p,eye;
      uniform vec3 tint;
      uniform float power,clock;
      void main(){
        vec3 ray=normalize(p-eye);
        vec3 hit=(eye-ray*dot(eye,ray))*2.;
        float d=length(hit)-1.;
        if(d<0.)discard;
        vec3 n=normalize(hit);
        float y=abs(n.y);
        float h=d-.018-.21*pow(y,1.7);
        float swirl=fbm3(n*5.+vec3(d*47.,clock*.6,d*16.));
        float arc=exp(-abs(h)*14.)*(.6+.6*swirl)*smoothstep(.05,.46,y);
        float streak=pow(.5+.5*sin(h*158.+swirl*4.-clock),3.);
        float strength=n.y>0.?1.65:.62;
        vec3 c=tint*(.55*exp(-d*7.)+.17*exp(-d*3.));
        c+=vec3(1.,.68,.36)*2.4*exp(-abs(d-.016)*150.);
        c+=strength*arc*(.85+streak)*vec3(1.8,.62,.19);
        gl_FragColor=vec4(c*power,1.);
      }`}))
    halo.scale.setScalar(2)
    group.add(halo)
  }else if(type==='disk'){
    const mat=new T.ShaderMaterial({...glow,uniforms,side:T.DoubleSide,vertexShader,
      fragmentShader:noiseGLSL+`
        varying vec3 p;
        uniform vec3 tint;uniform float clock,power;
        float shade(vec3 q,float cloud){${compileField(o.field??1)}}
        void main(){
          float r=length(p.xz);
          float angle=atan(p.z,p.x)+clock*1.8/pow(r,1.5)+r*2.2;
          vec3 q=vec3(cos(angle),sin(angle),r);
          float n=fbm4(q*vec3(3.,3.,20.));
          float f=fbm3(q*vec3(6.,6.,91.)+n*.83);
          float gas=pow(max(0.,.69+n*.6+f*.65),2.);
          gas*=shade(p,n+.5*f);
          float edge=1.-smoothstep(1.07,3.35,r);
          float inner=exp(-abs(r-1.18)*7.);
          vec3 col=mix(tint,vec3(1.,.85,.56),inner*.78);
          gl_FragColor=vec4(col*(.14+gas*1.3+inner)*power*edge*edge,1.);
        }`})
    mat.forceSinglePass=true
    group.add(new T.Mesh(new T.RingGeometry(1.01,3.36,216).rotateX(-Math.PI/2),mat))
    group.rotation.z=o.tilt??0
    group.rotation.x=o.pitch??0
  }else{
    const material=new T.ShaderMaterial({...glow,uniforms,side:T.DoubleSide,
      vertexShader:`
        uniform vec3 start,end;uniform float clock,size;
        varying float along,across,seed;
        vec3 path(float u){
          vec3 d=start-end;
          float a=-2.45*u*u;
          float h=sin(u*3.14159);
          float r=mix(length(d.xz),size*.66,u);
          vec2 v=mat2(cos(a),sin(a),-sin(a),cos(a))*(d.xz/max(length(d.xz),.00001));
          float spin=seed*42.+u*9.-clock*1.5;
          float w=h*(.035+.36*seed*seed);
          return end+vec3(v.x*r+cos(spin)*w,d.y*(1.-u)+sin(spin)*w+h*.87,v.y*r);
        }
        void main(){
          along=uv.x;across=uv.y*2.-1.;
          seed=fract(float(gl_InstanceID)*.6180339);
          vec3 p=path(along);
          vec3 view=(modelViewMatrix*vec4(p,1.)).xyz;
          vec3 dir=mat3(modelViewMatrix)*(path(along+.001)-p);
          view+=normalize(cross(view,dir))*across*(.012+.037*seed);
          gl_Position=projectionMatrix*vec4(view,1.);
        }`,
      fragmentShader:`
        varying float along,across,seed;
        uniform vec3 tint;uniform float clock,power;
        void main(){
          float flow=.5+.5*cos(28.*along-clock*8.+seed*34.);
          float light=pow(1.-abs(across),2.)*(.04+.23*flow*flow);
          gl_FragColor=vec4(mix(tint,vec3(.94,.5,.61),seed*seed)*light*power,1.);
        }`})
    material.forceSinglePass=true
    const stream=new T.InstancedMesh(new T.PlaneGeometry(1,1,144,1),material,o.count??160)
    stream.frustumCulled=false
    group.add(stream)
  }
  return {group,update(center:import('three').Vector3,t:number,fade:number){
    uniforms.clock.value=t*(o.speed??1)
    if(type==='disk'&&a?.type==='gravity'){
      uniforms.clock.value*=Math.sqrt((a.options.mu??12)/radius**3)/1.8
    }
    uniforms.power.value=(o.strength??1)*fade
    if(type==='stream'){
      uniforms.start.value.copy(a.center)
      uniforms.end.value.copy(b.center)
      uniforms.power.value*=T.MathUtils.smoothstep(a.center.distanceTo(b.center)/b.radius,.78,1.7)
      group.visible=uniforms.power.value>.001
    }else{
      group.position.copy(center)
      group.scale.setScalar(Math.max(.001,radius*fade))
    }
  }}
}
