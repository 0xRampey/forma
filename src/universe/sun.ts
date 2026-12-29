import {fx} from 'forma'

// Angles in radians, in the local frame of the star.
export function sun(input={wind:.42, longitude:0, latitude:0, eruption:0}){
  return fx.compose(
    fx.star({id:'sun', radius:1, spin:.032}),
    fx.plasma({count:120, latitude:.53, height:.57,
      longitude:.08, span:.27, twist:1.37}).follow('sun'),
    fx.plasma({longitude:3.1, latitude:-.36, height:.34,
      twist:.95, span:.25}).follow('sun'),
    fx.plasma({longitude:2.95, latitude:.72, height:.18,
      opacity:.32, span:.17}).follow('sun'),
    fx.plasma({count:108, spin:0, twist:1.13, spread:.24,
      get longitude(){return input.longitude},
      get latitude(){return input.latitude},
      get height(){return .05+.87*input.eruption},
      get opacity(){return .9*input.eruption}
    }).follow('sun'),
    fx.particles({count:2048, width:.19, opacity:.34,
      gravity:0, curl:.35, drag:.9, heat:3750, trail:.18,
      get speed(){return input.wind+.48*input.eruption}
    }).emitFrom('sun')
  )
}
