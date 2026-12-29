import {renderParticles} from './particles.js'
export {travel} from './particles.js'

export function discharge(o,radius){
  return renderParticles(o,radius,null,true)
}
