// Each active region is a bundle of curved plasma sheets rooted in a sphere.
// s tracks distance along an arch, v tracks adjacent field lines. The same
// flow coordinates bend the sheet and carry knots of emission along it.
import * as T from 'three'
import {fx,noiseGLSL} from 'forma-vfx/three'
const vertexShader=noiseGLSL+`
uniform float time,phi,lat,height,span,tilt,seed;
varying vec3 lane;
void main(){
  float s=uv.x, v=uv.y*2.-1., layer=float(gl_InstanceID);
  float t=time*.43+seed;
  float k=layer-1.;
  float u=3.14159265*s;
  float arch=max(0.,sin(u));
  float flow=s*4.-time*.62;
  float jitter=snoise(vec3(flow,v*.66+seed,t*.35+k*.16));
  float rise=.5+.5*sin(t*.61);
  float burst=pow(rise,6.);
  float shear=.3*sin(t*.68)+.18*sin(t*.37+seed);
  float twist=2.*u+t*.51+1.4*k;
  float offset=v+.37*k;
  float lift=height*(.84+.27*burst+.15*k);
  float a=span*cos(u)*(1.+.12*v)+arch*(shear*height+.04*jitter+.049*offset*sin(twist));
  float b=.029*k+.023*v+arch*(.11*offset*cos(twist)+.028*jitter);
  float radial=.982+arch*lift*(1.+offset*.21+.095*jitter+.14*cos(u+t*.6));
  vec3 n=vec3(cos(phi)*cos(lat),sin(lat),sin(phi)*cos(lat));
  vec3 east=vec3(-sin(phi),0.,cos(phi));
  vec3 tangent=cos(tilt)*east+sin(tilt)*cross(east,n);
  vec3 p=normalize(n+a*tangent+b*cross(n,tangent))*radial;
  lane=vec3(s,v,layer);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const fragmentShader=noiseGLSL+`
uniform float time,seed,intensity;
varying vec3 lane;
void main(){
  float s=lane.x,v=lane.y,k=lane.z;
  float t=time*.56;
  float travel=mix(s,1.-s,step(1.5,k));
  vec3 uvw=vec3(travel*5.-t,v*1.65,seed+k*4.+t*.23);
  float roll=snoise(uvw*.8);
  float curl=snoise(uvw*vec3(2.,1.6,1.)+roll*.71);
  float y=v+.32*roll+.12*curl;
  float dust=snoise(vec3(uvw.x*4.,y*9.,uvw.z)+curl);
  float knots=smoothstep(-.48,.85,roll+.6*curl+.32*dust);
  float strand=y*29.+3.*curl+1.1*dust;
  float lines=pow(.5+.5*cos(strand),4.)*(1.-smoothstep(.9,3.,fwidth(strand)));
  float veil=exp(-3.*y*y);
  float core=exp(-48.*y*y);
  float roots=pow(abs(2.*s-1.),5.);
  float fade=1.-smoothstep(.63,1.,abs(v));
  float power=fade*(.23+1.9*knots)*(.18*veil+.5*core+.9*lines*veil+.09);
  vec3 warm=mix(vec3(1.,.095,.008),vec3(1.,.68,.19),clamp(.5*power+.74*roots,0.,1.));
  gl_FragColor=vec4(warm,intensity*power*(1.+roots*3.));
}`
// Longitude, latitude, height, angular span, tilt, seed, brightness.
const regions=[
     [.215,.45,.49,.254,1.29,2.3,.78],
     [.23,.396,.29,.178,1.48,2.6,.62],
     [2.87,-.34,.31,.185,1.18,7.3,.7],
     [.32,-.69,.178,.094,1.25,4.6,.68],
     [2.8,.89,.16,.12,1.4,8.5,.64],
     [1.44,.53,.21,.19,1.17,2.,.24]
   ]

export const prominences=fx.define({
 name:'prominences',
 parameters:{flow:1,intensity:1,height:1},
 build({flow,intensity:brightness,height:lift}){
   if(lift<0||brightness<0)throw RangeError('Expected nonnegative height and intensity')
   const group=new T.Group(),time={value:0}
   const mesh=new T.PlaneGeometry(1,1,148,40)
   const geometry=new T.InstancedBufferGeometry()
   geometry.setIndex(mesh.index)
   for(const [name,attr] of Object.entries(mesh.attributes))geometry.setAttribute(name,attr)
   geometry.instanceCount=3
   for(const [phi,lat,height,span,tilt,seed,intensity] of regions){
     const uniforms={time}
     for(const [key,value] of Object.entries({phi,lat,height:height*lift,span,tilt,seed,intensity:intensity*brightness}))uniforms[key]={value}
     const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,
       depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending})
     material.forceSinglePass=true
     const sheet=new T.Mesh(geometry,material)
     sheet.frustumCulled=false
     group.add(sheet)
   }
   return {
     object:group,
     update({time:elapsed,radius,fade}){
       group.scale.setScalar(radius*fade)
       time.value=elapsed*flow
     },
     dispose(){
       geometry.dispose()
       group.children.forEach(o=>o.material.dispose())
     }
   }
 }
})
