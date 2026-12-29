import * as T from 'three'

// CPU counterpart of the shader estimator, for small camera steps.
export function bulbDistance(x:number,y:number,z:number,power=8){
  let a=x,b=y,c=z,dr=1,r=0
  for(let i=0;i<13;i++){
    r=Math.hypot(a,b,c)
    if(r>3)break
    if(r<1e-10)return 0
    const theta=Math.acos(Math.max(-1,Math.min(1,c/r)))*power
    const phi=Math.atan2(b,a)*power
    const q=r**(power-1)
    dr=power*q*dr+1
    const h=q*r*Math.sin(theta)
    a=x+h*Math.cos(phi)
    b=y+h*Math.sin(phi)
    c=z+q*r*Math.cos(theta)
  }
  return Math.max(0,.5*r*Math.log(r)/dr)
}

const vertexShader=`
varying vec3 local,eye;
void main(){
  local=position;
  eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`

const fragmentShader=`
varying vec3 local,eye;
uniform float power,mist,lightAngle,detail;
uniform mat4 modelViewMatrix,projectionMatrix;
float bulb(vec3 p,out vec3 trap){
  vec3 z=p;
  float dr=1.,r=0.;
  trap=vec3(10.);
  for(int i=0;i<13;i++){
    r=length(z);
    if(r>3.)break;
    if(r<1.e-10)return 0.;
    trap=min(trap,vec3(r,abs(z.z),length(z.xy)));
    float q=pow(r,power-1.);
    float theta=power*acos(clamp(z.z/r,-1.,1.));
    float phi=power*(length(z.xy)<1.e-12?0.:atan(z.y,z.x));
    dr=dr*q*power+1.;
    z=p+r*q*vec3(sin(theta)*vec2(cos(phi),sin(phi)),cos(theta));
  }
  return .5*log(r)*r/dr;
}
float distanceAt(vec3 p){vec3 unused;return bulb(p,unused);}
vec3 normalAt(vec3 p,float e){
  vec2 k=vec2(1.,-1.);
  vec3 g=k.xyy*distanceAt(p+k.xyy*e)+k.yyx*distanceAt(p+k.yyx*e)
        +k.yxy*distanceAt(p+k.yxy*e)+k.xxx*distanceAt(p+k.xxx*e);
  return normalize(g+vec3(1.e-15));
}
float visibility(vec3 p,vec3 light,float eps){
  float t=eps*6.,s=1.;
  for(int i=0;i<22;i++){
    float h=distanceAt(p+light*t);
    s=min(s,12.*h/t);
    if(s<.02||t>.8)break;
    t+=max(h,eps*3.);
  }
  return clamp(s,0.,1.);
}
void main(){
  vec3 d=normalize(local-eye);
  vec3 o=eye;
  if(isOrthographic){
    d=normalize(mat3(inverse(modelViewMatrix))*vec3(0.,0.,-1.));
    o=local-d*dot(local-eye,d);
  }
  float b=dot(o,d),disc=b*b-dot(o,o)+2.56;
  if(disc<0.)discard;
  float travel=max(0.,-b-sqrt(disc)),stop=-b+sqrt(disc);
  float eps=.0002,haze=0.,steps=0.;
  vec3 p,trap;
  bool hit=false;
  for(int i=0;i<148;i++){
    p=o+d*travel;
    eps=max(.000003,travel*.00053/detail);
    float h=bulb(p,trap);
    if(h<eps){hit=true;break;}
    if(travel>stop)break;
    haze+=min(h,.055)*exp(-14.*h);
    travel+=h*.83;
    steps+=1.;
  }
  if(!hit)discard;
  vec3 n=normalAt(p,eps*.86);
  vec3 l=normalize(vec3(cos(lightAngle),.85,sin(lightAngle)));
  float diffuse=max(dot(n,l),0.);
  float shadow=diffuse>.0?visibility(p+n*eps*3.,l,eps):0.;
  float occ=0.;
  for(int i=1;i<=5;i++){
    float h=max(.0006,eps*5.)*exp2(float(i));
    occ+=clamp(distanceAt(p+n*h)/h,0.,1.)*.2;
  }
  float rim=pow(1.-clamp(dot(n,-d),0.,1.),3.);
  float spec=pow(max(0.,dot(n,normalize(l-d))),32.);
  float bands=.5+.5*cos(26.*trap.x+8.*trap.z);
  vec3 pigment=mix(vec3(.045,.14,.22),vec3(.13,.64,.69),bands);
  float gold=smoothstep(.25,.65,trap.y+.23*bands);
  pigment=mix(pigment,vec3(.96,.44,.125),gold);
  vec3 sun=vec3(1.,.85,.61);
  vec3 sky=vec3(.20,.54,1.);
  vec3 col=pigment*(.14+sky*(.24+.22*n.y)+sun*2.6*diffuse*shadow);
  col+=sun*(spec*.85+.16*rim)*shadow+sky*(.16*rim+.36*max(0.,dot(n,normalize(vec3(-.3,.2,-1.)))));
  // A soft camera-side fill preserves depth on the unlit hemisphere.
  float fill=pow(max(0.,dot(n,-d)),1.7);
  col+=pigment*vec3(1.,.81,.56)*fill*.62;
  col*=pow(occ,1.95);
  col+=vec3(.018,.082,.16)*mist*(1.-exp(-haze*3.));
  col+=vec3(.015,.062,.1)*mist*smoothstep(32.,130.,steps);
  vec4 clip=projectionMatrix*modelViewMatrix*vec4(p,1.);
  gl_FragDepth=.5+.5*clip.z/clip.w;
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function mandelbulb(){
  const uniforms={power:{value:8},mist:{value:1},lightAngle:{value:1},detail:{value:1}}
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,side:T.BackSide})
  const object=new T.Mesh(new T.SphereGeometry(1.65,48,32),material)
  return {object,update(t:number,dt:number,p:Record<string,number>){
    for(const key of Object.keys(uniforms) as (keyof typeof uniforms)[])uniforms[key].value=p[key]
  }}
}
