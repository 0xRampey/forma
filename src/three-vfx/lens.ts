import {ferrofluid} from './ferrofluid.ts'
import * as T from 'three'

// Screen-space refraction. The host owns the background texture and can
// update it from a canvas, a video, or a separate scene render target.
export function lens({source,dispersion=.065,bend=.47,surface}:{source:T.Texture;dispersion?:number;bend?:number;surface?:{options:Parameters<typeof ferrofluid>[0]}}){
  const uniforms={source:{value:source},dispersion:{value:dispersion},bend:{value:bend},clock:{value:0}}
  const material=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 local,screen,scale;
      void main(){
        local=position.xy;
        vec4 center=projectionMatrix*modelViewMatrix*vec4(0.,0.,0.,1.);
        scale=.5*vec2(projectionMatrix[0][0],projectionMatrix[1][1])
          *length(modelViewMatrix[0].xyz)/center.w;
        screen=.5+.5*center.xy/center.w+local*scale;
        gl_Position=vec4((screen*2.-1.)*center.w,center.z,center.w);
      }`,
    fragmentShader:`
      uniform sampler2D source;
      uniform float clock,dispersion,bend;
      #ifdef REFRACT
        varying vec4 clipPos;
        varying vec2 lensScale;
        varying vec3 normalV,eye;
      #else
        varying vec2 local,screen,scale;
      #endif
      float field(vec2 p){
        float a=atan(p.y,p.x),t=clock*.77;
        return length(p)*(1.+.105*sin(3.*a+t)+.072*cos(2.*a-t*.78)+.033*sin(5.*a-1.3*t));
      }
      float band(float x,float s){return exp(-x*x/(s*s));}
      void main(){
        #ifdef REFRACT
        vec2 screen=.5+.5*clipPos.xy/clipPos.w;
        vec2 scale=lensScale;
        vec3 N=normalize(normalV),V=normalize(eye);
        float r=1.-pow(clamp(dot(N,V),0.,1.),.65);
        float mask=1.; float rim=pow(r,3.);
        vec2 g=N.xy;
        vec2 n=g*(.13+.87*r);
        #else
        vec2 p=local;
        float r=field(p);
        float shadow=field(p+vec2(-.042,.085));
        float aa=max(.001,fwidth(r));
        float mask=1.-smoothstep(1.-aa,1.+aa,r);
        if(mask==0.){
          gl_FragColor=vec4(.1,.04,.25,.24*exp(-max(0.,shadow-.92)*11.));
          return;
        }
        vec2 e=vec2(.002,0.);
        vec2 g=vec2(field(p+e)-field(p-e),field(p+e.yx)-field(p-e.yx))/.004;
        float rim=pow(min(r,1.),5.);
        vec2 n=mix(p,g*r,smoothstep(.05,.98,r)*.77);
        vec3 N=normalize(vec3(n,sqrt(max(.0,1.-r*r))));
        vec3 V=vec3(0,0,1);
        #endif
        vec2 shift=scale*n*(bend*(.44+.64*r*r)+.31*rim);
        vec2 uv=screen-shift;
        vec2 split=shift*dispersion*(.18+rim*2.);
        vec3 c=vec3(texture2D(source,uv-split).r,texture2D(source,uv).g,texture2D(source,uv+split).b);
        float a=atan(g.y,g.x);
        float phase=12.*r+2.6*sin(a*2.+clock*.5)+2.*sin(a*3.-clock*.3)+15.*rim;
        vec3 film=.5+.5*cos(phase+vec3(0.,2.1,4.2));
        float light=.5+.5*cos(a+1.);
        c*=1.-.42*rim-.13*light;
        c+=film*film*(.06*r+.53*rim);
        c=mix(c,film*film,.43*band(r-.947,.037));
        c*=1.-.78*band(r-.985,.012);
        vec3 R=reflect(-V,N);
        float key=band(R.y-.68-.28*R.x,.075)*smoothstep(-.25,.55,-R.x);
        float edge=band(r-.93-.025*sin(3.*a+clock),.009);
        float shine=band(r-.997,.005)+edge*(.52+.5*cos(3.*a));
        c+=vec3(.94,.96,1.)*(shine+key*1.5+.48*band(R.y+.87,.045)*max(0.,R.x));
        c+=vec3(.65,.78,1.)*.26*band(r-.78,.14)*light;
        gl_FragColor=vec4(c,mask);
        #include <colorspace_fragment>
      }`})
  if(surface){
    const shape=ferrofluid(surface.options)
    const m=shape.mesh.material
    m.defines={REFRACT:1}
    Object.assign(m.uniforms,uniforms)
    m.fragmentShader=material.fragmentShader
    material.dispose()
    return {mesh:shape.mesh,update(t:number){shape.update(t);uniforms.clock.value=t}}
  }
  const mesh=new T.Mesh(new T.PlaneGeometry(2.9,2.9),material)
  return {mesh,update(t:number){uniforms.clock.value=t}}
}
