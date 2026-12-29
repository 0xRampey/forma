// Six-neighbour Gray–Scott diffusion in local XYZ, with an inert outer shell.
export const makeVolume=({MeshStandardMaterial,Vector3}:Pick<typeof import('three'),'MeshStandardMaterial'|'Vector3'>,MarchingCubes:typeof import('three/addons/objects/MarchingCubes.js').MarchingCubes)=>function volume({id='colony',size=48,feed=.034,kill=.06,rate=36,color='#42daca'}={}){
  if(!Number.isInteger(size)||size<24||size>80||![feed,kill,rate].every(Number.isFinite)||
    feed<0||kill<0||rate<0||rate>120)throw RangeError('Invalid volume settings')
  return {kind:'component',type:'volume3D',options:{id},refs:[],createField({fields}:{fields:Map<string,unknown>}){
    const n=size,m=n*n,total=n*m
    let a=new Float32Array(total).fill(1),b=new Float32Array(total)
    let nextA=a.slice(),nextB=b.slice(),acc=0,dirty=true
    const material=new MeshStandardMaterial({color,metalness:.42,roughness:.26})
    const object=new MarchingCubes(n,material,false,false,Math.ceil(total*.6))
    object.geometry.boundingSphere!.radius=Math.sqrt(3)
    object.isolation=.22
    object.name=id
    function seed(x:number,y:number,z:number,radius=.14){
      if(![x,y,z,radius].every(Number.isFinite)||radius<=0)throw RangeError('Invalid seed')
      const cx=(x+1)*n/2,cy=(y+1)*n/2,cz=(z+1)*n/2,r=radius*n/2
      for(let k=Math.max(2,Math.floor(cz-r));k<=Math.min(n-3,cz+r);k++)
        for(let j=Math.max(2,Math.floor(cy-r));j<=Math.min(n-3,cy+r);j++)
          for(let i=Math.max(2,Math.floor(cx-r));i<=Math.min(n-3,cx+r);i++){
            if((i-cx)**2+(j-cy)**2+(k-cz)**2>r*r)continue
            const q=i+n*j+m*k
            b[q]=.75
            a[q]=.3
          }
      dirty=true
    }
    function step(){
      for(let z=2;z<n-2;z++)for(let y=2;y<n-2;y++){
        let i=z*m+y*n+2
        for(let x=2;x<n-2;x++,i++){
          const u=a[i],v=b[i],r=u*v*v
          const du=a[i-1]+a[i+1]+a[i-n]+a[i+n]+a[i-m]+a[i+m]-6*u
          const dv=b[i-1]+b[i+1]+b[i-n]+b[i+n]+b[i-m]+b[i+m]-6*v
          nextA[i]=Math.max(0,u+.14*du-r+feed*(1-u))
          nextB[i]=Math.max(0,v+.07*dv+r-(feed+kill)*v)
        }
      }
      ;[a,nextA]=[nextA,a]
      ;[b,nextB]=[nextB,b]
      dirty=true
    }
    for(let i=0;i<24;i++){
      const t=i*Math.PI/12,r=.45+.14*Math.cos(3*t)
      seed(r*Math.cos(2*t),r*Math.sin(2*t),.28*Math.sin(3*t),.2)
    }
    for(let i=0;i<150;i++)step()
    fields.set(id,{object,seed,get density(){return b}})
    return {object,center:new Vector3(),radius:1,update(time:number,fade:number,delta:number){
      acc+=Math.min(delta,.1)*rate
      while(acc>=1){step();acc--}
      if(!dirty)return
      object.reset()
      object.field.set(b)
      object.update()
      for(const attr of Object.values(object.geometry.attributes)){
        if(!('clearUpdateRanges' in attr))continue
        attr.clearUpdateRanges()
        if(object.count)attr.addUpdateRange(0,object.count*3)
      }
      dirty=false
    },dispose(){fields.delete(id);object.geometry.dispose();material.dispose()}}
  }}
}
