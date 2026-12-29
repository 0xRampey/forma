import {fx,volume} from './adapter.ts'
import {particles} from './layers.ts'

export function grow(scene:import('three').Scene,renderer:import('three/webgpu').WebGPURenderer,camera:import('three').Camera){
  return fx.compose(
    volume({size:48,feed:.034,kill:.06}),
    'isWebGPUBackend' in renderer.backend ? particles({
      camera,options:{
        shape:{type:'sphere-surface',radius:.76},
        capacity:512,spawnRate:135,size:.072
      }
    }) : []
  ).mount(scene,{renderer})
}
