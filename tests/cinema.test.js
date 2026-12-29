import {it,expect} from 'vitest'
import {sequence} from '../src/cinema/index.ts'
import {shots} from '../src/cinema/recipes.ts'

it('samples the same world time when scrubbing into a hold',()=>{
  const shot=sequence(shots.stop.recipe)
  const held=shot.sceneTime(1.4)
  expect(shot.sceneTime(4)).toBeGreaterThan(held)
  expect(shot.sceneTime(3.5)).toBe(held)
})
it('checks every demo and rejects invalid cues',()=>{
  for(const shot of Object.values(shots)){
    const {layers}=sequence(shot.recipe)
    expect(layers.some(l=>l.at<=shot.beat&&l.at+l.length>shot.beat)).toBe(true)
  }
  expect(()=>sequence({cues:[[0,'unknown',1]]})).toThrow(/Unknown/)
  expect(()=>sequence({cues:[[0,'shake',-1]]})).toThrow(/Invalid/)
})
