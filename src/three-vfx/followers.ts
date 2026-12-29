import * as T from 'three'
import {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'

// A profile provides pointAt(u, out) and radiusAt(u), with u in [0,1].
// Sample once per ring, then share the sampled curve across every follower.
const rows=80
export function bindProfile(parent:import('three').Object3D, profile:{pointAt(u:number,out:T.Vector3):void;radiusAt(u:number):number}, layers:{kind:keyof typeof builders;options:Record<string,any>}[], {vectorPass=false}={}) {
  const centers = Array.from({length:rows+1},()=>new T.Vector3())
  const radii = new Float32Array(rows+1)
  const nodes = layers.map(({kind,options})=>{
    const node=builders[kind](options,vectorPass)
    if(kind==='distortion') node.object.layers.set(2)
    else if(!('isLight' in node.object)) node.object.layers.set(1)
    return node
  })
  for (const {object} of nodes) {
    object.frustumCulled=false

    parent.add(object)
  }
  return {
    update(time:number,fade:number) {
      for(let j=0;j<=rows;j++){
        profile.pointAt(j/rows,centers[j])
        radii[j]=profile.radiusAt(j/rows)
      }
      for(const node of nodes) node.update(centers,radii,time,fade)
    },
    dispose(){
      for(const {object} of nodes){
        object.removeFromParent()
        if('geometry' in object)object.geometry.dispose()
        if('material' in object)object.material.dispose()
        if('isLight' in object) object.dispose()
      }
    }
  }
}

function flame({intensity=1,scale=1,speed=1}){
  const sides=96
  const geometry = new T.PlaneGeometry(1,1,sides,rows)
  const position = geometry.attributes.position
  const uniforms={clock:{value:0},power:{value:0}}
  const material = new T.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, side:T.DoubleSide, forceSinglePass:true,
    blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 v;
      void main(){
        v=vec2(uv.x,1.-uv.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:noiseGLSL+`
      varying vec2 v;
      uniform float clock,power;
      void main(){
        float h=v.y;
        float a=6.2831853*v.x-8.5*h+clock*2.4;
        vec3 p=vec3(cos(a),sin(a),h*4.5-clock*1.45);
        float warp=snoise(p*1.5+clock*.16);
        p.xy+=vec2(.19,.12)*warp;
        float strands=snoise(p*vec3(4.,4.,1.35));
        float n=.49*warp+.31*strands+.15*snoise(p*vec3(9.,9.,4.))+.07*snoise(p*20.);
        float band=sin(3.*a+1.7*warp+clock*.35);
        float heat=.39+.71*n+.24*band+.12*(1.-h)-.49*smoothstep(.68,1.,h);
        float alpha=smoothstep(.17,.36,heat)*(1.-smoothstep(.92,1.,h));
        vec3 col=mix(vec3(.23,.004,.001),vec3(1.65,.084,.003),smoothstep(.18,.53,heat));
        col=mix(col,vec3(2.6,.3,.012),smoothstep(.52,.77,heat));
        col=mix(col,vec3(4.,1.8,.24),smoothstep(.73,1.,heat));
        gl_FragColor=vec4(col,alpha*power);
      }`
  })
  const object=new T.Mesh(geometry,material)
  object.renderOrder=16
  return {object,update(points:T.Vector3[],radii:Float32Array,t:number,fade:number){
    const time=t*speed
    uniforms.clock.value=time
    uniforms.power.value=intensity*fade
    for(let j=0;j<=rows;j++){
      const p=points[j],h=j/rows
      for(let i=0;i<=sides;i++){
        const a=i/sides*Math.PI*2, b=a-8.5*h+time*2.4
        const wave=Math.sin(b*3+Math.sin(h*9-time*3))+.45*Math.sin(b*7+time)
        const r=radii[j]*scale*(1+.126*wave+.045*Math.sin(13*b+time*2))
        position.setXYZ(j*(sides+1)+i,p.x+r*Math.cos(a),p.y+h*.45*wave,p.z+r*Math.sin(a))
      }
    }
    position.needsUpdate=true
  }}
}

function embers({count=640,speed=1,spread=1}){
  const geometry=new T.BufferGeometry()
  const pos=new T.Float32BufferAttribute(new Float32Array(count*3),3)
  const energy=new T.Float32BufferAttribute(new Float32Array(count),1)
  geometry.setAttribute('position',pos)
  geometry.setAttribute('energy',energy)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute float energy;
      varying float glow;
      void main(){
        glow=energy;
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(energy*81./-p.z,1.,20.);
      }`,
    fragmentShader:`
      varying float glow;
      void main(){
        float r=length(gl_PointCoord-.5);
        float hot=1.-smoothstep(.03,.22,r);
        gl_FragColor=vec4(4.,.33+hot*1.45,.036,glow*(hot+.27*(1.-smoothstep(.02,.5,r))));
      }`
  })
  const object=new T.Points(geometry,material)
  object.renderOrder=18
  return {object,update(points:T.Vector3[],radii:Float32Array,time:number,fade:number){
    for(let i=0;i<count;i++){
      const seed=(i*.618033989)%1
      const h=(i*.75487766+time*speed*(.16+.29*seed))%1
      const j=Math.min(rows-1,Math.floor(h*rows)),f=h*rows-j
      const a=i*43.7+time*speed*(1.8+seed*2)+h*3
      const r=T.MathUtils.lerp(radii[j],radii[j+1],f)*(1+spread*(.12+seed*seed*1.7))
      const p=points[j],q=points[j+1]
      pos.setXYZ(i,p.x+(q.x-p.x)*f+r*Math.cos(a),p.y+(q.y-p.y)*f+Math.max(0,h-.7)*3*seed,p.z+(q.z-p.z)*f+r*Math.sin(a))
      energy.setX(i,fade*(.43+.32*Math.sin(i*34+time*6)+.45*seed)*Math.min(1,h*18,(1-h)*5))
    }
    pos.needsUpdate=energy.needsUpdate=true
  }}
}

function light({intensity=120,at=.18,color='#ff580e'}){
  const object=new T.PointLight(color,0,16)
  return {object,update(points:T.Vector3[],radii:Float32Array,t:number,fade:number){
    object.position.copy(points[Math.round(rows*at)])
    object.intensity=intensity*fade*(1+.12*Math.sin(t*15)+.07*Math.sin(t*31))
  }}
}
const builders={flame,embers,light,distortion}
export function follower(kind:keyof typeof builders,options={}){
  const relation={flame:'wrap',embers:'orbit',light:'follow',distortion:'follow'}[kind]
  return {[relation](target:string){return {kind,options,target}}}
}

// Render a refractive shell against a read-only copy of the lit scene.
function distortion({strength=1},vectorPass:boolean){
  const geometry=new T.PlaneGeometry(1,1,40,rows)
  const position=geometry.attributes.position
  const uniforms={image:{value:null},resolution:{value:new T.Vector2()},clock:{value:0},offset:{value:0}}
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:noiseGLSL+`
      varying vec2 v;
      uniform sampler2D image;
      uniform vec2 resolution;
      uniform float clock,offset;
      void main(){
        vec2 uv=gl_FragCoord.xy/resolution;
        vec3 p=vec3(uv*vec2(37.,14.)+vec2(clock, -clock*3.),clock);
        vec2 warp=vec2(snoise(p),snoise(p+17.));
        vec2 d=warp*offset*vec2(resolution.y/resolution.x,1.);
        ${vectorPass ? 'gl_FragColor=vec4(.5+.5*warp,offset,.8*smoothstep(0.,.2,v.y));' :
        'gl_FragColor=vec4(texture2D(image,uv+d).rgb,.8*smoothstep(0.,.2,v.y));'}
      }`
  })
  const object=new T.Mesh(geometry,material)
  object.name='HeatHaze'
  object.onBeforeRender=(renderer,scene)=>{
    uniforms.image.value=scene.userData.refraction
    renderer.getDrawingBufferSize(uniforms.resolution.value)
    const target=renderer.getRenderTarget()
    if(target) uniforms.resolution.value.set(target.width,target.height)
  }
  return {object,update(points:T.Vector3[],radii:Float32Array,t:number,fade:number){
    uniforms.offset.value=.009*strength*fade
    uniforms.clock.value=t
    for(let j=0;j<=rows;j++){
      const p=points[j],r=radii[j]*1.45
      for(let i=0;i<=40;i++){
        const a=i*Math.PI/20
        position.setXYZ(j*41+i,p.x+r*Math.cos(a),p.y,p.z+r*Math.sin(a))
      }
    }
    position.needsUpdate=true
  }}
}
