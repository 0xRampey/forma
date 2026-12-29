import {fx} from 'forma'
import {fluid,smoke,embers} from 'forma/fluid'

export function current(aspect=1.6){
  return fx.compose(
    fluid({id:'flow',aspect,enableVorticity:true,curlStrength:14,
      densityDissipation:.987,splatRadius:.00085},
      smoke({color:'#3de8de',shadow:'#4636aa',gain:.84}),
      embers({color:'#ff9844',side:160})
    )
  )
}

// Pass instance.fields.get('flow') at each 1/60 s step.
export function jets(flow:{splat:(x:number,y:number,dx:number,dy:number)=>void},
    t:number, aspect:number, strength=1, cx=.5, cy=.5){
  const a=.86*t+.39*Math.sin(t*1.74)
  for(const sign of [-1,1]){
    const r=sign*(.251+.061*Math.cos(2.2*t))*Math.min(1,aspect*.98)
    const x=r*Math.cos(a),y=r*Math.sin(a)
    flow.splat(cx+x/aspect,cy+y,(-185*x+231*y)*strength,(-231*x-185*y)*strength)
  }
}
