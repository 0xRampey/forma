import * as T from 'three'
import {materialSource} from './material.ts'
import {resolveMaterial} from './finishes.ts'

// Rasterize once, then sweep distances in both directions. The red channel
// encodes signed distance in em units. The shader reuses it for all finishes.
function glyphField(text:string,font:string){
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d')!
  const face=(px:number)=>'900 '+px+'px '+font
  c.font=face(200)
  const em=Math.min(400,Math.floor(3600/(1+c.measureText(text).width/200)))
  c.font=face(em)
  const m=c.measureText(text),pad=Math.ceil(.18*em)
  const w=canvas.width=Math.ceil(m.actualBoundingBoxLeft+m.actualBoundingBoxRight)+2*pad
  const h=canvas.height=Math.ceil(m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)+2*pad
  c.font=face(em)
  c.lineWidth=.038*em
  c.lineJoin='round'
  c.strokeText(text,pad+m.actualBoundingBoxLeft,pad+m.actualBoundingBoxAscent)
  c.fillText(text,pad+m.actualBoundingBoxLeft,pad+m.actualBoundingBoxAscent)
  const alpha=c.getImageData(0,0,w,h).data
  const d=new Float32Array(w*h)
  const inside=(i:number)=>alpha[4*i+3]>127
  for(let i=0;i<d.length;i++){
    const a=inside(i)
    d[i]=a!==inside(i-1)||a!==inside(i+1)||a!==inside(i+w)||a!==inside(i-w) ? .5 : 1e5
  }
  for(const dir of [1,-1]){
    for(let row=1;row<h-1;row++)for(let col=1;col<w-1;col++){
      const i=dir>0?row*w+col:d.length-1-row*w-col,j=i-dir*w
      d[i]=Math.min(d[i],d[i-dir]+1,d[j]+1,d[j-1]+1.4142,d[j+1]+1.4142)
    }
  }
  // Smooth the distance gradient before deriving specular normals.
  for(let i=0;i<d.length;i++)d[i]=(inside(i)?1:-1)*Math.min(.18,d[i]/em)
  const scratch=new Float32Array(d.length)
  const radius=Math.max(1,Math.round(.008*em))
  for(let pass=0;pass<3;pass++){
    for(let y=0;y<h;y++){
      let sum=0
      for(let x=0;x<w;x++){
        const i=y*w+x
        sum+=d[i]
        if(x>2*radius)sum-=d[i-2*radius-1]
        if(x>=2*radius)scratch[i-radius]=sum/(2*radius+1)
      }
    }
    for(let x=radius;x<w-radius;x++){
      let sum=0
      for(let y=0;y<h;y++){
        const i=y*w+x
        sum+=scratch[i]
        if(y>2*radius)sum-=scratch[i-(2*radius+1)*w]
        if(y>=2*radius)d[i-radius*w]=sum/(2*radius+1)
      }
    }
  }
  const pixels=new Uint16Array(w*h)
  for(let i=0;i<d.length;i++)pixels[i]=T.DataUtils.toHalfFloat(d[i])
  const tex=new T.DataTexture(pixels,w,h,T.RedFormat,T.HalfFloatType)
  tex.minFilter=tex.magFilter=T.LinearFilter
  tex.flipY=true;tex.needsUpdate=true
  return {tex,size:new T.Vector2(w/em,h/em)}
}
export function typeLayer({text,font='Arial, sans-serif',magnet,material='chrome'}:{text:string;font?:string;magnet?:import('forma').Magnet;material?:Parameters<typeof resolveMaterial>[0]}){
  const {tex,size}=glyphField(text,font)
  const u={glyph:{value:tex},size:{value:size},mouse:{value:new T.Vector3()},clock:{value:0}}
  const shader=materialSource(resolveMaterial(material),u)
  const mat=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
    vertexShader:`varying vec2 st;
    void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
    uniform sampler2D glyph;
    uniform vec2 size;
    uniform vec3 mouse;
    uniform float clock;
    ${shader}
    varying vec2 st;
    vec2 shape(vec2 p){
      vec2 diff=mouse.xy-p;
      float f=mouse.z*exp(-dot(diff,diff)*14.);
      vec2 q=p-diff*.59*f;
      float d=texture2D(glyph,q/size+.5).r;
      float t=clock*.83;
      float wave=sin(11.*p.x+6.*p.y+t)*cos(7.*p.y-1.3*t)+.34*cos(19.*p.y-7.*p.x+t);
      vec2 k=p+vec2(.013*sin(t+p.y*11.),.015*cos(p.x*13.-t));
      float spike=pow(max(0.,cos(k.x*35.)*cos(k.y*35.)),3.);
      d+=.0035*wave+f*(.006+.024*spike);
      float z=.066*(1.-exp(-max(d,0.)*28.))+.011*wave+f*(.072*spike+.087);
      return vec2(d,z);
    }
    void main(){
      vec2 p=(st-.5)*size;
      vec2 s=shape(p);
      float aa=max(.0007,fwidth(s.x));
      float mask=smoothstep(-aa,aa,s.x);
      if(mask<=.001){
        float halo=.25*exp(min(0.,shape(p+vec2(-.002,.012)).x)*80.);
        gl_FragColor=vec4(vec3(.08,.05,.14),halo);
        return;
      }
      vec2 e=vec2(.009,0.);
      vec2 slope=vec2(shape(p+e).y-shape(p-e).y,shape(p+e.yx).y-shape(p-e.yx).y);
      vec3 n=normalize(vec3(-slope,.018));
      vec3 r=reflect(normalize(vec3(p*.12,-1.)),n);
      vec3 c=shade(Surface(p,st,n,r,s.x,clock,mouse));
      gl_FragColor=vec4(c,mask);
      #include <colorspace_fragment>
    }`})
  mat.addEventListener('dispose',()=>tex.dispose())
  const mesh=new T.Mesh(new T.PlaneGeometry(size.x,size.y),mat)
  const goal=new T.Vector3()
  let last=0
  return {mesh,update(t:number){
    u.clock.value=t
    goal.set((magnet?.x??0)*size.x/2,(magnet?.y??0)*size.y/2,magnet?.z??0)
    u.mouse.value.lerp(goal,1-Math.exp(-13*Math.max(0,t-last)))
    last=t
  }}
}
