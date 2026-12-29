import {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'
import * as T from 'three'
import {compileField} from './scalar.js'
import {materialSource} from './material.js'
import {resolveMaterial} from './finishes.js'

export function meshLayer({geometry,material,field,amount=.1,magnet}){
  const uniforms={deformation:{value:0},clock:{value:0},pointer:{value:new T.Vector3()}}
  const source=materialSource(resolveMaterial(material),uniforms)
  const evaluate=field?compileField(field):'return 0.;'
  const mesh=new T.Mesh(geometry.create(),new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:noiseGLSL+`
      uniform float clock,deformation;
      varying vec3 local,viewPoint,smoothNormal;
      varying vec2 coords;
      float evaluate(vec3 q){
        float cloud=fbm3(q*3.+clock*.1);
        ${evaluate}
      }
      void main(){
        float h=evaluate(position);
        // Sample the tangent-plane gradient so highlights stay continuous.
        vec3 a=normalize(cross(normal,abs(normal.z)<.9?vec3(0,0,1):vec3(1,0,0)));
        vec3 b=cross(normal,a);
        float dx=evaluate(position+.002*a)-evaluate(position-.002*a);
        float dy=evaluate(position+.002*b)-evaluate(position-.002*b);
        smoothNormal=normalMatrix*(normal-(a*dx+b*dy)*deformation/.004);
        local=position+normal*h*deformation;
        coords=uv;
        vec4 v=modelViewMatrix*vec4(local,1.);
        viewPoint=v.xyz;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      uniform float clock;
      uniform vec3 pointer;
      varying vec3 local,viewPoint,smoothNormal;
      varying vec2 coords;
      ${source}
      void main(){
        vec3 n=normalize(smoothNormal)*(gl_FrontFacing?1.:-1.);
        vec3 v=normalize(viewPoint);
        vec3 r=reflect(v,n);
        vec3 c=shade(Surface(local.xy,coords,n,r,abs(dot(n,v)),clock,pointer));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }))
  return {mesh,update(time){
    const depth=typeof amount==='function'?amount(time):amount
    if(!Number.isFinite(depth))throw RangeError('Invalid deformation amount')
    uniforms.deformation.value=depth
    uniforms.clock.value=time
    uniforms.pointer.value.set(magnet?.x??0,magnet?.y??0,magnet?.z??0)
  }}
}
