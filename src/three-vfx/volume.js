import * as T from 'three'
import {MarchingCubes} from 'three/addons/objects/MarchingCubes.js'
import {makeVolume} from './volume-core.js'
export const volume=makeVolume(T,MarchingCubes)
