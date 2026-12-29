import * as T from 'three'
import {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'

// Point-mass lens from the original phenomena demo, independent of fx.lens.
export function gravityLens(){
  const uniforms={mass:{value:1},offset:{value:0},size:{value:.22},time:{value:0}}
  const material=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:`varying vec2 image;
    void main(){
      image=position.xy;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:noiseGLSL+`
    varying vec2 image;
    uniform float mass,offset,size,time;
    float stars(vec2 p,float frequency){
      vec2 q=p*frequency;
      vec2 id=floor(q);
      vec3 seed=hash31(dot(id,vec2(119.3,23.7)));
      vec2 d=fract(q)-.15-.7*seed.xy;
      float w=min(1.,length(fwidth(q)));
      float r=.0018+.08*w*w;
      return step(.79,seed.z)*exp(-dot(d,d)/r)*.0018/r;
    }
    void main(){
      float r2=dot(image,image);
      vec2 sky=image*(1.-mass/max(r2,.000001));
      vec2 p=(sky-vec2(offset,0.))/size;
      p.y*=1.5;
      float r=length(p);
      float a=atan(p.y,p.x)-1.8*log(r+.04)-time*.32;
      vec2 uv=vec2(cos(a),sin(a))*r;
      float n=fbm3(vec3(uv*4.,.1*time));
      float f=fbm3(vec3(uv*15.+n*2.,.04*time));
      float arms=pow(.5+.5*cos(a*3.+n*3.+f*.5),3.);
      float dust=max(.0,.45+n*.5+f*.4);
      vec3 c=vec3(.005,.009,.025);
      c+=vec3(.19,.26,.57)*pow(max(0.,.28+fbm3(vec3(sky*1.3,.5))*.37),3.);
      c+=vec3(.73,.83,1.)*(stars(sky,21.)+stars(sky+4.,49.)*.68);
      c+=vec3(.09,.44,1.)*exp(-r*1.32)*dust*(.9+arms*6.);
      c+=vec3(.95,.21,.055)*exp(-r*2.15)*(.5+dust*1.5);
      c+=vec3(1.,.61,.26)*exp(-r*6.)*2.8;
      c+=vec3(.8,.94,1.)*exp(-r*15.)*2.;
      c+=stars(uv,16.)*exp(-r*.96)*vec3(.5,.75,1.)*2.;
      float mask=1.-smoothstep(2.25,3.25,length(image));
      if(mass>0.)mask*=smoothstep(.01,.12,length(image));
      gl_FragColor=vec4(mix(vec3(.012,.016,.035),c,mask),1.);
    }`
  })
  return {
    object:new T.Mesh(new T.PlaneGeometry(6.5,6.5),material),
    update(time:number,delta:number,params:Record<string,number>){
      for(const key of ['mass','offset','size'] as const)uniforms[key].value=params[key]
      uniforms.time.value=time
    }
  }
}
