import * as T from 'three'
import {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'

// Reusable shader canvas. The same local coordinates work on the ground
// and on a camera-facing quad. The recipe chooses the attachment clock.
export function surface(paint:string,{radius=5,height=.04,facing='floor',speed=1,delay=0}={}){
  const uniforms={age:{value:0},fade:{value:0}}
  const geometry=new T.PlaneGeometry(radius*2,radius*2)
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,depthTest:facing!=='camera',
    vertexShader:`varying vec2 coord;
      void main(){
        coord=uv*2.-1.;
        ${facing==='camera'?'vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy;':'vec4 p=modelViewMatrix*vec4(position,1.);'}
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:noiseGLSL+`
      varying vec2 coord;
      uniform float age,fade;
      vec4 paint(vec2 p,float t){${paint}}
      void main(){
        vec4 c=paint(coord,age);
        gl_FragColor=vec4(c.rgb,c.a*fade);
      }`
  })
  const object=new T.Mesh(geometry,material)
  object.frustumCulled=false
  object.position.y=height
  if(facing==='floor')object.rotation.x=-Math.PI/2
  object.renderOrder=facing==='floor'?6:30
  return {object,update({time,fade}:{time:number;fade:number}){
    const local=Math.max(0,time-delay)
    uniforms.age.value=local*speed
    uniforms.fade.value=fade*Math.min(1,local*6)
  },dispose(){material.dispose();geometry.dispose()}}
}

export const frost=`
  float r=length(p);
  float front=min(1.,t*1.7);
  float d=r+.07*fbm3(vec3(p*5.,.5))+.035*snoise(vec3(p*14.,.1));
  vec2 uv=p*9.+.23*vec2(snoise(vec3(p*13.,1.)),snoise(vec3(p*12.,3.)));
  vec2 cell=floor(uv);
  vec2 pair=vec2(10.);
  for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
    vec2 offset=vec2(float(x),float(y));
    vec2 q=offset+.5+.43*sin(mat2(32.,71.,113.,27.)*(cell+offset))-fract(uv);
    float v=dot(q,q);
    pair=vec2(min(pair.x,v),min(pair.y,max(pair.x,v)));
  }
  float vein=exp(-36.*(pair.y-pair.x));
  float ice=.3+.25*fbm3(vec3(p*20.,.5))+.33*pair.x;
  float rim=exp(-abs(front-d)*63.);
  vec3 col=vec3(.012,.16,.38)*ice+vec3(.22,.85,1.5)*(vein*.74+rim*2.);
  return vec4(col,(1.-smoothstep(front-.05,front+.02,d))*(1.-smoothstep(.92,1.,r))*.92);
`

export const horizon=`
  p/=max(.04,smoothstep(0.,.48,t));
  float r=length(p);
  float a=atan(p.y,p.x);
  vec2 v=mat2(.975,-.222,.222,.975)*p;
  
  float disc=length(vec2(v.x,v.y*5.));
  float d=abs(r-.315);
  float wind=atan(v.y*5.,v.x)+t*1.6/(.35+disc);
  float n=fbm3(vec3(cos(wind)*2.,sin(wind)*2.,disc*23.-t*2.));
  float filaments=.6+.4*sin(disc*182.-t*6.+n*4.);
  float belt=(1.-smoothstep(.32,1.,disc))*(.35+.68*filaments+.6*n);
  float ring=exp(-d*110.)*3.+exp(-d*22.)*.72;
  float haze=exp(-d*8.)*(.25+.15*sin(a*3.-t*2.));
  float streak=exp(-abs(v.y)*78.)*(1.-smoothstep(.24,1.,r));
  float glow=(belt+ring+haze+streak)*(.95-.52*v.x);
  vec3 c=vec3(2.7,.57,.095)*glow+vec3(2.,1.7,1.)*pow(max(glow-1.,0.),2.);
  float edge=smoothstep(.287,.31,r);
  float nearBelt=smoothstep(-.016,.03,-v.y)*exp(-abs(v.y)*38.)*.9;
  float mask=max(edge,nearBelt);
  return vec4(c*mask, max(1.-smoothstep(.315,.43,r),smoothstep(.015,.32,glow)));
`

// One trajectory drives the head, delayed positions along the tidal stream,
// and the brief pulse of heat released into the inner disk.
export const capture=`
  vec2 q=mat2(.978,-.208,.208,.978)*p;
  float r=length(q);
  float a=atan(q.y,q.x);
  float opening=smoothstep(.0,.58,t);
  float hit=5.55;
  float pulse=exp(-abs(t-hit)*3.6);
  float core=.252+.008*pulse;
  float d=abs(r-core);
  float lens=exp(-d*15.);
  
  float spin=a+.85*t/(.42+r);
  vec2 dir=vec2(cos(spin),sin(spin));
  float plasma=fbm3(vec3(dir*3.,r*44.+t*.7));
  float fil=.55+.45*sin(460.*r+plasma*6.+sin(5.*a+t));
  float rim=exp(-d*220.)*3.9+exp(-d*52.)*.82;
  float farSide=smoothstep(-.1,.28,q.y);
  float halo=(.2+.8*farSide)*exp(-abs(r-.293)*25.)*(.28+fil+.5*plasma);
  vec3 amber=vec3(1.55,.41,.09);
  vec3 hot=vec3(1.,.91,.65);
  vec3 col=amber*(rim+halo+.12*lens)*(1.+pulse*1.3)+hot*pow(rim*.42,3.);
  col*=smoothstep(core-.016,core-.002,r);
  // Project rotating annuli. The near side occludes the shadow and the far
  // side rises over it. A smooth asymmetry makes the approaching edge hotter.
  float side=exp(-q.x*q.x*10.);
  float y=q.y+.057*side;
  float b=length(vec2(q.x,y*6.8));
  float u=atan(y*6.8,q.x);
  float rot=u+t*1.55/(.23+b);
  float n=fbm3(vec3(vec2(cos(rot),sin(rot))*2.,b*32.+t*.65));
  float grain=.54+.46*sin(b*244.+5.*n+1.2*sin(3.*rot));
  float falloff=(1.-smoothstep(.27,.82,b))*(.84-.8*q.x);
  float matter=falloff*(.35+grain*.52+n*.6)*smoothstep(.025,.19,b);
  float line=exp(-abs(y)*130.)*(1.-smoothstep(.22,.87,r));
  float wave=exp(-abs(b-.24-max(0.,t-hit)*.63)*28.)*step(hit,t)*exp(-max(t-hit,0.)*1.5);
  float burn=max(0.,matter+line*.9+wave*.6)*(1.+pulse*2.3);
  col+=amber*burn*2.4+hot*burn*burn*.75;
  // Evaluate the orbit at successively earlier times. The stream lengthens
  // as the radius shrinks, with a blue-white head and a fading amber tail.
  float approach=smoothstep(.3,hit,t);
  float stretch=.045+.58*approach*approach;
  vec3 stream=vec3(0.);
  for(int i=0;i<42;i++){
    float f=float(i)/41.;
    float s=t-f*stretch;
    float k=clamp((s-.15)/(hit-.15),0.,1.);
    float theta=.66+2.05*k+5.7*k*k+6.2*k*k*k;
    float radius=.83-.58*pow(k,1.65);
    vec2 star=vec2(cos(theta),sin(theta)*(.64+.36*k))*radius;
    float z=length(q-star);
    float live=smoothstep(.2,.72,s)*(1.-smoothstep(hit-.13,hit+.03,s));
    float light=exp(-z*102.)+.11*exp(-z*25.);
    stream+=mix(vec3(.22,.65,1.),amber,f)*light*(1.-f)*live*(.22+approach*2.);
    if(i==0){
      vec2 delta=abs(q-star);
      float ray=exp(-delta.y*950.-delta.x*20.)+exp(-delta.x*900.-delta.y*42.);
      stream+=vec3(.48,.8,1.)*live*(ray*3.+.0015/(z*z+.0001));
    }
  }
  col+=stream*smoothstep(core-.02,core+.005,r);
  col+=amber*pulse*(.09/(.12+r))*smoothstep(core-.02,core,r);
  float alpha=max(1.-smoothstep(.43,.93,r),smoothstep(.001,.085,length(col)));
  return vec4(col*opening,alpha*(1.-smoothstep(.86,1.,r)));
`
