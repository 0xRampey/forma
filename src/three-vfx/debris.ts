import * as T from 'three'
import {shape,type TidalFlow} from './tides.ts'
import {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'

export function debris(flow:TidalFlow,options:{color?:T.ColorRepresentation;strength?:number}){
  const {rows,cols}=shape
  const geometry=new T.BufferGeometry()
  function attr(key:string,size:number){
    const a=new T.BufferAttribute(new Float32Array(2*rows*cols*size),size)
    geometry.setAttribute(key,a)
    return a
  }
  const position=attr('position',3),tangent=attr('tangentV',3),flowData=attr('flowData',4)
  const indices=new T.BufferAttribute(new Uint16Array(rows*cols*6),1)
  geometry.setIndex(indices)
  const uniforms={scale:{value:800},shadow:{value:flow.well.radius},clock:{value:0},power:{value:1},tint:{value:new T.Color(options.color??'#ffaa60')}}
  const material=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 tangentV;
      attribute vec4 flowData;
      varying vec4 data;
      varying vec3 local;
      uniform float clock;
      void main(){
        local=position;
        data=flowData;
        float seed=data.y;
        vec3 p=(modelViewMatrix*vec4(position,1.)).xyz;
        vec3 n=normalize(cross(p,mat3(modelViewMatrix)*tangentV)+vec3(.0000001));
        float broad=step(.78,seed);
        float w=mix(.009+seed*.033,.12+seed*.16,broad);
        float flutter=sin(3.5*clock+position.z*3.+position.x*5.+seed*9.)*.01;
        p+=n*(data.x*w+flutter);
        gl_Position=projectionMatrix*vec4(p,1.);
      }`,
    fragmentShader:noiseGLSL+`
      varying vec4 data;
      varying vec3 local;
      uniform float clock,power,shadow;
      uniform vec3 tint;
      void main(){
        float seed=data.y;
        float broad=step(.78,seed);
        float n=snoise(local*3.+vec3(seed*4.-clock*.95,-clock*.46,clock*.1));
        float fine=snoise(local*14.+n*1.3+clock*.33);
        float edge=max(0.,1.-abs(data.x+.22*n))*(1.-smoothstep(.7,1.,abs(data.x)));
        float clouds=snoise(local*vec3(2.,6.,3.)+vec3(-1.53*clock,0.,-.69*clock));
        float fog=pow(edge,2.)*max(0.,.72+.56*n+.33*fine+.39*clouds);
        float hot=smoothstep(0.,1.,data.w*1.2+.2*n);
        float core=exp(-abs(data.x+.17*(n+.3*fine))*12.);
        fog+=core*max(0.,fine+.2)*1.2;
        vec3 c=mix(tint,vec3(1.,.72,.52),hot);
        float glow=power*mix(.17,.061,broad)*(.91+.18*hot);
        float d=length(local)/shadow;
        glow*=smoothstep(.99,1.63,d)*(.64+1.04*smoothstep(1.64,3.2,d));
        gl_FragColor=vec4(c*data.z*fog*glow,1.);
      }`
  })
  material.forceSinglePass=true
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  const group=new T.Group()
  group.add(mesh)
  // Render parcels even as their connecting strips split apart.
  const cloud=new T.BufferGeometry()
  cloud.setAttribute('position',new T.BufferAttribute(flow.position,3))
  cloud.setAttribute('power',new T.BufferAttribute(flow.emission,1))
  cloud.setAttribute('energy',new T.BufferAttribute(flow.energy,1))
  const particles=new T.Points(cloud,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute float power,energy;
      varying float heat,intensity,seed;
      uniform float shadow,scale;
      void main(){
        seed=fract(float(gl_VertexID)*.618034);
        heat=min(1.,energy);
        intensity=power*smoothstep(.96,1.6,length(position)/shadow);
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_PointSize=clamp(scale*(.039+.205*seed*seed)/max(.1,-p.z),1.,72.);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying float heat,intensity,seed;
      uniform float power;
      uniform vec3 tint;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        if(r>=1.)discard;
        float fog=pow(1.-r*r,4.);
        float core=exp(-r*r*60.)*step(.94,seed)*.084;
        vec3 color=mix(tint*vec3(1.,.49,.083),vec3(1.,.68,.21),heat);
        gl_FragColor=vec4(color*intensity*power*(fog*.012+core),1.);
      }`
  }))
  particles.frustumCulled=false
  const size=new T.Vector2()
  particles.onBeforeRender=(renderer,scene,camera)=>{
    uniforms.scale.value=.5*renderer.getDrawingBufferSize(size).y*camera.projectionMatrix.elements[5]
  }
  group.add(particles)
  const {position:p,emission,energy,seed}=flow
  return {mesh:group,update(t:number,fade:number){
    uniforms.clock.value=t
    uniforms.power.value=(options.strength??1)*fade
    group.position.copy(flow.well.center)
    for(const a of Object.values(cloud.attributes))a.needsUpdate=true
    let used=0
    for(let i=0;i<rows;i++){
      for(let j=0;j<cols;j++){
        const q=i*cols+j,a=q*3,k=q*2
        if(!emission[q])continue
        const prev=j>0&&emission[q-1]?a-3:a,next=j<cols-1&&emission[q+1]?a+3:a
        // Taper the strip tips to avoid a straight cut across the first ejecta.
        const light=emission[q]*(flow.tail[i]<0?.1:1)*T.MathUtils.smoothstep(j,0,4)
        for(let side=0;side<2;side++){
          position.setXYZ(k+side,p[a],p[a+1],p[a+2])
          tangent.setXYZ(k+side,p[next]-p[prev],p[next+1]-p[prev+1],p[next+2]-p[prev+2])
          flowData.setXYZW(k+side,2*side-1,seed[i],light,energy[q])
        }
        if(prev!==a&&Math.abs(p[a]-p[prev])+Math.abs(p[a+1]-p[prev+1])+Math.abs(p[a+2]-p[prev+2])<1.){
          const arr=indices.array
          arr[used++]=k-2;arr[used++]=k-1;arr[used++]=k
          arr[used++]=k;arr[used++]=k-1;arr[used++]=k+1
        }
      }
    }
    geometry.setDrawRange(0,used)
    mesh.visible=used>0
    for(const attr of [position,tangent,flowData,indices])attr.needsUpdate=true
  }}
}
