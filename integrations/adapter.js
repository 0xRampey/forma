// Bind field-only recipes to the host's Three revision.
import * as T from 'three/webgpu'
import {MarchingCubes} from 'three/addons/objects/MarchingCubes.js'
import {makeVolume} from '../src/three-vfx/volume-core.js'
import {composeFields} from '../src/three-vfx/field-mount.js'
export const volume=makeVolume(T,MarchingCubes)
export const fx={compose:(...parts)=>composeFields(T,parts.flat(Infinity))}
