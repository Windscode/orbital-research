import {useId} from 'react'
import {vehicleAt,terrain,profileAt,type Site} from './ground'

export type ScenePoint=ReturnType<typeof import('./ground').lineOfSight>
const pos=(r:number)=>82+r*.1275
const top=(z:number)=>349-z*.245
const point=(x:number,y:number)=>x.toFixed(1)+','+y.toFixed(1)
const line=(points:string[])=>'M'+points.join('L')
const close='L905 435H-5Z'
// Decorative mountains sit behind the single measured section. They never
// enter the sight test. The foreground profile is drawn with its exact knots.
const ridges=[
  [[-10,267],[98,222],[165,244],[279,191],[372,234],[446,201],[535,213],[702,128],[760,158],[783,147],[900,210]],
  [[-10,248],[54,267],[149,229],[250,270],[364,245],[427,267],[516,224],[569,244],[661,201],[736,256],[842,189],[900,217]],
  [[-10,278],[111,260],[201,299],[266,276],[354,321],[473,267],[541,281],[584,264],[697,296],[765,244],[807,257],[905,218]],
  [[-10,313],[131,299],[260,338],[385,286],[467,309],[545,296],[665,283],[750,308],[837,264],[905,290]],
]
function skyline(anchor:number[][],j:number){
 const parts:string[]=[]
 const wiggle=(x:number)=>Math.sin(.096*x+3*j)*3.3+Math.cos(x*.48+j)*2+Math.sin(x*.023+2*j)*6+Math.cos(x*1.31)*1.4
 for(let i=1;i<anchor.length;i++){
   const [x0,y0]=anchor[i-1],[x1,y1]=anchor[i]
   for(let x=x0;x<x1;x+=2.5)parts.push(point(x,y0+(y1-y0)*(x-x0)/(x1-x0)+wiggle(x)))
 }
 return line(parts)+close
}
const silhouettes=ridges.map(skyline)
const ground=line(['-5,347','31,340','54,346',...terrain.map(([r,h])=>point(pos(r),top(h)))])
const pathAt=(t:number)=>{
 const p=vehicleAt(t)
 return point(pos(p.range),top(p.height))
}
const trajectory=line(Array.from({length:73},(_,k)=>pathAt(k/2)))
const facets=terrain.slice(1).map(([r,z],i)=>{
 const [x0,y0]=terrain[i]
 return 'M'+point(pos(x0),top(y0))+'L'+point(pos(r),top(z))+'L'+point(pos(r)-(.5+Math.sin(i))*42,425)+'Z'
})

