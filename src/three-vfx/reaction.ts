type Child={object:T.Object3D;step?(delta:number):void;update?(seconds:number):void;dispose():void}
type LayerInput={state:{value:T.Texture}}
import * as T from 'three'

// Periodic Gray–Scott field. One texel holds concentrations A and B.
const evolve=`
varying vec2 v;
uniform sampler2D state;
uniform vec2 brush,cell;
uniform float feed,kill;
uniform bool reset,paint;
vec2 tap(float x,float y){return texture2D(state,v+cell*vec2(x,y)).rg;}
void main(){
  vec2 c=tap(0.,0.);
  vec2 lap=.2*(tap(1.,0.)+tap(-1.,0.)+tap(0.,1.)+tap(0.,-1.))
          +.05*(tap(1.,1.)+tap(-1.,1.)+tap(1.,-1.)+tap(-1.,-1.))-c;
  float r=c.x*c.y*c.y;
  c+=vec2(1.,.5)*lap+vec2(feed*(1.-c.x)-r,r-(kill+feed)*c.y);
  if(reset){
    vec2 p=floor(v/cell/6.);
    float n=fract(sin(dot(p,vec2(98.3,51.72)))*13491.);
    c=n>.76?vec2(.4,.7):vec2(1.,0.);
  }
  if(paint){
    float d=length((fract(v-brush+.5)-.5)/cell);
    c=mix(c,vec2(.08,.92),1.-smoothstep(6.,12.,d));
  }
  gl_FragColor=vec4(clamp(c,0.,1.),0.,1.);
}`

export function reaction({id='skin',feed=.037,kill=.06,rate=160}={},...layers:((input:LayerInput)=>Child)[]){
  if(![feed,kill,rate].every(Number.isFinite)||feed<0||kill<0||rate<0)throw RangeError('Invalid reaction settings')
  return {kind:'component',type:'reaction',options:{id},refs:[],createField({renderer,fields}:{renderer:T.WebGLRenderer;fields:Map<string,unknown>}){
    if(!renderer||!('isWebGLRenderer' in renderer)||!renderer.extensions.has('EXT_color_buffer_float'))
      throw Error('Reaction requires WebGL 2 and floating point render targets')
    const width=768,height=96
    const target=()=>new T.WebGLRenderTarget(width,height,{type:T.HalfFloatType,depthBuffer:false,
      wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping})
    let a=target(),b=target(),remaining=0
    const state={value:a.texture},object=new T.Group(),children:Child[]=[]
    const u={state,cell:{value:new T.Vector2(1/width,1/height)},brush:{value:new T.Vector2()},
      feed:{value:feed},kill:{value:kill},reset:{value:true},paint:{value:false}}
    const pass=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:u,
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position,1.);}',
      fragmentShader:evolve,depthTest:false,depthWrite:false}))
    pass.frustumCulled=false
    const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
    function advance(n:number){
      const previous=renderer.getRenderTarget()
      try{
        for(let i=0;i<n;i++){
          renderer.setRenderTarget(b)
          renderer.render(pass,camera)
          state.value=b.texture
          ;[a,b]=[b,a]
          u.reset.value=u.paint.value=false
        }
      }finally{renderer.setRenderTarget(previous)}
    }
    function dispose(){
      fields.delete(id)
      children.forEach(c=>c.dispose())
      for(const x of [pass.geometry,pass.material,a,b])x.dispose()
    }
    try{
      advance(520)
      for(const layer of layers){
        const child=layer({state})
        children.push(child)
        object.add(child.object)
      }
    }catch(e){dispose();throw e}
    fields.set(id,{object,state,rates(f:number,k:number){
      if(![f,k].every(Number.isFinite)||f<0||k<0)throw RangeError('Invalid reaction rates')
      u.feed.value=f
      u.kill.value=k
    },seed(x:number,y:number){
      if(![x,y].every(Number.isFinite))throw RangeError('Expected finite UV coordinates')
      u.brush.value.set(x,y)
      u.paint.value=true
    }})
    return {object,center:object.position,radius:1,dispose,update(time:number,fade:number,delta:number){
      remaining+=Math.min(delta,.1)*rate
      const n=Math.floor(remaining)
      remaining-=n
      if(n)advance(n)
      for(const child of children)child.update?.(time)
    }}
  }}
}

// Any UV-mapped geometry can read the same state for relief and radiance.
export function membrane({material='pearl',geometry=()=>new T.TorusKnotGeometry(1,.36,640,96)}={}){
  if(!['pearl','basalt'].includes(material))throw RangeError('Unknown skin')
  return ({state}:LayerInput)=>{
    const surface=new T.ShaderMaterial({uniforms:{state,basalt:{value:material==='basalt'}},
      vertexShader:`
      varying vec2 v;
      varying vec3 p;
      uniform sampler2D state;
      uniform bool basalt;
      void main(){
        v=uv;
        float b=texture2D(state,v).g;
        float relief=basalt?-.055*smoothstep(.09,.32,b):.07*b;
        p=(modelViewMatrix*vec4(position+normal*relief,1.)).xyz;
        gl_Position=projectionMatrix*vec4(p,1.);
      }`,
      fragmentShader:`
      varying vec2 v;
      varying vec3 p;
      uniform sampler2D state;
      uniform bool basalt;
      void main(){
        vec2 c=texture2D(state,v).rg;
        // Periodic microstructure follows the UVs as the host rotates.
        vec2 q=v*6.2831853*vec2(128.,16.);
        float rock=0.;
        for(int i=0;i<4;i++){
          rock+=sin(q.x+sin(q.y))*cos(q.y+cos(q.x))/float(i+1);
          q=mat2(2.,1.,-1.,2.)*q;
        }
        float b=c.y+(basalt?.031:.008)*rock;
        vec3 eye=normalize(-p);
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        vec3 dx=dFdx(p),dy=dFdy(p);
        vec3 grad=(cross(dy,n)*dFdx(b)+cross(n,dx)*dFdy(b))/max(1.e-8,length(cross(dx,dy)));
        n=normalize(n+(basalt?.09:-.045)*grad);
        float rim=pow(1.-clamp(dot(n,eye),0.,1.),2.3);
        vec3 light=normalize(vec3(-.5,.8,.6));
        float diffuse=max(0.,dot(light,n));
        float spec=pow(max(0.,dot(n,normalize(light+eye))),48.);
        float edge=exp(-2800.*(b-.19)*(b-.19))+.36*exp(-5600.*(b-.09)*(b-.09));
        vec3 col;
        if(basalt){
          float heat=smoothstep(.16,.43,b);
          vec3 lava=mix(vec3(1.3,.016,.001),vec3(3.,.68,.04),heat);
          col=vec3(.021,.025,.04)*(.28+diffuse)*(.85+.44*rock)+lava*smoothstep(.26,.38,b)
            +vec3(.13,.17,.28)*spec+rim*vec3(.28,.041,.006);
        }else{
          vec3 shell=mix(vec3(.009,.085,.14),vec3(.12,.015,.23),smoothstep(.02,.28,b));
          col=shell*(.25+1.7*diffuse)+vec3(.04,1.15,.93)*edge*(.45+diffuse)
            +vec3(.19,.74,1.)*rim+vec3(.77,.91,1.)*spec*.88
            +vec3(.47,.07,.85)*smoothstep(.3,.45,b);
        }
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`})
    const object=new T.Mesh(geometry(),surface)
    object.name=material
    return {object,dispose(){surface.dispose();object.geometry.dispose()}}
  }
}
