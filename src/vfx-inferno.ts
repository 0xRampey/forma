import { Color3, Mesh, Scene, ShaderMaterial, TransformNode, VertexData } from '@babylonjs/core';

// Closed tapered tubes on diverging paths. Every strand lives in object space,
// so camera rotation changes the silhouette and reveals the far-side flames.
export function inferno(scene:Scene,parent:TransformNode,thorn=false){
  const mesh=new Mesh('Flame surge',scene);
  mesh.parent=parent;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;
  const pos:number[]=[],indices:number[]=[],uv:number[]=[];
  const slices=36,sides=12;
  for(let i=0;i<(thorn?39:18);i++){
    for(let j=0;j<=slices;j++){
      const v=pos.length/3;
      for(let k=0;k<sides;k++){
        const a=k*Math.PI*2/sides;
        pos.push(Math.cos(a),j/slices,Math.sin(a));
        uv.push(i,k/sides);
        if(j){
          const x=v+k,y=v+(k+1)%sides;
          indices.push(x-sides,y-sides,x,y-sides,y,x);
        }
      }
    }
  }
  const data=new VertexData();data.positions=pos;data.indices=indices;data.uvs=uv;data.applyToMesh(mesh);
  const mat=new ShaderMaterial('surge',scene,{
    vertexSource:`
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
uniform mat4 worldView;
uniform float clock;
varying vec3 viewPos;
varying vec3 local;
varying vec3 energy;
float rnd(float k){return fract(sin(2.45*k+41.6)*875.23);}
void main(){
 float k=uv.x;
#ifdef THORN
 float t=mod(clock,2.5);
#else
 float t=clock*.62831853;
#endif
 float u=position.y;
 float seed=rnd(k);
#ifdef THORN
 float age=t-.14*seed;
 float burst=smoothstep(.40,.84,age);
 float life=1.-smoothstep(1.52,2.28,age);
 float fade=smoothstep(.0,.34,age)*life;
 float flash=exp(-36.*(age-.76)*(age-.76));
 float a=k*2.39996+1.48*u*u+.32*sin(k*4.+u*3.+t*3.);
#else
 float fade=1.;
 float beat=sin(t*9.+k*1.7);
 float burst=.86+.14*sin(t*5.+k*.51);
 float flash=.14+.16*beat+.1*sin(t*7.);
 float a=k*2.39996+2.68*u-.94*t+.28*sin(k*4.+u*3.+t*4.);
#endif
 vec3 dir=vec3(cos(a),0.,sin(a));
 vec3 across=vec3(-dir.z,0.,dir.x);
#ifdef THORN
 float roll=6.*u-t*7.+3.4*k;
 float width=.16+.16*rnd(k+1.);
 float height=.5+1.54*rnd(k+3.);
 float reach=.28+1.35*seed;
 float spread=burst*(1.+.38*smoothstep(1.,2.2,t));
 float v=clamp(u+.35*(1.-life),0.,1.);
 float curve=sin(roll)*.15+sin(roll*1.88)*.05;
#else
 float roll=6.*u-t*8.+3.4*k;
 float width=.27+.18*rnd(k+1.);
 float height=(1.04+1.18*rnd(k+3.))*(1.+.13*beat);
 float reach=.45+1.02*seed;
 float spread=burst;
 float v=u;

 float curve=sin(roll)*.15+sin(12.*u-t*13.+2.*k)*.05;
#endif
 float rise=(.19+.81*burst)*v*height;
 vec3 c=dir*reach*(.11+.89*spread)*(.14+.92*v);
 c+=across*curve*(.18+v)*burst;
 c.y=-.78+rise+.3*seed+.15*burst*sin(k+u*5.-t*6.);
 c.x+=burst*(.52*v*v-.23+.15*sin(4.*t+3.*v));
 // A bright central column surrounded by shorter, wider curls.
 if(k<5.){
   c*=vec3(.34,1.,.34);
   c.y+=.48*v;
   width+=.18;
 }
#ifdef THORN
 if(k>=26.){
   c+=dir*.43*spread*v;
   c.y+=.25*burst*v;
   width=.046+.066*seed;
 }
#endif
 float w=width*pow(max(0.,sin(u*3.14159)),.58)*(1.28-u);
#ifdef THORN
 w*=(.87+.25*sin(roll*1.44))*(.36+.64*burst)*fade;
#else
 w*=.90+.19*sin(8.*u-11.*t+4.91*k);
 w*=.66+.34*burst;
#endif
#ifdef THORN
 // Bend the tips of the outer petals down around the shock front.
 if(k>=5.){
   c.y+=burst*(.52*sin(v*3.14159)-.58*v*v);
   c+=dir*.29*burst*sin(3.14159*v);
 }
#else
 c.y-=.24;
 c+=dir*.37*sin(3.14159*u);
#endif
 vec3 p=c+w*(dir*position.x+across*position.z*1.24);
 p.y+=w*position.x*.55;
 local=p;
 viewPos=(worldView*vec4(p,1.)).xyz;
 energy=vec3(1.-u*.83-seed*.24,flash,fade);
 gl_Position=worldViewProjection*vec4(p,1.);
}`,
    fragmentSource:`
precision highp float;
uniform vec3 tint;
uniform float powerV;
uniform float clock;
varying vec3 viewPos;
varying vec3 local;
varying vec3 energy;
void main(){
 vec3 norm=normalize(cross(dFdx(viewPos),dFdy(viewPos)));
 float face=abs(dot(norm,normalize(viewPos)));
 float flow=sin(local.y*5.-clock*6.911504+3.8*sin(local.x*6.+local.z*4.+local.y*1.7+clock*2.));
 float h=energy.x+.19*face+.12*flow+.19*energy.y;
 float vein=sin(13.*local.y+5.*local.z+3.*flow-9.*clock);
 h+=.075*vein;
#ifdef THORN
 h-=.12;
#endif
 h-=.17*length(local.xz);
 vec3 col=mix(tint*vec3(.68,.09,.04),tint,smoothstep(.16,.25,h));
 col=mix(col,vec3(1.,.69,.09),smoothstep(.45,.51,h));
 col=mix(col,vec3(1.,.96,.67),smoothstep(.68,.76,h));
 float edge=pow(1.-face,3.);
#ifdef THORN
 col=mix(vec3(.28,.007,.073),col,smoothstep(-.28,.24,h));
 col+=vec3(1.,.23,.08)*(.4*edge+.44*energy.y+.35*pow(max(0.,vein),12.));
#else
 col+=vec3(1.,.42,.06)*(.53*edge+.35*pow(max(0.,vein),9.));
#endif
 gl_FragColor=vec4(col*powerV*energy.z,1.);
}`
  },{defines:thorn?['#define THORN']:[],attributes:['position','uv'],uniforms:['worldViewProjection','worldView','clock','tint','powerV']});
  mat.backFaceCulling=false;
  mesh.material=mat;
  return {sample(t:number,color:string,strength:number){
    mat.setFloat('clock',t).setFloat('powerV',strength).setColor3('tint',Color3.FromHexString(color));
  },dispose(){mesh.dispose();mat.dispose()}};
}

