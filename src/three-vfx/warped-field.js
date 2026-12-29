import {noiseGLSL} from './vendor/shaders/lib/noise.glsl.js'

export const warpedField=noiseGLSL+`
vec3 warpedField(vec3 n,float clock,float warp){
  vec3 p=n*3.8+vec3(0.,clock*.045,0.);
  float a=fbm3(p);
  vec3 q=p*2.+vec3(a,-a,a)*1.6*warp;
  float b=fbm3(q+clock*.065);
  float c=fbm3(q*3.3+b*2.*warp);
  return vec3(a,b,c);
}
vec3 warpedField(vec3 n,float clock){return warpedField(n,clock,1.);}`
