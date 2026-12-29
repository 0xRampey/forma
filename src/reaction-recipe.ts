import {fx} from 'forma'
import {reaction, membrane} from 'forma/reaction'

export async function create(scene:import('three').Scene, renderer:import('three').WebGLRenderer){
  const effect=await fx.compose(
    reaction({id:'skin', feed:.037, kill:.06},
      membrane({material:'pearl'}),
      membrane({material:'basalt'})
    )
  ).mount(scene,{renderer})
  const skin=effect.fields.get('skin') as {object:import('three').Object3D;seed(x:number,y:number):void}
  function select(name:string){
    for(const mesh of skin.object.children)
      mesh.visible=mesh.name===name
  }
  select('pearl')
  return {effect,skin,select}
}
