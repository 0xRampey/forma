import * as THREE from 'three'

// An ordinary Three.js factory. No plugin registration or special spell class.
// All uniforms are local so concurrent instances can run on different clocks.
export function orbit({color='#ff841d',radius=3.5,tilt=.55,speed=1,rings=2,height=1.7}={}){
  const object=new THREE.Group()
  const uniforms={t:{value:0},fade:{value:0},tint:{value:new THREE.Color(color)}}
  const material=new THREE.ShaderMaterial({
    uniforms,side:THREE.DoubleSide,transparent:true,depthWrite:false,
    blending:THREE.AdditiveBlending,
    vertexShader:`varying vec2 p;
      void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float t,fade; uniform vec3 tint; varying vec2 p;
      void main(){
        float a=p.x*6.283185;
        float r=length(p-0.5);
        float angle=atan(p.y-.5,p.x-.5);
        float d=(r-.38)*10.;
        float u=fract((angle-t)/6.283185);
        float trail=pow(u,4.);
        float x=d+.045*sin(9.*angle+3.*t);
        float arc=exp(-abs(x)*62.)+exp(-abs(x)*8.)*.34;
        float fine=exp(-abs(x+.22)*90.)*.48;
        float bead=exp(-length(vec2(d, min(u,1.-u)*23.))*9.);
        float dust=pow(.5+.5*sin(64.*angle-5.*t),13.)*exp(-abs(x-.17)*42.);
        float m=(arc+fine+dust)*(.12+2.9*trail)+bead*6.;
        gl_FragColor=vec4(tint*m*2.5+vec3(bead*2.),fade);
      }`
  })
  const geometry=new THREE.PlaneGeometry(radius/.38,radius/.38)
  for(let i=0;i<rings;i++){
    const mesh=new THREE.Mesh(geometry,material)
    mesh.renderOrder=24
    object.add(mesh)
  }
  return {object,update({time,fade}:{time:number;fade:number}){
    const t=time*speed
    uniforms.t.value=t*2.1
    uniforms.fade.value=fade
    object.position.y=height
    object.scale.setScalar(.08+.92*(1-Math.exp(-time*5)))
    object.children.forEach((mesh,i)=>{
      mesh.rotation.set(-Math.PI/2+tilt*Math.cos(t+i*2.3),tilt*Math.sin(t+i*2.3),i*2.5+t*.5)
      mesh.scale.setScalar(1+i*.095+.04*Math.sin(t*3+i))
    })
  },dispose(){geometry.dispose();material.dispose()}}
}
