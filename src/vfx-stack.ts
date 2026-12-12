import {stroke} from './vfx-stroke';
import { celestial } from './vfx-celestial';
import { shape, settings, type ShapeParams } from './vfx-shapes';
import {WebGPUEngine, Color3, Constants, Mesh, MeshBuilder, Scene, ShaderMaterial, TransformNode, Vector3, VertexData} from '@babylonjs/core';
import { fireRing } from './vfx-ring';


import { discharge, electricDefaults, electricRanges, type Electric } from './vfx-discharge';
import { inferno, frostFront } from './vfx-inferno';
import { crystals } from './vfx-crystal';
import { animeFire, flareBurst } from './vfx-anime-fire';
import { FireVolume, type FireTuning } from './fire-volume';

export const fireRanges = {turbulence:[0,5], temperature:[.2,2.5], buoyancy:[0,4], density:[.1,3]} as const;
const defaultFire:FireTuning={turbulence:1.75,temperature:1.19,buoyancy:1.42,density:1.18};
export const primitives = {
  corona:['Corona','#ff520e'], disk:['Accretion disk','#ffa45f'],
  beam:['Beam','#72eaff'], ribbon:['Ribbon','#cc88ff'], hoop:['Ring','#fbd58a'], surface:['Surface','#647dff'],
  discharge:['Forked arcs','#2287ff'], thorn:['Thorn bloom','#ff5408'], surge:['Fire surge','#ff5408'], frost:['Frost front','#53d4ff'],
  anime:['Anime fire','#ff590c'], volume:['Volume fire','#ff9042'],
  core: ['Energy core','#45cfff'], halo: ['Halo','#6961ff'], orbit: ['Orbit trails','#a995ff'],
  sparks: ['Sparks','#76e9ff'], arc: ['Lightning','#af8cff'], pulse: ['Shockwave','#68bcff'],
  burst: ['Fire burst','#ff690a'], ring: ['Fire ring','#ffad46'], shards: ['Ice shards','#64dcff'], lance: ['Ice lance','#96cfff'],
} as const;
export type Kind = keyof typeof primitives;
export type Layer = {id?:string;follow?:string;emitFrom?:string;x:number; z:number; tilt:number; rotation:number; spin:number; params?:ShapeParams; electric?:Electric; fire?:FireTuning; kind:Kind; color:string; size:number; speed:number; strength:number; height:number; enabled:boolean};
export function layer(kind:Kind, options:Partial<Omit<Layer,'kind'>>={}):Layer {
  return {kind,x:0,z:0,tilt:0,rotation:0,spin:0,color:primitives[kind][1], size:1, speed:1, strength:1, height:0, enabled:true,...options,params:settings(kind,options.params),
    ...(kind==='discharge'?{electric:{...electricDefaults,...options.electric}}:{}),
    ...(kind==='volume'?{fire:{...defaultFire,...options.fire}}:{})};
}
export function readStack(raw:unknown):Layer[] {
  if(!Array.isArray(raw)||raw.length>16) throw Error('Expected up to 16 layers');
  const layers=raw.map(entry=>{
    const l=entry?.kind==='plume'?{...entry,kind:'anime'}:entry;
    if(!l || !Object.hasOwn(primitives,l.kind) || typeof l.kind!=='string' || typeof l.enabled!=='boolean'
      || typeof l.color!=='string'||!/^#[0-9a-f]{6}$/i.test(l.color)
      || ![l.size,l.speed,l.strength,l.height].every(Number.isFinite)
      || l.size<.1||l.size>3||l.speed<0||l.speed>3||l.strength<0||l.strength>2||Math.abs(l.height)>2)
      throw Error('Invalid layer settings');
    if(l.kind==='volume'){
      for(const key of Object.keys(fireRanges) as (keyof FireTuning)[]){
        const v=l.fire?.[key], [min,max]=fireRanges[key];
        if(!Number.isFinite(v)||v<min||v>max)throw Error('Invalid fire settings');
      }
    }
    const electric=l.kind==='discharge'?{...electricDefaults}:undefined;
    if(electric){
      for(const key of Object.keys(electricRanges) as (keyof Electric)[]){
        const v=l.electric?.[key], [min,max,step]=electricRanges[key];
        if(!Number.isFinite(v)||v<min||v>max||(step===1&&!Number.isInteger(v)))throw Error('Invalid discharge settings');
        electric[key]=v;
      }
    }
    const {x=0,z=0,tilt=0,rotation=0,spin=0}=l;
    if(![x,z,tilt,rotation,spin].every(Number.isFinite)||Math.abs(x)>3||Math.abs(z)>3||
       Math.abs(tilt)>180||Math.abs(rotation)>180||Math.abs(spin)>360)throw Error('Invalid layer transform');
    if(l.params!==undefined&&(!l.params||typeof l.params!=='object'||Array.isArray(l.params)))throw Error('Invalid parameters');
    for(const [key,kind] of [['id','ribbon'],['follow','halo'],['emitFrom','sparks']]){
      const name=l[key];
      if(name!==undefined&&(kind!==l.kind||typeof name!=='string'||!/^([a-zA-Z][a-zA-Z0-9_-]{0,39})$/.test(name)))
        throw Error('Invalid ribbon link');
    }
    return layer(l.kind,{id:l.id,follow:l.follow,emitFrom:l.emitFrom,x,z,tilt,rotation,spin,params:l.params,electric,fire:l.kind==='volume'?Object.fromEntries(Object.keys(fireRanges).map(k=>[k,l.fire[k]])) as FireTuning:undefined,color:l.color,size:l.size,speed:l.speed,strength:l.strength,height:l.height,enabled:l.enabled});
  });
  const paths=layers.filter(l=>l.id).map(l=>l.id);
  if(new Set(paths).size!==paths.length)throw Error('Duplicate ribbon name');
  for(const l of layers){
    const link=l.emitFrom??l.follow;
    if(link&&!layers.some(r=>r.id===link&&r.params?.arc))throw Error('Missing curved ribbon: '+link);
  }
  return layers;
}
const vertex = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec3 normal;
uniform mat4 worldViewProjection;
varying vec2 st;
varying vec3 n;
void main(){
 st=2.*uv-1.; n=normal;
 gl_Position=worldViewProjection*vec4(position,1.);
}`;
const fragment = `
precision highp float;
varying vec2 st;
varying vec3 n;
uniform vec3 tint;
uniform float powerV; uniform float clock;
void main(){
 float t=clock;
#ifdef CORE
 vec3 q=normalize(n);
 // A translucent-looking shell above a dark, rotating plasma well.
 float z=abs(q.z), r=length(q.xy), a=atan(q.y,q.x+.0001);
 float curl=a+z*3.7-.85*t+.19*sin(3.*a+5.*r+t);
 float bands=0., veil=0.;
 for(int i=0;i<4;i++){
   float k=float(i);
   float phi=curl*(3.+k)+k*5.+sin(r*8.-t*1.8+k)*.54+t*k*.76;
   float v=sin(phi)*.13+.38+.11*k+.06*cos(2.*a+k+t);
   float d=abs(r-v);
   float f=.45+.55*cos(phi*2.+k);
   bands+=max(0.,f)*exp(-d*96.);
   veil+=exp(-d*14.)*(.34+.24*cos(phi+t));
 }
 float shell=exp(-abs(r-.947)*92.)+.36*pow(r,5.);
 float flare=pow(max(0.,cos(a*3.-t*2.+z*6.)),9.)*pow(r,4.);
 vec3 col=tint*tint*vec3(.16,.35,.86)*(.18+1.18*veil)
   +tint*(.09+shell+bands+.39*veil+flare)
   +vec3(.79,.98,1.)*(.88*bands+.46*shell+.45*flare);
 col+=tint*exp(-26.*r*r)*(.45+.14*sin(5.*t));
 gl_FragColor=vec4(col*powerV,min(powerV*1.5,1.));
#else
 float d=length(st);
 #ifdef HALO
 // Wide lens scatter with a narrow horizontal diffraction streak.
 float a=atan(st.y,st.x+.0001);
 float rays=.5+.25*sin(13.*a+t)+.25*cos(19.*a-2.*t);
 float glow=.47*exp(-6.*d*d)+.31*exp(-22.*d*d)+.45*exp(-95.*d*d);
 float streak=exp(-abs(st.y)*87.)*exp(-2.8*abs(st.x));
 float flare=pow(rays,4.)*exp(-4.*d)*smoothstep(.04,.27,d);
 vec3 rgb=tint*(glow+.42*flare+.46*streak)+vec3(.66,.74,1.)*(.28*streak+.32*exp(-95.*d*d));
 gl_FragColor=vec4(rgb*powerV*(1.-smoothstep(.63,1.,d))*(.92+.08*sin(t*3.)),1.);
 #else
 float a=atan(st.y,st.x+.0001);
 vec3 rgb=vec3(0.);
 for(int i=0;i<2;i++){
   float u=fract(t*.67+.5*float(i));
   float radius=.06+.86*(1.-pow(1.-u,1.65));
   float ripple=.6*sin(7.*a+13.*u)+.3*sin(17.*a-t*5.)+.15*cos(37.*a+29.*u);
   float x=d-radius-.035*ripple*u;
   float foam=.58+.42*sin(26.*a+4.*ripple+t*6.);
   float ridges=exp(-abs(x)*118.)+.55*exp(-abs(x+.058+.025*foam)*160.);
   float wake=exp(-abs(x)*14.)*(.45+.22*foam)*(1.-smoothstep(-.02,.02,x));
   rgb+=(tint*(ridges+wake+.33*exp(-abs(x)*35.))+vec3(.7,.92,1.)*ridges*foam)*sin(u*3.14159);
 }
 gl_FragColor=vec4(rgb*powerV,1.);
 #endif
#endif
}`;

// Analytic layers sample absolute time. Volumes retain their gas fields between frames.
function build(scene:Scene, root:TransformNode, kind:Kind, report:(s:string)=>void,linked:boolean){
  const group=new TransformNode(kind,scene);
  group.parent=root;
  let sample:(l:Layer,t:number,source:Layer)=>void;
  let release:()=>void;
  let reset=()=>{};
  if(linked&&(kind==='ribbon'||kind==='sparks'||kind==='halo')){
    const effect=stroke(scene,group,kind);
    sample=effect.sample;
    release=effect.dispose;
  }else if(kind==='corona'||kind==='disk'){
    const effect=celestial(scene,group,kind);
    sample=effect.sample;
    release=effect.dispose;
  }else if(kind==='beam'||kind==='ribbon'||kind==='hoop'||kind==='surface'){
    const effect=shape(scene,group,kind);
    sample=effect.sample;
    release=effect.dispose;
  }else if(kind==='discharge'){
    const arcs=discharge(scene,group);
    sample=(l,t)=>arcs.sample(t,l.color,l.strength,l.electric!);
    release=arcs.dispose;
  }else if(kind==='volume'){
    let volume:FireVolume|undefined,disposed=false,previous:number|undefined;
    const engine=scene.getEngine();
    if(engine instanceof WebGPUEngine){
      FireVolume.create(scene,engine,{
        kind:'surface',plume:true,grid:[52,84,52],world:[3,4.3,3],steps:72,pressure:6,
        brightness:.73,smoke:.23,emission:3.32
      }).then(v=>{
        if(!v)throw Error('No GPU volume');
        if(disposed){v.dispose();return}
        volume=v;v.attach(group);
      }).catch(e=>{if(!disposed){console.error(e);report('Fire failed to initialize. Reload to retry.')}});
    }
    reset=()=>{volume?.clear();previous=undefined};
    sample=(l,t)=>{
      if(!volume)return;
      const dt=previous===undefined?1/60:Math.min(1/30,Math.max(0,t-previous)*l.speed);
      previous=t;
      volume.step(dt,l.strength,l.fire!);
    };
    release=()=>{disposed=true;volume?.dispose()};
  }else if(kind==='shards'||kind==='surge'||kind==='thorn'){
    const effect=kind==='shards'?crystals(scene,group):inferno(scene,group,kind==='thorn');
    sample=(l,t)=>effect.sample(t,l.color,l.strength);
    release=effect.dispose;
  }else if(kind==='ring'||kind==='lance'){
    const surface=kind==='ring'?fireRing(scene,group):crystals(scene,group,true);
    sample=(l,t)=>surface.sample(t,l.color,l.strength);
    release=surface.dispose;
  }else if(kind==='frost'||kind==='burst'||kind==='anime'||kind==='core'||kind==='pulse'||kind==='halo'){
    const mesh=kind==='core'?MeshBuilder.CreateSphere(kind,{diameter:1.87,segments:48},scene)
      :MeshBuilder.CreatePlane(kind,{size:kind==='halo'?6:kind==='anime'?3.95:4.6},scene);
    mesh.parent=group;
    if(kind==='frost')mesh.rotation.x=Math.PI/2;
    else mesh.billboardMode=Mesh.BILLBOARDMODE_ALL;
    const mat=new ShaderMaterial(kind,scene,{vertexSource:vertex,fragmentSource:kind==='frost'?frostFront:kind==='anime'?animeFire:kind==='burst'?flareBurst:fragment},{
      attributes:['position','normal','uv'],uniforms:['worldViewProjection','tint','clock','powerV'],
      defines:['#define '+kind.toUpperCase()],needAlphaBlending:true
    });
    if(kind==='frost')mat.backFaceCulling=false;
    mat.disableDepthWrite=kind!=='core';mat.forceDepthWrite=kind==='core';
    mat.alphaMode=kind==='core'||kind==='anime'?Constants.ALPHA_COMBINE:Constants.ALPHA_ONEONE;
    mesh.alphaIndex=kind==='halo'?0:kind==='core'||kind==='anime'?1:3;
    mesh.material=mat;
    sample=(l,t)=>mat.setFloat('clock',t).setFloat('powerV',l.strength).setColor3('tint',Color3.FromHexString(l.color));
    release=()=>{mesh.dispose();mat.dispose()};
  }else{
    // Single dynamic ribbon buffer per layer, with tapered widths and additive edges.
    const count=kind==='sparks'?512:kind==='orbit'?5:9;
    const steps=kind==='sparks'?1:kind==='orbit'?100:44;
    const mesh=new Mesh(kind,scene); mesh.parent=group; mesh.alwaysSelectAsActiveMesh=true;
    const data=new VertexData(), pos=new Float32Array(count*(steps+1)*6), idx:number[]=[],uv:number[]=[];
    for(let i=0,v=0;i<count;i++)for(let j=0;j<=steps;j++,v+=2){
      uv.push(j/steps,0,j/steps,1);
      if(j)idx.push(v-2,v-1,v,v,v-1,v+1);
    }
    data.indices=idx;data.positions=pos;data.uvs=uv;data.applyToMesh(mesh,true);
    const mat=new ShaderMaterial(kind,scene,{vertexSource:vertex.replace('attribute vec3 normal;','').replace('n=normal;','n=position;'),
      fragmentSource:`precision highp float;
