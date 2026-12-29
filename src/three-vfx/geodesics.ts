import * as T from 'three'

// Schwarzschild null geodesics in u = Rs/r, with the observer at infinity.
// b is in units of shadow radius (3 sqrt(3) Rs/2). Integrate with RK4
// once per module. Column zero corresponds to phi=0 at the observer.
export const shadowRadius=1.5*Math.sqrt(3)
export function lightPaths(rays=1024,angles=256,deflection?:Float32Array){
  const map=new Float32Array(rays*angles)
  const h=2*Math.PI/(angles-1),gravity=(u:number)=>1.5*u*u-u
  for(let i=0;i<rays;i++){
    const b=.25+4.25*(i/(rays-1))**2
    let u=0,v=1/(b*shadowRadius)
    for(let j=1;j<angles;j++){
      const k1=gravity(u),k2=gravity(u+h*v*.5),k3=gravity(u+h*(v+h*k1*.5)*.5),k4=gravity(u+h*(v+h*k2*.5))
      u+=h*(v+h*(k1+k2+k3)/6)
      v+=h*(k1+2*k2+2*k3+k4)/6
      if(u>=1){map.fill(1,i*angles+j,(i+1)*angles);break}
      if(u<=0){
        if(deflection)deflection[i]=j*h-u/v-Math.PI
        break
      }
      map[i*angles+j]=u
    }
  }
  return map
}

const angles=new Float32Array(1024)
let paths:Float32Array|undefined
export function lightTexture(sky=false){
  paths??=lightPaths(1024,256,angles)
  const tex=new T.DataTexture(sky?angles:paths,sky?1:256,1024,T.RedFormat,T.FloatType)
  tex.needsUpdate=true
  return tex
}