export const frostFront=`
precision highp float;
varying vec2 st;
uniform vec3 tint;
uniform float powerV;
uniform float clock;
void main(){
 float t=mod(clock+.8,5.);
 float radius=.78*smoothstep(.0,1.18,t);
 float r=length(st);
 float a=atan(st.y,st.x+.00001);
 float wobble=.04*sin(8.*a+sin(12.*r))+.025*sin(21.*a+2.*r)+.018*sin(47.*a+9.*r);
 float d=radius-r+wobble*smoothstep(0.,.68,r);
 float fade=(1.-smoothstep(4.17,4.9,t))*smoothstep(0.,.12,t);
 // Fold a sector into six dendrites. Each lateral vein grows from
 // a fixed distance along its spine while a second sheet moves underneath.
 float sector=abs(mod(a+.523599,1.047198)-.523599);
 vec2 p=vec2(cos(sector),sin(sector))*r;
 float branch=abs(fract((p.x-.86*p.y)*8.)-.5);
 float limit=min(.23,(.8-p.x)*.74);
 float leaf=exp(-18.*branch)*(1.-smoothstep(limit-.04,limit,p.y));
 float spine=exp(-116.*p.y);
 float halo=exp(-15.*p.y);
 float hair=pow(.5+.5*sin(47.*a+2.*sin(12.*a)+10.*r),8.);
 float frost=.12+.27*halo+.21*hair+.17*sin(18.*r-3.*t+sector*5.);
 float edge=exp(-abs(d)*59.);
 float sparkle=pow(.5+.5*cos(p.x*65.+p.y*32.-t*5.),12.);
 vec3 color=tint*(frost+.41*exp(-abs(d)*17.))+
   vec3(.65,.94,1.)*(spine+leaf)*(.78+sparkle);
 color*=smoothstep(-.01,.02,d);
 color+=edge*vec3(.63,.97,1.)*(.8+.6*hair);
 gl_FragColor=vec4(color*powerV*fade,1.);
}`;
