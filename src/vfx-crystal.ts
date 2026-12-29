import {trajectoryGLSL} from './ballistics';
import {Color3, Mesh, Scene, ShaderMaterial, TransformNode, VertexData} from '@babylonjs/core';

// Each face carries its own barycentric coordinates so edge highlights stay
// close to a pixel wide at any zoom. Long irregular facets meet at a cut tip.
export function crystals(scene:Scene,parent:TransformNode,lance=false){
  const mesh=new Mesh('frost bloom',scene);
  mesh.parent=parent;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;
  const positions:number[]=[],uv:number[]=[],colors:number[]=[],indices:number[]=[];
  type Point=[number,number,number];
  function shard(x:number,z:number,lean:number,depth:number,h:number,w:number,delay:number,seed:number){
    const ring=(i:number,top:boolean):Point=>{
      const angle=i*Math.PI/3+seed;
      const y=top?.67+.095*Math.sin(angle+seed):0;
      const radius=top?w:w*.54;
      return [x+y*lean+Math.cos(angle)*radius,y*h,z+y*depth+Math.sin(angle)*radius];
    };
    const tip:Point=[x+lean,h,z+depth];
    function tri(a:Point,b:Point,c:Point,skip:number){
      for(const [i,p] of [a,b,c].entries()){
        indices.push(indices.length);positions.push(...p);
        uv.push(delay,h);
        colors.push(i===0?1:0,i===1?1:0,i===2?1:0,skip);
      }
    }
    for(let i=0;i<6;i++){
      const a=ring(i,false),b=ring(i+1,false),c=ring(i,true),d=ring(i+1,true);
      tri(a,b,c,1);tri(c,b,d,3);tri(c,d,tip,0);tri(b,a,[x,0,z],0);
    }
  }
  if(lance){
    // A single long spear with a splintered guard of satellite prisms.
    shard(-.26,0,.54,-.18,3.46,.265,0,.6);
    for(let i=0;i<8;i++){
      const a=i*2.4;
      shard(-.24,.04,.49*Math.cos(a)+.16,.49*Math.sin(a),1.1+.62*Math.cos(i*1.72),.101,.08+i*.028,a);
    }
    mesh.position.y=-.53;
    mesh.rotation.z=-.24;
  }else{
  shard(0,.08,-.14,-.09,2.52,.32,0,.4);
  for(let i=0;i<9;i++){
    const a=i*2.4,r=.32+.13*Math.cos(i*4),h=1.42+.51*Math.cos(i*2.12);
    shard(r*Math.cos(a),r*Math.sin(a),.71*Math.cos(a),.66*Math.sin(a),h,.17+.035*Math.cos(i),.07+i*.033,i*.74);
  }
  for(let i=0;i<14;i++){
    const a=i*2.4;
    shard(.62*Math.cos(a),.54*Math.sin(a),(.72+.2*Math.sin(i))*Math.cos(a),.67*Math.sin(a),.58+.24*Math.cos(i*4),.088,.24+.017*i,i);
  }
  }
  const data=new VertexData();
  data.positions=positions;data.indices=indices;data.uvs=uv;data.colors=colors;
  data.applyToMesh(mesh);
  const mat=new ShaderMaterial('ice facets',scene,{
    vertexSource:`
precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec4 color;
uniform mat4 worldViewProjection;
uniform mat4 worldView;
uniform float clock;
varying vec4 bary;
varying vec3 viewPos;
varying vec3 local;
varying float level;
${trajectoryGLSL}
void main(){
 float age=mod(clock+.8,5.)-uv.x;
 float g=smoothstep(0.,.35,age)*(1.-smoothstep(4.1,4.5,age));
 float flight=clamp(age-3.55,0.,.95);
 float growth=.025+.975*g;
 local=position;
 local.xz*=.35+.65*growth;
 local.y=position.y*growth-1.07;
 // All vertices of a shard share its delay, so the impulse moves it as one body.
 ${lance?'':`float a=uv.x*74.;
 vec3 impulse=vec3(cos(a)*1.65,2.2+uv.x*2.,sin(a)*1.65);
 local=trajectory(local,impulse,flight,9.81,.85);`}
 level=position.y/uv.y;
 bary=color;
 viewPos=(worldView*vec4(local,1.)).xyz;
 gl_Position=worldViewProjection*vec4(local,1.);
}`,
    fragmentSource:`
precision highp float;
uniform float clock;
uniform vec3 tint;
uniform float powerV;
varying vec4 bary;
varying vec3 viewPos;
varying vec3 local;
varying float level;
void main(){
 vec3 n=normalize(cross(dFdx(viewPos),dFdy(viewPos)));
 float k=dot(n,normalize(vec3(-.61,.68,.42)));
 float prism=sin(local.x*11.+n.x*4.+local.y*3.2+local.z*9.);
 float light=.05+.5*level+.32*k+.17*prism;
 vec3 cold=tint*vec3(.035,.085,.59);
 vec3 col=mix(cold,tint,smoothstep(.1,.78,light));
 col+=vec3(.57,.82,.95)*smoothstep(.62,.99,light);
 float band=fract(local.y*.92-.34*local.x+.23*n.y-clock*.24+.14*prism);
 col+=tint*(.12+.42*smoothstep(.82,.96,band))*(1.-smoothstep(.96,1.,band));
 col+=vec3(.43,.16,.85)*pow(max(0.,-prism),4.)*(1.-level);
 float seams=abs(sin(5.*local.x+3.*local.y+2.*n.y+.45*sin(local.y*13.+local.z*7.)));
 col+=vec3(.51,.9,1.)*.52*exp(-seams*23.);
 vec3 px=bary.xyz/max(fwidth(bary.xyz),vec3(.0001));
 if(bary.w==1.)px.x=100.;
 if(bary.w==3.)px.z=100.;
 float edge=1.-smoothstep(.25,1.3,min(px.x,min(px.y,px.z)));
 float sweep=abs(fract(.28*local.y-.16*local.x+.04*n.x-clock*.43)-.5);
 float glint=1.-smoothstep(.008,.024,sweep);
 col+=vec3(.64,.94,1.)*(.83*edge+.68*glint+.24*pow(1.-abs(n.z),3.));
 gl_FragColor=vec4(col*powerV,1.);
}`
  },{attributes:['position','uv','color'],uniforms:['worldViewProjection','worldView','clock','tint','powerV']});
  mat.backFaceCulling=false;mesh.material=mat;
  return {
    sample(t:number,color:string,strength:number){
      mat.setFloat('clock',t).setColor3('tint',Color3.FromHexString(color)).setFloat('powerV',strength);
    },
    dispose(){mesh.dispose();mat.dispose()}
  };
}
