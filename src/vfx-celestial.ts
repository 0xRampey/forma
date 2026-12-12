import {Color3, Constants, Mesh, MeshBuilder, Scene, ShaderMaterial, TransformNode, VertexData} from '@babylonjs/core';
import type { Layer } from './vfx-stack';

const vertex=`
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec2 p;
void main(){
  p=position.xy;
  gl_Position=worldViewProjection*vec4(position,1.);
}`;
const common=`
precision highp float;
varying vec2 p;
uniform vec3 tint;
uniform float power;
uniform float clock;
uniform float spread;
uniform float turbulence;
uniform float sweep;
float hash(vec2 x){
  vec3 q=fract(x.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 x){
  vec2 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
    mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float cloud(vec2 x){
  float value=0.;
  for(int i=0;i<5;i++){
    value+=noise(x)*(.52*exp2(-float(i)));
    x=mat2(1.72,1.22,-1.22,1.72)*x+13.;
  }
  return value;
}
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec3 film(vec3 light){return 1.-exp(-max(light,vec3(0.))*power);}
`;
const corona=common+`
void main(){
  float r=length(p);
  vec2 n=p/max(.001,r);
  float d=r-.89;
  if(d<-.024||r>3.45)discard;
  float t=clock*.62831853;
  vec2 drift=vec2(cos(t),sin(t));
  
  float light=pow(max(0.,dot(n,turn(-t)*vec2(.6,.8))),12.);
  float flash=pow(.5+.5*cos(2.*t-1.),8.);
  float h=max(d,0.)/spread;
  float f=cloud(n*4.6+drift*1.2-h*1.8);
  float m=cloud(n*12.+vec2(4.*f,2.*h)+drift*2.);
  float w=cloud(n*38.+vec2(m*6.,h*3.)+drift);
  float depth=(f-.48)*.69+(m-.5)*.55+(w-.5)*.36;
  float heat=exp(-h*max(2.6,10.-turbulence*depth*17.));
  // Thin charged arcs curl back toward the limb.
  float loops=0.;
  for(int i=0;i<7;i++){
    float k=float(i);
    vec2 v=turn(2.4*k+.19*sin(t+k))*p;
    float rise=.11+.16*(.5+.5*cos(3.*t+k*1.7));
    float a=length((v-vec2(.87,0.))*vec2(1.,1.7));
    float band=abs(a-rise+.039*(m-.5)+.012*(w-.5));
    loops+=exp(-band*120.)*smoothstep(.13,.21,rise);
  }
  float filament=pow(max(0.,1.-abs(depth-.18-h*.56)*5.),3.)*exp(-h*2.);
  float rays=pow(noise(n*124.+drift),5.)+.36*pow(noise(n*60.+drift),3.);
  float body=(.38+1.25*m+1.35*light)*heat;
  vec3 hot=mix(tint,vec3(1.),.62);
  vec3 col=tint*(body*1.7+exp(-h*2.6)*(.24+f*.37+1.2*rays));
  col+=tint*filament*exp(-h*2.7)*2.8;
  col+=tint*loops*(.5+.85*m);
  col+=hot*(exp(-abs(d)*85.)*6.+exp(-abs(d)*27.)*1.2+body*body*.52);
  // A bright bead travels around the limb, shedding a narrow optical streak.
  vec2 q=p-.89*turn(-t)*vec2(.6,.8);
  float star=exp(-12.*length(q))+.37*exp(-110.*abs(q.y)-2.8*abs(q.x));
  col+=hot*star*(2.+flash*6.)+tint*light*exp(-h*2.)*.75;
  col*=smoothstep(-.024,.005,d)*(1.-smoothstep(2.3,3.45,r));
  gl_FragColor=vec4(film(col),1.);
}`;
const disk=common+`
void main(){
  float r=length(p);
  if(r<.7||r>3.55)discard;
  float t=clock*.62831853;
  vec2 n=p/r;
  float h=(r-.84)/spread;
  float mask=smoothstep(.72,.96,r)*(1.-smoothstep(2.5,3.55,r));
  vec2 q=turn(t*2.+log(r)*sweep)*n;
  float lanes=cloud(vec2(26.*h,4.*q.y)+q.x*2.);
  float shear=cloud(q*3.+r*3.+vec2(cos(t),sin(t)));
  float detail=1.-smoothstep(.003,.019,fwidth(r));
  float streak=mix(.42,noise(vec2(r*130.+shear*4.,q.y*5.)),detail);
  float v=sin(58.*h+shear*turbulence*11.+q.x*4.);
  float thread=mix(.19,pow(max(0.,v),8.),detail)+pow(streak,5.)*2.;
  float body=(.16+lanes*lanes*3.+thread)*(.16+shear*1.4)*exp(-max(0.,h)*1.94);
  float hot=exp(-abs(h-.36)*19.)+exp(-abs(h-.84)*64.)*.55;
  float rim=exp(-abs(h-1.48)*96.)*smoothstep(.25,.76,shear);
  vec3 col=tint*(body+rim+hot*.6)+mix(tint,vec3(1.),.54)*(hot+thread*.26)*exp(-abs(h)*.84);
  col*=mask*(.81+.51*n.x+shear*.44);
  gl_FragColor=vec4(film(col),1.);
}`;

