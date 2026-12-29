import {MathUtils,Vector3} from 'three'
import type {TideOptions} from 'forma'

// Lagrangian strips. Each row follows one patch of the photosphere.
// Columns represent successive parcels leaving that patch.
const rows=128, cols=112, dt=1/96
const smooth=MathUtils.smoothstep
export type Well={center:Vector3;radius:number;options:{mu?:number}}
const tau=Math.PI*2
function random(i:number){const n=Math.sin(i*54.123+7.88)*32468.145;return n-Math.floor(n)}
export const shape={rows,cols}
export function checkTide(o:TideOptions){
  const {radius=1.1,spin=.58,binding=.9,distance=4.3,rate=.32}=o
  if(![radius,spin,binding,distance,rate].every(Number.isFinite)||
    radius<=0||spin<0||spin>1||binding<=0||distance<=radius||rate<=0)
    throw RangeError('Invalid tidal encounter parameters')
}

export class TidalFlow {
  readonly radius:number
  readonly center=new Vector3()
  readonly axis=new Vector3()
  readonly impact=new Vector3()
  readonly position=new Float32Array(3*rows*cols)
  readonly emission=new Float32Array(rows*cols)
  readonly energy=new Float32Array(rows*cols)
  readonly tail=new Float32Array(rows)
  readonly seed=new Float32Array(rows)
  private readonly p=new Float32Array(3*rows*cols)
  private readonly v=new Float32Array(3*rows*cols)
  private readonly state=new Uint8Array(rows*cols)
  private readonly cells=new Int32Array(36*36*10)
  private readonly born=new Float32Array(rows*cols)
  private readonly release=new Float32Array(cols)
  private readonly offsets=new Float32Array(2*rows)
  private readonly core=new Vector3()
  private readonly velocity=new Vector3()
  private key=''
  private clock=0
  private loss=0
  private stripping=0
  private brokenAt=-1
  private pull=0
  private heat=0
  private readonly hit=new Vector3()
  private flash=0
  private active=0
  private mu=0
  private dissipated=0
  mass=1
  strain=0
  luminosity=0
  shock=0
  captured=0
  sinceRupture=0
  shed=0
  readonly options:TideOptions
  readonly well:Well
  constructor(options:TideOptions,well:Well){
    this.options=options
    this.well=well
    checkTide(options)
    this.radius=options.radius??1.1
    for(let i=0;i<rows;i++){
      this.seed[i]=random(i)
      this.tail[i]=i%4===0?-1:1
      // Most strips leave from a narrow neck, with a few near the rim.
      const a=2.4*i,r=.01+.74*random(i+3)**1.75
      this.offsets[i*2]=r*Math.sin(a)
      this.offsets[i*2+1]=r*Math.cos(a)
    }
    for(let j=0;j<cols;j++)this.release[j]=(j+.5)/cols
  }
  private reset(mu:number,d:number,spin:number){
    this.mu=mu
    this.core.set(-d,0,0)
    this.velocity.set(.13*Math.sqrt(mu/d),0,spin*Math.sqrt(mu/d))
    this.clock=this.loss=this.stripping=this.pull=this.heat=this.flash=this.active=this.dissipated=0
    this.brokenAt=-1
    this.state.fill(0)
    this.position.fill(0)
    this.energy.fill(0)
    this.impact.set(0,0,0)
  }
  private shedColumn(j:number){
    const d=this.core.length(),cx=-this.core.x/d,cz=-this.core.z/d
    const r=this.radius*Math.pow(1-this.release[j],.245)
    const k=1+.47*this.pull
    const fracture=smooth(this.release[j],.38,.92)
    const h=r/Math.sqrt(k)*(.91+.24*fracture)
    for(let i=0;i<rows;i++){
      const q=i*cols+j,a=3*q,sign=this.tail[i],seed=this.seed[i]
      const roll=.36*Math.sin(5*this.clock)+.16*Math.cos(11*this.clock+seed*2)
      const y=this.offsets[2*i]*Math.cos(roll)-this.offsets[2*i+1]*Math.sin(roll)
      const z=this.offsets[2*i]*Math.sin(roll)+this.offsets[2*i+1]*Math.cos(roll)
      const nx=Math.sqrt(1-y*y-z*z)
      const interior=1-fracture*(.44+.39*random(i+59))
      const extent=sign*r*nx*(1+(k-1)*(sign>0?.82:.37))*.8*interior
      const drift=sign>0?.056*this.pull*r:0
      this.p[a]=this.core.x+cx*extent-cz*(z*h+drift)
      this.p[a+1]=y*h
      this.p[a+2]=this.core.z+cz*extent+cx*(z*h+drift)
      // Tidal expansion and residual stellar rotation set launch velocity.
      const radial=sign*(.67+.37*seed+this.pull*.43)*(sign>0?1:.67)+fracture*.56
      const sideways=sign*(.49+seed*.38)+z*.14
      this.v[a]=this.velocity.x+cx*radial-cz*sideways
      this.v[a+1]=y*(-.49+fracture*.79)+.11*Math.sin(8*this.clock+6*seed)
      this.v[a+2]=this.velocity.z+cz*radial+cx*sideways
      this.born[q]=this.clock
      this.state[q]=1
    }
  }
  private advance(binding:number){
    const d=this.core.length(),R=this.well.radius
    if(this.loss<1){
      const g=this.mu/(d*d*d)
      const gradient=this.mu*(1/Math.max(d-this.radius,R*.45)**2-1/(d*d))
      // The core resists deformation until the differential pull exceeds
      // its binding acceleration. Cap the release rate to resolve the final breakup.
      this.pull+=(smooth(gradient/binding,.68,3.05)-this.pull)*dt*5
      this.stripping=Math.min(.87,Math.pow(Math.max(0,gradient/binding-.84),.86)*.43)
      this.loss=Math.min(1,this.loss+dt*this.stripping)
      this.velocity.addScaledVector(this.core,-dt*g)
      this.core.addScaledVector(this.velocity,dt)
      if(d<=R)this.loss=1
      if(this.loss>=1)this.brokenAt=this.clock+dt
      while(this.active<cols&&this.release[this.active]<=this.loss)this.shedColumn(this.active++)
    }
    const {p,v,state,cells}=this
    cells.fill(-1)
    this.heat*=Math.exp(-dt*1.28)
    this.flash*=Math.exp(-dt*4.5)
    let heat=0,sx=0,sz=0
    for(let i=0;i<rows;i++){
      for(let j=0;j<this.active;j++){
        const q=i*cols+j
        if(!state[q])continue
        const a=q*3,x=p[a],y=p[a+1],z=p[a+2]
        const r=Math.sqrt(x*x+y*y+z*z)
        if(r<.94*R){
          state[q]=0
          this.position.fill(0,a,a+3)
          this.dissipated++
          continue
        }
        const g=this.mu/(r*r*r),omega=Math.sqrt(g)
        const contact=1-smooth(r/R,1.48,2.84)
        // Blend into a spiral with inward speed about a quarter of orbital speed.
        const drag=contact*omega*2.45
        const dx=omega*(z-.25*x)-v[a],dy=-v[a+1],dz=omega*(-x-.25*z)-v[a+2]
        let dissipation=drag*(dx*dx+dy*dy+dz*dz)*dt
        // Exchange momentum between different streams in the same cell.
        // Convert relative kinetic energy lost in the collision to heat.
        const ix=Math.floor(8*x+18),iy=Math.floor(8*y+5),iz=Math.floor(8*z+18)
        if(ix>=0&&ix<36&&iy>=0&&iy<10&&iz>=0&&iz<36){
          const cell=(iy*36+iz)*36+ix,other=cells[cell]
          cells[cell]=a
          if(other>=0&&Math.abs(other-a)>cols*3){
            const du=v[other]-v[a],dv=v[other+1]-v[a+1],dw=v[other+2]-v[a+2]
            const relative=du*du+dv*dv+dw*dw
            const mix=.018
            if(relative>.35){
              v[a]+=mix*du;v[a+1]+=mix*dv;v[a+2]+=mix*dw
              v[other]-=mix*du;v[other+1]-=mix*dv;v[other+2]-=mix*dw
              const shock=mix*(1-mix)*relative
              dissipation+=shock
              this.energy[other/3]+=.14*shock
            }
          }
        }
        heat+=dissipation
        sx+=dissipation*x;sz+=dissipation*z
        this.energy[q]=this.energy[q]*.94+.15*dissipation
        // Short-range coupling along a strip. Large gaps open into separate fragments.
        for(let k=0;k<3;k++){
          let force=0
          if(j>0&&state[q-1]){
            const gap=p[a+k-3]-p[a+k]
            force=2*gap+.35*(v[a+k-3]-v[a+k])
            if(k===1)force+=.38*Math.sin(this.clock*6+this.seed[i]*tau+1.8*x+z)
          }
          v[a+k]+=dt*(-g*p[a+k]+drag*(k===0?dx:k===1?dy:dz)+force)
          p[a+k]+=dt*v[a+k]
        }
      }
    }
    if(heat>.0001){
      this.impact.lerp(this.hit.set(sx/heat,0,sz/heat),.25)
      const energy=heat/(rows*cols)
      this.heat+=energy
      this.flash+=energy
    }
    this.clock+=dt
  }
  update(seconds:number){
    const {distance=4.3,spin=.58,binding=.9,rate=.32}=this.options
    const mu=this.well.options.mu??12
    if(!Number.isFinite(seconds)||seconds<0||!Number.isFinite(rate)||rate<=0||!Number.isFinite(mu)||mu<=0)
      throw RangeError('Invalid encounter time, rate or gravity')
    const key=[distance,spin,binding,mu].join('/')
    const t=seconds*rate
    if(key!==this.key||t<this.clock-1e-8){
      checkTide(this.options)
      if(distance<=this.radius+this.well.radius)throw RangeError('Star starts inside capture radius')
      this.reset(mu,distance,spin)
      this.key=key
    }
    // Stop doing work after an encounter. Bound the cost of far-future seeks.
    const end=Math.min(t,25)
    while(this.clock+dt<=end+1e-9)this.advance(binding)
    const f=Math.max(0,end-this.clock)
    this.center.copy(this.core).addScaledVector(this.velocity,this.loss<1?f:0).add(this.well.center)
    this.axis.subVectors(this.well.center,this.center).normalize()
    this.mass=Math.max(0,1-this.loss-this.stripping*f)
    this.sinceRupture=this.brokenAt<0?0:Math.max(0,(end-this.brokenAt)/rate)
    this.strain=this.pull
    this.luminosity=1-Math.exp(-this.heat*1.05)
    this.shock=1-Math.exp(-this.flash*2.7)
    this.shed=1-this.mass
    this.captured=this.dissipated/(rows*cols)
    for(let i=0;i<rows;i++){
      for(let j=0;j<cols;j++){
        const q=i*cols+j,a=3*q
        const alive=this.state[q]
        const age=end-this.born[q]
        this.emission[q]=alive?smooth(age,0,.056)*(1-smooth(age,.53,1.83))*
          (1+smooth(this.release[j],.43,.8)*1.42*(1-smooth(age,.14,.62))):0
        if(alive){
          for(let k=a;k<a+3;k++)this.position[k]=this.p[k]+this.v[k]*f
        }
      }
    }
  }
}
