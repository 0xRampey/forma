import * as T from 'three'

// A radial height field with a magnetic lobe. The signal is a mutable
// view-space direction, so the host can drive it from touch, mouse or data.
type MetalOptions = NonNullable<Parameters<typeof import('forma').fx.ferrofluid>[0]>
export function ferrofluid(options:MetalOptions={}){
  const {magnet,color='#e1e9ff'}=options
  const uniforms={peaksScale:{value:1},phase:{value:0},pole:{value:new T.Vector3()},tint:{value:new T.Color(color)}}
  const material=new T.ShaderMaterial({uniforms,vertexShader:`
    #ifdef REFRACT
      varying vec4 clipPos;
      varying vec2 lensScale;
    #endif
    uniform float phase,peaksScale;
    uniform vec3 pole;
    varying vec3 normalV,eye;
    float heightAt(vec3 p){
      float t=phase;
      float pull=dot(p,pole);
      float focus=exp(4.*(pull-length(pole)))*length(pole);
      vec3 q=p+.09*sin(3.*p.yzx+t)*cos(p.zxy*2.-t*.62);
      float fluid=.12*sin(4.*q.y+t)*sin(3.*q.x-t*.4)+.085*cos(dot(q,vec3(3.,-2.,4.))+t*.85);
      vec3 w=cos(18.*q+vec3(t*.43,-t*.27,t*.33));
      float peaks=max(0.,(w.x*w.y+w.y*w.z+w.x*w.z+1.)*.25);
      float field=.5+.5*sin(3.*q.x+2.*q.y+t*.7);
      float ridge=.06+.32*field+.32*focus;
      return .91+fluid+.30*focus+peaksScale*ridge*pow(peaks,2.2);
    }
    void main(){
      vec3 p=normalize(position);
      vec3 a=normalize(cross(p,abs(p.y)>.96?vec3(1,0,0):vec3(0,1,0)));
      vec3 b=cross(p,a);
      float h=heightAt(p);
      float da=heightAt(normalize(p+.002*a))-heightAt(normalize(p-.002*a));
      float db=heightAt(normalize(p+.002*b))-heightAt(normalize(p-.002*b));
      normalV=normalMatrix*(p*h-(da*a+db*b)*250.);
      vec4 mv=modelViewMatrix*vec4(p*h,1.);
      eye=-mv.xyz;
      gl_Position=projectionMatrix*mv;
      #ifdef REFRACT
        clipPos=gl_Position;
        lensScale=.5*vec2(projectionMatrix[0][0],projectionMatrix[1][1])
          *length(modelViewMatrix[0].xyz)/(-modelViewMatrix[3].z);
      #endif
    }`,fragmentShader:`
    uniform vec3 tint;
    varying vec3 normalV,eye;
    float strip(float x,float w,float blur){return 1.-smoothstep(w,w+blur,abs(x));}
    void main(){
      vec3 n=normalize(normalV),v=normalize(eye),r=reflect(-v,n);
      float edge=pow(1.-max(0.,dot(n,v)),3.);
      float sky=smoothstep(.1,1.,r.y);
      float key=strip(r.y-.61+.23*r.x,.09,.095)*smoothstep(-.45,.12,r.z);
      float rim=strip(r.x+.78,.065,.06)*smoothstep(-.55,.45,r.y);
      float fill=strip(r.x-.84,.025,.09)*smoothstep(-.95,.6,r.y);
      float base=strip(r.y+.83,.02,.13);
      vec3 c=vec3(.004,.005,.007)+tint*(.11*sky+.82*key+.62*rim+.37*fill+.055*base+.33*edge);
      c+=vec3(1.,.31,.12)*strip(r.x-.64,.008,.035)*smoothstep(.2,.65,-r.z)*.56;
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`})
  const mesh=new T.Mesh(new T.SphereGeometry(1,384,256),material)
  const target=new T.Vector3(),inverse=new T.Quaternion()
  let last=0,previousStrength=1
  return {mesh,update(t:number){
    const {strength=1,speed=1,peaks=1}=options
    uniforms.peaksScale.value=peaks
    const phase=uniforms.phase.value=t*speed
    mesh.rotation.set(.24*Math.sin(.6*phase),phase*.21,.12*Math.sin(phase))
    target.set(magnet?.x??0,magnet?.y??0,magnet?.z??0)
      .clampLength(0,1).multiplyScalar(strength).applyQuaternion(inverse.copy(mesh.quaternion).invert())
    uniforms.pole.value.lerp(target,strength!==previousStrength?1:1-Math.exp(-8*Math.max(0,t-last)))
    previousStrength=strength
    last=t
  }}
}
