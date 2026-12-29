import * as T from 'three'

// One double precision orbit per view. GPU fragments carry small offsets
// from that orbit so nearby pixels keep distinct coordinates at high zoom.
export function referenceOrbit(data:Float32Array,x:number,y:number){
  let a=0,b=0
  for(let i=0;i<data.length/4;i++){
    data[4*i]=a
    data[4*i+1]=b
    if(a*a+b*b>16)return i
    const next=a*a-b*b+x
    b=2*a*b+y
    a=next
  }
  return data.length/4-1
}

export function mandelbrot(){
  const data=new Float32Array(1025*4)
  const orbit=new T.DataTexture(data,1025,1,T.RGBAFormat,T.FloatType)
  orbit.minFilter=orbit.magFilter=T.NearestFilter
  const uniforms={orbit:{value:orbit},end:{value:0},span:{value:1},limit:{value:256},hue:{value:0},aspect:{value:1}}
  const material=new T.ShaderMaterial({uniforms,depthWrite:false,
    vertexShader:`varying vec2 plane;
    void main(){plane=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
    varying vec2 plane;
    uniform sampler2D orbit;
    uniform int end,limit;
    uniform float span,hue,aspect;
    vec2 product(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
    vec3 ink(float x){
      float f=fract(x);
      vec3 a=vec3(.008,.014,.054),b=vec3(.065,.14,.41);
      vec3 c=vec3(.08,.79,.92),d=vec3(1.,.92,.73),e=vec3(1.,.32,.071);
      vec3 col=mix(a,b,smoothstep(.0,.28,f));
      col=mix(col,c,smoothstep(.25,.51,f));
      col=mix(col,d,smoothstep(.51,.63,f));
      col=mix(col,e,smoothstep(.63,.81,f));
      return mix(col,a,smoothstep(.81,1.,f));
    }
    void main(){
      vec2 dc=plane*vec2(aspect,1.)*span;
      vec2 z=vec2(0.),delta=z,ref=z,der=z;
      float m=0.;
      int j=0;
      vec3 col=vec3(.004,.008,.025);
      for(int i=0;i<1024;i++){
        if(i>=limit)break;
        der=product(2.*z,der)+vec2(1.,0.);
        if(dot(der,der)>1.e29)der*=1.e-12;
        delta=product(2.*ref+delta,delta)+dc;
        j++;
        ref=texelFetch(orbit,ivec2(j,0),0).xy;
        z=ref+delta;
        m=dot(z,z);
        if(m>256.){
          float count=float(i)+2.-log2(.5*log(m));
          vec2 normal=normalize(product(z,vec2(der.x,-der.y)));
          float lit=.64+.36*dot(normal,vec2(.6,.8));
          float color=.155*log2(1.+max(count,0.))+.029*count+hue;
          col=ink(color)*lit+vec3(.09,.14,.19)*pow(lit,14.);
          break;
        }
        // Rebase when cancellation is likely or the reference has escaped.
        if(j>=end||m<dot(delta,delta)){j=0;ref=vec2(0.);delta=z;}
      }
      gl_FragColor=vec4(col,1.);
    }`})
  const object=new T.Mesh(new T.PlaneGeometry(2,2),material)
  let x:number,y:number
  return {object,update(t:number,dt:number,p:Record<string,number>){
    if(p.x!==x||p.y!==y){
      x=p.x;y=p.y
      uniforms.end.value=referenceOrbit(data,x,y)
      orbit.needsUpdate=true
    }
    uniforms.span.value=3/Math.pow(2,p.zoom)
    uniforms.hue.value=p.hue
    uniforms.limit.value=Math.round(p.iterations)
    uniforms.aspect.value=p.aspect
    object.scale.x=p.aspect
  },dispose(){
    object.removeFromParent()
    object.geometry.dispose()
    material.dispose()
    orbit.dispose()
  }}
}
