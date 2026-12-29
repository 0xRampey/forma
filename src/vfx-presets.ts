import { fx, type Composition } from './fx';

export function blackHole({tilt=92,dust=1.2,strength=.79}={}){
  return fx.compose(
    fx.corona({color:'#ff4108',spread:1.2,turbulence:1.06}),
    fx.disk({color:'#ff873b',tilt,rotation:17,dust,spread:.95,sweep:7,strength}),
    fx.disk({color:'#9861ff',tilt:tilt+2,rotation:17,dust:dust*.4,spread:1.26,sweep:-5,strength:strength*32/79,size:1.12}),
  )
}

export const presets:Record<string,Composition>={
  'Black hole':blackHole(),
  // The face-on annuli project a second, curved image of the equatorial
  // disk around the shadow at the lab's home camera angle.
  'Event horizon':fx.compose(
    fx.corona({size:1.13,color:'#ff902e',spread:.2,turbulence:0,strength:.14}),
    fx.disk({tilt:14,height:.25,z:.21,size:1.09,spread:.39,color:'#ffac62',strength:1.05,sweep:4,dust:0}),
    fx.disk({tilt:13,height:-.11,z:.18,size:1.01,spread:.22,color:'#ffa451',strength:.46,sweep:-4,dust:0}),
    fx.disk({tilt:98,rotation:-2,size:1.12,spread:1.34,color:'#ff9936',strength:1.2,dust:.17,sweep:9}),
    fx.disk({tilt:100,rotation:-2,spread:1.55,color:'#ffcf8c',strength:.76,dust:0,sweep:-6}),
  ),
  'Polar jet':fx.compose(
    fx.disk({tilt:85,rotation:-29,color:'#4eeaff',spread:1.21,sweep:-9,dust:1.6}),
    fx.disk({tilt:87,rotation:-29,color:'#6323ff',spread:1.5,size:1.23,dust:1.3}),
    fx.beam({length:4.9,width:.062,rotation:61,color:'#4ffcff'}),
    fx.ribbon({length:4.86,width:.032,rotation:61,bend:.14,color:'#a454ff'}),
    fx.ribbon({length:4.86,width:.032,rotation:-119,bend:.14,color:'#386cff'}),
    fx.orb({size:.35,color:'#338aff'}),
    fx.flare({color:'#5461ff',size:1.28}),
  ),
  'Winter crown':fx.compose(
    fx.shards({color:'#5adfff',size:.84,height:-.37}),
    fx.frost({height:-1.29,size:1.12}),
    fx.disk({tilt:81,height:-1.26,color:'#344bff',size:.74,strength:.54,dust:1.65}),
    fx.corona({height:1.29,size:.44,color:'#7c41ff',spread:1.6}),
    fx.hoop({height:1.29,tilt:13,size:.49,color:'#e5bb71',width:.014}),
    fx.particles({color:'#6b8aff',strength:.7,count:87,speed:.34}),
  ),
  'Mooncut':fx.compose(
    fx.ribbon({id:'blade',arc:147,length:4.65,width:.39,bend:.38,rotation:24,height:.51,color:'#00ceff',glow:1.42}),
    fx.particles({emitFrom:'blade',color:'#58efff',count:390,drift:1.15}),
    fx.light({follow:'blade',color:'#56abff',light:3.4,size:1.28}),
    fx.ribbon({arc:139,length:4.75,width:.14,bend:.25,rotation:24,height:.74,color:'#6724ff',strength:.88,glow:1.65}),
  ),
  'Crimson uprising':fx.compose(
    fx.ring({height:-1.14,size:1.16,color:'#ff4114',strength:.82,speed:1.6}),
    fx.shockwave({height:-1.23,tilt:86,size:1.42,color:'#ff3b04',strength:.94,speed:1.2}),
    fx.thorn({height:-.23,size:1.12,color:'#ff2e07'}),
    fx.thorn({height:-.43,size:.81,rotation:180,color:'#ff4810',speed:1.02}),
    fx.burst({height:-.49,size:.78,color:'#ff3909',strength:.81}),
    fx.fire({height:.38,size:1.16,color:'#ff6005',speed:1.62}),
    fx.particles({height:-.23,color:'#ff7216',count:170,speed:1.93,strength:.97}),
    fx.flare({height:-.5,color:'#ff3107',size:1.12,strength:.84}),
  ),
  'Thunder piercer':fx.compose(
    fx.beam({rotation:22,length:4.66,width:.14,x:-.76,height:-.28,color:'#2462ff'}),
    fx.ribbon({rotation:22,length:4.6,width:.082,x:-.76,height:-.28,bend:.24,color:'#5b26ff',speed:2.5}),
    fx.ribbon({rotation:-158,length:4.6,width:.05,x:-.76,height:-.28,bend:.24,color:'#14faff',speed:2.5}),
    fx.hoop({rotation:22,tilt:75,width:.03,x:-1.65,height:-.65,size:.68,color:'#3149ff'}),
    fx.lightning({x:1.13,height:.46,bolts:13,reach:.82,thickness:1.18,forks:4,color:'#008dff',speed:1.28}),
    fx.shockwave({x:1.13,height:.46,size:.87,strength:.67,color:'#555eff',speed:1.86}),
    fx.particles({x:1.13,height:.46,count:135,size:.8,color:'#33e7ff',speed:2.64}),
    fx.flare({x:1.13,height:.46,size:1.18,color:'#4024ff',strength:1.18}),
  ),
  'Jade avalanche':fx.compose(
    fx.frost({height:-1.23,size:1.4,color:'#1affa3'}),
    ...[-2,-1,0,1,2].map(i=>fx.lance({
      x:i*.56,height:-.32+.21*Math.cos(i),size:1.02-.09*Math.abs(i),
      rotation:22-i*24,color:i%2?'#03ffcb':'#74fff1',speed:1.6+.14*i,
    })),
    fx.shards({size:.77,height:-.39,color:'#10ffba',speed:1.54}),
    fx.shockwave({size:1.15,height:-.82,tilt:73,color:'#00ffc4',speed:1.19}),
    fx.flare({height:-.71,z:-.65,color:'#14ffb6',size:1.06}),
    fx.particles({height:-.38,count:190,color:'#43ffc6',speed:1.2}),
  ),
  'Twin currents':fx.compose(
    fx.beam({length:3.6,width:.064}),
    fx.ribbon({length:3.6,bend:.42,width:.12,color:'#826dff'}),
    fx.ribbon({length:3.6,bend:.42,width:.12,rotation:180,color:'#39faff'}),
    fx.flare({x:-1.8,size:.36}),fx.flare({x:1.8,size:.36}),
  ),
  'Tidal gate':fx.compose(
    fx.surface({size:.88,warp:.45,density:3.8,strength:.6}),
    fx.hoop({color:'#71fff0',width:.07}),
    fx.hoop({size:1.15,color:'#618aff',width:.025,spin:-45}),
    fx.particles({count:54,speed:.48,size:.85}),
  ),
  'Prism strike':fx.compose(
    fx.shards({size:.76,height:-.55}),
    fx.beam({length:2.36,width:.12,rotation:90,height:.94}),
    fx.hoop({tilt:72,height:-1.22,size:1.2,color:'#447aff'}),
    fx.flare({height:-.27,size:.6}),
  ),
  'Anime fire':fx.compose(fx.fire(),fx.halo({color:'#ff4a0a',height:-.46,strength:.79,size:1.15})),
  'Volumetric fire':fx.compose(fx.volume({height:.33,size:1.14}),fx.halo({size:.75,height:-.87,color:'#ff430e',strength:.38})),
  'Arc flash':fx.compose(fx.lightning(),fx.halo({size:1.1,color:'#163cff',strength:.83}),fx.sparks({color:'#92eaff',size:.76,strength:1.24,speed:1.8})),
  'Storm charge':fx.compose(fx.core({color:'#9c66ff',size:.8}),fx.arc(),fx.halo(),fx.sparks({size:.8})),
  'Solar flare 3D':fx.compose(fx.surge(),fx.halo({color:'#ff540b',strength:.78,height:-.2}),fx.sparks({color:'#ffdb81',strength:.76,size:.82})),
  'Thorn bloom':fx.compose(fx.thorn(),fx.halo({color:'#ff540b',strength:.78,height:-.2}),fx.sparks({color:'#ffdb81',strength:1.45})),
  'Ice field':fx.compose(fx.shards({size:1.16}),fx.frost({height:-1.23}),fx.halo({color:'#42c4ff',height:-.8,strength:.72})),
  'Solar flare':fx.compose(fx.burst(),fx.halo({color:'#ff4709',strength:.58}),fx.sparks({color:'#ffdc7a',strength:1.7})),
  'Crystal bloom':fx.compose(fx.shards({size:1.16}),fx.halo({color:'#318fff',height:-.34}),fx.sparks({size:.81})),
  'Empty stack':fx.compose(),
};
