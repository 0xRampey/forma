// A view-facing flame sheet. Warp the shared coordinates first so every
// colour band follows the same rising vortices, including the negative space.
export const animeFire = `
precision highp float;
varying vec2 st;
uniform vec3 tint;
uniform float powerV;
uniform float clock;

float hash(float i){return fract(sin(i*64.13+31.77)*348.53);}
float oval(vec2 p,vec2 c,vec2 size){
  vec2 d=(p-c)/size;
  return (1.-length(d))*min(size.x,size.y);
}
float fuse(float a,float b,float k){
  float w=max(k-abs(a-b),0.);
  return max(a,b)+w*w*.25/k;
}
float sheet(vec2 p, float t){
  float y=p.y;
  float x=p.x;
  float body=oval(p,vec2(0.,.185),vec2(.405,.192));
  // A tapered central plume and two shorter, independently breathing lobes.
  float h=.81+.075*sin(t*2.4)+.034*sin(5.*t);
  float w=.305*pow(clamp((h-y)/(h-.16),0.,1.),.83);
  float spine=x-.06*sin(9.*y-t*2.2)-.075*y*sin(t*3.+y*6.);
  float mid=min(min(w-abs(spine),h-y),y-.08);
  body=fuse(body,mid,.095);
  for(int i=0;i<2;i++){
    float side=float(i)*2.-1.;
    float v=t+float(i)*2.32;
    float tip=.48+.085*sin(3.*v)+.038*cos(5.*v);
    float u=clamp((y-.12)/(tip-.12),0.,1.);
    float dx=side*x-(.265+.13*u+.075*sin(u*5.-v*2.)*u);
    float fin=min(.144*(1.-u)-abs(dx),min(tip-y,y-.10));
    body=fuse(body,fin,.05);
  }
  return body;
}
void main(){
  float t=clock*1.15;
  vec2 p=vec2(st.x,st.y*.62+.48);
  float y=p.y;
  vec2 q=p;
  q.x+=.065*sin(8.*y-3.*t)*smoothstep(.0,.35,y);
  q.x+=smoothstep(.05,.86,y)*(.11*sin(13.*y-4.8*t)+.056*sin(24.*y-6.8*t+3.*p.x));
  q.y+=.031*sin(10.*q.x+2.4*t+3.*y)*smoothstep(.05,.6,y);
  // Each vortex rides from the base to the tip. Fold the edges back on
  // themselves to produce hooks and holes rather than a repeated sawtooth.
  for(int i=0;i<6;i++){
    float k=float(i);
    float side=mod(k,2.)*2.-1.;
    float cycle=t*.78+k*.372;
    float age=fract(cycle);
    vec2 c=vec2(side*(.33-.17*age+.06*sin(k+t*3.)),.10+.76*age);
    vec2 d=q-c;
    float radius=.14+.06*hash(floor(cycle)+k);
    float r=length(d)/radius;
    float a=side*2.6*max(0.,1.-r)*sin(age*3.14159);
    q=c+mat2(cos(a),sin(a),-sin(a),cos(a))*d;
  }
  float d=sheet(q,t);
  // Detached outer tongues bend back toward the column as they rise.
  float corona=-1.;
  for(int i=0;i<4;i++){
    float k=float(i);
    float side=mod(k,2.)*2.-1.;
    float age=fract(t*.77+k*.29);
    float h=.07+.71*age;
    vec2 v=p-vec2(side*(.38+.135*sin(3.*age+k)-.22*age*age),h);
    float x=v.x+side*(v.y*.41+.067*sin(14.*v.y+t*3.+k));
    float petal=.074*sin(age*3.14159)-abs(x)-.31*abs(v.y);
    corona=max(corona,petal);
  }
  d=max(d,corona);
  float hot=sheet(vec2(q.x*1.43+.045*sin(q.y*16.-t*5.),(q.y-.028)*1.32),t);
  float inner=sheet(vec2(q.x*2.48-.075*sin(13.*q.y-t*5.),(q.y-.048)*1.92),t);
  for(int i=0;i<8;i++){
    float k=float(i);
    float cycle=t*(.6+.24*hash(k))+k*.618;
    float age=fract(cycle);
    float side=mod(k,2.)*2.-1.;
    float r=.10+.29*hash(k+floor(cycle));
    vec2 c=vec2(side*(r+.1*age),.16+age*.86);
    vec2 v=q-c;
    v.x+=v.y*.35*sin(k+t*3.)+v.y*v.y*6.*side;
    float size=sin(age*3.14159)*(.012+.023*hash(k+12.));
    float slit=size-abs(v.x)-abs(v.y)*.37;
    d=min(d,-slit);
    // Splinters torn off the outer edge.
    v.x-=side*.23;
    float flake=size*.72-abs(v.x)-abs(v.y)*.32;
    d=max(d,flake);
  }
  float aa=max(fwidth(d),.001);
  float alpha=smoothstep(-aa,aa,d);
  float energy=clamp(powerV,.01,2.);
  vec3 red=tint*vec3(.88,.12,.16);
  vec3 orange=tint;
  vec3 gold=mix(tint,vec3(1.,.94,.18),.76);
  vec3 col=mix(red,orange,smoothstep(.013-aa,.013+aa,d));
  float a=min(d-.022,hot-.05+.025*energy);
  col=mix(col,gold,smoothstep(-.003,.003,a));
  float b=min(a-.018,inner-.095+.05*energy);
  col=mix(col,vec3(1.,1.,.8),smoothstep(-.003,.003,b));
  float glow=.48*exp(-max(0.,-d)*24.)+.23*exp(-6.*dot(p-vec2(0.,.33),p-vec2(0.,.33)));
  glow*=1.-smoothstep(.60,1.,length(st*vec2(1.05,1.)));
  float line=abs(q.x+.147*sin(q.y*9.-t*4.))+.32*abs(q.y-.22);
  col=mix(col,vec3(1.,.9,.26),smoothstep(.016,.024,corona));
  col=mix(col,vec3(1.,.48,.04),.63*(1.-smoothstep(.034,.046,line)));
  float mask=1.-smoothstep(.84,1.,max(abs(st.x),abs(st.y)));
  gl_FragColor=vec4(mix(tint*vec3(1.,.38,.21),col,alpha)*(.68+.32*energy),
    max(alpha,glow)*min(1.,energy*1.6)*mask);
}`;

