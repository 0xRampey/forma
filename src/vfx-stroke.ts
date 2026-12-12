import { Scalar, Color3, Constants, Mesh, MeshBuilder, PointLight, Scene, ShaderMaterial, TransformNode, Vector3, VertexData } from '@babylonjs/core';
import type { Layer } from './vfx-stack';

// All three renderers evaluate one analytic path. Rewinding reconstructs
// each particle from its birth time, with no simulation history to warm up.
export function strokeTime(seconds:number,duration:number) {
  const cycle=(seconds/duration)%1;
  const x=Math.max(0,Math.min(1,(cycle-.065)/.43));
  const head=Scalar.SmoothStep(0,1,x);
  const fade=Math.min(1,cycle*14,Math.max(0,(.76-cycle)*4));
  return {cycle,head,fade};
}

export function strokePoint(u:number,span:number,arc:number,bend:number){
  const half=arc*Math.PI/360, a=(2*u-1)*half;
  const radius=span/(2*Math.sin(half));
  return new Vector3(radius*Math.sin(a),radius*(Math.cos(half)-Math.cos(a))*.74,
    bend*Math.sin(2*Math.PI*u));
}

const vertex=`
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec2 v;
void main(){
 v=uv;
 gl_Position=worldViewProjection*vec4(position,1.);
}`;

const blade=`
precision highp float;
varying vec2 v;
uniform vec3 tint;
uniform float phase;
uniform float head;
uniform float gain;
uniform float glow;
float hash(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
void main(){
 float u=v.x;
 float lag=head-u;
 if(lag<-.002)discard;
 float age=max(0.,phase-.47);
 float endFade=1.-smoothstep(.50,.88,phase);
 float tail=smoothstep(-.01,.08,u)*(1.-smoothstep(.87,1.,lag+age*3.));
 float tip=smoothstep(-.002,.035,lag);
 float shape=sqrt(max(.0,sin(3.14159*u)))*tip;
 float y=v.y;
 float stream=u-1.5*phase;
 float f=noise(vec2(stream*9.,y*6.));
 float g=noise(vec2(stream*22.+f,y*15.+f*2.));
 float h=noise(vec2(stream*56.,y*45.+g*3.));
 float flow=(f-.5)*.64+(g-.5)*.31+(h-.5)*.14;
 float d=abs(y+.015*sin(19.*u+phase*8.));
 float w=(.035+.18*shape)*(.43+.57*tail);
 float core=exp(-d*45./(.38+shape));
 float hot=1.-smoothstep(.008,.021,d/(.3+shape));
 float silk=exp(-abs(y-w*(1.+flow))*64.)+.58*exp(-abs(y+w*.56)*92.);
 float ink=(1.-smoothstep(.0,.025,abs(y-w*.34)-w*(.71+flow)))*(.39+.66*g);
 float mist=exp(-abs(y-w*.41+flow*.22)*5.)*(.32+f*g*2.);
 float wisps=pow(max(0.,cos(y*73.+flow*11.+stream*6.)),7.)*exp(-abs(y-w)*6.);
 float intensity=tail*tip*endFade*(1.-smoothstep(.70,1.,abs(y)));
 vec3 light=tint*(ink+silk+.52*wisps+glow*(mist+.55*exp(-d*9.)));
 light+=mix(tint,vec3(1.),.68)*(core*1.9+hot+.3*silk);
 gl_FragColor=vec4(light*gain*intensity,1.);
}`;

const glowFragment=`
precision highp float;
varying vec2 v;
uniform vec3 tint;
uniform float gain;
void main(){
 vec2 p=v*2.-1.;
 float r=length(p);
 float star=exp(-abs(p.y)*164.-abs(p.x)*3.)+.5*exp(-abs(p.x)*130.-abs(p.y)*7.);
 float beams=pow(max(0.,cos(atan(p.y,p.x+.00001)*8.)),13.)*exp(-r*12.);
 vec3 color=tint*(1.9*exp(-r*5.)+.68*beams)+vec3(.84,.98,1.)*(exp(-r*24.)*2.+star);
 gl_FragColor=vec4(color*gain*(1.-smoothstep(.68,1.,r)),1.);
}`;

const moteFragment=`
precision highp float;
varying vec2 v;
uniform vec3 tint;
uniform float gain;
void main(){
 float d=dot(v,v);
 float core=exp(-d*16.);
 float ray=exp(-abs(v.y)*21.-abs(v.x)*2.);
 gl_FragColor=vec4((tint*(exp(-d*4.)+ray)+vec3(.99,.94,.85)*core)*gain,1.);
}`;

// Apply parent rotation to the center, keeping only the corners camera-facing.
const flareVertex=`
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldView;
uniform mat4 projection;
varying vec2 v;
void main(){
  v=uv;
  vec4 center=worldView[3];
  center.xy+=position.xy*length(worldView[0].xyz);
  gl_Position=projection*center;
}`;

