import {fx} from 'vfx-sdk/three'
import {reaction, membrane} from 'vfx-sdk/reaction'

export async function create(scene, renderer){
  const effect=await fx.compose(
    reaction({id:'skin', feed:.037, kill:.06},
      membrane({material:'pearl'}),
      membrane({material:'basalt'})
    )
  ).mount(scene,{renderer})
  const skin=effect.fields.get('skin')
  function select(name){
    for(const mesh of skin.object.children)
      mesh.visible=mesh.name===name
  }
  select('pearl')
  return {effect,skin,select}
}
