import {compileField} from './scalar.ts'
import * as T from 'three'

// Independent tracer particles in a softened Newtonian potential.
// Dissipation near the capture radius bleeds angular momentum from the flow.
export function integrate(p:Float32Array,v:Float32Array,h:number,mu:number,drag:number,capture:number){
  const limit=capture*capture
  for(let i=0;i<p.length;i+=3){
    const x=p[i],y=p[i+1],z=p[i+2],r2=x*x+y*y+z*z
    if(r2<=limit){p[i]=p[i+1]=p[i+2]=0;continue}
    const inv=1/Math.sqrt(r2+.01)
    const k=h*mu*inv*inv*inv
    const damping=1/(1+h*drag*limit/r2)
    v[i]=(v[i]-k*x)*damping
    v[i+1]=(v[i+1]-k*y)*damping
    v[i+2]=(v[i+2]-k*z)*damping
    p[i]+=h*v[i]
    p[i+1]+=h*v[i+1]
    p[i+2]+=h*v[i+2]
  }
}

export function tracers(o:Record<string,any>,field:Record<string,any>){
  const count=o.count??12000
  const p=new Float32Array(count*3),v=new Float32Array(count*3)
  const radius=o.radius??.85,spin=o.spin??.08,shear=o.shear??0
  const [x,y,z]=o.position??[4.5,1,0]
  const [vx,vy,vz]=o.velocity??[0,0,1.25]
  let step=0
  function reset(){
    step=0
    let seed=23
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    for(let i=0;i<count;i++){
      const a=rand()*6.283185,c=rand()*2-1,r=radius*Math.cbrt(rand()),s=r*Math.sqrt(1-c*c)
      const dx=s*Math.cos(a),dz=s*Math.sin(a)
      p.set([x+dx,y+r*c,z+dz],i*3)
      const eddy=shear*Math.sin(7*dx/radius+4*dz/radius)
      v.set([vx-dz*spin,vy+eddy*.43,vz+dx*spin+eddy],i*3)
    }
  }
  reset()
  // Keep physics on fixed steps. Present fractional samples without feeding
  // interpolated positions back into the integrator.
  const shown=new Float32Array(p.length),next=p.slice(),futureV=v.slice()
  let futureStep=-1
  const geo=new T.BufferGeometry()
  const velocity=new T.BufferAttribute(v,3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('velocity',velocity)
  geo.setAttribute('origin',new T.BufferAttribute(p.slice(),3))
  const pos=new T.BufferAttribute(shown,3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',pos)
  const uniforms={exposure:{value:o.exposure??.065},width:{value:o.width??.044},clock:{value:0},tint:{value:new T.Color(o.color??'#ff5b13')},size:{value:field.radius},
    gain:{value:(o.strength??1)*12000/count}}
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 velocity,origin;
      uniform float size,width,exposure,clock;
      varying vec2 axis;
      varying float aspect,light;

      varying float hot,seed;varying vec3 location;
      void main(){
        location=position;float r=length(position);
        hot=1.-smoothstep(size,size*3.6,r);
        seed=fract(sin(float(gl_VertexID)*91.7)*43758.5);
        vec4 view=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*view;
        vec3 motion=mat3(modelViewMatrix)*velocity;
        vec2 screen=motion.xy-view.xy*motion.z/view.z;
        float speed=length(screen);
        axis=speed>.0001?normalize(screen):vec2(1.,0.);
        axis.y=-axis.y;
        float thickness=width*(.65+seed);
        float span=thickness+min(.54,exposure*speed);
        gl_PointSize=clamp(span*620./max(.01,-view.z),2.,46.);
        aspect=min(span/thickness,gl_PointSize*.43);
        // Coherent highlights ride with the original material coordinates.
        float wave=sin(12.*origin.y+7.*sin(origin.z*6.+clock*.39)+clock);
        float strands=pow(.5+.5*cos(19.*origin.x+wave*2.+origin.z*7.),4.);
        light=(.055+strands*3.2)*smoothstep(size,size+.22,r);
        light*=pow(thickness/span,.68);

        if(r<=size)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`
      uniform vec3 tint;uniform float gain;
      varying vec2 axis;
      varying float aspect,light;
      varying float hot,seed;varying vec3 location;
      uniform float clock;
      float shade(vec3 q,float cloud){${compileField(o.field??1)}}
      void main(){
        vec2 p=gl_PointCoord-.5;
        vec2 uv=vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x))*aspect);
        float r=dot(uv,uv);
        vec3 col=mix(tint,vec3(1.,.76,.4),hot*.83);
        gl_FragColor=vec4(col*shade(location,seed),gain*light*(.17+.38*seed*seed)*(1.+hot*.82)*exp(-r*14.));
      }`})
  const mesh=new T.Points(geo,mat)
  mesh.frustumCulled=false
  return {mesh,update(t:number){
    uniforms.clock.value=t
    uniforms.gain.value=(o.strength??1)*12000/count*(o.fadeAt==null?1:1-T.MathUtils.smoothstep(t-o.fadeAt,0,1))
    mesh.position.copy(field.center)
    const target=Math.floor(t*90+1e-7)
    if(target<step){reset();futureStep=-1}
    while(step<target){
      if(futureStep===step+1){p.set(next);v.set(futureV)}
      else integrate(p,v,1/90,field.options.mu??12,o.drag??.6,field.radius)
      step++
    }
    if(futureStep!==step+1){
      next.set(p);futureV.set(v)
      integrate(next,futureV,1/90,field.options.mu??12,o.drag??.6,field.radius)
      futureStep=step+1
    }
    const fraction=Math.max(0,t*90-step)
    for(let i=0;i<p.length;i+=3){
      const captured=next[i]===0&&next[i+1]===0&&next[i+2]===0
      for(let j=i;j<i+3;j++)shown[j]=captured?p[j]:p[j]+fraction*(next[j]-p[j])
    }
    velocity.needsUpdate=true
    pos.needsUpdate=true
  }}
}
