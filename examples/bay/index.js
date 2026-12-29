import {OrthographicCamera,PlaneGeometry,Scene,WebGLRenderer} from 'three'
import {defineMaterial,defineGeometry,defineComposition,fx} from 'forma-vfx/three'

// The integral of a time-varying breeze drives advection. A change of wind
// speed affects future travel, without teleporting existing clouds.
export function wind(){
  const signal={x:0,y:0,z:0}
  let distance=0
  function sample(x){
    return signal.z*(.76+.23*Math.sin(8*x-distance*1.8)+.15*Math.sin(16*x-distance*2.7))
  }
  return {signal,sample,update(dt,strength){
    if(!Number.isFinite(dt)||dt<0||!Number.isFinite(strength))throw RangeError('Invalid wind input')
    signal.z+=(strength-signal.z)*(1-Math.exp(-4*dt))
    distance+=dt*signal.z
    signal.x=distance
    signal.y=sample(.6)
  }}
}
const sheet=defineGeometry({name:'water-plane',build:()=>new PlaneGeometry(2,2)})
// Short, crossing wave trains sampled in perspective. The palette and
// reflected sun are configurable, independent of bridge and shoreline.
export const ripples=defineMaterial({
  name:'ripples',parameters:{sun:.61,aspect:1.9},
  shader:`
    float hashWave(vec2 p){
      vec3 p3=fract(vec3(p.xyx)*.1031);
      p3+=dot(p3,p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
    float noiseWave(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hashWave(i),hashWave(i+vec2(1,0)),f.x),
        mix(hashWave(i+vec2(0,1)),hashWave(i+1.),f.x),f.y);
    }
    vec3 shade(Surface s){
      float d=1.-s.uv.y;
      float x=(s.uv.x-param_sun)*param_aspect;
      float phase=s.pointer.x,wind=s.pointer.z,light=s.pointer.y;
      float gust=wind*(.76+.23*sin(8.*s.uv.x-phase*1.8)+.15*sin(16.*s.uv.x-phase*2.7));
      float t=s.time*.18+phase*1.42;
      vec2 p=vec2(x*16./(.48+d),log(.32+d)*59.);
      float swell=noiseWave(p*.16-vec2(.48*t,-.24*t));
      p.y+=swell*2.6;
      float wave=noiseWave(p-vec2(.97*t,.53*t))-.5;
      wave+=.49*(noiseWave(p*vec2(2.4,1.6)+vec2(-t*.7,t*.53))-.5);
      wave+=.18*sin(p.y*2.3+t+wave*4.);
      float chop=.17+.9*gust;
      float h=wave*chop;
      float path=exp(-pow(abs((x+.09*h)/(.066+.12*d+.065*gust)),2.));
      vec3 deep=mix(vec3(.91,.32,.39),vec3(.065,.034,.16),pow(d,.72));
      vec3 sky=vec3(1.,.44,.36);
      vec3 c=mix(deep,sky,clamp(.10+.77*h+.19*(swell-.5),0.,.86));
      c+=vec3(.28,.12,.09)*smoothstep(.18,.48,h);
      c*=mix(vec3(.64,.71,.91),vec3(1.),min(1.,light));
      c=mix(c,vec3(1.,.55,.23),min(.85,.49*light*path));
      c+=light*vec3(.23,.08,.008)*exp(-abs(x)*3.)*(1.-d);
      float sparkle=(.24+.76*min(1.,gust))*smoothstep(.15,.31,wave+.07*sin(p.y+t))*path;
      c+=vec3(1.6,.94,.44)*sparkle*light;
      return c;
    }`
})
// The three channels carry wind travel, light intensity and wind strength.
export function water(breeze,light={value:1}){
  const input={
    get x(){return breeze.signal.x},
    get y(){return light.value},
    get z(){return breeze.signal.z}
  }
  return defineComposition({
    name:'sunlit-water',parameters:{sun:.61,aspect:1.9},
    build:params=>fx.compose(fx.mesh(sheet(),{magnet:input}).material(ripples(params)))
  })
}
export async function bayEffects(){
  const breeze=wind(),scene=new Scene(),camera=new OrthographicCamera(-1,1,1,-1,.1,5)
  camera.position.z=2
  const renderer=new WebGLRenderer({antialias:false,alpha:false})
  const light={value:1}
  let warming=false,strength=0,sunlight=1,fogTime=0
  const air=(_,dt)=>{if(!warming)breeze.update(dt,strength);return breeze}
  const sun=()=>sunlight
  const plan=water(breeze,light)
  let instance,serial=0
  async function resize(w,h,ratio){
    const id=++serial
    const next=await fx.compose(
      fx.bind(air,wind=>{fogTime=wind.signal.x*3.6}),
      fx.bind(sun,value=>{light.value=value}),
      plan({sun:w/h<1.12 ? .46:.61,aspect:w/h})
    ).mount(scene)
    if(id!==serial){next.dispose();return}
    instance?.dispose()
    instance=next
    warming=true
    try{instance.update(1)}finally{warming=false}
    renderer.setSize(Math.ceil(w*ratio),Math.ceil(h*.265*ratio),false)
  }
  return {
    resize,
    update(dt,nextWind,nextLight=1){
      strength=nextWind
      sunlight=nextLight
      instance?.update(dt)
    },
    illuminate(ctx,w,h,x,y,r){
      const energy=light.value
      ctx.save()
      ctx.beginPath()
      ctx.rect(0,0,w,.735*h)
      ctx.clip()
      if(energy<1){
        ctx.fillStyle='rgba(51,32,100,'+(.55*(1-energy))+')'
        ctx.fillRect(0,0,w,h)
      }
      ctx.globalCompositeOperation='screen'
      function halo(horizontal,vertical,color,opacity){
        ctx.save()
        ctx.translate(x,y)
        ctx.scale(horizontal*r,vertical*r)
        const glow=ctx.createRadialGradient(0,0,0,0,0,1)
        glow.addColorStop(0,color)
        glow.addColorStop(1,color+'00')
        ctx.fillStyle=glow
        ctx.globalAlpha=Math.min(1,opacity*energy)
        ctx.fillRect(-1,-1,2,2)
        ctx.restore()
      }
      halo(5.8,4.3,'#ff5931',.69)
      halo(2.2,2.2,'#ffac42',.89)
      halo(1.35,1.35,'#fffacb',.93)
      ctx.restore()
    },
    get fogTime(){return fogTime},
    water(ctx,w,h,time,shift){
      renderer.render(scene,camera)
      const y0=.735*h
      ctx.drawImage(renderer.domElement,0,y0,w,h-y0)
      // Reflections track the bridge piers, including the pointer parallax.
      ctx.save()
      for(const [x0,base,scale] of [[w/h<1.12 ? .16:.385,.758,.65],[w/h<1.12 ? .782:.812,.826,1]]){
        const x=x0*w+shift*6*scale
        for(let i=0;i<h*(1-base);i++){
          const a=breeze.signal.x,rough=breeze.sample(x0)
          const dx=(1+rough*7)*(Math.sin(i*.37+a*1.9)+.56*Math.cos(i*1.7-a*2.1))
          ctx.globalAlpha=.48*Math.exp(-i/(.095*h))*(.74+.26*Math.sin(i*1.9+a))
          ctx.fillStyle='#522449'
          ctx.fillRect(x+dx-h*.035*scale,base*h+i,h*.07*scale,1)
        }
      }
      ctx.restore()
    },
    trees(ctx,trees,w,h){
      const bottom=trees.height
      for(let i=0;i<72;i++){
        const v=i/72
        const y=.72+.28*v
        for(const side of [0,1]){
          const offset=h*.014*breeze.sample(side)*(1-v)**2
          ctx.drawImage(trees,side*trees.width/2,y*bottom,trees.width/2,.28*bottom/72,
            side*w/2+offset,y*h,w/2,.28*h/72+.6)
        }
      }
    },
    dispose(){serial++;instance?.dispose();renderer.dispose()}
  }
}
