import * as T from 'three'
import {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'

// Non-indexed triangles share a centroid per face. Before the break their smooth
// normals make one continuous surface. Afterwards each face has a rigid trajectory.
export function liquidGlass(o:Record<string,any>,radius:number){
  const geometry=new T.IcosahedronGeometry(1,4)
  const pos=geometry.attributes.position,centers=new Float32Array(pos.count*3)
  for(let i=0;i<pos.count;i+=3){
    const face=new T.Vector3()
    for(let j=0;j<3;j++)face.add(new T.Vector3().fromBufferAttribute(pos,i+j))
    for(let j=0;j<3;j++)face.normalize().toArray(centers,(i+j)*3)
  }
  geometry.setAttribute('faceDir',new T.BufferAttribute(centers,3))
  const uniforms={clock:{value:0},freeze:{value:0},burst:{value:0},tint:{value:new T.Color(o.color??'#57cfff')}}
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
      attribute vec3 faceDir;
      uniform float clock,burst,freeze;
      varying vec3 local,N,V;
      varying float life;
      void main(){
        float seed=fract(sin(dot(faceDir,vec3(12.,38.,71.)))*813.5);
        float t=max(0.,burst-seed*.18);
        float a=t*(1.+seed*4.);
        mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
        float wave=.022*sin(6.*position.y+clock*3.)*cos(5.*position.x-clock*2.);
        local=position;
        life=1.-smoothstep(.48,1.32,t);
        vec3 p=(position-faceDir)*life;
        p.xy=rot*p.xy;
        p+=faceDir*(1.+(.1+.54*seed)*t);
        p.y-=.11*t*t;
        p+=position*wave*(1.-freeze);
        vec3 n=mix(normal,faceDir,freeze*.88);
        n.xy=rot*n.xy;
        N=normalMatrix*n;
        vec4 view=modelViewMatrix*vec4(p,1.);
        V=-view.xyz;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:noiseGLSL+`
      uniform float clock,freeze;
      uniform vec3 tint;
      varying vec3 local,N,V;
      varying float life;
      void main(){
        vec3 n=normalize(N),v=normalize(V);
        float rim=pow(1.-abs(dot(n,v)),2.5);
        float grain=fbm3(local*6.);
        float line=exp(-abs(grain)*42.);
        float f=smoothstep(local.y-.14,local.y+.14,freeze*2.8-1.4+grain*.38);
        vec3 r=reflect(-v,n);
        float strip=.66*exp(-abs(r.y-.65+.22*r.x)*22.)*smoothstep(-.5,.6,r.x);
        float glint=pow(max(0.,dot(r,normalize(vec3(-.6,.55,.7)))),130.);
        vec3 col=tint*(.09+rim*2.4+f*(.32+grain*.4+line*1.9))+vec3(.75,.9,1.)*(strip+glint*2.);
        float alpha=.1+rim*.76+strip*.52+glint+f*(.27+line*.4);
        gl_FragColor=vec4(col,clamp(alpha,0.,1.)*life);
      }`})
  const mesh=new T.Mesh(geometry,mat)
  mesh.renderOrder=10
  return {mesh,update(center:import('three').Vector3,t:number,fade:number){
    mesh.position.copy(center)
    mesh.scale.setScalar(radius*fade)
    mesh.rotation.y=t*(o.speed??.27)
    uniforms.clock.value=t
    uniforms.freeze.value=o.freeze?T.MathUtils.smoothstep(t-o.freeze.at,0,o.freeze.duration??1):0
    uniforms.burst.value=Math.max(0,t-(o.shatter?.at??Infinity))
  }}
}
