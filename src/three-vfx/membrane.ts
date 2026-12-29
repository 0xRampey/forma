import * as T from 'three'
import {warpedField} from './warped-field.ts'
import {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'

export function membrane(o:Record<string,any>,radius:number){
  const uniforms={clock:{value:0},tint:{value:new T.Color(o.color??'#35ffc9')},
    pulse:{value:o.pulse??.15}}
  const material=new T.ShaderMaterial({uniforms,
    vertexShader:noiseGLSL+`
      uniform float clock,pulse;
      varying vec3 local,P;
      void main(){
        local=normalize(position);
        float wave=snoise(local*1.75+vec3(.18*clock,.18*sin(clock),0.));
        float beat=sin(2.*clock+wave*2.+local.y*3.);
        vec4 view=modelViewMatrix*vec4(local*(1.+pulse*(wave+.25*beat)),1.);
        P=view.xyz;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:warpedField+`
      uniform float clock;
      uniform vec3 tint;
      varying vec3 local,P;
      void main(){
        vec3 n=normalize(local),V=normalize(-P);
        vec3 f=warpedField(n*.63,clock);
        vec3 p=n*4.+vec3(f.x,f.y*.44,f.z*.12)*.26;
        vec3 cell=floor(p);
        vec2 d=vec2(10.);
        for(int i=0;i<27;i++){
          vec3 off=vec3(i%3,(i/3)%3,i/9)-1.;
          vec3 seed=hash31(dot(cell+off,vec3(1.,31.,701.)));
          vec3 r=off+.5+.31*sin(6.283*seed+clock*.43)-fract(p);
          float h=dot(r,r);
          d=vec2(min(d.x,h),min(d.y,max(d.x,h)));
        }
        float gap=sqrt(d.y)-sqrt(d.x);
        float edge=exp(-gap*32.);
        float pulse=pow(.5+.5*cos(6.*n.y-2.4*clock+f.x*3.),4.);
        float veins=exp(-abs(f.z+.28*f.y)*24.);
        vec3 N=normalize(cross(dFdx(P),dFdy(P)));
        float rim=pow(1.-abs(dot(N,V)),2.);
        float shine=pow(max(0.,dot(N,normalize(vec3(-.45,.6,.77)))),33.);
        vec3 col=vec3(.026,.008,.085)+vec3(.22,.045,.36)*(.6+f.x)*exp(-d.x*5.);
        col+=tint*(edge*(.18+pulse*1.65)+veins*(.035+.23*pulse)+rim*.85);
        col+=vec3(.72,.92,1.)*(shine*.53+edge*pulse*.4);
        gl_FragColor=vec4(col,1.);
      }`})
  const mesh=new T.Mesh(new T.IcosahedronGeometry(1,54),material)
  return {mesh,update(center:import('three').Vector3,t:number,fade:number){
    mesh.position.copy(center)
    mesh.scale.setScalar(radius*fade)
    mesh.rotation.y=t*(o.spin??.14)
    uniforms.clock.value=t*(o.speed??1)
  }}
}
