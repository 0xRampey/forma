import {fx} from 'forma'

export function magnetism(input={strength:1, pole:{x:0,y:.75,z:.3}}){
  return fx.compose(
    fx.ferrofluid({
      radius:1, peaks:1.24, speed:.8, magnet:input.pole,
      get strength(){return input.strength}
    })
  )
}
