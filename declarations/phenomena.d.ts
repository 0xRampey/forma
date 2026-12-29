import type {Object3D} from 'three'
import type {Instance,MountOptions} from './three.js'
type Id='sun'|'mandelbulb'|'mandelbrot'|'lens'|'binary'|'waves'|'lorenz'|'reaction'
export const phenomena:Record<Id,{title:string;color:string;controls:Record<string,{value:number;min:number;max:number;step:number;label:string}>;prompt:string;math:string;note:string}>
export function phenomenon(id:Id,initial?:Record<string,number>):{mount(parent:Object3D,options?:MountOptions):Promise<Instance & {set(key:string,value:number):void}>}
export function lorenzStep(p:[number,number,number],params:{sigma:number;rho:number;beta:number},h?:number):number[]
