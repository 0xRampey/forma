import * as T from 'three'
import {stellarActivity} from './warped-field.ts'

type Body = {center:T.Vector3; radius:number; options:{
  binding?:number; mu?:number; spin?:number; speed?:number; turbulence?:number
}}
type StreamOptions = {count?:number; color?:T.ColorRepresentation; spin?:number; strength?:number}

// Compare the well's pull at the facing surface with its pull at the core.
// Units are scene lengths and seconds. Binding and compliance are artistic
// approximations for a star in a stationary binary frame.
export function tide(distance:number,radius:number,mu:number,binding:number){
  if(distance<=radius)return 0
  const differential=mu*(1/(distance-radius)**2-1/distance**2)
  return T.MathUtils.smoothstep(differential/binding,.55,2.65)
}

export function tidalBulge(distance:number,radius:number,wellRadius:number,force:number){
  return Math.max(0,Math.min(.435*radius*force,(distance-radius-wellRadius)*.67))
}

// A steady flow sampled at equal flight times. The local origin is the well.
// Near the disk, drag exchanges momentum with gas on a decaying circular orbit.
export function trajectory(distance:number,radius:number,horizon:number,mu:number,bulge:number,spin:number,
  ny:number,nz:number,steps:number,emit:(x:number,y:number,z:number,age:number,r:number)=>void){
  const nx=Math.sqrt(1-ny*ny-nz*nz)
  let x=.975*radius*nx+bulge*nx**6-distance,y=radius*ny,z=radius*nz
  const speed=Math.sqrt(mu/-x)
  let vx=speed*.52,vy=-speed*ny*.65,vz=speed*(spin+nz*.22)
  const dt=2.8*(-x/speed)/steps
  for(let i=0;i<=steps;i++){
    const r=Math.hypot(x,y,z)
    emit(x,y,z,i*dt,r)
    if(r<=horizon*.94)break
    const g=mu/(r*r*r),omega=Math.sqrt(g)
    const blend=1-T.MathUtils.smoothstep(r/horizon,1.38,3.1)
    const drag=blend*omega*1.85
    const inward=.146*omega
    // Symplectic Euler avoids the energy gain of forward Euler at periapsis.
    vx+=dt*(-g*x+drag*(omega*z-inward*x-vx))
    vy+=dt*(-g*y-drag*vy)
    vz+=dt*(-g*z+drag*(-omega*x-inward*z-vz))
    x+=dt*vx;y+=dt*vy;z+=dt*vz
  }
}