varying vec2 st;
uniform vec3 tint;
uniform float powerV;
      void main(){float x=max(0.,1.-abs(st.y));float fade=1.-st.x*st.x;
      #ifdef SPARKS
      float u=.5+.5*st.x;
      float spark=exp(-65.*st.y*st.y)*u*u;
      float head=exp(-85.*(u-.76)*(u-.76)-14.*st.y*st.y);
      gl_FragColor=vec4((tint*(.47*x*x+head+spark)+vec3(.8,.94,1.)*(head+spark))*powerV*fade,1.);
      #elif defined(ARC)
      float bolt=exp(-75.*st.y*st.y);
      gl_FragColor=vec4((tint*(.85*x*x+bolt)+vec3(.8,.84,1.)*bolt)*powerV*sqrt(max(0.,fade)),1.);
      #elif defined(ORBIT)
      float u=.5+.5*st.x;
      float head=smoothstep(.0,.82,u)*(1.-smoothstep(.91,1.,u));
      float line=exp(-105.*st.y*st.y)+.34*exp(-196.*(st.y+.46)*(st.y+.46));
      head+=2.2*exp(-830.*(u-.89)*(u-.89)-10.*st.y*st.y);
      gl_FragColor=vec4((tint*(.44*x*x+line)+vec3(.8,.95,1.)*line*head)*powerV*(.32*fade+.78*head),1.);
      #else
      gl_FragColor=vec4((tint*x*x+vec3(pow(x,10.))*.85)*fade*powerV,1.);
      #endif
      }`},
      {defines:['#define '+kind.toUpperCase()],attributes:['position','uv'],uniforms:['worldViewProjection','tint','powerV'],needAlphaBlending:true});
    mat.backFaceCulling=false;mat.disableDepthWrite=true;mat.alphaMode=Constants.ALPHA_ONEONE;
    mesh.alphaIndex=2;mesh.material=mat;
    const rand=(x:number)=>{const v=Math.sin(x*12.9898)*43758.545;return v-Math.floor(v)};
    sample=(l,t)=>{
      mat.setFloat('powerV',l.strength).setColor3('tint',Color3.FromHexString(l.color));
      const view=scene.activeCamera?.getForwardRay().direction ?? Vector3.Forward();
      const axis=Vector3.TransformNormal(view,group.computeWorldMatrix(true).clone().invert()).normalize();
      let k=0;
      const active=l.params?.count??count;
      for(let i=0;i<active;i++){
        const phase=(rand(i+12)+t*(.28+.35*rand(i+6)))%1;
        const pt=(u:number)=>{
          let a=i*2.4+t*.23, b=rand(i+2)*1.9-.95;
          let r=.25+phase*(.85+rand(i)*.97)+u*(.075+.32*rand(i+3));
          if(kind==='orbit'){
            a=u*4.24+t*(1.6+i*.23)+i*3.2;
            r=.86+i*.174+.18*Math.sin(2*a+i+t);
            const y=r*Math.sin(a),angle=i*1.13+.32*t+.4*u;
            return new Vector3(r*Math.cos(a),y*Math.cos(angle),y*Math.sin(angle));
          }
          if(kind==='arc'){
            r=.16+u*(1.58+.33*Math.sin(5*t+i));
            a=i*2.39996+t*.39+.45*u+.16*Math.sin(u*6.+i+t*3)
              +.086*(rand(i*47+u*72+Math.floor(t*11))-.5)+.14*Math.sin(Math.floor(u*8)*4+i+t*6);
          }else if(kind==='sparks'){
            a+=phase*.76+u*.08;
            return new Vector3(r*Math.cos(a),r*Math.sin(a)-.31*phase*phase,r*b*.73);
          }
          return new Vector3(r*Math.cos(a),r*Math.sin(a),r*b);
        };
        let cur=pt(0),prev=cur;
        for(let j=0;j<=steps;j++){
          const u=j/steps,next=j===steps?cur:pt((j+1)/steps);
          const width=kind==='sparks'?(.042+.067*rand(i+14))*Math.sin(phase*Math.PI):kind==='orbit'?.05+.124*u:.055+.065*(1.-u);
          const off=Vector3.Cross(next.subtract(prev),axis).normalize().scaleInPlace(width);
          for(const sign of [-1,1]){pos[k++]=cur.x+off.x*sign;pos[k++]=cur.y+off.y*sign;pos[k++]=cur.z+off.z*sign}
          prev=cur;cur=next;
        }
      }
      if(k<pos.length)pos.fill(0,k);
      mesh.updateVerticesData('position',pos);
    };
    release=()=>{mesh.dispose();mat.dispose()};
  }
  return {group,kind,linked,sample,reset,dispose(){release();group.dispose()}};
}

export class VfxStack {
  readonly root:TransformNode;
  private items:ReturnType<typeof build>[]=[];
  constructor(private scene:Scene,private report:(s:string)=>void=console.warn){this.root=new TransformNode('VFX stack',scene)}
  sample(layers:Layer[],seconds:number){
    while(this.items.length>layers.length)this.items.pop()!.dispose();
    layers.forEach((l,i)=>{
      const link=l.follow??l.emitFrom;
      const source=link?layers.find(r=>r.id===link)!:l;
      const linked=!!source.params?.arc;
      if(this.items[i]?.kind!==l.kind||this.items[i].linked!==linked){
        this.items[i]?.dispose();
        this.items[i]=build(this.scene,this.root,l.kind,this.report,linked);
      }
      const item=this.items[i];
      item.group.setEnabled(l.enabled && l.strength>0 && source.enabled && source.strength>0);
      if(!item.group.isEnabled())return;
      const {x,height,z,tilt,rotation,spin,size,speed}=source;
      item.group.position.set(x,height,z);
      item.group.rotation.set(tilt*Math.PI/180,0,(rotation+spin*seconds*speed)*Math.PI/180);
      item.group.scaling.setAll(size);
      item.sample(l,linked||l.kind==='volume'?seconds:seconds*l.speed,source);
    });
  }
  reset(){for(const item of this.items)item.reset()}
  dispose(){for(const item of this.items)item.dispose();this.items=[];this.root.dispose()}
}
