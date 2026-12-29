import {fx,volume} from './adapter.js'
import {particles} from './layers.js'

export function grow(scene,renderer,camera){
  return fx.compose(
    volume({size:48,feed:.034,kill:.06}),
    renderer.backend.isWebGPUBackend ? particles({
      camera,options:{
        shape:{type:'sphere-surface',radius:.76},
        capacity:512,spawnRate:135,size:.072
      }
    }) : []
  ).mount(scene,{renderer})
}
