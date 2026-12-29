import type {fx, Magnet} from 'forma'

export const encounterSeconds=14
export const names={
  sun:'Sun',metal:'Liquid Metal','black-hole':'Black Hole',jupiter:'Jupiter',tidal:'Tidal Capture',disruption:'Disruption','arc-forge':'Arc Forge'
} as const
export type Widget = keyof typeof names
export type Study = Exclude<Widget,'arc-forge'>
export interface Viewer {
  resize(w:number,h:number):void
  draw(t:number,x?:number,y?:number,active?:boolean):void
  dispose():void
  configure?():void
}

export type Knob = {label:string,min:number,max:number,step:number,start:number,unit:string}
function control(label:string,min:number,max:number,step:number,start:number,unit=''):Knob {
  return {label,min,max,step,start,unit}
}
export const controls={
  sun:{
    turbulence:control('Surface turbulence',0,2,.05,1),
    height:control('Flare height',.05,.75,.01,.47),
    spin:control('Rotation',-.5,.5,.01,.12,' rad/s'),
    wind:control('Solar wind',0,1,.05,0)
  },
  metal:{
    strength:control('Magnetic pull',0,1.5,.05,1),
    peaks:control('Spike height',0,1.5,.05,1),
    speed:control('Flow speed',0,2.5,.01,.82)
  },
  'black-hole':{
    tilt:control('Disk tilt',50,130,1,92,'°'),
    dust:control('Orbiting dust',0,2,.05,1.2),
    strength:control('Disk glow',.1,1.8,.01,.79)
  },
  jupiter:{
    tilt:control('Axial tilt',-1.57,1.57,.01,.09,' rad'),
    storm:control('Storm intensity',0,1,.05,1),
    speed:control('Cloud speed',0,3,.05,1)
  },
  disruption:{
    mu:control('Gravity',14,32,.5,20),
    binding:control('Stellar binding',.6,1.6,.05,.9),
    spin:control('Orbital speed',.32,.75,.01,.58)
  },
  tidal:{
    mu:control('Gravity',4,35,.5,20),
    distance:control('Separation',3.2,5.75,.05,4),
    spin:control('Orbital speed',.12,.95,.01,.7)
  },
  'arc-forge':{
    speed:control('Launch speed',1,14,.5,8),
    gravity:control('Gravity',-15,25,.01,9.81),
    drag:control('Drag',0,4,.05,1.4),
    cooling:control('Spark temperature',1000,6000,100,4400,' K')
  }
} satisfies Record<Widget,Record<string,Knob>>

export type Settings = {[K in Widget]:{[P in keyof typeof controls[K]]:number}}
export function defaults():Settings{
  return Object.fromEntries(Object.entries(controls).map(([id,spec])=>[id,
    Object.fromEntries(Object.entries(spec).map(([key,knob])=>[key,knob.start]))
  ])) as Settings
}
// Match the slider's bounds and step before putting shared values into a recipe.
export function restoreControls(mode:Widget,settings:Settings,query:URLSearchParams){
  const values:Record<string,number>=settings[mode]
  for(const [key,{min,max,step}] of Object.entries(controls[mode])){
    const raw=query.get(key)
    if(!raw?.trim())continue
    const value=Number(raw)
    if(!Number.isFinite(value)||value<min||value>max)continue
    values[key]=Number((min+Math.round((value-min)/step)*step).toFixed(6))
  }
}
export function isStudy(key:string):key is Study{
  return key!=='arc-forge'&&Object.hasOwn(controls,key)
}
export function studyRecipe(api:typeof fx,name:Exclude<Study,'black-hole'>,settings:Settings,magnet:Magnet){
  if(name==='disruption'){
    const values=settings.disruption
    return api.compose(
      api.timeline({seconds:encounterSeconds}),
      api.gravity({id:'well',radius:.76,get mu(){return values.mu}}),
      api.tides({id:'flow',get binding(){return values.binding},get spin(){return values.spin}}).follow('well'),
      api.star({spin:.13}).follow('flow'),
      api.plasma({strength:1}).shedFrom('flow'),
      api.spacetime({stars:.68}).follow('well'),
      api.blackHole({doppler:.82}).fedBy('flow')
    )
  }
  if(name==='tidal'){
    const values=settings.tidal
    return api.compose(
      api.gravity({id:'well',radius:.74,get mu(){return values.mu},get position():[number,number,number]{return [values.distance/2-.18,0,0]}}),
      api.star({id:'sun',radius:1.17,spin:.12,get position():[number,number,number]{return [-values.distance/2-.18,0,0]}}).pulledBy('well'),
      api.plasma({longitude:2.92,latitude:-.27,height:.32}).follow('sun'),
      api.horizon().follow('well'),
      api.disk({strength:.74}).follow('well'),
      api.stream({get spin(){return values.spin}}).connect('sun','well')
    )
  }
  if(name==='sun'){
    const spread=()=>.1+settings.sun.turbulence*.08
    return api.compose(
      api.star({id:'sun',radius:1,get spin(){return settings.sun.spin},get turbulence(){return settings.sun.turbulence}}),
      api.plasma({get spread(){return spread()},latitude:.35,longitude:-.14,get height(){return settings.sun.height}}).follow('sun'),
      api.plasma({get spread(){return spread()},longitude:2.93,latitude:-.29,height:.27,twist:.7}).follow('sun'),
      api.particles({count:2048,trail:.21,width:.29,opacity:.36,curl:.21,gravity:0,drag:.75,heat:3400,
        get speed(){return settings.sun.wind*(.45+.8*settings.sun.turbulence)}
      }).emitFrom('sun')
    )
  }
  if(name==='jupiter'){
    const clouds=api.field.turbulence()
    const lat=api.field.latitude().add(clouds.mul(.065))
    const field=lat.bands(21).add(lat.bands(53).mul(.51)).add(clouds.mul(.54))
    return api.compose(api.planet({radius:1,field,get tilt(){return settings.jupiter.tilt},get storm(){return settings.jupiter.storm},get speed(){return settings.jupiter.speed}}))
  }
  return api.compose(api.ferrofluid({radius:1,magnet,get strength(){return settings.metal.strength},get peaks(){return settings.metal.peaks},get speed(){return settings.metal.speed}}))
}