// A charge, release and cooling shell on a 2.5 s clock. The light stays
// local to the emitter, allowing multiple bursts in the same composition.
export const flareBurst=`
precision highp float;
varying vec2 st;
uniform vec3 tint;
uniform float powerV;
uniform float clock;
void main(){
 float t=fract(clock*.4);
 float u=clamp((t-.28)/.72,0.,1.);
 float flash=exp(-8.*u)*smoothstep(.21,.30,t);
 float release=1.-pow(1.-u,3.);
 float radius=.08+.105*smoothstep(0.,.28,t)+release*.61;
 vec2 p=st;
 float r=length(p);
 float a=atan(p.y,p.x+.000001);
 vec2 eddy=p*14.+vec2(3.*u,-5.*u);
 float turbulence=sin(eddy.x+1.6*cos(eddy.y))+cos(eddy.y*1.47+sin(eddy.x*1.26));
 float v=a+.68*r-2.*u+.091*turbulence;
 float swirl=sin(v*5.+2.*sin(v*3.+t*9.))*.11+.07*sin(v*14.+t*21.)+.038*sin(27.*a-24.*r);
 float d=r/radius+swirl*.94;
 float burn=1.-smoothstep(.31,1.,u);
 float shell=1.-smoothstep(.95,1.04,d);
 float rim=smoothstep(.86,1.,d)*(1.-smoothstep(1.,1.25,d));
 float holes=smoothstep(-.34,.22,turbulence+.32*sin(v*9.+r*26.)+.88-u*1.62);
 float energy=1.-d+flash*.63+.13*sin(8.*v+15.*r);
 vec3 col=mix(tint*vec3(.8,.21,.08),tint,smoothstep(.02,.14,energy));
 col=mix(col,vec3(1.,.79,.14),smoothstep(.25,.32,energy));
 col=mix(col,vec3(1.,.94,.63),smoothstep(.47,.56,energy));
 float cut=sin(6.*a+11.*r-6.*u+2.*turbulence);
 float opening=smoothstep(.03,.33,u)*(1.-smoothstep(.11,.62,d));
 col*=shell*mix(1.,holes,smoothstep(.1,.9,u))*(1.-.84*opening);
 col*=.78+.22*smoothstep(-.82,-.42,cut);
 float lance=pow(max(0.,cos(14.*a+2.*sin(5.*a))),20.);
 col+=tint*lance*exp(-abs(r-radius*1.18)*8.)*1.2;
 float debris=pow(max(0.,cos(a*47.+4.*sin(a*8.))),16.);
 col+=vec3(1.,.46,.1)*debris*exp(-abs(r-radius*(1.35+.23*sin(a*17.)))*41.);

 col+=tint*(rim*.51+.36*exp(-d*d*1.15));
 for(int i=0;i<5;++i){
   float k=float(i);
   float bend=sin(a*2.+k*1.9-t*5.)*.21;
   float arc=abs(r-radius*(.91+.06*k+bend));
   float streak=pow(max(0.,cos(a+k*4.+t*8.)),6.);
   col+=vec3(1.,.78,.24)*streak*(1.-smoothstep(.001,.006,arc));
 }
 col+=vec3(1.,.87,.46)*.52*flash*exp(-r*r*4.);
 gl_FragColor=vec4(col*powerV*burn*(1.-smoothstep(.85,1.,r)),1.);
}`;
