import {tide,tidalBulge} from './transfer.ts'
import {stellarActivity} from './warped-field.ts'
import * as T from 'three'
import {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'

const sphereVertex=`
uniform vec3 pull,axis;
uniform float strain,clock,erosion;
varying vec3 local,eye;
void main(){
  local=position;
  eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
  float facing=max(0.,dot(position,pull)/max(.00001,length(pull)));
  vec3 p=position+pull*pow(facing,6.);
  if(strain>0.){
    float u=dot(axis,position);
    // Stretch the near pole and bend its tip along the orbital tangent.
    float elongation=1.+strain*(.17+.15*u+1.28*pow(max(0.,u),6.)+erosion*(.8+.25*u));
    vec3 radial=position-u*axis;
    float eddies=sin(13.*u-clock*4.+position.y*4.)*.055+sin(23.*position.y+clock*5.+u*5.)*.026;
    p=radial*(1.+strain*eddies*.47)/sqrt(1.+strain*(.4+.18*u)+erosion*1.94)+axis*(u*elongation);
    p+=cross(axis,vec3(0.,1.,0.))*pow(max(0.,u),5.)*strain*.44;
  }
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const photosphere=stellarActivity+`
varying vec3 local,eye;
uniform vec3 tint;
uniform float clock,turbulence,strain,erosion;
uniform vec3 axis;
void main(){
  vec3 n=normalize(local);
  float mu=max(0.,dot(n,normalize(eye-local)));
  float side=dot(n,axis);
  float flow=smoothstep(0.,.56,strain);
  float front=smoothstep(.03,.93,side);
  vec3 surfacePoint=n-axis*front*flow*(.57+.045*sin(clock*2.+n.y*4.));
  vec3 field=warpedField(surfacePoint,clock,turbulence+strain*.2);
  float b=field.y,c=field.z;
  float fragments=1.;
  if(erosion>0.){
    float lace=.57*field.x+.33*b+.23*c;
    float threshold=abs(side)*.5+.6*lace;
    fragments=1.-smoothstep(.41-.91*erosion,1.06-.78*erosion,threshold)*smoothstep(0.,.14,erosion);
    fragments*=1.-smoothstep(.82,1.,erosion);
  }
  float filaments=exp(-abs(c+.25*b)*10.);
  float grain=snoise(n*116.+b*3.);
  float heat=stellarHeat(field);
  float rim=pow(1.-mu,3.)*(1.-smoothstep(.15,.7,side)*smoothstep(.0,.34,strain));
  float light=(.09+heat*(1.+filaments*2.4)+grain*.044)*(1.+rim*5.);
  vec3 col=tint*light+vec3(1.,.48,.065)*pow(light,2.)*.36;
  col+=vec3(2.,.54,.025)*rim*(1.3+c);
  if(strain>0.){
    float ragged=side+.16*b+.085*c+.08*field.x;
    float melt=flow*smoothstep(.04,.88,ragged);
    float activeZone=pow(max(.0,.86+.7*b+.32*c),3.);
    vec3 amber=tint*vec3(1.23,2.75,1.3);
    vec3 centre=amber*(.17+heat*1.69+abs(c)*.26+filaments*.17+grain*.024);
    centre+=vec3(1.,.55,.12)*pow(heat*1.7,2.)+vec3(1.,.29,.05)*(.6+b)*rim;
    col=mix(col,centre,.49*flow+.51*melt);
    col+=melt*vec3(1.,.47,.19)*(.27+activeZone*1.04);
    fragments*=1.-smoothstep(.34,1.02,ragged)*smoothstep(.01,.28,strain);
    // Feather the leading edge into the plume without erasing the far limb.
    fragments*=1.-smoothstep(-.09,.53,side)*flow*smoothstep(.58,.94,1.-mu);
    fragments*=1.-smoothstep(.0,.64,erosion)*smoothstep(.21,.89,1.-mu);
    col+=vec3(1.,.51,.13)*erosion*(.26+2.2*heat);
  }
  gl_FragColor=vec4(col,fragments);
}`
const atmosphere=noiseGLSL+`
varying vec3 local,eye;
uniform vec3 tint;
uniform float clock,erosion,strain;
void main(){
  vec3 ray=normalize(local-eye);
  vec3 p=eye-ray*dot(eye,ray);
  float h=max(0.,length(p)*1.8-1.);
  vec3 n=normalize(p);
  float plume=fbm3(n*11.+vec3(0.,clock*.2,0.));
  float streamer=snoise(n*73.+plume*2.-clock*.1);
  float fog=exp(-h*(8.-3.*plume))*(.35+.22*plume+.09*streamer);
  float edge=exp(-h*52.)*(1.5+plume+streamer*.36);
  float dissolve=smoothstep(.0,.23,strain);
  vec3 glow=tint*fog+vec3(1.,.28,.025)*edge;
  glow=mix(glow,tint*exp(-h*5.)*(.32+.27*plume),dissolve);
  gl_FragColor=vec4(glow*(1.-erosion)*(1.-smoothstep(.48,.78,h)),1.);
}`

// Project a strip onto the view-facing perpendicular of each 3D arch.
// The two ends stay under the surface while the bundle fans out at its apex.
const loopVertex=`
uniform float clock,span,height,spread,width,longitude,latitude,twist;
varying vec3 coord;
float hash(float x){return fract(sin(x*31.719)*43758.545);}
vec3 arc(float s,float id){
  float a=hash(id),b=hash(id+13.),c=hash(id+37.);
  float u=s*3.141593, arch=sin(u);
  float pulse=.79+.21*sin(clock*.88+longitude*4.+a*.8);
  float phi=longitude+spread*.34*(b-.5);
  float theta=latitude+spread*.3*(c-.5);
  vec3 north=vec3(cos(phi)*cos(theta),sin(theta),sin(phi)*cos(theta));
  vec3 east=vec3(-sin(phi),0.,cos(phi));
  vec3 up=cross(east,north);
  vec3 tangent=cos(twist)*east+sin(twist)*up;
  vec3 axis=cross(tangent,north);
  float phase=clock*1.35-u*2.+b*2.;
  float bend=spread*(.6*sin(phase)+.8*(c-.5)+.055*sin(phase*3.+a));
  float angle=span*(.65+.6*a)*cos(u)+arch*bend*.36;
  vec3 dir=normalize(north+tangent*angle+axis*(bend*arch+spread*(c-.5)*.41));
  float rise=height*(.35+.78*a)*pulse*(1.+.018*sin(phase*2.+a*2.));
  return dir*(.979+arch*rise);
}
void main(){
  float id=float(gl_InstanceID)+1.;
  float s=uv.x;
  vec3 p=(modelViewMatrix*vec4(arc(s,id),1.)).xyz;
  vec3 d=mat3(modelViewMatrix)*(arc(s+.002,id)-arc(s-.002,id));
  vec3 across=normalize(cross(p,d));
  p+=across*(uv.y-.5)*width*(.45+hash(id+22.));
  coord=vec3(s,uv.y,hash(id+5.));
  gl_Position=projectionMatrix*vec4(p,1.);
}`
const loopFragment=`
varying vec3 coord;
uniform vec3 tint;
uniform float clock,opacity;
void main(){
  float x=coord.x;
  float v=abs(coord.y*2.-1.);
  float flow=sin(24.*x-clock*(2.+coord.z*3.)+coord.z*17.);
  float power=pow(1.-v,2.)*(.28+.72*pow(.5+.5*flow,3.));
  float base=pow(abs(x*2.-1.),5.);
  gl_FragColor=vec4(tint+vec3(.5,.43,.12)*base,power*opacity*(1.+base*2.));
}`

export function solarLayer(type:string,o:NonNullable<Parameters<typeof import('forma').fx.plasma>[0]>,radius:number,well?:{center:T.Vector3;radius:number;options:{mu?:number}},flow?:import('./tides').TidalFlow){
  const loops=type==='plasma',group=new T.Group()
  const pull=new T.Vector3(),up=new T.Vector3(0,1,0)
  const uniforms:Record<string,T.IUniform>={erosion:{value:0},axis:{value:new T.Vector3()},strain:{value:0},pull:{value:pull},clock:{value:0},tint:{value:new T.Color(o.color??'#ff520b')}}
  const defaults={turbulence:1,span:.29,height:.55,spread:.18,width:.035,longitude:0,latitude:0,twist:1.4,opacity:.49}
  for(const [key,value] of Object.entries(defaults))uniforms[key]={value:o[key as keyof typeof defaults]??value}
  function add(geometry:import('three').BufferGeometry,vertexShader:string,fragmentShader:string,options={}){
    const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,...options})
    const mesh=loops?new T.InstancedMesh(geometry,material,o.count??72):new T.Mesh(geometry,material)
    mesh.frustumCulled=false
    if(flow)mesh.renderOrder=fragmentShader===atmosphere?-2:-1
    group.add(mesh)
    return mesh
  }
  const glow={transparent:true,depthWrite:false,blending:T.AdditiveBlending}
  if(loops){
    const strip=add(new T.PlaneGeometry(1,1,100,1),loopVertex,loopFragment,{...glow,side:T.DoubleSide})
    strip.material.forceSinglePass=true
  }else{
    add(new T.SphereGeometry(1,128,80),sphereVertex,photosphere,flow?{transparent:true,depthWrite:false}:{})
    add(new T.SphereGeometry(1,96,64),sphereVertex,atmosphere,{...glow,side:T.BackSide}).scale.setScalar(1.8)
  }
  return {group,uniforms,base:0,update(center:import('three').Vector3,t:number,fade:number){
    group.position.copy(center)
    group.scale.setScalar(Math.max(.001,radius*fade))
    if(o.stretch){
      const k=Math.max(.01,o.stretch(t))
      group.scale.x*=k
      group.scale.y/=Math.sqrt(k)
      group.scale.z/=Math.sqrt(k)
    }
    group.rotation.y=t*(o.spin??.025)
    if(flow){
      group.visible=flow.mass>0
      group.scale.multiplyScalar(Math.pow(flow.mass,.46))
      uniforms.erosion.value=1-T.MathUtils.smoothstep(flow.mass,0,.4)
      uniforms.axis.value.copy(flow.axis).applyAxisAngle(up,-group.rotation.y)
      uniforms.strain.value=flow.strain
    }
    if(well){
      const d=pull.subVectors(well.center,center).length()
      const force=tide(d,radius,well.options.mu??12,o.binding??.55)
      pull.normalize().applyAxisAngle(up,-group.rotation.y).multiplyScalar(tidalBulge(d,radius,well.radius,force)/radius)
    }
    uniforms.turbulence.value=o.turbulence??defaults.turbulence
    uniforms.spread.value=o.spread??defaults.spread
    uniforms.height.value=o.height??defaults.height
    if(loops){
      // Live coordinates keep an interactive arch rooted at the picked surface point.
      uniforms.longitude.value=o.longitude??defaults.longitude
      uniforms.latitude.value=o.latitude??defaults.latitude
      uniforms.opacity.value=o.opacity??defaults.opacity
    }
    if(loops&&o.magnet){
      const {x,y}=o.magnet
      const amplitude=Math.min(1,Math.hypot(x,y))
      group.rotation.z=Math.atan2(y,x)
      uniforms.height.value=(o.height??defaults.height)*(.35+amplitude*1.8)
    }
    uniforms.clock.value=t*(o.speed??1)
  }}
}
