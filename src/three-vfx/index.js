export {sequence,cinemaStage} from '../cinema/index.js'
import {threeVfx} from './provider.js'
export {spellStage} from './spell-stage.js'
export {ABILITIES,SCHOOLS} from './spells.js'
export {surface,frost,horizon,capture} from './surfaces.js'
export {orbit} from './orbit.js'

export const fx = {...threeVfx,compose(...parts){return threeVfx.compile(parts.flat(Infinity))}}
