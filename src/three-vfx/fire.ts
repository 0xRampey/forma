import * as T from 'three'
import {FireMesh} from '@wolffo/three-fire/vanilla'
import {animeFire} from '../vfx-anime-fire.ts'

export function checkFire(o:Record<string,any>){
  if(!['volume','anime'].includes(o.style??'volume'))throw RangeError('Invalid fire style')
  for(const key of ['height','radius','speed','wind','strength','seed']){
    const x=o[key]
    if(x===undefined)continue
    if(!Number.isFinite(x)||(['radius','height'].includes(key)&&x<=0)||
       (['speed','strength'].includes(key)&&x<0)||(key==='wind'&&Math.abs(x)>1))
      throw RangeError('Invalid fire '+key)
  }
  if(o.style==='anime'&&o.wind)throw RangeError('Wind requires volumetric fire')
}

// Upstream samples a radial profile at a noise-displaced height. Generate it
// in memory so the effect can be installed without a texture hosting step.
function profile(){
  const n=128,data=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const r=x/(n-1),h=y/(n-1)
    const d=Math.max(0,1-h-Math.pow(r,1.45)*1.32)
    const k=(x+n*y)*4
    data[k]=Math.round(255*Math.min(1,d*6))
    data[k+1]=Math.round(255*d)
    data[k+2]=Math.round(255*d*d)
    data[k+3]=255
  }
  const texture=new T.DataTexture(data,n,n)
  texture.needsUpdate=true
  return texture
}

// Keep the upstream sampler and noise. March in object space so the flame
// stays consistent under nonuniform scale, moving parents and orbit cameras.
const march=`
uniform float wind,opacity;
void main(){
  vec3 origin=localize(vWorldPos);
  vec3 dir=normalize(origin-localize(cameraPosition));
  if(isOrthographic)dir=normalize(mat3(invModelMatrix)*(-vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])));
  vec3 exitT=(.5*sign(dir)-origin)/(dir+vec3(1.e-7));
  if(abs(dir.x)<1.e-6)exitT.x=2.;
  if(abs(dir.y)<1.e-6)exitT.y=2.;
  if(abs(dir.z)<1.e-6)exitT.z=2.;
  float stride=max(0.,min(exitT.x,min(exitT.y,exitT.z)))/float(ITERATIONS);
  vec3 light=vec3(0.);
  for(int i=0;i<ITERATIONS;i++){
    vec3 p=origin+dir*(float(i)+.5)*stride;
    p.y+=.5;
    p.xz*=2.;
    float h=p.y;
    vec3 flow=vec3(p.x*2.,(p.y-(time+seed)*.57)*3.,p.z*2.);
    float curl=snoise(flow);
    p.xz+=vec2(curl,snoise(flow+18.2))*(.07+.18*h);
    p.y+=.09*curl;
    p.x-=h*(wind*.72+.19*sin(8.*h-time*3.));
    p.z-=.13*h*cos(11.*h-time*4.);
    vec3 s=samplerFire(p,noiseScale).rgb;
    float base=smoothstep(.0,.075,h+.038-.1*dot(p.xz,p.xz));
    float ridge=smoothstep(.08,.32,s.g)*(1.-smoothstep(.32,.58,s.g));
    light+=s*stride*base*(.32+ridge*2.4);
  }
  float glow=light.r;
  vec3 rgb=color*(glow*2.25+light.g*4.)+vec3(1.,.59,.09)*light.b*8.;
  rgb+=vec3(1.,.98,.76)*smoothstep(.085,.27,light.b);
  gl_FragColor=vec4(rgb,opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function fireLayer({style='volume',height=3,radius=.96,wind=0,speed=1,strength=1,seed=0,color='#ff4106'}){
  if(style==='anime'){
    const uniforms={tint:{value:new T.Color(color).convertLinearToSRGB()},clock:{value:0},powerV:{value:0}}
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
      vertexShader:`varying vec2 st;
      void main(){
        st=uv*2.-1.;
        vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
        center.xy+=position.xy*vec2(length(modelViewMatrix[0].xyz),length(modelViewMatrix[1].xyz));
        gl_Position=projectionMatrix*center;
      }`,fragmentShader:animeFire})
    const mesh=new T.Mesh(new T.PlaneGeometry(3*radius,height*1.24),material)
    return {mesh,update(center:import('three').Vector3,t:number,fade:number){
      mesh.position.copy(center)
      mesh.position.y+=height*.48
      uniforms.clock.value=t*speed+seed
      mesh.visible=fade*strength>0
      uniforms.powerV.value=fade*strength
    }}
  }
  const fireTex=profile()
  const mesh=new FireMesh({fireTex,color,iterations:32,noiseScale:[3.1,2.4,3.1,.57],
    magnitude:.75,gain:.46,lacunarity:2.08})
  mesh.scale.set(radius*2,height,radius*2)
  const mat=mesh.material
  mat.depthTest=true
  mat.blending=T.AdditiveBlending
  mat.uniforms.seed.value=seed
  mat.uniforms.wind={value:wind}
  mat.uniforms.opacity={value:1}
  const index=mat.fragmentShader.lastIndexOf('void main()')
  if(index<0)throw Error('Incompatible three-fire shader')
  mat.fragmentShader=mat.fragmentShader.slice(0,index)+march
  mat.addEventListener('dispose',()=>fireTex.dispose())
  mesh.onBeforeRender=()=>mat.uniforms.invModelMatrix.value.copy(mesh.matrixWorld).invert()
  return {mesh,update(center:import('three').Vector3,t:number,fade:number){
    mesh.position.copy(center)
    mesh.position.y+=height*.5
    mat.uniforms.time.value=t*speed
    mat.uniforms.opacity.value=fade*strength
  }}
}
