import { Color3, Constants, MeshBuilder, Scene, ShaderMaterial, TransformNode } from '@babylonjs/core';
import type { Layer } from './vfx-stack';

// The option ranges drive the lab controls and validation for imported recipes.
export const shapeControls = {
  corona:{spread:[.15,2,.01,1],turbulence:[0,2,.01,1]},
  disk:{dust:[0,2,.01,.65],spread:[.2,1.8,.01,1],turbulence:[0,2,.01,1],sweep:[-12,12,.1,5]},
  beam: {length:[.1,5,.01,3.5], width:[.01,.8,.01,.13]},
  ribbon: {arc:[0,210,1,0],duration:[.3,5,.01,2],glow:[0,3,.01,1],length:[.1,5,.01,3.5], width:[.01,.8,.01,.18], bend:[0,1.5,.01,.48]},
  hoop: {width:[.01,.4,.01,.055]},
  surface: {warp:[0,1,.01,.28], density:[1,16,.1,5]},
  halo:{light:[0,10,.01,2]},
  sparks: {drift:[0,3,.01,1],count:[1,512,1,116]},
} as const;
export type Controls = typeof shapeControls;
export type ShapeParams = Partial<Record<'arc'|'duration'|'glow'|'light'|'drift'|'dust'|'spread'|'turbulence'|'sweep'|'width'|'length'|'bend'|'warp'|'density'|'count',number>>;
export function settings(kind:string, input:ShapeParams={}):ShapeParams|undefined {
  if(!Object.hasOwn(shapeControls,kind))return;
  const result:ShapeParams={};
  const spec=shapeControls[kind as keyof Controls];
  for(const key of Object.keys(spec) as (keyof ShapeParams)[]){
    const [min,max,step,initial]=(spec as Record<string,readonly number[]>)[key];
    const value=input[key]===undefined?initial:input[key];
    if(!Number.isFinite(value)||value<min||value>max||(step===1&&!Number.isInteger(value)))
      throw Error('Invalid '+kind+' '+key);
    result[key]=value;
  }
  return result;
}

const vertex=`
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
uniform float clock;
uniform float span;
uniform float width;
uniform float bend;
uniform float warp;
varying vec2 v;
void main(){
  v=uv;
  vec3 p=position.xzy;
#ifdef SURFACE
  p.z+=warp*.35*sin(p.x*4.+clock*2.)*cos(p.y*5.-clock);
#elif defined(HOOP)
  float a=uv.x*6.2831853;
  float r=1.2+(uv.y-.5)*width*6.;
  p=vec3(cos(a)*r,sin(a)*r,0.);
#else
  float u=uv.x;
  p=vec3((u-.5)*span,(uv.y-.5)*width*6.,0.);
#ifdef RIBBON
  float a=u*6.2831853-clock*2.;
  p.y+=sin(a)*bend;
  p.z+=cos(a)*bend;
#endif
#endif
  gl_Position=worldViewProjection*vec4(p,1.);
}`;
const fragment=`
precision highp float;
uniform float clock;
uniform float gain;
uniform float warp;
uniform float frequency;
uniform vec3 tint;
varying vec2 v;
void main(){
  float u=v.x, y=v.y*2.-1.;
  vec3 color;
#ifdef SURFACE
  vec2 p=v*frequency;
  p+=warp*vec2(sin(3.*p.y+clock),cos(3.*p.x-clock));
  float field=sin(p.x*3.+clock)+cos(p.y*3.-clock)+sin((p.x+p.y)*2.+clock*.7);
  float veins=exp(-abs(field)*5.);
  float edge=max(abs(u*2.-1.),abs(y));
  color=(tint*(.21+.19*sin(field)+veins)+vec3(.35*veins*veins))*(1.-smoothstep(.8,1.,edge));
#else
  float flow=.5+.5*cos(18.849556*u-5.*clock);
  float d=abs(y);
#ifdef RIBBON
  d=abs(y-.16*sin(18.*u-clock*4.));
#endif
  float line=exp(-48.*d*d);
  float fringe=exp(-4.*d)*(1.-d*d);
  color=tint*(fringe+line)*(.77+.39*flow)+vec3(.74*line*flow);
#ifdef BEAM
  color+=tint*.46*exp(-48.*abs(d-.34-.08*sin(31.*u-clock*6.)));
#endif
#ifndef HOOP
  color*=smoothstep(0.,.045,min(u,1.-u));
#endif
#endif
  gl_FragColor=vec4(color*gain,1.);
}`;

export function shape(scene:Scene,parent:TransformNode,kind:'beam'|'ribbon'|'hoop'|'surface'){
  const mesh=MeshBuilder.CreateGround(kind,{width:3,height:3,subdivisionsX:128,subdivisionsY:kind==='surface'?64:1},scene);
  // Ground vertices lie in XZ. Use the same XY coordinate system as the strips.
  const mat=new ShaderMaterial(kind,scene,{vertexSource:vertex,fragmentSource:fragment},{
    defines:['#define '+kind.toUpperCase()],attributes:['position','uv'],
    uniforms:['worldViewProjection','clock','span','width','bend','warp','frequency','gain','tint'],needAlphaBlending:true
  });
  mesh.parent=parent;mesh.material=mat;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;
  mat.backFaceCulling=false;mat.disableDepthWrite=true;mat.alphaMode=Constants.ALPHA_ONEONE;
  return {
    sample(l:Layer,t:number){
      const p=l.params!;
      mat.setColor3('tint',Color3.FromHexString(l.color)).setFloat('clock',t).setFloat('gain',l.strength)
        .setFloat('span',p.length??1).setFloat('width',p.width??.1).setFloat('bend',p.bend??0)
        .setFloat('warp',p.warp??0).setFloat('frequency',p.density??1);
    },
    dispose(){mesh.dispose();mat.dispose()}
  };
}
