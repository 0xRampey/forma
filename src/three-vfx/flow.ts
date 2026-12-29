import * as T from 'three'

// u follows the strand, v runs across it. Each surface is evaluated in object space.
const silk=`
vec3 surface(float u,float v){
  float a=TAU*u;
  float b=3.*a-t;
  float r=radius*(.76+.24*cos(b));
  vec3 radial=vec3(cos(2.*a),0.,sin(2.*a));
  vec3 p=radial*r;
  p.y=radius*(.47*sin(b)+.18*sin(2.*a+t));
  float fold=twist*a+.82*sin(b+.7*t)+.53*t;
  vec3 side=radial*cos(fold)+Y*sin(fold);
  vec3 up=Y*cos(fold)-radial*sin(fold);
  float w=v-.5;
  return p+width*(w*side+up*(.042*sin(19.*w+4.*a-t)+.09*sin(8.*w+2.*a+t)));
}`
const dome=`
vec3 surface(float u,float v){
  float a=TAU*v;
  float r=radius*sin(u*1.78)*(1.+.025*cos(16.*a)*u);
  float y=radius*(cos(u*1.78)*.8+.055*sin(16.*a)*pow(u,5.));
  return vec3(r*cos(a),y,r*sin(a));
}`
const strand=`
vec3 surface(float u,float v){
  float a=TAU*index/count;
  float seed=fract(sin(index*17.13+1.)*318.1);
  float lag=t-u*5.;
  float r=radius*(1.-.36*u+.11*sin(u*8.-t+a*3.)*u);
  vec3 p=vec3(r*cos(a),-lengthY*u*(.62+.38*seed),r*sin(a));
  if(attached){
    float edge=radius*sin(1.78)*(1.+.025*cos(16.*a))*(1.-.105*pulse);
    p.xz+=vec2(cos(a),sin(a))*(edge-radius)*(1.-smoothstep(0.,.42,u));
    p.y+=radius*(cos(1.78)*.8+.055*sin(16.*a))*(1.+.13*pulse);
  }
  p.xz+=u*vec2(.66*sin(lag)+.27*sin(14.*u-t+3.*a),.36*cos(lag+a));
  float w=v-.5;
  float spin=twist*TAU*u+a+.6*sin(lag);
  float frill=sin(44.*u+4.*w-t)*w*.43;
  return p+width*pow(max(0.,1.-u),.65)*vec3(cos(spin)*w+sin(spin)*frill,0.,sin(spin)*w-cos(spin)*frill);
}`
const bellShade=`
  float ribs=pow(.5+.5*cos(uv0.y*TAU*16.+.4*sin(uv0.x*11.)),16.);
  float hem=smoothstep(.91,1.,uv0.x);
  float bloom=pow(.5+.5*cos(uv0.y*TAU*4.),2.);
  float petal=exp(-abs(uv0.x-.21-.23*bloom)*65.);
  float fleck=pow(.5+.5*cos(uv0.y*TAU*96.),7.)*smoothstep(.78,.96,uv0.x);
  float power=.09+rim*.72+uv0.x*ribs*.36+hem*.9+petal*.73+fleck;
  vec3 col=mix(colorA,colorB,clamp(hem+petal+.6*uv0.x,0.,1.));
  gl_FragColor=vec4(col*(1.+power)+power*.18,power*opacity);
`
const clothShade=`
  float thread=pow(.5+.5*cos(uv0.y*TAU*38.),5.);
  float edge=pow(abs(uv0.y*2.-1.),32.);
  float shine=pow(abs(dot(N,normalize(vec3(.4,.72,.54)))),8.);
  float hue=.5+.5*sin(uv0.y*4.+uv0.x*TAU*2.-t+rim*2.);
  vec3 col=mix(colorA,colorB,hue);
  float power=.13+rim*.68+shine*.46+edge*.8+thread*.18;
  gl_FragColor=vec4(col*(.6+power)+vec3(.28,.22,.32)*power*power,opacity*power*tail);
`

export function flowMesh(type:string,o:Record<string,any>,radius:number){
  const bell=type==='bell',trails=type==='streamers'
  const count=trails?o.count??24:1
  const geometry=new T.PlaneGeometry(1,1,trails?80:bell?52:360,trails?6:bell?192:48)
  const uniforms={
    pulse:{value:0},attached:{value:!!o.attachRim},t:{value:0},opacity:{value:1},radius:{value:radius},count:{value:count},
    width:{value:o.width??1},lengthY:{value:o.length??3},twist:{value:o.twist??2},
    colorA:{value:new T.Color(o.color??'#39dcff')},colorB:{value:new T.Color(o.accent??'#cb62ff')}
  }
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    blending:T.AdditiveBlending,
    vertexShader:`
      uniform bool attached;
      uniform float pulse,t,width,radius,count,lengthY,twist;
      varying vec3 P;
      varying vec2 uv0;
      const float TAU=6.283185307;
      const vec3 Y=vec3(0.,1.,0.);
      float index;
      ${bell?dome:trails?strand:silk}
      void main(){
        index=float(gl_InstanceID);
        uv0=uv;
        vec4 p=modelViewMatrix*vec4(surface(uv.x,uv.y),1.);
        P=p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float t,opacity;
      uniform vec3 colorA,colorB;
      varying vec3 P;
      varying vec2 uv0;
      const float TAU=6.283185307;
      void main(){
        vec3 N=normalize(cross(dFdx(P),dFdy(P)));
        float rim=pow(1.-abs(dot(N,normalize(P))),2.);
        float tail=${trails?'1.-smoothstep(.55,1.,uv0.x)':'1.'};
        ${bell?bellShade:clothShade}
      }`})
  mat.forceSinglePass=true
  const mesh=trails?new T.InstancedMesh(geometry,mat,count):new T.Mesh(geometry,mat)
  return {mesh,update(center:import('three').Vector3,t:number,fade:number,pulse=0){
    uniforms.pulse.value=pulse
    mesh.position.copy(center)
    uniforms.t.value=t*(o.speed??1)
    uniforms.opacity.value=fade*(o.opacity??1)
    mesh.rotation.x=o.tilt??0
    mesh.rotation.y=t*(o.spin??0)
  }}
}
