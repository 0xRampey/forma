import type {BufferGeometry, Camera, ColorRepresentation, Object3D, Texture, Vector3, WebGLRenderer} from 'three'

export interface Magnet { x:number; y:number; z:number }
export interface MountOptions {renderer?:WebGLRenderer; camera?:Camera}
export interface Instance {
  object:Object3D
  /** Advance by a nonnegative number of seconds before rendering. */
  update(deltaSeconds:number):void
  dispose():void
}
export interface Composition {
  readonly kind:'forma.composition.v1'
  readonly layers: readonly (Layer | Timeline | Simulation | Binding | CustomLayer)[]
  mount(parent:Object3D, options?:MountOptions):Promise<Instance & {fields:Map<string,unknown>}>
}
export interface Pass {
  mount(parent:Object3D, options:Required<MountOptions>):Promise<Instance & {inside:Object3D}>
}
export interface Timeline {kind:'clock'; seconds:number}
export interface Simulation {kind:'component'; type:string; options:{id:string}; createField:Function}
export interface Geometry {kind:'forma.geometry.v1';create():BufferGeometry}
export interface Material {readonly kind:'forma.material.v1';readonly name:string;readonly parameters:Readonly<Record<string,number>>;readonly shader:string}
export interface Field {
  add(value:number|Field):Field
  mul(value:number|Field):Field
  bands(value:number|Field):Field
  pipe(...steps:Array<(input:Field)=>Field>):Field
}
export type FieldTools = Record<'x'|'y'|'z'|'time'|'latitude'|'turbulence',()=>Field>
type GraphTools = {field:FieldTools;shader:(body:string)=>(input:Field)=>Field}
type Params=Record<string,number>
type Factory<P,R> = ((overrides?:Partial<P>)=>R) & {readonly parameters:Readonly<P>}
type Extension<P,R> = Factory<P,R> & {readonly extensionName:string}
type Spec<P,R> = {name:string;parameters?:P;build:(params:Readonly<P>)=>R}
type Finish<P> = Factory<P,Material> & {readonly materialName:string}
export function defineMaterial<P extends Params=Record<string,never>>(spec:{name:string;parameters?:P;shader:string}):Finish<P>
export function defineComposition<P extends Params=Record<string,never>>(spec:Spec<P,Composition>):Extension<P,Composition>
export function defineGeometry<P extends Params=Record<string,never>>(spec:Spec<P,BufferGeometry>):Extension<P,Geometry>
export function defineField<P extends Params=Record<string,never>>(spec:{name:string;parameters?:P;build:(params:Readonly<P>,tools:GraphTools)=>Field}):Extension<P,Field>
export const chrome:Finish<{shine:number}>
export const glass:Finish<{speed:number}>
export const onyx:Finish<{glow:number}>
export interface Noise {
  kind:'field'
  palette(name:'lagoon'|'opal'|string[]):Noise
  noise(scale:number):Noise
  warp(amount:number):Noise
  flow(speed:number):Noise
  cellular(frequency:number):Noise
  displace(height:number):Noise
  fresnel(power:number):Noise
  emission(gain:number):Noise
}
export interface Options {
  id?:string; position?:[number,number,number]; radius?:number; delay?:number
  motion?:(time:number,out:Vector3)=>void; scale?:(time:number)=>number
}
export interface Layer {
  readonly kind:'component'
  readonly type:string
  follow(id:string):this
  wrap(id:string):this
  orbit(id:string):this
  spiral(id?:string):this
  connect(from:string,to:string):this
  growFrom(id:string):this
  growInside(id:string):this
  tighten(amount:number):this
  shatter(options:Record<string,unknown>):this
  freeze(options:Record<string,unknown>):this
}
type FinishName='chrome'|'glass'|'onyx'
export interface Styled extends Layer {material(value:Material|FinishName):this}
export interface Mesh extends Styled {deform(field:Field,amount?:number|((seconds:number)=>number)):this}
export interface Particles extends Layer {
  emitFrom(id:string):this
  velocity(speed:number):this
  gravity(value:number):this
  drag(value:number):this
  cooling(heat:number):this
}
interface Ferro extends Layer {readonly type:'ferrofluid'}
interface Star extends Options {binding?:number;color?:ColorRepresentation;speed?:number;spin?:number;turbulence?:number;stretch?:(time:number)=>number}
export interface TideState {
  readonly mass:number; readonly strain:number; readonly shed:number; readonly captured:number
  readonly luminosity:number; readonly shock:number; readonly sinceRupture:number
}
export interface TideOptions {
  id:string; radius?:number; distance?:number; spin?:number; binding?:number; rate?:number
}
export interface BlackHoleOptions {color?:ColorRepresentation;doppler?:number;strength?:number;speed?:number}
interface Plasma extends Star {magnet?:Magnet;count?:number;height?:number;latitude?:number;longitude?:number;span?:number;spread?:number;width?:number;twist?:number;opacity?:number}
export interface Binding {readonly kind:'binding'}
export const noiseGLSL:string
export interface CustomLayer {
  readonly kind:'component'
  readonly type:'custom'
  as(id:string):CustomLayer
  follow(id:string):CustomLayer
}
export interface CustomInstance {
  object:Object3D
  update?(frame:Readonly<{time:number;delta:number;radius:number;fade:number}>):void
  dispose?():void
}
type Input=CustomLayer|Binding|Composition|Timeline|Simulation|Layer|readonly Input[]
type Experimental='lightning'|'ice'|'fire'|'gravity'|'volcano'|'plume'|'horizon'|'disk'|'trail'|'earth'|'discharge'|'ribbon'|'bell'|'streamers'|'chain'|'crystal'|'growth'|'surface'|'volume'|'shatter'|'filaments'|'path'|'frostField'|'frostVeil'
type OpenOptions=Options & Record<string,unknown>
export const fx:GraphTools & Record<Experimental,(options?:OpenOptions)=>Layer & {material(value:string|Function):Layer}> &
  Record<'supernova'|'collapsingStar'|'shockwave'|'polarJets'|'ejecta',(options?:Options & {energy?:number;heat?:number;star?:boolean;shock?:boolean;jets?:boolean;debris?:boolean})=>Layer> & {
  bind<T>(source:(seconds:number,delta:number)=>T,apply:(value:T)=>void):Binding
  define<P extends Params=Record<string,never>>(spec:{
    name:string
    parameters?:P
    build(params:Readonly<P>,context:{renderer?:WebGLRenderer}):CustomInstance
  }):Extension<P,CustomLayer>
  compose(...parts:Input[]):Composition
  through(input:Composition,filter:(source:Texture)=>Composition):Pass
  timeline(options?:{seconds?:number}):Timeline
  text(text:string,options?:Options & {font?:string;magnet?:Magnet;material?:Material|FinishName}):Styled
  mesh(geometry:Geometry,options?:Options & {magnet?:Magnet;material?:Material|FinishName}):Mesh
  ferrofluid(options?:Options & {magnet?:Magnet;strength?:number;peaks?:number;speed?:number;color?:ColorRepresentation}):Ferro
  lens(options:Options & {source:Texture;surface?:Ferro;dispersion?:number;bend?:number}):Layer
  star(options?:Star):Layer & {pulledBy(id:string):Layer}
  stream(options?:OpenOptions & {count?:number;spin?:number;strength?:number;color?:ColorRepresentation}):Layer
  tides(options:TideOptions):Pick<Layer,'follow'>
  spacetime(options?:{stars?:number}):Pick<Layer,'follow'>
  blackHole(options?:BlackHoleOptions):Pick<Layer,'follow'> & {fedBy(id:string):Layer}
  plasma(options?:Plasma & {strength?:number}):Layer & {shedFrom(id:string):Layer}
  planet(options?:OpenOptions & {lightPosition?:[number,number,number];tilt?:number;storm?:boolean|number;speed?:number;field?:Field}):Layer
  particles(options?:OpenOptions & {count?:number;trail?:number;lifetime?:number;speed?:number;heat?:number;drag?:number;gravity?:number;width?:number;opacity?:number;curl?:number}):Particles
  tracers(options?:OpenOptions):Layer & {attractedTo(id:string):Layer}
  noise(scale?:number):Noise
  orb(options?:OpenOptions):Layer & {material(value:Noise|string):Layer}
}
