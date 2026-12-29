import type {Simulation} from './three.js'
import type {BufferGeometry} from 'three'
export function membrane(options?:{material?:string;geometry?:()=>BufferGeometry}):object
export function reaction(options?:{id?:string;feed?:number;kill?:number;rate?:number},...layers:object[]):Simulation
