import {renderParticles} from './particles.ts'
export {travel} from './particles.ts'

export function discharge(o:Record<string,any>,radius:number){
  return renderParticles(o,radius,null,true)
}