export function celestial(scene:Scene,parent:TransformNode,kind:'corona'|'disk'){
  const limb=kind==='corona';
  const mesh=MeshBuilder.CreatePlane(kind,{size:7.2},scene);
  mesh.parent=parent;
  mesh.isPickable=false;
  if(limb)mesh.billboardMode=Mesh.BILLBOARDMODE_ALL;
  const mat=new ShaderMaterial(kind,scene,{vertexSource:vertex,fragmentSource:limb?corona:disk},{
    attributes:['position','uv'],uniforms:['worldViewProjection','tint','clock','power','spread','sweep','turbulence'],
    needAlphaBlending:true
  });
  mat.alphaMode=Constants.ALPHA_ONEONE;
  mat.disableDepthWrite=true;
  mat.backFaceCulling=false;
  mesh.material=mat;
  // The opaque occulting body writes depth so the back half of an inclined
  // disk disappears naturally, even when the viewer orbits the composition.
  const body=limb?MeshBuilder.CreateSphere('Occulter',{diameter:1.74,segments:48},scene):null;
  let shadow:ShaderMaterial|undefined;
  if(body){
    body.parent=parent;
    shadow=new ShaderMaterial('umbra',scene,{
      vertexSource:`precision highp float;
attribute vec3 position;
attribute vec3 normal;
uniform mat4 worldViewProjection;
uniform mat4 worldView;
varying vec3 v;
varying vec3 n;
void main(){
 v=(worldView*vec4(position,1.)).xyz;
 n=mat3(worldView)*normal;
 gl_Position=worldViewProjection*vec4(position,1.);
}`,
      fragmentSource:`precision highp float;
varying vec3 v;
varying vec3 n;
uniform vec3 tint;
uniform float power;
void main(){
 float rim=pow(1.-abs(dot(normalize(v),normalize(n))),7.);
 gl_FragColor=vec4(vec3(.012,.006,.024)+tint*rim*power*.64,1.);
}`},{attributes:['position','normal'],uniforms:['worldViewProjection','worldView','tint','power']});
    body.material=shadow;
  }
  const dust=limb?null:makeDust(scene,mesh);
  return {
    sample(l:Layer,t:number){
      if(!limb){
        // Tilt in local space, then rotate the inclined plane on screen.
        parent.rotation.x=0;
        mesh.rotation.x=l.tilt*Math.PI/180;
      }
      const tint=Color3.FromHexString(l.color);
      dust?.sample(t,tint,l.strength*l.params!.dust!);
      shadow?.setColor3('tint',tint).setFloat('power',l.strength);
      mat.setColor3('tint',tint).setFloat('power',l.strength).setFloat('clock',t)
        .setFloat('spread',l.params!.spread!).setFloat('turbulence',l.params!.turbulence!)
        .setFloat('sweep',l.params!.sweep??0);
    },
    dispose(){dust?.dispose();mesh.dispose();mat.dispose();body?.dispose();shadow?.dispose()}
  };
}

// Each mote occupies one camera-facing quad. Integer orbit rates close the
// ten-second loop, with the fastest bands nearest the center.
function makeDust(scene:Scene,parent:Mesh){
  const mesh=new Mesh('Orbiting dust',scene);
  mesh.parent=parent;
  mesh.isPickable=false;
  mesh.alwaysSelectAsActiveMesh=true;
  const data=new VertexData(), positions:number[]=[], indices:number[]=[], uvs:number[]=[];
  for(let i=0;i<730;i++){
    const start=4*i;
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      positions.push(i,0,0);
      uvs.push(x,y);
    }
    indices.push(start,start+1,start+2,start,start+2,start+3);
  }
  data.positions=positions;data.indices=indices;data.uvs=uvs;
  data.applyToMesh(mesh);
  const mat=new ShaderMaterial('dust light',scene,{
    vertexSource:`
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldView;
uniform mat4 projection;
uniform float clock;
varying vec2 v;
varying float intensity;
float rand(float x){return fract(sin(x*31.7+1.24)*2871.5);}
void main(){
 float k=position.x;
 float u=rand(k);
 float t=clock*.62831853;
 float a=rand(k+145.)*6.2831853+t*floor(1.+3.5*(1.-u));
 float r=1.05+2.32*u;
 float elevation=(rand(k+42.)-.5)*(.31+1.48*u)+.096*sin(3.*a);
 vec4 pos=worldView*vec4(r*cos(a),r*sin(a),elevation,1.);
 float s=rand(k+17.);
 pos.xy+=uv*(.009+.028*s*s);
 v=uv;
 intensity=(.39+.61*pow(.5+.5*sin(5.*t+k),4.))*(1.-.57*u);
 gl_Position=projection*pos;
}`,
    fragmentSource:`
precision highp float;
uniform vec3 tint;
uniform float power;
varying vec2 v;
varying float intensity;
void main(){
 float d=dot(v,v);
 gl_FragColor=vec4((tint*exp(-4.*d)+vec3(.86)*exp(-18.*d))*intensity*power,1.);
}`
  },{attributes:['position','uv'],uniforms:['worldView','projection','clock','tint','power'],needAlphaBlending:true});
  mesh.material=mat;
  mat.backFaceCulling=false;
  mat.disableDepthWrite=true;
  mat.alphaMode=Constants.ALPHA_ONEONE;
  return {
    sample(t:number,color:Color3,power:number){
      mesh.setEnabled(power>0);
      mat.setFloat('clock',t).setFloat('power',power).setColor3('tint',color);
    },
    dispose(){mesh.dispose();mat.dispose()}
  };
}
