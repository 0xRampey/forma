import { Color3, Constants, Mesh, MeshBuilder, Scene, ShaderMaterial, TransformNode, Vector3, VertexData } from '@babylonjs/core';

export const electricRanges = { bolts:[3,16,1], forks:[0,4,1], reach:[.35,1.55,.01], thickness:[.3,2,.01] } as const;
export type Electric = Record<keyof typeof electricRanges,number>;
export const electricDefaults:Electric = {bolts:10,forks:3,reach:1,thickness:1};

const vertex = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
varying vec2 v;
void main(){
 v=uv;
 gl_Position=worldViewProjection*vec4(position,1.);
}`;
const edge = `
precision highp float;
varying vec2 v;
uniform vec3 tint;
uniform float gain;
void main(){
 float d=abs(v.x);
 float hot=d*1.75;
 float line=1.-smoothstep(.07,.18+min(fwidth(hot),.25),hot);
 vec3 rgb=vec3(.96,1.,1.)*line+tint*(1.1*exp(-hot*6.)+.32*exp(-d*2.))*(1.-d);
 gl_FragColor=vec4(rgb*v.y*gain,1.);
}`;
const center = `
precision highp float;
varying vec2 v;
uniform float clock;
uniform vec3 tint;
uniform float gain;
void main(){
 vec2 p=v*2.-1.;
 float a=atan(p.y,p.x+.00001);
 float r=length(p);
 float t=clock*6.2831853;
 float noise=.043*sin(a*7.+t*3.)+.05*sin(11.*a-t*4.+sin(5.*a+t*2.))+.025*sin(22.*a+t*5.);
 float dist=r+noise*smoothstep(.04,.26,r);
 float heart=1.-smoothstep(.11,.22,dist);
 float light=exp(-10.*r*r);
 float ray=exp(-abs(p.y+.05*p.x)*105.)*exp(-abs(p.x)*3.);
 float fan=pow(max(0.,cos(9.*a+1.5*sin(a*5.+t))),12.)*exp(-3.*r);
 float shock=exp(-abs(r-.48-.3*noise-.055*sin(t*3.))*61.)*pow(.5+.5*cos(4.*a+t),3.);
 vec3 rgb=vec3(.95,1.,1.)*(heart+light*.24+ray*.87+shock*.45)
   +tint*(light*1.19+.35*exp(-3.*r*r)+1.3*fan+shock);
 gl_FragColor=vec4(rgb*gain*(1.-smoothstep(.8,1.,r)),1.);
}`;

// Every channel has its own lifetime. The old path decays at the root as
// the next one ionizes, without flashing the entire effect on a shared beat.
export function discharge(scene:Scene,parent:TransformNode) {
  function shader(mesh:Mesh, fragmentSource:string){
    const m=new ShaderMaterial(mesh.name,scene,{vertexSource:vertex,fragmentSource},{
      attributes:['position','uv'],uniforms:['worldViewProjection','gain','tint','clock'],needAlphaBlending:true
    });
    m.alphaMode=Constants.ALPHA_ONEONE;
    m.disableDepthWrite=true;m.backFaceCulling=false;
    mesh.material=m;mesh.parent=parent;mesh.alphaIndex=2;mesh.isPickable=false;
    return m;
  }
  const core=MeshBuilder.CreatePlane('Ion glow',{size:2.28},scene);
  core.billboardMode=Mesh.BILLBOARDMODE_ALL;
  const glow=shader(core,center);
  const mesh=new Mesh('Forked channels',scene);
  mesh.alwaysSelectAsActiveMesh=true;
  const mat=shader(mesh,edge);
  // Two generations per bolt, one trunk and up to four attached forks.
  const steps=16, paths=16*2*5, count=paths*(steps+1)*2;
  const pos=new Float32Array(count*3),uv=new Float32Array(count*2);
  const indices:number[]=[];
  for(let i=0;i<paths;i++){
    for(let j=0;j<steps;j++){
      const b=(i*(steps+1)+j)*2;
      indices.push(b,b+1,b+2,b+1,b+3,b+2);
    }
  }
  const data=new VertexData();
  data.indices=indices;data.positions=pos;data.uvs=uv;data.applyToMesh(mesh,true);
  const points=()=>Array.from({length:steps+1},()=>new Vector3());
  const trunk=points(),fork=points();
  const rand=(k:number)=>{const v=Math.sin(k*78.213+1.3)*32657.771;return v-Math.floor(v)};
  const axis=new Vector3(),side=new Vector3(),delta=new Vector3();
  let cursor=0;
  function draw(path:Vector3[],width:number,intensity:number){
    for(let j=0;j<=steps;j++){
      const u=j/steps,p=path[j];
      path[Math.min(j+1,steps)].subtractToRef(path[Math.max(0,j-1)],delta);
      Vector3.CrossToRef(axis,delta,side);
      side.normalize().scaleInPlace(1.75*width*(1.-.87*u)*(.88+.24*rand(j)));
      for(let sign=-1;sign<=1;sign+=2){
        pos[3*cursor]=p.x+side.x*sign;pos[3*cursor+1]=p.y+side.y*sign;pos[3*cursor+2]=p.z+side.z*sign;
        uv[2*cursor]=sign;uv[2*cursor+1]=intensity*(1-u*u)*(.34+.66*Math.min(1,u*4));
        cursor++;
      }
    }
  }
  // Fractal midpoint displacement keeps long, angular strokes with smaller
  // kinks. Each fork begins on an actual joint of its parent path.
  function bend(path:Vector3[],seed:number,length:number){
    for(let span=steps;span>=2;span/=2){
      const amp=length*.41*span/steps;
      for(let j=span/2;j<steps;j+=span){
        const k=seed+j*7;
        const p=path[j];
        Vector3.LerpToRef(path[j-span/2],path[j+span/2],.5,p);
        p.x+=(rand(k)-.5)*amp;p.y+=(rand(k+1)-.5)*amp;p.z+=(rand(k+2)-.5)*amp;
      }
    }
  }
  return {
    sample(t:number,color:string,strength:number,settings:Electric){
      const tint=Color3.FromHexString(color);
      glow.setColor3('tint',tint).setFloat('clock',t).setFloat('gain',strength*(.9+.06*Math.sin(t*31)+.04*Math.sin(t*47)));
      mat.setColor3('tint',tint).setFloat('gain',strength);
      const forward=scene.activeCamera?.getForwardRay().direction??Vector3.Forward();
      Vector3.TransformNormalToRef(forward,parent.computeWorldMatrix(true).clone().invert(),axis);
      axis.normalize();
      cursor=0;
      for(let i=0;i<settings.bolts;i++){
        const cycles=36+Math.floor(rand(i)*34);
        const f=t*cycles/10+rand(70+i);
        for(let generation=0;generation<2;generation++){
          const age=f-Math.floor(f)+generation;
          if(age>1.34)continue;
          const seed=1000*i+((Math.floor(f)-generation+cycles)%cycles)*13;
          const angle=i*2.39996+(.5-rand(seed))*.88;
          const z=rand(seed+4)*1.6-.8;
          const radius=Math.sqrt(1-z*z);
          const length=(1.25+rand(seed+2)*1.23)*settings.reach;
          const gain=Math.min(1,age*8)*Math.pow(1-age/1.34,1.2)*(1.12+.88*rand(seed+5));
          const width=settings.thickness*(.082+.095*rand(seed+3));
          trunk[0].setAll(0);
          trunk[steps].set(Math.cos(angle)*radius,Math.sin(angle)*radius,z).scaleInPlace(length);
          bend(trunk,seed+113,length);
          draw(trunk,width,gain);
          for(let j=0;j<settings.forks;j++){
            const k=seed+203+j*132;
            const start=2+Math.floor(rand(k)*10);
            const len=length*(.19+.34*rand(k+1));
            fork[0].copyFrom(trunk[start]);
            const a=angle+(j%2?1:-1)*(.43+rand(k+2)*1.13);
            fork[steps].set(Math.cos(a),Math.sin(a),rand(k+3)*2-1).scaleInPlace(len).addInPlace(fork[0]);
            bend(fork,k+5,len);
            draw(fork,width*.56,gain*.97);
          }
        }
      }
      pos.fill(0,cursor*3);
      mesh.updateVerticesData('position',pos);mesh.updateVerticesData('uv',uv);
    },
    dispose(){core.dispose();mesh.dispose();glow.dispose();mat.dispose()}
  };
}
