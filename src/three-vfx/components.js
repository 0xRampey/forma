import * as T from 'three'
import {linkGeometry} from './vendor/abilities/void/SoulchainAbility.js'
import {createGhostIronMaterial} from './vendor/materials/GhostIronMaterial.js'
import {createCrystalGeometry} from './vendor/assets/ProceduralGeometry.js'
import {surface,frost} from './surfaces.js'
import {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'

const tau=Math.PI*2, clamp=x=>Math.min(1,Math.max(0,x))
const smooth=x=>T.MathUtils.smoothstep(x,0,1)
function seed(i){const x=Math.sin(i*72.71+4)*43758.545;return x-Math.floor(x)}
const point=()=>new T.Vector3()
const relations=['wrap','orbit','spiral','connect','follow','growFrom']
function component(type,options={},relation='follow',refs=[]){
  const def={kind:'component',type,options,relation,refs}
  for(const key of relations)def[key]=(...ids)=>component(type,options,key,ids)
  for(const key of ['material','tighten','shatter'])def[key]=value=>component(type,{...options,[key]:value},relation,refs)
  return def
}
export const components=Object.fromEntries(
  ['orb','chain','crystal','growth','surface','volume','shatter','filaments','path'].map(type=>[type,(options)=>component(type,options)]))

// References are resolved before mounting. Components may be declared in any order.
export function orderComponents(parts,anchors){
  const byId=new Map(),seen=new Set(),busy=new Set(),out=[]
  for(const p of parts){
    const {id,count}=p.options
    if(id!==undefined){
      if(!id||typeof id!=='string'||byId.has(id)||anchors.has(id))throw Error('Invalid or duplicate id '+id)
      byId.set(id,p)
    }
    if(count!=null&&(!Number.isInteger(count)||count<1||count>2048))throw RangeError('count must be 1–2048')
    if(p.relation==='connect'&&p.refs.length!==2)throw Error('connect requires two anchors')
    if(p.relation!=='connect'&&p.refs.length>1)throw Error('Expected one anchor')
  }
  function visit(p){
    if(busy.has(p))throw Error('Circular reference '+p.options.id)
    if(seen.has(p))return
    busy.add(p)
    for(const ref of p.refs){
      if(anchors.has(ref))continue
      if(!byId.has(ref))throw Error('Unknown component '+ref)
      visit(byId.get(ref))
    }
    busy.delete(p)
    seen.add(p)
    out.push(p)
  }
  parts.forEach(visit)
  return out
}

export function graph(parts,base){
  return {kind:'object',target:base.id,factory:ctx=>{
    const object=new T.Group(),targets=new Map()
    for(const name of [base.id,base.id+'.origin',base.id+'.impact'])targets.set(name,{center:point(),radius:1})
    const nodes=[]
    for(const part of parts){
      const refs=part.refs.map(id=>targets.get(id))
      const node=makeNode(part,refs,ctx)
      if(part.options.id)targets.set(part.options.id,node)
      object.add(node.object)
      nodes.push(node)
    }
    return {object,update({time,fade,cast}){
      targets.get(base.id+'.origin').center.subVectors(cast.origin,cast.position)
      cast.pointAt(1,targets.get(base.id+'.impact').center).sub(cast.position)
      for(const node of nodes)node.update(time,fade)
    },dispose(){nodes.forEach(n=>n.dispose())}}
  }}
}

function makeNode({type,options:o,relation},refs,ctx){
  const [a,b]=refs,center=point(),offset=new T.Vector3(...(o.position??[0,0,0]))
  const obj=new T.Group(), count=o.count??(type==='chain'?54:72)
  const radius=o.radius??a?.radius??1.5
  const hue=new T.Color(o.color??'#74faff')
  const helper=new T.Object3D(),p=point(),q=point(),axis=point(),xAxis=new T.Vector3(1,0,0),yAxis=new T.Vector3(0,1,0)
  const effects=[]
  let t=0,fade=1
  function sample(u,out){
    if(o.sample)return o.sample(u,t,out)
    if(relation==='connect'){
      out.lerpVectors(a.center,b.center,u)
      out.y-=(o.sag??.6)*Math.sin(Math.PI*u)*(1-smooth(t/(o.tighten??Infinity)))
      return out
    }
    if((relation==='follow'||relation==='growFrom')&&a?.sample)return a.sample(u,out).add(offset)
    const spin=(o.speed??.42)*t,angle=tau*u*(o.turns??(relation==='spiral'?2.5:1))+spin
    const y=relation==='spiral'?2*u-1:relation==='wrap'?Math.sin(tau*u)*.28:0
    const separation=(o.gap??.08)+(o.tighten?1.1*(1-smooth(t/o.tighten)):0)
    const r=(radius+separation)*(relation==='wrap'?Math.sqrt(1-y*y):relation==='spiral'?.55+.65*u:1)
    return out.set(Math.cos(angle)*r,y*(o.height??radius),Math.sin(angle)*r)
      .applyAxisAngle(xAxis,o.tilt??0).add(center)
  }
  function add(mesh){mesh.frustumCulled=false;obj.add(mesh);return mesh}
  function animate(callback){effects.push(callback)}
  if(type==='orb'||type==='volume'){
    const volume=type==='volume'
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:!volume,blending:volume?T.AdditiveBlending:T.NormalBlending,
      uniforms:{time:{value:0},tint:{value:hue},power:{value:o.strength??1}},
      vertexShader:`varying vec3 local,eye;varying float facing;
        void main(){local=position;eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;vec4 v=modelViewMatrix*vec4(position,1.);
        facing=max(0.,dot(normalMatrix*normal,normalize(-v.xyz)));
        gl_Position=projectionMatrix*v;}`,
      fragmentShader:noiseGLSL+`
        varying vec3 local,eye;varying float facing;uniform float time,power;uniform vec3 tint;
        void main(){
          vec3 v=local;float c=cos(time*.55),s=sin(time*.55);
          v.xz=mat2(c,s,-s,c)*v.xz;
          ${volume?`
            vec3 ray=normalize(local-eye);
            float mass=0.;
            for(int i=0;i<12;i++){
              vec3 p=local+ray*float(i)*.15;
              mass+=max(0.,snoise(p*2.9-vec3(0.,time*.55,0.))+.24)*max(0.,1.-dot(p,p));
            }
            gl_FragColor=vec4(tint*power,mass*.16*smoothstep(0.,.38,facing));`:`
            float rim=pow(1.-facing,3.);
            float n=fbm3(v*3.+vec3(0.,time*.23,0.));
            float vein=exp(-abs(n)*24.);
            gl_FragColor=vec4(tint*power*(.045+rim*3.2+.4*vein+.1*n),1.);`}
        }`
    })
    const mesh=add(new T.Mesh(new T.SphereGeometry(1,64,40),material))
    mesh.renderOrder=volume?12:1
    animate(()=>{mesh.position.copy(center);mesh.scale.setScalar(radius*fade);material.uniforms.time.value=t})
  }else if(type==='surface'){
    const layer=surface(o.paint??frost,{...o,radius})
    add(layer.object)
    const height=layer.object.position.y
    animate(()=>{layer.object.position.copy(center);layer.object.position.y+=height;layer.update({time:t,fade})})
  }else if(type==='filaments'){
    const samples=96, strands=o.count??4
    const pos=new T.BufferAttribute(new Float32Array(strands*samples*6),3)
    const geo=new T.BufferGeometry().setAttribute('position',pos)
    const mat=new T.LineBasicMaterial({color:hue.clone().multiplyScalar(2.2),transparent:true,depthWrite:false,blending:T.AdditiveBlending})
    const lines=add(new T.LineSegments(geo,mat))
    lines.renderOrder=18
    animate(()=>{
      mat.opacity=.85*fade
      for(let k=0;k<strands;k++){
        sample(0,p)
        for(let i=1;i<=samples;i++){
          const u=i/samples, j=(k*samples+i-1)*2
          sample(u,q)
          const amp=Math.sin(Math.PI*u)*(o.jitter??.19)
          q.x+=amp*Math.sin(j*17+t*19)
          q.y+=amp*Math.cos(j*23+t*27)
          q.z+=amp*Math.sin(j*31+t*14)
          pos.setXYZ(j,p.x,p.y,p.z);pos.setXYZ(j+1,q.x,q.y,q.z);p.copy(q)
        }
      }
      pos.needsUpdate=true
    })
  }else if(type!=='path'){
    const chain=type==='chain',burst=type==='shatter'
    const attr=fn=>new T.InstancedBufferAttribute(Float32Array.from({length:count},(_,i)=>fn(i)),1)
    const geometry=chain?linkGeometry({_aStation:attr(i=>i/count),_aSeed:attr(seed),_aBreak:attr(()=>-1)},
      {linkLength:1,linkWidth:.51,linkThickness:.135}):createCrystalGeometry({bend:.1,taper:.22})
    const mat=typeof o.material==='function'?o.material():
      chain&&(!o.material||o.material==='ghostIron')?createGhostIronMaterial(ctx.environment):
      new T.MeshStandardMaterial({color:hue,metalness:.32,roughness:.2,flatShading:true,
        emissive:hue,emissiveIntensity:o.material==='glow'?1.4:.24})
    if(chain&&mat.userData.uniforms){
      mat.userData.uniforms.uSoulGlow.value*=1.3
      mat.userData.uniforms.uRim.value*=1.25
    }
    const mesh=add(new T.InstancedMesh(geometry,mat,count))
    const scatter=o.shatter??(burst?{at:0}:null)
    animate(()=>{
      for(let i=0;i<count;i++){
        const u=(i+.5)/count, n=seed(i),v=seed(i+42)
        sample(u,p)
        helper.position.copy(p)
        if(chain){
          sample(u+.001,q)
          axis.subVectors(q,p)
          const step=axis.length()*1000/count
          helper.quaternion.setFromUnitVectors(xAxis,axis.normalize())
          helper.rotateX((i%2)*Math.PI*.5+.17)
          helper.scale.setScalar(step*1.32*fade)
        }else{
          if(type==='growth'){
            const angle=i*2.39996
            helper.position.set(Math.sin(angle),0,Math.cos(angle)).multiplyScalar(radius*Math.sqrt(u)).add(center)
          }
          const delay=(o.duration??1)*(type==='growth'?Math.sqrt(u):u)
          const size=fade*smooth((t-delay)/.32)*(o.size??.82)*(.36+v)
          axis.subVectors(helper.position,center)
          axis.y+=type==='growth'?radius*2:.28
          helper.quaternion.setFromUnitVectors(yAxis,axis.normalize())
          helper.rotateY(n*tau)
          helper.scale.set(size*.34,size,size*.34)
        }
        if(scatter){
          const age=Math.max(0,t-scatter.at-n*.22)
          if(chain)geometry.attributes.aLinkBreak.setX(i,age>0?age:-1)
          if(age>0){
            axis.subVectors(p,center).normalize()
            helper.position.addScaledVector(axis,age*(2+v*4))
            helper.position.y+=age*(2.3+n*3-4*age)
            helper.rotateZ(age*(3+v*7))
            helper.scale.multiplyScalar(1-smooth(age/1.45))
          }
        }
        mesh.setMatrixAt(i,helper.matrix.compose(helper.position,helper.quaternion,helper.scale))
      }
      if(chain&&scatter)geometry.attributes.aLinkBreak.needsUpdate=true
      mesh.instanceMatrix.needsUpdate=true
    })
  }
  return {object:obj,center,radius,sample,update(time,amount){
    t=Math.max(0,time-(o.delay??0))
    fade=amount*smooth(t/.32)
    center.copy(a?.center??pointZero).add(offset)
    if(b)center.lerp(b.center,.5)
    if(o.motion)o.motion(t,center)
    obj.visible=fade>0
    for(const effect of effects)effect()
  },dispose(){
    obj.traverse(node=>{
      node.geometry?.dispose()
      node.material?.dispose()
      if(node.isInstancedMesh)node.dispose()
    })
  }}
}
const pointZero=point()
