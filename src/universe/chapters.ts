import solarSource from './sun.ts?javascript'
import orbitSource from './orbits.ts?javascript'
import metalSource from './metal.ts?javascript'
import arcSource from './arc.ts?javascript'
import flowSource from './current.ts?javascript'

export const chapters=[
  {key:'sun',title:'The Sun',accent:'#ffaf69',knob:'Solar wind',min:0,max:1.6,value:.42,
    next:'Pull back to orbit',gesture:'Drag across the Sun to lift a flare',
    summary:'A churning field of heat lights the surface and launches the solar wind.',
    math:'H = max(0, 0.48 + 0.31a + 0.44b + 0.24c)³',
    note:'Three layers of warped noise (a, b, c) give each point a heat value. Hot patches shine brighter and throw particles faster. Your drag lifts an arch along the surface. Its path is a geometric model of a magnetic loop.',
    code:solarSource},
  {key:'gravity',title:'Gravity',accent:'#ffd696',knob:'Stellar mass',min:.52,max:1.85,value:1,
    next:'Explore metal',gesture:'Drag to tilt the orbital plane',
    summary:'Three planets and 2,600 fragments share one pull. Change the mass and watch their paths bend.',
    math:'a = −GM r / (|r|² + ε²)³ᐟ²',
    note:'Gravity changes velocity at each step. The orbit solver advances in 1/120-second increments and records past positions. The star supplies both the gravity and the light on each planet. Distance and time use scene units. Bodies that escape or reach the star restart.',
    code:solarSource+'\n'+orbitSource.replace(/import \{ fx \} from ['"]forma['"];?/,'')+'\n// Mount the star and orbits together.\nexport function system(input){return fx.compose(sun(input), orbits(input))}'},
  {key:'metal',title:'Metal',accent:'#b1cbff',knob:'Magnetic pull',min:0,max:1.8,value:1,
    next:'Build a charge',gesture:'Move the magnet around the metal',
    summary:'A moving pole lifts a liquid surface into peaks. Reflections trace every change in curvature.',
    math:'focus = |m| exp(4(n · m − |m|))',
    note:'Each surface direction n is compared with the magnet vector m. This falloff raises the nearest peaks. Sampling nearby heights produces a normal for reflections. This is a procedural height field, an approximation of ferrofluid.',
    code:metalSource},
  {key:'charge',title:'Charge',accent:'#90beff',knob:'Spark velocity',min:1,max:11,value:6,
    next:'Stir a current',gesture:'Drag to aim the discharge',
    summary:'A branching arc jumps between two metal poles. Glowing sparks leave the channel, slow and cool.',
    math:'dv/dt = g − k v',
    note:'A changing noise field draws the electrical channel. Each spark samples the channel at birth, then follows a ballistic path with gravity g and linear drag k. Cooling shifts its color from white to amber.',
    code:arcSource},
  {key:'flow',title:'Flow',accent:'#6fe2d7',knob:'Jet strength',min:0,max:2,value:1,
    next:'Return to the Sun',gesture:'Drag to stir the current',
    summary:'One current carries a veil of dye and 25,600 glowing tracers. Turn the jets off to take over.',
    math:'x(t + Δt) ≈ x(t) + u(x + ½Δt u(x)) Δt',
    note:'A two-dimensional GPU fluid solver computes the velocity field u. Dye and particles both follow it. Each tracer samples the current twice per step, once at its position and once halfway along its predicted path.',
    code:flowSource}
] as const
