export const shots:Record<string,{name:string;beat:number;description:string;recipe:import('./index').Sequence}>={
  flash:{name:'Black Flash',beat:1.24,description:'Compression · ink impact · red discharge',recipe:{
    color:'#ff123b',duration:3.6,
    clock:[[0,0],[1.2,1.2],[1.43,1.2],[3.6,3.4]],
    cues:[
      [0,'gather',1.2,{count:100}],
      [.28,'core',.92,{size:82,collapse:true}],
      [1.2,'impactFrame',.085],
      [1.285,'lightning',.63,{count:9}],
      [1.285,'shockwave',.65],
      [1.285,'sparks',1.52],
      [1.285,'shake',.48],
      [1.285,'grade',.52]
    ]}},
  thunder:{name:'Thunderclap',beat:1.55,description:'A line of light outruns the thunder.',recipe:{
    color:'#55bfff',duration:3.8,
    clock:[[0,0],[.8,.75],[1.48,.76],[3.8,3.5]],
    cues:[
      [.9,'slash',.56,{angle:0}],
      [1.44,'lightning',.73,{vertical:true,count:5}],
      [1.45,'shockwave',.9,{flat:.22}],
      [1.46,'grade',.42],
      [1.48,'shake',.52],
      [1.48,'sparks',1.27]
    ]}},
  split:{name:'Heaven Splitter',beat:1.53,description:'A diagonal stroke displaces the landscape.',recipe:{
    color:'#af65ff',duration:4.2,
    cues:[
      [.7,'slash',.54],
      [.93,'split',2.4],
      [.93,'grade',.42],
      [.94,'sparks',1.3,{count:144,physics:{speed:780,gravity:690,drag:1.8}}],
      [2.91,'shake',.43]
    ]}},
  punch:{name:'Supernova Punch',beat:1.68,description:'A point of light collapses and erupts.',recipe:{
    color:'#ff6818',duration:4,
    cues:[
      [.1,'core',1.37,{size:171,collapse:true}],
      [.1,'gather',1.37],
      [1.47,'impactFrame',.065],
      [1.535,'eruption',1.27],
      [1.535,'shake',.69,{strength:34}],
      [1.535,'grade',.7],
      [1.55,'shockwave',.84,{flat:1}],
      [1.61,'sparks',1.78,{count:240}]
    ]}},
  stop:{name:'Time Stop',beat:2.13,description:'A wave drains the color and holds the falling petals still.',recipe:{
    color:'#86f7ff',duration:5,
    clock:[[0,0],[.92,.92],[3.74,.92],[4.2,1.9],[5,2.7]],
    cues:[
      [.71,'freeze',3.24],
      [.73,'grade',.42],
      [3.7,'shockwave',.77,{flat:1}],
      [3.74,'sparks',.74,{count:35}]
    ]}},
  spirit:{name:'Spirit Bomb',beat:2.48,description:'A rising current of sparks gathers into a rotating sphere.',recipe:{
    color:'#2bcaff',duration:4.9,
    cues:[
      [0,'gather',3.2,{count:690}],
      [.19,'core',3.01,{size:178}],
      [3.2,'shockwave',1.3,{flat:.95}],
      [3.2,'sparks',1.45,{count:198}],
      [3.2,'grade',.42]
    ]}}
}
