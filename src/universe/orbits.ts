import {fx} from 'forma'
import * as T from 'three'

// In scene units. One fixed star, no forces between satellites.
// Velocity Verlet keeps changes in the central mass continuous.
export function step(p:T.Vector3, v:T.Vector3, mu:number, dt:number){
  const kick=()=>{
    const r2=p.lengthSq()+.0025
    v.addScaledVector(p,-.5*dt*mu/(r2*Math.sqrt(r2)))
  }
  kick()
  p.addScaledVector(v,dt)
  kick()
}

export function orbits(input={gravity:1}){
  const mu=11
  function body(r:number, phase:number, tilt:number){
    const p=new T.Vector3(r,0,0)
    const v=new T.Vector3(0,0,Math.sqrt(mu/r))
    for(const vector of [p,v]){
      vector.applyAxisAngle(new T.Vector3(0,1,0),phase)
      vector.applyAxisAngle(new T.Vector3(1,0,0),tilt)
    }
    return {p,v,start:p.clone(),velocity:v.clone()}
  }
  const worlds=[body(2.32,2.6,.08),body(4.15,3.92,-.06),body(6.45,.85,.09)]
  const bodies=[...worlds]
  const lightPosition:[number,number,number]=[0,0,0]
  const dust=fx.define({
    name:'orbital-debris',
    parameters:{count:2600},
    build({count}){
      bodies.length=worlds.length
      let seed=762
      const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
      for(let i=0;i<count;i++){
        bodies.push(body(2.9+.56*random(),random()*Math.PI*2,(random()-.5)*.104))
      }
      const points=new T.BufferAttribute(new Float32Array(3*count),3)
      const geometry=new T.BufferGeometry().setAttribute('position',points)
      const material=new T.PointsMaterial({size:.022,color:0xffcba2,transparent:true,opacity:.42,
        blending:T.AdditiveBlending,depthWrite:false})
      const object=new T.Points(geometry,material)
      object.frustumCulled=false
      return {object,update(){
        for(let i=0;i<count;i++){
          const {x,y,z}=bodies[worlds.length+i].p
          points.setXYZ(i,x,y,z)
        }
        points.needsUpdate=true
      },dispose(){geometry.dispose();material.dispose()}}
    }
  })

  // Create a fresh orbits() for every independently running system.
  // Trace actual past positions, so changing gravity never redraws history.
  const paths=fx.define({name:'trajectories',build(){
    const n=360
    const object=new T.Group()
    const lines=worlds.map(({p},i)=>{
      const attr=new T.BufferAttribute(new Float32Array(n*3),3)
      const colors=new T.BufferAttribute(new Float32Array(n*3),3)
      const c=new T.Color([0xff8250,0x75cfff,0xffdc9c][i])
      for(let j=0;j<n;j++){
        attr.setXYZ(j,p.x,p.y,p.z)
        const a=.66*(1-j/n)**1.25
        colors.setXYZ(j,c.r*a,c.g*a,c.b*a)
      }
      const geo=new T.BufferGeometry().setAttribute('position',attr).setAttribute('color',colors)
      const mat=new T.LineBasicMaterial({vertexColors:true,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
      const line=new T.Line(geo,mat)
      line.frustumCulled=false
      object.add(line)
      return {attr,geo,mat}
    })
    let acc=0,tick=0
    return {object,update({delta}){
      const h=1/120
      acc+=Math.min(delta,.1)
      while(acc>=h){
        for(const b of bodies){
          step(b.p,b.v,mu*input.gravity,h)
          // Re-seed bodies that hit the star or escape the visible system.
          if(b.p.lengthSq()<1.12||b.p.lengthSq()>160){
            b.p.copy(b.start)
            b.v.copy(b.velocity)
            const index=worlds.indexOf(b)
            if(index>=0)for(let j=0;j<n;j++)lines[index].attr.setXYZ(j,b.p.x,b.p.y,b.p.z)
          }
        }
        if(++tick%5===0)lines.forEach(({attr},i)=>{
          attr.array.copyWithin(3,0,3*(n-1))
          const {x,y,z}=worlds[i].p
          attr.setXYZ(0,x,y,z)
          attr.needsUpdate=true
        })
        acc-=h
      }
    },dispose(){for(const line of lines){line.geo.dispose();line.mat.dispose()}}}
  }})
  const track=(i:number)=>(_:number,out:T.Vector3)=>out.copy(worlds[i].p)
  return fx.compose(
    paths(), dust(),
    fx.planet({lightPosition,radius:.21,motion:track(0),storm:true}),
    fx.planet({lightPosition,radius:.46,motion:track(1),tilt:.23,storm:true,
      palette:['#112042','#377cb1','#c0fcff']}),
    fx.planet({lightPosition,radius:.72,motion:track(2),rings:true,tilt:-.37,
      palette:['#8c5745','#dea576','#fff6de']})
  )
}
