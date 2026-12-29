import {TorusGeometry} from 'three'
import {defineMaterial,defineGeometry,fx} from 'forma-vfx/three'

export const loop=defineGeometry({name:'fluted-loop',build(){
  const g=new TorusGeometry(1,.435,104,420)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),a=Math.atan2(y,x)
    p.setXYZ(i,x,y,p.getZ(i)+.42*Math.sin(3*a)+.16*Math.cos(2*a))
  }
  g.computeVertexNormals()
  return g
}})
export const cobalt=defineMaterial({name:'cobalt',shader:`
  vec3 shade(Surface s){
    vec3 n=s.normal,r=s.reflection;
    float d=s.distanceToEdge;
    float band=sin(12.*r.x+6.*r.z+2.*sin(7.*r.y));
    float edge=pow(1.-d,2.);
    vec3 c=mix(vec3(.002,.003,.058),vec3(.009,.035,.94),smoothstep(-.7,.9,n.y+.4*band));
    c=mix(c,vec3(.032,.45,1.),pow(max(0.,.5+.5*band),5.)*.64);
    c+=vec3(.2,.74,.95)*pow(max(0.,r.y),5.);
    c+=vec3(1.,.87,.69)*smoothstep(.89,.99,sin(7.*r.x+2.*r.z))*smoothstep(-.5,.2,r.y);
    c+=vec3(.42,.7,1.)*edge;
    c+=vec3(.48,.24,.44)*pow(max(0.,-r.x),8.);
    return c;
  }`})

const wave=expression=>()=>fx.shader(
  'float a=atan(q.y,q.x),z=q.z,t=value;value='+expression+';'
)(fx.field.time().add(-1).mul(Math.PI/4))

export const pulse=wave('(.2+.8*pow(.5+.5*sin(2.*t),2.))*(.68+.32*cos(9.*a))')
export const travel=wave('sin(7.*a-4.*t+1.7*z)*(.62+.38*cos(2.*a-2.*t))')
export const turbulence=wave('.56*sin(4.*a+1.6*sin(6.*a+2.*t+z)-2.*t+3.*z)+.28*cos(9.*a+3.*t+4.*z)+.16*sin(15.*a-4.*t-6.*z)')