export default function TerrainScene({site,p,labels=true}:{site:Site;p:ScenePoint;labels?:boolean}){
 const id=useId().replace(/:/g,'')
 const fill=(name:string)=>'url(#'+id+name+')'
 const sx=pos(0),sy=top(site.mast),x=pos(p.range),y=top(p.height)
 const limitX=pos(p.at),limitGround=top(profileAt(p.at)),limitY=limitGround-p.clearance*.245
 const ink=p.visible?'#ff884c':'#ffd490'
 const title='合成测站剖面。天线高 '+site.mast+' 米，目标仰角 '+p.elevation.toFixed(1)+' 度。'+(!p.clear?'视线被山脊遮挡。':!p.visible?'低于仰角门限。':'几何通视。')
 return <svg className="rs-scene" role="img" aria-label={title} viewBox="0 0 900 430" preserveAspectRatio="xMidYMid meet">
  <defs>
   <linearGradient id={id+'sky'} x2="0" y2="1">
    <stop stopColor="#10253e"/><stop offset=".31" stopColor="#395876"/><stop offset=".59" stopColor="#9ca7af"/><stop offset=".76" stopColor="#ffcea2"/><stop offset="1" stopColor="#e99a77"/>
   </linearGradient>
   <radialGradient id={id+'sun'} cx=".33" cy=".7" r=".67">
    <stop stopColor="#ffc276" stopOpacity=".97"/><stop offset=".26" stopColor="#ffb07c" stopOpacity=".62"/><stop offset=".74" stopColor="#f29891" stopOpacity=".1"/><stop offset="1" stopColor="#9eabc1" stopOpacity="0"/>
   </radialGradient>
   <linearGradient id={id+'near'} x2="0" y2="1"><stop stopColor="#223348"/><stop offset="1" stopColor="#0f1c2d"/></linearGradient>
   <linearGradient id={id+'line'}><stop stopColor="#ffd48e"/><stop offset=".86" stopColor="#ff9c51"/><stop offset="1" stopColor="#ff7a39"/></linearGradient>
   <clipPath id={id+'base'}><path d={ground+close}/></clipPath>
  </defs>
  <rect width="900" height="430" fill={fill('sky')}/><rect width="900" height="430" fill={fill('sun')}/>
  <g fill="none" stroke="#f2f4ff" opacity=".23">
   <path d="M40 154h100m19 0h82 M18 163h112m90-15h72 M0 171h55 M300 133h43" strokeWidth=".8"/>
   <path d="M170 180h126m8-3h136 M89 188h146 M402 115h27" strokeWidth="1.4"/>
  </g>
  {silhouettes.map((d,i)=><path d={d} key={i} fill={['#68687f','#465673','#384b63','#253951'][i]} opacity={[.51,.7,.85,1][i]}/>)}
  <g stroke="white" fill="none">
   <path d={trajectory} strokeWidth="1.4" strokeDasharray="6 6" opacity=".83"/>
   {Array.from({length:10},(_,i)=>{const s=vehicleAt(4*i);return <circle key={i} cx={pos(s.range)} cy={top(s.height)} r="2" fill="#d6e6fe"/>})}
  </g>
  <path d={'M'+point(sx,sy)+'L'+point(x,y)} fill="none" stroke="#2e2d37" strokeWidth="4.4" opacity=".53"/>
  <path d={'M'+point(sx,sy)+'L'+point(x,y)} fill="none" stroke={fill('line')} strokeWidth="2.7" strokeDasharray={p.visible?undefined:'8 4'}/>
  <path d={ground+close} fill={fill('near')}/>
  <g clipPath={fill('base')}>{facets.map((d,i)=><path key={i} d={d} opacity={i%3===0?.15:.083} fill={i%2?'#506983':'#050d1b'}/>)}</g>
  <path d={ground} stroke="#617a8c" fill="none"/>
  <g transform={'translate('+sx+' '+sy+')'}>
   <path d={'M-6 '+(349-sy)+'L-4 -3H4L6 '+(349-sy)} fill="#132334"/>
   <g fill="#111e2c" stroke="#111e2c">
    <path d="M-33 0h38v5h-38zM-26 -3l4 -23h8l5 23zM-31 -8h14V1h-14z"/>
    <g transform="translate(-15 -27) rotate(18)">
      <path d="M-13 -23Q-23 7 17 15Q-6 13 -13 -23" strokeWidth="2.2"/>
      <path d="M-13 -23L12 -12L17 15M12 -12L-8 2" fill="none" strokeWidth="1.6"/>
      <path d="M9 -13l6 -4l3 5l-7 2z"/>
    </g>
   </g>
   <circle r="7" fill="none" stroke={ink}/><circle r="3.3" fill={ink}/>
  </g>
  {!p.clear&&<g>
   <path d={'M'+point(limitX,limitY)+'V'+limitGround} stroke="#ffc89f" strokeDasharray="2 3" strokeWidth="2"/>
   <circle cx={limitX} cy={limitGround} r="6" fill="#ff8e4c" stroke="#12263a" strokeWidth="2"/>
  </g>}
  <g transform={'translate('+x+' '+y+')'} fill="none">
    <circle r="18" stroke="white" opacity=".56" strokeWidth="1.45"/>
    <circle r="9" fill="#ff8544" stroke="#fff3e6" strokeWidth="2"/>
    <circle r="2.2" fill="#fff"/>
  </g>
  {labels&&<g fill="#eef6ff" fontSize="17" fontFamily="var(--text)">
    <text x="40" y="42" letterSpacing="1.8">地形剖面</text>
    <text x="861" y="42" textAnchor="end" fontSize="15">合成数据 · 纵向放大 1.92 倍</text>
    <text x="47" y="389">测站</text>
    {[1,2,3,4,5,6].map(r=><g key={r}>
     <path d={'M'+pos(r*1000)+' 380v8'} stroke="#a3b4c4"/>
     <text textAnchor="middle" x={pos(r*1000)} y="410" fill="#b3c9dd" fontSize="16">{r+' km'}</text>
    </g>)}
    <path d="M145 381H860" stroke="#8196aa" opacity=".48"/>
  </g>}
 </svg>
}
