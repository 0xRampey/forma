import * as T from 'three'

// Sample the current along the stem. Integrate tangent angles instead of
// translating vertices so roots stay pinned and each segment keeps its length.
export function fronds({count=180,height=.38,color='#47ffda',base='#06224e'}={}){
  if(!Number.isInteger(count)||count<1||count>2000||!Number.isFinite(height)||height<=0)
    throw RangeError('Invalid frond count or height')
  return ({velocity,aspect}:import('./fluid').LayerInput)=>{
    const geometry=new T.PlaneGeometry(1,1,1,24)
    const material=new T.ShaderMaterial({
      side:T.DoubleSide,transparent:true,depthWrite:false,
      uniforms:{velocity,aspect:{value:aspect},height:{value:height},
        tip:{value:new T.Color(color)},root:{value:new T.Color(base)}},
      vertexShader:`
      uniform sampler2D velocity;
      uniform float aspect,height;
      varying float h,edge,force,depth;
      float hash(float x){return fract(sin(x*72.43)*15731.73);}
      void main(){
        float id=float(gl_InstanceID)+1.;
        h=uv.y;
        edge=uv.x*2.-1.;
        depth=hash(id*1.63);
        float x=hash(id);
        float len=height*(.48+.66*hash(id*9.1))*(.65+.35*depth);
        len*=.68+.32*smoothstep(.0,.42,abs(x-.5));
        vec2 pos=vec2(x,-.012);
        float lean=(hash(id*2.91)-.5)*.65;
        float angle=lean;
        force=0.;
        for(int j=0;j<24;j++){
          if(float(j)>=h*24.-.5)break;
          float s=(float(j)+.5)/24.;
          vec2 flow=texture2D(velocity,pos).xy;
          float bend=flow.x*.024/(1.+abs(flow.y)*.006);
          angle=mix(angle,lean+.21*sin(6.*s+id)+1.55*atan(bend),.18);
          force+=length(flow)/760.;
          pos+=vec2(sin(angle)/aspect,cos(angle))*len/24.;
        }
        float width=(.0018+.006*hash(id*8.21))*pow(max(.0,1.-h),.6);
        pos+=edge*width*vec2(cos(angle)/aspect,-sin(angle));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pos*2.-1.,depth*.01,1.);
      }`,
      fragmentShader:`
      varying float h,edge,force,depth;
      uniform vec3 root,tip;
      void main(){
        float vein=exp(-13.*abs(edge));
        float lit=clamp(force,0.,1.);
        vec3 albedo=mix(root,tip,pow(h,3.)*(.23+.77*lit));
        albedo*=.25+.6*depth+.28*edge+.32*vein;
        albedo+=tip*(.2+lit)*smoothstep(.87,.99,h);
        gl_FragColor=vec4(albedo,.84);
        #include <colorspace_fragment>
      }`})
    const object=new T.InstancedMesh(geometry,material,count)
    object.frustumCulled=false
    object.name='fronds'
    object.renderOrder=1
    return {object,dispose(){object.dispose();geometry.dispose();material.dispose()}}
  }
}

// Stylized shafts on the same plane. Local flow refracts the light pattern.
export function shafts({color='#2098ad'}={}){
  return ({velocity}:import('./fluid').LayerInput)=>{
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{velocity,tint:{value:new T.Color(color)}},
      vertexShader:`varying vec2 p;
        void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`
      varying vec2 p;
      uniform vec3 tint;
      uniform sampler2D velocity;
      void main(){
        vec2 u=texture2D(velocity,p).xy;
        float x=p.x+.31*(1.-p.y)+.00024*(u.x+.31*u.y);
        float f=.5+.22*cos(54.*x)+.14*sin(97.*x)+.10*cos(168.*x)+.04*sin(244.*x);
        float light=exp(-6.*(x-.55)*(x-.55)-3.4*(1.-p.y));
        gl_FragColor=vec4(tint*light*(.04+.6*f*f*f),1.);
        #include <colorspace_fragment>
      }`})
    const object=new T.Mesh(new T.PlaneGeometry(2,2),material)
    object.name='shafts'
    object.renderOrder=-1
    return {object,dispose(){object.geometry.dispose();material.dispose()}}
  }
}