const steps=176
export function transfer(o:StreamOptions,star:Body,well:Body){
  const count=o.count??112, vertices=count*(steps+1)*2
  const geometry=new T.BufferGeometry()
  function buffer(name:string,size:number){
    const a=new T.BufferAttribute(new Float32Array(vertices*size),size)
    geometry.setAttribute(name,a)
    return a
  }
  const falloff=buffer('falloff',1)
  const pos=buffer('position',3),direction=buffer('direction',3),data=buffer('flow',4),source=buffer('source',3)
  const indices=new T.BufferAttribute(new (vertices>65535?Uint32Array:Uint16Array)(count*steps*6),1)
  geometry.setIndex(indices)
  const uniforms={clock:{value:0},power:{value:1},size:{value:star.radius},spin:{value:0},
    speed:{value:1},warp:{value:1},tint:{value:new T.Color(o.color??'#ff600d')},
    localToScene:{value:new T.Matrix3()}}
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:stellarActivity+`
      attribute vec3 direction,source;
      attribute float falloff;
      attribute vec4 flow;
      uniform float clock,spin,speed,warp,size;
      uniform mat3 localToScene;
      varying float side,heat,phase,density,seed;
      void main(){
        float age=flow.x;
        seed=flow.y;
        side=flow.z;
        heat=flow.w;
        float birth=clock-age;
        vec3 n=localToScene*source;
        float angle=spin*birth;
        n.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*n.xz;
        float activeHeat=stellarHeat(warpedField(n,birth*speed,warp));
        phase=birth*7.+seed*16.;
        density=(.65+activeHeat*5.)*falloff*(.68+1.28*pow(.5+.5*cos(birth*5.+sin(birth*3.2)),3.));
        vec3 v=(modelViewMatrix*vec4(position,1.)).xyz;
        vec3 d=mat3(modelViewMatrix)*direction;
        vec3 normal=normalize(cross(v,d));
        float width=seed<.16?.2:.009+.038*seed*seed;
        float flutter=sin(phase)*.022+cos(phase*.4+seed*22.)*.037;
        v+=normal*size*(width*side+flutter*smoothstep(0.,.35,age));
        gl_Position=projectionMatrix*vec4(v,1.);
      }`,
    fragmentShader:`
      uniform vec3 tint;
      uniform float power;
      varying float side,heat,phase,density,seed;
      void main(){
        float gas=.18+.82*pow(.5+.5*sin(phase+.85*sin(phase*2.2)),2.);
        float core=pow(max(0.,1.-abs(side)),2.);
        float intensity=core*gas*density*(seed<.16?.072:.5);
        vec3 hot=mix(tint,vec3(1.,.54,.18),heat);
        gl_FragColor=vec4(hot*intensity*power*(1.-.89*heat*heat),1.);
      }`
  })
  material.forceSinglePass=true
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  const xAxis=new T.Vector3(),yAxis=new T.Vector3(),zAxis=new T.Vector3(),basis=new T.Matrix4()
  const up=new T.Vector3(0,1,0),alt=new T.Vector3(0,0,1)
  let lastDistance=0,lastMu=0,lastSpin=0,lastBulge=0
  function rebuild(distance:number,mu:number,spin:number,bulge:number){
    let used=0
    for(let i=0;i<count;i++){
      const seed=((i+1)*.61803398875)%1,angle=i*2.39996
      const spread=.44*Math.pow((i+.5)/count,1.32)
      const ny=spread*Math.cos(angle),nz=spread*Math.sin(angle)
      const nx=Math.sqrt(1-ny*ny-nz*nz)
      let k=i*(steps+1)*2
      let step=0
      trajectory(distance,star.radius,well.radius,mu,bulge,spin,ny,nz,steps,(x,y,z,age,r)=>{
        const heat=1-T.MathUtils.smoothstep(r/well.radius,1,3)
        for(let j=0;j<2;j++){
          pos.setXYZ(k+j,x,y,z)
          falloff.setX(k+j,1-T.MathUtils.smoothstep(step/steps,.58,.98))
          data.setXYZW(k+j,age,seed,2*j-1,heat)
          source.setXYZ(k+j,nx,ny,nz)
        }
        if(age>0){
          const dx=x-pos.getX(k-2),dy=y-pos.getY(k-2),dz=z-pos.getZ(k-2)
          for(let j=-2;j<2;j++)direction.setXYZ(k+j,dx,dy,dz)
          indices.array.set([k-2,k-1,k,k,k-1,k+1],used)
          used+=6
        }
        step++
        k+=2
      })
    }
    geometry.setDrawRange(0,used)
    for(const a of [pos,direction,data,source,falloff,indices])a.needsUpdate=true
  }
  return {mesh,update(time:number,fade:number){
    const distance=xAxis.subVectors(well.center,star.center).length()
    const mu=well.options.mu??12,spin=o.spin??.7
    const force=tide(distance,star.radius,mu,star.options.binding??.55)
    const bulge=tidalBulge(distance,star.radius,well.radius,force)
    mesh.visible=bulge>0&&fade>0&&mu>0&&Number.isFinite(mu)
    if(!mesh.visible)return
    if(Math.abs(distance-lastDistance)>1e-5||mu!==lastMu||spin!==lastSpin||Math.abs(bulge-lastBulge)>1e-5){
      rebuild(distance,mu,spin,bulge)
      lastDistance=distance;lastMu=mu;lastSpin=spin;lastBulge=bulge
    }
    xAxis.normalize()
    zAxis.crossVectors(xAxis,Math.abs(xAxis.y)>.999?alt:up).normalize()
    yAxis.crossVectors(zAxis,xAxis)
    basis.makeBasis(xAxis,yAxis,zAxis)
    mesh.position.copy(well.center)
    mesh.quaternion.setFromRotationMatrix(basis)
    uniforms.localToScene.value.setFromMatrix4(basis)
    uniforms.clock.value=time
    uniforms.power.value=fade*force*(o.strength??1)*112/count
    uniforms.spin.value=star.options.spin??.025
    uniforms.speed.value=star.options.speed??1
    uniforms.warp.value=star.options.turbulence??1
  }}
}
