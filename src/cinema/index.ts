export type CueOptions={x?:number;y?:number;strength?:number;color?:string;physics?:{gravity:number;drag:number;speed:number};size?:number;count?:number;angle?:number;vertical?:boolean;flat?:number;collapse?:boolean}
export type Sequence={duration?:number;color?:string;clock?:number[][];cues:[number,string,number,CueOptions?][]}
import { CanvasTexture,Color,NumberKeyframeTrack,WebGLRenderer } from 'three'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import {GradeShader} from '../three-vfx/vendor/postprocessing/GradeShader.js'
import {landscape,W,H,glow} from './landscape.ts'
import {effects} from './effects.ts'

export function sequence({duration=4,color='#ff1941',clock=[[0,0],[duration,duration]],cues}:Sequence){
  if(!Number.isFinite(duration)||duration<=0||!/^#[0-9a-f]{6}$/i.test(color))throw Error('Expected a positive duration and #rrggbb color')
  if(clock.length<2||clock.some(([at,value],i)=>!Number.isFinite(at+value)||(i&&at<=clock[i-1][0])))throw Error('Invalid clock keys')
  const track=new NumberKeyframeTrack('sceneTime',clock.map(k=>k[0]),clock.map(k=>k[1])).InterpolantFactoryMethodLinear()
  const layers=cues.map(([at,type,length,options={}])=>{
    if(!Number.isFinite(at+length)||length<=0||at<0||at>=duration)throw Error('Invalid cue timing')
    if(!Object.hasOwn(effects,type)&&!['shake','grade'].includes(type))throw Error('Unknown cue '+type)
    return {at,type,length,options:{color,...options}}
  })
  return {duration,color,layers,sceneTime:(t:number)=>track.evaluate(t)[0]}
}

export function cinemaStage(canvas:HTMLCanvasElement,{background=landscape(),reduced=false}={}){
  const sheet=document.createElement('canvas')
  sheet.width=W;sheet.height=H
  const c=sheet.getContext('2d',{alpha:false})!
  const renderer=new WebGLRenderer({canvas,alpha:false})
  renderer.setSize(W,H,false)
  const texture=new CanvasTexture(sheet)
  texture.generateMipmaps=false
  const pass=new ShaderPass(GradeShader)
  pass.renderToScreen=true
  const uniforms=pass.uniforms
  uniforms.uFlashColor.value=new Color(1,1,1)
  uniforms.uGrain.value=.018
  uniforms.uVignette.value=.53
  function sample(recipe:ReturnType<typeof sequence>,seconds:number,soft=reduced){
    const t=Math.min(recipe.duration,Math.max(0,seconds))
    let shake=0,aberration=.14
    const active:[typeof recipe.layers[number],number,number][]=[]
    for(const layer of recipe.layers){
      const age=t-layer.at,u=age/layer.length
      if(u<0||u>=1)continue
      if(layer.type==='shake')shake+=(layer.options.strength??25)*(1-u)**3
      else if(layer.type==='grade')aberration+=(layer.options.strength??4)*(1-u)**2
      else active.push([layer,age,u])
    }
    if(soft){shake=0;aberration=0}
    c.save()
    c.translate(W/2,H/2)
    c.scale(1.09,1.09)
    c.translate(-W/2+shake*Math.sin(t*127),-H/2+shake*Math.cos(t*161))
    background(c,recipe.sceneTime(t))
    c.restore()
    for(const [{type,options},age,u] of active){
      c.save()
      c.translate(options.x??W/2,options.y??H/2)
      if(type==='impactFrame'&&soft)glow(c,0,0,260,options.color,.48)
      else effects[type as keyof typeof effects](c,age,u,options)
      c.restore()
    }
    texture.needsUpdate=true
    uniforms.uTime.value=t
    uniforms.uAberration.value=aberration
    // ShaderPass reads only the input texture when renderToScreen is enabled.
    const input={texture} as unknown as import('three').WebGLRenderTarget
    pass.render(renderer,input,input,0,false)
  }
  return {sample,dispose(){pass.dispose();texture.dispose();renderer.dispose()}}
}
