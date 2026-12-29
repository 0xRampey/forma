import {PlaneGeometry,Group} from 'three'
import {fx,defineGeometry,defineMaterial,defineComposition} from 'forma-vfx/three'
import {pleats} from '../silk/index.js'

// The local X axis runs from the hinge to the tip. UVs stay attached
// to each petal while the parent rotates, keeping the fine veins stable.
export const petal=defineGeometry({
  name:'petal',parameters:{curl:.34},
  build({curl}){
    const plane=new PlaneGeometry(1,1,78,38)
    const {position,uv}=plane.attributes
    for(let i=0;i<position.count;i++){
      const u=uv.getX(i),v=uv.getY(i)*2-1
      const width=.34*Math.pow(Math.sin(Math.PI*u),.73)*(.62+.68*u)+.002
      position.setXYZ(i,.12+u*1.46,width*v+.29*u*u,
        curl*Math.sin(Math.PI*u)-.16*u*u+.48*width*v*v+.46*v*width*u)
    }
    plane.computeVertexNormals()
    return plane
  }
})

export const nacre=defineMaterial({
  name:'nacre',parameters:{tone:0},
  shader:`
    vec3 shade(Surface s){
      float u=s.uv.x,v=s.uv.y*2.-1.;
      vec3 n=s.normal,r=s.reflection;
      float view=abs(n.z);
      float a=sin(u*4.+v*2.+s.time*.55);
      float stripe=v+.10*a+.12*sin(u*3.2);
      float veins=pow(.5+.5*cos(stripe*119.),7.);
      float silk=.7+.3*cos(stripe*33.+u*4.);
      vec3 blue=vec3(.016,.048,.27),sea=vec3(.055,.8,.94),rose=vec3(1.,.085,.22);
      vec3 body=mix(blue,sea,smoothstep(-.7,1.,r.x+.32*a));
      body=mix(body,vec3(.43,.08,.86),smoothstep(.2,1.,r.y));
      body=mix(body,mix(rose,vec3(1.,.49,.12),.5+.5*r.x),param_tone);
      float light=.09+.85*pow(u,1.4)+.24*pow(1.-view,2.);
      vec3 c=body*light*(.68+.32*silk+.36*veins);
      c+=vec3(.89,.81,1.)*(.38*pow(abs(r.y),8.)+.51*pow(max(0.,1.-abs(r.x-.37)),14.))*u;
      float lip=1.-smoothstep(.0,.035,1.-abs(v));
      float thread=pow(.5+.5*cos(v*22.),48.)*smoothstep(.1,.65,u);
      vec3 gold=vec3(1.,.58,.21);
      c+=gold*(lip*(.38+.75*u)+.26*thread+1.26*exp(-u*7.));
      c+=vec3(.6,.87,1.)*pow(1.-view,5.)*.62;
      return c;
    }`
})

export const whorl=defineComposition({
  name:'whorl',parameters:{tone:0,curl:.34},
  build:({tone,curl})=>fx.compose(
    fx.mesh(petal({curl})).deform(pleats({frequency:23,speed:.42}),.009)
      .material(nacre({tone}))
  )
})

export async function iris(scene){
  const root=new Group(),layers=[],rings=[]
  scene.add(root)
  async function add(plan,parent){
    const layer=await plan.mount(parent)
    layers.push(layer)
    return layer.object
  }
  try{
    const core=await add(fx.compose(fx.star({radius:.255,spin:.2}),
      fx.plasma({radius:.255,height:.4,spin:.38})),root)
    core.position.z=.34
    for(const [index,count] of [13,10,7].entries()){
      const ring=new Group(),hinges=[]
      root.add(ring)
      ring.scale.setScalar([1,.75,.52][index])
      ring.position.z=.056*index
      const plan=whorl({tone:[0,.085,.77][index],curl:.22+.04*index})
      for(let j=0;j<count;j++){
        const pivot=new Group()
        ring.add(pivot)
        pivot.rotation.z=Math.PI*2*j/count
        const blade=await add(plan,pivot)
        hinges.push(blade)
      }
      rings.push({ring,hinges})
    }
  }catch(error){
    layers.forEach(layer=>layer.dispose())
    root.removeFromParent()
    throw error
  }
  let time=0
  return {object:root,update(dt,open){
    time+=dt
    for(const layer of layers)layer.update(dt)
    rings.forEach(({ring,hinges},i)=>{
      ring.rotation.z=i*1.25+time*[.085,-.14,.22][i]+open*.44*(i-1)
      hinges.forEach((blade,j)=>{
        const phase=2*Math.PI*j/hinges.length
        const wave=Math.sin(time*1.65+phase*3.+i*.98)
        const lift=(1-open)*1.04+.095*i+.11*wave
        blade.rotation.set(.14+.26*(1-open)+.14*Math.cos(phase*2+time),-lift,0,'YXZ')
      })
    })
  },dispose(){
    layers.forEach(layer=>layer.dispose())
    root.removeFromParent()
  }}
}
