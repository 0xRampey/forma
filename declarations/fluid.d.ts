import type {Simulation} from './three.js'
export function smoke(options?:{color?:string;shadow?:string;gain?:number}):object
export function bubbles(options?:{side?:number;color?:string;rise?:number}):object
export function embers(options?:{side?:number;color?:string}):object
export function shafts(options?:{color?:string}):object
export function fronds(options?:{count?:number;height?:number;color?:string;base?:string}):object
export function fluid(options?:{id?:string;aspect?:number;[key:string]:unknown},...layers:object[]):Simulation
