import {defineMaterial} from 'forma-vfx/three'

export const opal = defineMaterial({
  name: 'opal',
  parameters: {speed: 0.7, intensity: 1},
  shader: `
    vec3 shade(Surface s) {
      vec2 p = s.position;
      float t = s.time * param_speed;
      float pull = s.pointer.z * exp(-4.0 * distance(p, s.pointer.xy));
      float flow = sin(p.x * 6.0 + t) + sin(p.y * 9.0 - t + p.x * 3.0);
      float phase = flow + 2.5 * s.normal.y + 4.0 * pull + p.x * 3.0;
      vec3 pearl = 0.5 + 0.5 * cos(phase + vec3(2.4, 0.4, -0.6));
      float glint = exp(-90.0 * pow(abs(s.reflection.y - 0.6), 2.0));
      float rim = exp(-100.0 * s.distanceToEdge);
      vec3 base = vec3(0.014, 0.01, 0.065);
      return base + pearl * pearl * (0.38 + pull) * param_intensity
        + vec3(0.9, 1.0, 1.0) * (glint * 0.65 + rim * 0.7);
    }
  `
})
