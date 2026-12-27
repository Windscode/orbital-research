import {useState} from 'react'
import {ArrowUpRight} from 'lucide-react'
import assembly from '../../research/bepi-assembly-v26.json'
import type {Shape} from './sections'

const edges=[0,...assembly.mpo.filter((_,i)=>i>=3&&i%2===1).map(a=>a[2])]
const labels=['转轴','一板近边','一板远边','二板近边','二板远边','三板近边','三板远边']
const boards=[1,3,5]
const blue='#19384c'
const orange='#c54d14'
const source='https://www.esa.int/Science_Exploration/Space_Science/BepiColombo/Mercury_Planetary_Orbiter'

export default function WingRuler({mesh}:{mesh:Shape}) {
 const [from,start]=useState(0)
 const [to,stop]=useState(6)
 const x=(n:number)=>25+edges[n]*120
 const a=x(from),b=x(to),mid=(a+b)/2
 const delta=Math.abs(edges[to]-edges[from])
 return <section className="bc-evidence">
   <div className="bc-read">
     <h2>从转轴量到第三块板</h2>
     <p>形状核 DSK 给出三角面片。结构核 SPK 另记下了支架和板边的角点。选择两个端点，量它们沿太阳翼长轴的间距。</p>
     <div className="bc-ruler">
       <svg role="img" aria-label={`MPO 太阳翼，${labels[from]}至${labels[to]}，沿 Y 间距 ${delta.toFixed(4)} 米`} viewBox="0 0 664 334">
         <g stroke={blue} strokeWidth="2.5">
           <path d="M25 176H58L139.74 51V301L58 176" fill="none"/>
           <circle r="9" cx="25" cy="176" fill="white"/>
           {boards.map((i,k)=>{
             const w=x(i+1)-x(i)
             return <g key={k} transform={`translate(${x(i)},50.9)`}>
               <rect width={w} height="250.2" fill="#e3ebef"/>
               {Array.from({length:5},(_,j)=><rect key={j} y={j*47+13} x="10" width={w-20} height="35" fill="#cadae1" strokeWidth=".7"/>)}
               <path d={`M${w/2} 0V250`} strokeWidth="2"/>
               <circle cx={w/2} cy="125" r="24" strokeWidth="1.3" fill="#f7f8f9"/>
               <text y="134" x={w/2} textAnchor="middle" fill={blue} stroke="none" fontSize="26">{k+1}</text>
             </g>
           })}
         </g>
         <g stroke={orange} fill={orange}>
           <path d={`M${a} 23H${b}M${a} 24V${from===0?163:306}M${b} 24V${to===0?163:306}`} strokeWidth="3"/>
           <circle r="6" cx={a} cy="23"/><circle r="6" cx={b} cy="23"/>
           {Math.abs(b-a)>170&&<>
             <rect x={mid-68} y="3" width="136" height="38" rx="3" stroke="none" fill="#fcfcfb"/>
             <text x={mid} y="31" fontSize="23" textAnchor="middle" stroke="none">{delta.toFixed(4)} m</text>
           </>}
         </g>
       </svg>
       <div className="bc-ruler-select">
         {([['起点',from,start],['终点',to,stop]] as const).map(([label,value,change])=>
           <label key={label}><span>{label}</span><select value={value} aria-label={`太阳翼量测${label}`} onChange={e=>change(Number(e.target.value))}>{labels.map((name,i)=><option key={i} value={i}>{name}</option>)}</select></label>)}
         <output aria-live="polite">{delta.toFixed(4)} m</output>
       </div>
       <div className="bc-ruler-actions"><span>沿 Y 轴</span><button onClick={()=>{start(1);stop(2)}}>一块板</button><button onClick={()=>{start(2);stop(3)}}>板间隙</button><button onClick={()=>{start(0);stop(6)}}>全程</button></div>
     </div>
     <p>沿 Y 轴逐段相加可以复核末端位置。支架到首板起点为 1.0142 m，三块板各长 1.332 m，两段间隙各 0.058 m。宽度由 X 坐标的两端相减得到 2.085 m。</p>
   </div>
   <aside className="bc-discord">
     <h3>同一片翼，三个读数</h3>
     <div><b>5.1262 m</b><p>结构核以转轴中心 −121010 为原点。最远一对角点 −121924 和 −121925 在 Y 轴上给出相同坐标。</p></div>
     <div><b>{(mesh.high[1]-mesh.low[1]).toFixed(3)} m</b><p>形状核的 Y 坐标从 {mesh.low[1].toFixed(3)} 到 {mesh.high[1].toFixed(3)} m。整个包络包含支承结构。其中心编号为 {mesh.center}。</p></div>
     <div><b>7.5 m</b><p><a href={source} target="_blank" rel="noreferrer">ESA 任务简介 <ArrowUpRight size={14}/></a>给出的展开跨度。资料没有标出与上面两种量法相同的端点。</p></div>
     <p>本站用角点定位三维模型的板边。仅凭这些数值，无法把差额归因于热变形、制造误差或任何一段支架。</p>
   </aside>
 </section>
}
