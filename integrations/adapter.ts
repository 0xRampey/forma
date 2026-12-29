// Bind field-only recipes to the host's Three revision.
import * as T from 'three/webgpu'
import {MarchingCubes} from 'three/addons/objects/MarchingCubes.js'
import {makeVolume} from '../src/three-vfx/volume-core.ts'
import {composeFields} from '../src/three-vfx/field-mount.ts'
export const volume=makeVolume(T,MarchingCubes)
type Layer=Pick<import('forma').Simulation,'options'|'createField'>
export const fx={compose:(...parts:(Layer|Layer[])[])=>composeFields(T,parts.flat())}
