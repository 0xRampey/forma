import {defineMaterial,validateMaterial} from './material.ts'
import {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'

// These shared studio lights are part of the presets, not the host shader.
const studio=`
    float band(float x,float w){return exp(-x*x/(w*w));}
    vec3 shade(Surface surface){
      vec2 p=surface.position;
      vec3 n=surface.normal;
      vec3 r=surface.reflection;
      float depth=surface.distanceToEdge;
      float edge=1.-n.z;
      float key=r.y+.25*r.x;
      float line=band(depth-.004,.002);
      float spec=band(key-.53,.115)+.69*band(key+.72,.055)+.78*band(r.x+.86,.09);
      vec3 c;
`

export const chrome=defineMaterial({
  name:'chrome',parameters:{shine:1},
  shader:studio+`
        float light=smoothstep(.04,.42,key)*.64+.19*band(key+.39,.19);
        c=vec3(.009,.009,.015)+vec3(.85,.91,1.)*(light+spec*param_shine+line*.56+edge*.19);
        c+=vec3(.44,.27,.12)*band(r.x-.69,.072)*smoothstep(.2,.7,-r.z);
      return c;
    }`
})

export const glass=defineMaterial({
  name:'glass',parameters:{speed:.45},
  shader:studio+`
        vec3 film=.5+.5*cos(vec3(0.,2.1,4.2)+8.*edge+3.*r.x+2.*r.y+3.*p.x+surface.time*param_speed);
        c=mix(vec3(.53,.55,.74),film*film,.64+.22*edge);
        c*=.23+.77*smoothstep(-.83,.42,key);
        c+=spec*.88+line*.7+band(depth-.018,.005)*.16;
      return c;
    }`
})

export const onyx=defineMaterial({
  name:'onyx',parameters:{glow:1},
  shader:noiseGLSL+studio+`
        vec2 q=p*vec2(2.7,1.5);
        float grain=fbm3(vec3(q*4.,9.));
        float warp=fbm3(vec3(q,2.))+.11*grain;
        float seam=abs(sin(4.7*(q.x+.85*q.y)+warp*4.));
        float fine=abs(sin(11.*(q.y-q.x*.23)+grain*2.3+warp*4.));
        float vein=band(seam,.088)+.44*band(fine,.072);
        float distanceToPole=length(surface.pointer.xy-p);
        float charge=surface.pointer.z*exp(-distanceToPole*3.6);
        float wave=.5+.5*cos(distanceToPole*23.-surface.time*6.+warp*2.);
        vec3 mineral=vec3(.005,.022,.019)*(.8+.7*grain+.44*warp);
        c=mineral+vec3(.055,.085,.085)*(.25+edge+spec*.8);
        vec3 gold=vec3(1.,.56,.14);
        c+=gold*(.5*line+.12*band(depth-.009,.002)+vein*(.63+grain*.45+spec*.55));
        c+=param_glow*charge*(gold*band(seam,.36)*.63+vec3(1.,.77,.36)*vein*(1.+wave*4.));
      return c;
    }`
})

const builtins={chrome,glass,onyx}
export function resolveMaterial(value:keyof typeof builtins|import('forma').Material='chrome'){
  if(typeof value==='string'){
    if(!Object.hasOwn(builtins,value))throw TypeError('Invalid text material')
    return builtins[value]()
  }
  return validateMaterial(value)
}
