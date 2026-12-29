// Analytic solution of dv/dt = g - k*v, including the drag-free limit.
export function travel(t:number,k:number){
  return k===0?[t,.5*t*t]:[-Math.expm1(-k*t)/k,(t+Math.expm1(-k*t)/k)/k]
}

export const trajectoryGLSL=`
    vec3 trajectory(vec3 origin,vec3 velocity,float t,float gravity,float drag){
      float a=t,b=.5*t*t;
      if(drag*t>.005){
        a=(1.-exp(-drag*t))/drag;
        b=(t-a)/drag;
      }
      if(drag*t<=.005){a=t*(1.-drag*t*.5);b=t*t*(.5-drag*t/6.);}
      return origin+velocity*a-vec3(0.,gravity*b,0.);
    }
`
