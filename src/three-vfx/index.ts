export {defineMaterial} from './material.ts'
export {chrome,glass,onyx} from './finishes.ts'
import {field,shader} from './scalar.ts'
import {noise} from './fields.ts'
export {sequence,cinemaStage} from '../cinema/index.ts'
import {threeVfx} from './provider.ts'
export {spellStage} from './spell-stage.ts'
export {ABILITIES,SCHOOLS} from './spells.ts'
export {surface,frost,horizon,capture} from './surfaces.ts'
export {orbit} from './orbit.ts'

export const fx:Record<string,any> & typeof threeVfx = {...threeVfx,noise,field,shader,compose(...parts:Record<string,any>[]){return threeVfx.compile(parts.flat(Infinity))}}