function material(scene:Scene,mesh:Mesh,source:string){
  const mat=new ShaderMaterial(mesh.name,scene,{vertexSource:source===glowFragment?flareVertex:vertex,fragmentSource:source},{
    attributes:['position','uv'],uniforms:['worldViewProjection','worldView','projection','tint','phase','head','gain','glow'],needAlphaBlending:true,
  });
  mesh.material=mat;
  mesh.isPickable=false;
  mesh.alwaysSelectAsActiveMesh=true;
  mat.alphaMode=Constants.ALPHA_ONEONE;
  mat.disableDepthWrite=true;
  mat.backFaceCulling=false;
  return mat;
}

export function stroke(scene:Scene,parent:TransformNode,kind:'ribbon'|'sparks'|'halo'){
  const flare=kind==='halo', trail=kind==='ribbon', steps=192;
  const mesh=flare?MeshBuilder.CreatePlane('Stroke light',{size:2.6},scene):new Mesh('Stroke '+kind,scene);
  mesh.parent=parent;
  const pos=new Float32Array(flare?0:trail?(steps+1)*6:512*12);
  if(!flare){
    const data=new VertexData(),uv:number[]=[],indices:number[]=[];
    if(trail){
      for(let i=0;i<=steps;i++){
        uv.push(i/steps,-1,i/steps,1);
        const j=i*2;
        if(i)indices.push(j-2,j-1,j,j,j-1,j+1);
      }
    }else{
      for(let i=0;i<512;i++){
        uv.push(-1,-1,1,-1,1,1,-1,1);
        const j=i*4;
        indices.push(j,j+1,j+2,j,j+2,j+3);
      }
    }
    data.positions=pos;data.indices=indices;data.uvs=uv;data.applyToMesh(mesh,true);
  }
  const mat=material(scene,mesh,trail?blade:flare?glowFragment:moteFragment);
  const light=flare?new PointLight('Stroke emitter',Vector3.Zero(),scene):null;
  if(light){light.parent=parent;light.range=4}
  const rand=(n:number)=>{const v=Math.sin(n*73.14+12.3)*37811;return v-Math.floor(v)};
  let geometry='';
  return {
    sample(l:Layer,seconds:number,source:Layer){
      const {length:span,arc,bend,width,duration,glow}=source.params!;
      const {head,cycle,fade}=strokeTime(seconds*source.speed,duration!);
      const tint=Color3.FromHexString(l.color);
      mat.setColor3('tint',tint).setFloat('gain',l.strength);
      if(light){
        const power=fade*l.strength*(.36+1.4*Math.sin(head*Math.PI)+1.32*Math.exp(-Math.abs(cycle-.492)*44));
        light.position.copyFrom(strokePoint(head,span!,arc!,bend!));
        light.diffuse=tint;light.specular=tint;
        light.intensity=power*l.params!.light!;
        mesh.position.copyFrom(light.position);
        mesh.scaling.setAll(l.size);
        mat.setFloat('gain',power);
      }else if(trail){
        mat.setFloat('phase',cycle).setFloat('head',head).setFloat('glow',glow!);
        const key=[span,arc,bend,width].join('/');
        if(key===geometry)return;
        geometry=key;
        for(let i=0;i<=steps;i++){
          const u=i/steps,p=strokePoint(u,span!,arc!,bend!);
          const a=(u-.5)*arc!*Math.PI/180;
          const dx=-.74*Math.sin(a)*width!*3,dy=Math.cos(a)*width!*3;
          pos.set([p.x-dx,p.y-dy,p.z,p.x+dx,p.y+dy,p.z],6*i);
        }
      }else{
        const count=l.params!.count!;
        let cursor=0;
        for(let i=0;i<count;i++){
          const birth=rand(i+24);
          const u=Scalar.SmoothStep(0,1,birth);
          const age=(cycle-.065-.43*birth)/(.14+.28*rand(i+61));
          if(age<0||age>=1)continue;
          const p=strokePoint(u,span!,arc!,bend!);
          const angle=(u-.5)*arc!*Math.PI/180+(rand(i+53)-.5)*3.6;
          const dx=Math.cos(angle),dy=Math.sin(angle),drift=(.24+rand(i+2)*1.13)*age*l.params!.drift!*l.speed;
          p.x+=dx*drift;p.y+=dy*drift-.38*age*age;p.z+=(rand(i+99)-.5)*age;
          const w=(.012+.046*rand(i+73))*(1-age)*l.size;
          const h=w*(1+rand(i+42)*4);
          for(let k=0;k<4;k++){
            const a=k===0||k===3?-h:h,b=k<2?-w:w;
            pos[cursor++]=p.x+dx*a-dy*b;pos[cursor++]=p.y+dy*a+dx*b;pos[cursor++]=p.z;
          }
        }
        pos.fill(0,cursor);
      }
      mesh.updateVerticesData('position',pos);
    },
    dispose(){light?.dispose();mat.dispose();mesh.dispose()}
  };
}
