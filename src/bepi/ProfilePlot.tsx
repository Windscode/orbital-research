import {useEffect,useId,useMemo,useRef,useState,type PointerEvent} from 'react'
import {RotateCcw} from 'lucide-react'
import {chord,cursorFromX,scaleMark,span,toPath,type Projection,type Shape} from './sections'

type Props={
  shape:Shape
  projection:Projection
  cursor:number
  move:(cursor:number)=>void
}

const m=(v:number)=>Number(v.toFixed(4)).toString().replace('-','−')
export default function ProfilePlot({shape,projection,cursor,move}:Props){
 const {axes,paths}=projection
 const frame=useRef<HTMLDivElement>(null)
 const [width,setWidth]=useState(700)
 const id=useId().replace(/:/g,'')
 useEffect(()=>{
  const observer=new ResizeObserver(([entry])=>setWidth(Math.max(220,entry.contentRect.width)))
  observer.observe(frame.current!)
  return ()=>observer.disconnect()
 },[])
 const height=width<530?265:354
 const u=span(shape,axes[0]),v=span(shape,axes[1])
 const scale=Math.min((width-64)/u.length,(height-112)/v.length)
 const w=u.length*scale,h=v.length*scale
 const ox=(width-w)*.5,oy=(height-h)*.5-3
 const d=useMemo(()=>toPath(paths),[paths])
 const info=chord(paths,u,cursor)
 const start=ox-u.low*scale, end=oy+v.high*scale
 const x=ox+w*cursor/1000
 const mark=scaleMark(width/scale)
 const step=mark*scale/4
 const aim=(event:PointerEvent<SVGSVGElement>)=>{
  const rect=event.currentTarget.getBoundingClientRect()
  move(cursorFromX((event.clientX-rect.left)*width/rect.width,ox,w))
 }
 const heightLabel=height/2-3
 const drag=(e:PointerEvent<SVGSVGElement>)=>{
  if(e.currentTarget.hasPointerCapture(e.pointerId)) aim(e)
 }
 return <div className="bc-plot" ref={frame}>
  <svg role="img" aria-label={axes+' 平面正投影。向右为 '+axes[0]+' 轴正向，向上为 '+axes[1]+' 轴正向。宽 '+m(u.length)+' 米，高 '+m(v.length)+' 米。'} width="100%" height={height}
   viewBox={`0 0 ${width} ${height}`} onPointerDown={e=>{
     if(e.button!==0||!e.isPrimary)return
     e.currentTarget.setPointerCapture(e.pointerId)
     aim(e)
   }} onPointerMove={drag}>
    <defs>
      <pattern id={id+'grid'} x={start} y={end} width={step} height={step} patternUnits="userSpaceOnUse">
       <path d={`M0 ${step}V0H${step}`} fill="none" stroke="#345062" strokeOpacity=".56" strokeWidth="1"/>
      </pattern>
      <linearGradient id={id+'foil'} x1="0" y1=".1" x2=".7" y2="1">
       <stop offset="0" stopColor="#83a1b2"/><stop offset=".48" stopColor="#def1f5"/><stop offset="1" stopColor="#9ab8cc"/>
      </linearGradient>
      <pattern id={id+'hatch'} width={5/scale} height={5/scale} viewBox="0 0 5 5" patternUnits="userSpaceOnUse">
       <path d="M0 5L5 0" fill="none" stroke="#375366" strokeWidth=".8" opacity=".26"/>
      </pattern>
    </defs>
    <rect width={width} height={height} fill={`url(#${id}grid)`}/>
    {start>=0&&start<=width&&<path d={`M${start} 0V${height}`} stroke="#507389" strokeDasharray="4 5"/>}
    {end>=0&&end<=height&&<path d={`M0 ${end}H${width}`} stroke="#507389" strokeDasharray="4 5"/>}
    <path d={`M${ox} ${oy-12}v-9m0 5h${w}m0 4v-9 M${ox+w+9} ${oy}h10m-5 0v${h}m-5 0h10`} stroke="#91a6af" fill="none"/>
    <g className="bc-labels" fill="#e8f1f4" textAnchor="middle">
      <text x={width/2} y={oy-23}>{m(u.length)} m</text>
      <text transform={`translate(${ox+w+25},${heightLabel}) rotate(-90)`}>{m(v.length)} m</text>
    </g>
    <rect x={ox} y={oy} width={w} height={h} stroke="#819aa9" strokeDasharray="3 4" fill="none"/>
    <g transform={`translate(${start},${end}) scale(${scale},${-scale})`}>
      <path d={d} fill={`url(#${id}foil)`} fillRule="evenodd"/>
      <path d={d} fill={`url(#${id}hatch)`} stroke="#cae6f0" strokeWidth=".65" fillRule="evenodd" vectorEffect="non-scaling-stroke"/>
    </g>
    <g fill="#ff9b52" stroke="#ff9b52">
      <path d={`M${x} ${oy-8}V${oy+h+13}`} strokeWidth="1.25"/>
      <path d={`M${x-5} ${oy+h+20}l5 -7 5 7Z`}/>
      {info.ranges.map(([a,b],i)=><path key={i} d={`M${x} ${end-b*scale}V${end-a*scale}`} strokeWidth="4.5" stroke="#db540d"/>)}
    </g>
    <g transform={`translate(15,${height-18})`} fill="#acc3d0">
      <path d={`M0 0v5m0 -2.5h${mark*scale}m0 -2.5v5`} fill="none" stroke="#bcd1dd"/>
      <text x={mark*scale+9} y="7">{m(mark)} m</text>
      <text x={width-28} y="6" textAnchor="end">{'+'+axes[0]} →　{'+'+axes[1]} ↑</text>
    </g>
  </svg>
  <div className="bc-sweep">
   <label htmlFor={id}>游标 {axes[0]} <b>{m(info.x)} m</b></label>
   <span>覆盖长度约 <b>{info.length.toFixed(3)} m</b></span>
   <input id={id} type="range" min={0} max={1000} step={1} value={cursor} aria-label="投影游标位置"
      aria-valuetext={axes[0]+' 为 '+m(info.x)+' 米，覆盖约 '+info.length.toFixed(3)+' 米'} onChange={e=>move(Number(e.target.value))}/>
   <button aria-label="复位投影游标" title="复位投影游标" onClick={()=>move(604)}><RotateCcw size={16}/></button>
  </div>
 </div>
}
