import { Color3, Constants, Mesh, MeshBuilder, Scene, ShaderMaterial, TransformNode } from '@babylonjs/core';

// Concentric walls carry separate waves around the same circumference.
export function fireRing(scene: Scene, parent: TransformNode) {
  const walls = [0,1].map(i=>{
    const mesh=MeshBuilder.CreateCylinder('flame wall',{height:1.6,diameter:3.06-i*.38,
      cap:Mesh.NO_CAP,tessellation:128,subdivisions:18},scene);
    mesh.parent=parent;
    const material=new ShaderMaterial('rotating fire',scene,{
      vertexSource:`
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 worldViewProjection;
uniform float clock;
varying vec2 v;
void main(){
  v=uv;
  vec3 p=position;
  float a=uv.x*6.2831853;
  p.y+=.38;
  p.xz*=1.+uv.y*(.11*sin(a*5.+clock*4.-uv.y*5.)+.065*cos(a*8.-clock*3.));
  gl_Position=worldViewProjection*vec4(p,1.);
}`,
      fragmentSource:`
precision highp float;
varying vec2 v;
uniform vec3 tint;
uniform float powerV;
uniform float clock;
void main(){
  float y=v.y;
  float a=v.x*6.2831853-clock*.94+.54*y+.067*sin(y*11.-clock*6.+v.x*12.56637);
  float h=.32+.14*sin(a*5.+clock)+.098*sin(a*9.-2.*clock)+.09*cos(a*14.+3.*clock);
  float u=y+.055*sin(24.*a-13.*y+clock*3.);
  float flame=1.-smoothstep(h-.09,h+.016,u);
  float band=exp(-abs(y-.066-.024*sin(a*8.+clock))*61.);
  float glow=exp(-abs(y-h)*11.);
  vec3 gold=mix(tint,vec3(1.,.91,.38),.58);
  vec3 col=mix(tint*vec3(1.,.26,.09),gold,smoothstep(.04,.32,h-u))*flame;
  col+=vec3(1.,.85,.48)*band+tint*.36*glow;
  gl_FragColor=vec4(col*powerV*smoothstep(0.,.046,y)*(1.-smoothstep(.73,1.,y)),1.);
}`},{attributes:['position','uv'],uniforms:['worldViewProjection','clock','tint','powerV'],needAlphaBlending:true});
    mesh.material=material;
    material.alphaMode=Constants.ALPHA_ONEONE;
    material.backFaceCulling=false;
    material.disableDepthWrite=true;
    return {mesh,material};
  });
  return {
    sample(t:number,color:string,strength:number){
      walls.forEach(({material},i)=>material.setFloat('clock',i?3.-t*.66:t)
        .setColor3('tint',Color3.FromHexString(color)).setFloat('powerV',strength*(i?.54:.94)));
    },
    dispose(){for(const {mesh,material} of walls){mesh.dispose();material.dispose()}}
  };
}
