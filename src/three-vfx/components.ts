import {meshLayer} from './mesh.ts'
import {compileField} from './scalar.ts'
import {resolveMaterial} from './finishes.ts'
import {typeLayer} from './type.ts'
import {lens} from './lens.ts'
import {ferrofluid} from './ferrofluid.ts'
import {supernova,novaParts} from './nova.ts'
import {fireLayer,checkFire} from './fire.ts'
import {tracers} from './gravity.ts'
import {eruption} from './eruption.ts'
import {TidalFlow,checkTide} from './tides.ts'
import {debris} from './debris.ts'
import {blackHole,spacetime} from './relativity.ts'
import {transfer} from './transfer.ts'
import {accretion} from './accretion.ts'
import {trail} from './trail.ts'
import * as T from 'three'
import {linkGeometry} from './vendor/abilities/void/SoulchainAbility.js'
import {createGhostIronMaterial} from './vendor/materials/GhostIronMaterial.js'
import {createCrystalGeometry} from './vendor/assets/ProceduralGeometry.js'
import {solarLayer} from './solar.ts'
import {earth} from './earth.ts'
import {discharge} from './discharge.ts'
import {renderParticles,travel} from './particles.ts'
import {planet} from './planets.ts'
import {fieldOrb} from './fields.ts'
import {membrane} from './membrane.ts'
import {flowMesh} from './flow.ts'
import {liquidGlass} from './glass.ts'
import {iceMaterial,iceGeometry,frostLayer} from './glacial.ts'
import {surface,frost} from './surfaces.ts'
import {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'

const tau=Math.PI*2, clamp=(x:number)=>Math.min(1,Math.max(0,x))
const smooth=(x:number)=>T.MathUtils.smoothstep(x,0,1)
function seed(i:number){const x=Math.sin(i*72.71+4)*43758.545;return x-Math.floor(x)}
const point=()=>new T.Vector3()
const relations=['wrap','orbit','spiral','connect','follow','growFrom','growInside']
// Renderer plug-ins accept additional uniforms and renderer-specific options.
type LayerOptions=Record<string,any>
export interface Part {
  type:string
  options:LayerOptions
  relation:string
  refs:string[]
  createField?:(ctx:RenderContext)=>Live
  createCustom?:(ctx:import('forma').MountOptions)=>import('forma').CustomInstance
}
type RenderContext={environment:Record<string,unknown>;renderer?:T.WebGLRenderer;fields:Map<string,unknown>}
type Frame={time:number;fade:number;delta:number;cast:{position:T.Vector3;origin:T.Vector3;pointAt(u:number,out:T.Vector3):T.Vector3}}
type Anchor={flow?:TidalFlow;center:T.Vector3;radius:number;effectiveFade?:number;sample?:(u:number,v:T.Vector3)=>T.Vector3;pulse?:number}
type Live=Anchor & {type?:string;options?:LayerOptions;time?:number;object:T.Object3D;update(time:number,fade:number,delta:number):void;dispose():void}
function component(type:string,options:LayerOptions={},relation='follow',refs:string[]=[]){
  const def:Record<string,any>={kind:'component',type,options,relation,refs}
  for(const key of relations)def[key]=(...ids:string[])=>component(type,options,key,ids)
  for(const key of ['material','tighten','shatter','freeze'])def[key]=(value:unknown)=>component(type,{...options,[key]:value},relation,refs)
  if(type==='mesh')def.deform=(field:import('forma').Field,amount=.1)=>component(type,{...options,field,amount},relation,refs)
  if(type==='blackHole')def.fedBy=(id:string)=>component(type,options,'feed',[id])
  if(type==='plasma')def.shedFrom=(id:string)=>component(type,options,'shed',[id])
  if(type==='star')def.pulledBy=(id:string)=>component(type,options,'pull',[id])
  if(type==='tracers')def.attractedTo=(id:string)=>component(type,options,'follow',[id])
  if(type==='particles'){
    def.emitFrom=(id:string)=>component(type,options,'follow',[id])
    for(const [name,key] of Object.entries({velocity:'speed',gravity:'gravity',drag:'drag',cooling:'heat'})){
      def[name]=(value:unknown)=>component(type,{...options,[key]:value},relation,refs)
    }
  }
  return def
}
const factories:Record<string,(...args:any[])=>Record<string,any>>=Object.fromEntries(
  ['tides','spacetime','blackHole','lens','ferrofluid','supernova','lightning','ice','fire','gravity','tracers','volcano','plume','horizon','disk','stream','trail','particles','earth','discharge','planet','star','plasma','ribbon','bell','streamers','orb','chain','crystal','growth','surface','volume','shatter','filaments','path','frostField','frostVeil'].map(type=>[type,(options:LayerOptions)=>component(type,options)]))

factories.mesh=(geometry:import('forma').Geometry,options={})=>component('mesh',{...options,geometry})
factories.text=(text:string,options={})=>component('text',{...options,text})

// References are resolved before mounting. Components may be declared in any order.
// Named layers share the same local clock as their parent composition.
for(const part of novaParts){
  const name: string=({star:'collapsingStar',shock:'shockwave',jets:'polarJets',debris:'ejecta'} as Record<string,string>)[part]
  factories[name]=(options={})=>component('supernova',{
    ...options,...Object.fromEntries(novaParts.map(key=>[key,key===part]))
  })
}

type Builtins=Omit<typeof import('forma').fx,'define'|'field'|'shader'|'bind'|'through'|'compose'|'timeline'|'noise'>
export const components=factories as Builtins

export function orderComponents(parts:Part[],anchors:Set<string>){
  const byId=new Map(),seen=new Set(),busy=new Set(),out:Part[]=[]
  for(const p of parts){
    const {id,count}=p.options
    if(p.options.material?.kind==='forma.material.v1'&&!['text','mesh'].includes(p.type))throw TypeError('Custom materials require fx.text or fx.mesh')
    if(p.type==='mesh'){
      if(p.options.geometry?.kind!=='forma.geometry.v1'||typeof p.options.geometry.create!=='function')throw TypeError('Expected a defined geometry')
      resolveMaterial(p.options.material)
      if(p.options.field!==undefined)compileField(p.options.field)
      if(p.options.amount!==undefined&&typeof p.options.amount!=='function'&&!Number.isFinite(p.options.amount))throw RangeError('Invalid deformation amount')
    }
    if(p.type==='text'){
      if(typeof p.options.text!=='string'||!p.options.text.trim()||p.options.text.length>64)throw RangeError('Expected 1–64 characters')
      resolveMaterial(p.options.material)
    }
    if(p.type==='lens'){
      if(p.options.surface&&p.options.surface.type!=='ferrofluid')throw TypeError('Expected a ferrofluid surface')
      if(!p.options.source?.isTexture)throw TypeError('Lens needs a source texture')
      for(const key of ['dispersion','bend']){
        const value=p.options[key]
        if(value!==undefined&&(!Number.isFinite(value)||value<0))throw RangeError('Invalid '+key)
      }
    }
    if(p.type==='fire')checkFire(p.options)
    if(p.type==='supernova'){
      for(const key of ['energy','heat']){
        const v=p.options[key]
        if(v!==undefined&&(!Number.isFinite(v)||v<=0||v>3))throw RangeError('Invalid '+key)
      }
      for(const key of novaParts)if(p.options[key]!==undefined&&typeof p.options[key]!=='boolean')throw TypeError('Invalid '+key)
    }
    if(['ice','lightning'].includes(p.type)){
      const o=p.options
      for(const key of ['radius','duration','size','thickness','rate']){
        if(o[key]!==undefined&&(!Number.isFinite(o[key])||o[key]<=0))throw RangeError('Invalid '+key)
      }
      if(o.branches!=null&&(!Number.isInteger(o.branches)||o.branches<0||o.branches>48))throw RangeError('branches must be 0–48')
      if(o.shatter!=null){
        if(!Number.isFinite(o.shatter.at)||o.shatter.at<0)throw RangeError('Expected a shatter time')
        for(const key of ['drag','gravity','speed']){
          const value=o.shatter[key]
          if(value!==undefined&&(!Number.isFinite(value)||value<0))throw RangeError('Invalid shatter '+key)
        }
      }
    }
    if(p.type==='particles'){
      const {width=1,opacity=1,curl=0}=p.options
      if(![width,opacity,curl].every(Number.isFinite)||width<=0||opacity<0||opacity>1)throw RangeError('Invalid particle width, opacity or curl')
    }
    if(['particles','discharge','lightning'].includes(p.type)){
      for(const key of ['speed','gravity','drag','heat','lifetime','trail','cone']){
        const v=p.options[key]
        if(v!==undefined&&(!Number.isFinite(v)||(key!=='gravity'&&v<0)||
           (key==='lifetime'&&v===0)||(key==='drag'&&v>20)||(key==='cone'&&v>1)))throw RangeError('Invalid '+key)
      }
    }
    if(p.type==='gravity' || p.type==='tracers'){
      for(const key of ['spin','shear','fadeAt','exposure','width','strength']){
        const value=p.options[key]
        if(value!==undefined&&(!Number.isFinite(value)||(key==='width'&&value<=0)||
          (['exposure','strength'].includes(key)&&value<0)))throw RangeError('Invalid '+key)
      }
      const {mu=12,drag=0,radius=1,velocity=[0,0,0],position=[0,0,0]}=p.options
      if(![mu,drag,radius].every(Number.isFinite)||mu<=0||drag<0||radius<=0||
        ![velocity,position].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)))
        throw RangeError('Invalid gravity or tracer parameters')
    }
    if(p.options.material?.kind==='field'&&p.type!=='orb')throw Error('Field materials currently require fx.orb')
    if(id!==undefined){
      if(!id||typeof id!=='string'||byId.has(id)||anchors.has(id))throw Error('Invalid or duplicate id '+id)
      byId.set(id,p)
    }
    const max=p.type==='tracers'?40000:2048
    if(count!=null&&(!Number.isInteger(count)||count<1||count>max))throw RangeError('count must be 1–'+max)
    if(p.relation==='growInside'&&(p.type!=='crystal'||p.refs.length!==1))throw Error('growInside requires a crystal and one anchor')
    if(p.type==='stream'&&p.relation!=='connect')throw Error('Stream requires two anchors')
    if(p.relation==='connect'&&p.refs.length!==2)throw Error('connect requires two anchors')
    if(p.relation!=='connect'&&p.refs.length>1)throw Error('Expected one anchor')
  }
  function visit(p:Part){
    if(busy.has(p))throw Error('Circular reference '+p.options.id)
    if(seen.has(p))return
    if(p.type==='tides'){
      checkTide(p.options as import('forma').TideOptions)
      if(!p.options.id||p.relation!=='follow'||byId.get(p.refs[0])?.type!=='gravity')throw Error('Tides need an id and a gravity field')
    }
    if((p.relation==='feed'||p.relation==='shed')&&byId.get(p.refs[0])?.type!=='tides')throw Error('Expected a tidal flow')
    if(p.relation==='shed'&&(!Number.isFinite(p.options.strength??1)||(p.options.strength??1)<0))
      throw RangeError('Invalid plasma strength')
    if(p.type==='spacetime'){
      if(p.relation!=='follow'||byId.get(p.refs[0])?.type!=='gravity')throw Error('Spacetime needs a gravity field')
      const {stars=1}=p.options
      if(!Number.isFinite(stars)||stars<0)throw RangeError('Invalid stars')
    }
    if(p.type==='blackHole'){
      if(p.relation!=='feed'&&(p.relation!=='follow'||byId.get(p.refs[0])?.type!=='gravity'))throw Error('Black hole requires gravity or a tidal flow')
      const {doppler=1,strength=1,speed=1}=p.options
      if(![doppler,strength,speed].every(Number.isFinite)||doppler<0||doppler>1||strength<0)throw RangeError('Invalid black hole parameters')
    }
    if(p.relation==='pull'&&byId.get(p.refs[0])?.type!=='gravity')throw Error('Stellar tides require a gravity field')
    if(p.type==='star'&&p.relation==='pull'){
      const {binding=.55,radius=1.5}=p.options
      if(![binding,radius].every(Number.isFinite)||binding<=0||radius<=0)
        throw RangeError('Stellar binding and radius must be positive')
    }
    if(p.type==='stream'&&byId.get(p.refs[0])?.type==='star'&&byId.get(p.refs[1])?.type==='gravity'){
      const star=byId.get(p.refs[0])!
      if(star.relation!=='pull'||star.refs[0]!==p.refs[1])throw Error('Stream and star must share the same gravity field')
      const {spin=.7,strength=1}=p.options
      if(!Number.isFinite(spin)||spin<0||spin>1||!Number.isFinite(strength)||strength<0)throw RangeError('Invalid transfer spin or strength')
    }
    if(p.type==='tracers'&&byId.get(p.refs[0])?.type!=='gravity')throw Error('Tracers require a gravity field')
    if(p.type==='trail'&&(p.relation!=='follow'||typeof byId.get(p.refs[0])?.options.motion!=='function'))
      throw Error('Trail requires a moving component via follow')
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

export function graph(parts:Part[],base:{id:string}){
  return {kind:'object',target:base.id,factory:(ctx:RenderContext)=>{
    const object=new T.Group(),targets=new Map()
    for(const name of [base.id,base.id+'.origin',base.id+'.impact'])targets.set(name,{center:point(),radius:1})
    const nodes:ReturnType<typeof makeNode>[]=[]
    try{
      for(const part of parts){
        const refs=part.refs.map(id=>targets.get(id))
        const node=part.createField ? part.createField(ctx) : makeNode(part,refs,ctx)
        if(part.options.id)targets.set(part.options.id,node)
        object.add(node.object)
        nodes.push(node)
      }
    }catch(error){nodes.forEach(node=>node.dispose());throw error}
    return {object,update({time,fade,cast,delta}:Frame){
      targets.get(base.id+'.origin').center.subVectors(cast.origin,cast.position)
      cast.pointAt(1,targets.get(base.id+'.impact').center).sub(cast.position)
      for(const node of nodes)node.update(time,fade,delta)
    },dispose(){nodes.forEach(n=>n.dispose())}}
  }}
}

function customNode(part:Part,anchor:Anchor|undefined,ctx:RenderContext):Live{
  const object=new T.Group()
  const result=part.createCustom!({renderer:ctx.renderer})
  if(!result?.object?.isObject3D||result.object.parent||
     (result.update!==undefined&&typeof result.update!=='function')||
     (result.dispose!==undefined&&typeof result.dispose!=='function')){
    if(typeof result?.dispose==='function'&&!result.object?.parent)result.dispose()
    throw TypeError('Custom build must return a fresh Object3D in {object, update?, dispose?}')
  }
  object.add(result.object)
  const center=object.position
  const frame={time:0,delta:0,radius:1,fade:1}
  return {object,center,get radius(){return frame.radius},get effectiveFade(){return frame.fade},
    update(time,fade,delta){
      center.copy(anchor?.center??pointZero)
      frame.time=time
      frame.delta=delta
      frame.radius=anchor?.radius??1
      frame.fade=anchor?.effectiveFade??fade
      object.visible=frame.fade>0
      result.update?.(frame)
    },
    dispose(){result.dispose?.()}
  }
}

function makeNode(part:Part,refs:Anchor[],ctx:RenderContext):Live{
  if(part.type==='custom')return customNode(part,refs[0],ctx)
  const {type,options:o,relation}=part
  const [a,b]=refs as Array<Anchor & {type:string;options:LayerOptions;time:number}>,center=point(),offset=new T.Vector3(...(o.position??[0,0,0]))
  const obj=new T.Group(), count=o.count??(type==='chain'?54:72)
  const radius=o.radius??({fire:.96,ice:2.5,lightning:3}[type]??(relation==='pull'?undefined:a?.radius)??1.5)
  const flow=type==='tides'?new TidalFlow(o as import('forma').TideOptions,a):undefined
  const hue=new T.Color(o.color??'#74faff')
  const helper=new T.Object3D(),p=point(),q=point(),axis=point(),xAxis=new T.Vector3(1,0,0),yAxis=new T.Vector3(0,1,0)
  const effects:(()=>void)[]=[]
  let t=0,fade=1,pulse=0
  function sample(u:number,out:import('three').Vector3){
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
  function add<M extends T.Object3D>(mesh:M){mesh.frustumCulled=false;obj.add(mesh);return mesh}
  function animate(callback:()=>void){effects.push(callback)}
  if(type==='text'||type==='mesh'){
    const layer=type==='text'?typeLayer(o as Parameters<typeof typeLayer>[0]):meshLayer(o as Parameters<typeof meshLayer>[0])
    add(layer.mesh)
    animate(()=>{
      layer.mesh.position.copy(center)
      layer.mesh.scale.setScalar((o.radius??1)*fade)
      layer.update(t)
    })
  }else if(type==='ferrofluid'||type==='lens'){
    const layer=type==='lens'?lens(o as Parameters<typeof lens>[0]):ferrofluid(o)
    add(layer.mesh)
    animate(()=>{
      layer.mesh.position.copy(center)
      layer.mesh.scale.setScalar(radius*fade)
      layer.update(t)
    })
  }else if(type==='supernova'){
    const layer=supernova(o)
    add(layer.object)
    animate(()=>{layer.object.position.copy(center);layer.update(t)})
  }else if(type==='ice'){
    // Private anchor keeps the subordinate layers out of the public ID space.
    const anchor={center,radius}
    const duration=o.duration??1.3
    const layers:ReturnType<typeof makeNode>[]=[]
    function attach(type:string,options:LayerOptions){
      const node=makeNode({type,options,refs:[],relation:'follow'},[anchor],ctx)
      add(node.object)
      layers.push(node)
    }
    if(o.frost!==false)attach('frostField',{radius:radius*1.34,opacity:.93,duration:duration*.68})
    attach('growth',{material:'glacial',radius:radius*.66,count:o.count??47,
      size:o.size??radius*.86,width:.32,glow:.56,color:o.color??0x258aff,core:o.core??0x129def,
      duration:duration*.7,rise:duration*.3,shatter:o.shatter})
    if(o.veil!==false)attach('frostVeil',{radius:radius*.88,height:radius*.65,opacity:.86,duration})
    animate(()=>{for(const child of layers)child.update(t,fade,0)})
  }else if(type==='fire'){
    const layer=fireLayer(o)
    add(layer.mesh)
    animate(()=>layer.update(center,t,fade))
  }else if(flow){
    const state:import('forma').TideState=Object.freeze({
      get mass(){return flow.mass},get strain(){return flow.strain},
      get shed(){return flow.shed},get captured(){return flow.captured},
      get luminosity(){return flow.luminosity},get shock(){return flow.shock},
      get sinceRupture(){return flow.sinceRupture}
    })
    ctx.fields?.set(o.id,state)
    animate(()=>{flow.update(t);center.copy(flow.center)})
  }else if(type==='spacetime'){
    const sky=spacetime(o,a)
    add(sky.mesh)
    animate(()=>sky.update(fade))
  }else if(type==='blackHole'){
    const layer=blackHole(o,a.flow?.well??a,a.flow)
    add(layer.group)
    animate(()=>layer.update(t,fade))
  }else if(type==='plasma'&&relation==='shed'){
    const layer=debris(a.flow!,o)
    add(layer.mesh)
    animate(()=>layer.update(t,fade))
  }else if(type==='gravity'){
    // A field is a non-rendering anchor whose radius defines the capture boundary.
  }else if(type==='tracers'){
    const layer=tracers(o,a)
    add(layer.mesh)
    animate(()=>layer.update(t))
  }else if(type==='volcano'||type==='plume'){
    const layer=eruption(type,o,radius)
    add(layer.mesh)
    animate(()=>layer.update(center,t,fade))
  }else if(type==='stream'&&a.type==='star'&&b.type==='gravity'){
    const layer=transfer(o,a,b)
    add(layer.mesh)
    animate(()=>layer.update(t,fade))
  }else if(['horizon','disk','stream'].includes(type)){
    const layer=accretion(type,o,radius,a,b)
    add(layer.group)
    animate(()=>layer.update(center,t,fade))
  }else if(type==='trail'){
    const layer=trail(o,a.options)
    add(layer.mesh)
    animate(()=>layer.update(a.time,fade,center))
  }else if(type==='particles'){
    const layer=renderParticles(o,radius,a)
    add(layer.group)
    animate(()=>layer.update(center,t,fade))
  }else if(['earth','discharge','lightning','planet'].includes(type)){
    const layer=type==='lightning'?discharge({...o,element:true},radius):({earth,discharge,planet})[type as 'earth'|'discharge'|'planet'](o,radius)
    add(layer.group)
    animate(()=>layer.update(center,t,fade))
  }else if(type==='star'||type==='plasma'){
    const layer=solarLayer(type,o,radius,relation==='pull'?a:undefined,a?.flow)
    add(layer.group)
    animate(()=>layer.update(center,t,fade))
  }else if(['ribbon','bell','streamers'].includes(type)){
    const layer=flowMesh(type,o,radius)
    add(layer.mesh)
    animate(()=>{
      if(type==='bell'){
        pulse=Math.sin(t*(o.speed??2.1))
        center.y+=.17*pulse
        layer.mesh.scale.set(1-.105*pulse,1+.13*pulse,1-.105*pulse)
      }
      layer.update(center,t,fade,a?.pulse)
    })
  }else if(type==='orb'&&o.material?.kind==='field'){
    const layer=fieldOrb(o,radius)
    add(layer.mesh)
    animate(()=>layer.update(center,t,fade))
  }else if(type==='orb'&&o.material==='membrane'){
    const skin=membrane(o,radius)
    add(skin.mesh)
    animate(()=>skin.update(center,t,fade))
  }else if(type==='orb'&&o.material==='liquidGlass'){
    const glass=liquidGlass(o,radius)
    add(glass.mesh)
    animate(()=>glass.update(center,t,fade))
  }else if(type==='orb'||type==='volume'){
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
  }else if(type==='frostField'||type==='frostVeil'){
    const layer=frostLayer(type,o,radius)
    add(layer.mesh)
    animate(()=>layer.update(center,t,fade))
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
    const attr=(fn:(i:number)=>number)=>new T.InstancedBufferAttribute(Float32Array.from({length:count},(_,i)=>fn(i)),1)
    const glacial=!chain&&o.material==='glacial'
    const geometry=chain?linkGeometry({_aStation:attr(i=>i/count),_aSeed:attr(seed),_aBreak:attr(()=>-1)},
      {linkLength:1,linkWidth:.51,linkThickness:.135}):createCrystalGeometry(glacial?iceGeometry(o):{bend:.1,taper:.22})
    const ice=glacial?iceMaterial(geometry,attr,seed,o):null
    const mat=ice?ice.material:typeof o.material==='function'?o.material():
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
          ice?.set(i,t-delay,scatter?t-scatter.at-n*.22:0)
          let size=(ice?Math.max(.001,fade):fade*smooth((t-delay)/.32))*(o.size??.82)*(.36+v)
          if(relation==='growInside')size=Math.min(size,radius*.94)
          axis.subVectors(helper.position,center)
          if(relation==='growInside'){
            const angle=i*2.399963+t*(o.speed??.27),y=2*u-1,r=Math.sqrt(1-y*y)
            axis.set(Math.cos(angle)*r,y,Math.sin(angle)*r)
            helper.position.copy(center).addScaledVector(axis,radius*.04)
          }else axis.y+=o.lift??(type==='growth'?radius*2:.28)
          helper.quaternion.setFromUnitVectors(yAxis,axis.normalize())
          helper.rotateY(n*tau)
          const width=size*(o.width??.34)
          helper.scale.set(width,size,width)
        }
        if(scatter){
          const age=Math.max(0,t-scatter.at-n*.22)
          if(chain)geometry.attributes.aLinkBreak.setX(i,age>0?age:-1)
          if(age>0){
            axis.subVectors(helper.position,center).normalize()
            const [flight,fall]=travel(age,scatter.drag??0)
            helper.position.addScaledVector(axis,flight*(2+v*4)*(scatter.speed??1))
            helper.position.y+=(flight*(2.3+n*3)-(scatter.gravity??8)*fall)*(scatter.speed??1)
            helper.rotateZ(age*(3+v*7))
            if(!ice)helper.scale.multiplyScalar(1-smooth(age/1.45))
          }
        }
        mesh.setMatrixAt(i,helper.matrix.compose(helper.position,helper.quaternion,helper.scale))
      }
      ice?.sync()
      if(chain&&scatter)geometry.attributes.aLinkBreak.needsUpdate=true
      mesh.instanceMatrix.needsUpdate=true
    })
  }
  return {type,flow,options:o,object:obj,center,radius:flow?.radius??radius,sample,get effectiveFade(){return fade},get time(){return t},get pulse(){return pulse},update(time,amount){
    t=Math.max(0,time-(o.delay??0))
    fade=amount*((type==='fire'||type==='lightning')&&!o.delay?1:smooth(t/.32))
    if((relation==='pull'||type==='gravity')&&o.position)offset.fromArray(o.position)
    center.copy(relation==='pull'?pointZero:a?.center??pointZero).add(offset)
    if(b)center.lerp(b.center,.5)
    if(o.motion)o.motion(t,center)
    if(o.scale)fade*=Math.max(0,o.scale(t))
    obj.visible=fade>0
    for(const effect of effects)effect()
  },dispose(){
    if(flow)ctx.fields?.delete(o.id)
    obj.traverse(child=>{
      const node=child as T.InstancedMesh<T.BufferGeometry,T.Material>
      node.geometry?.dispose()
      node.material?.dispose()
      if(node.isInstancedMesh)node.dispose()
    })
  }}
}
const pointZero=point()
