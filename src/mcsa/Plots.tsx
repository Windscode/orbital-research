import { useEffect, useId, useRef, useState, type PointerEvent } from 'react'
import { ArrowUp, ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { busV, currentTolerance, dates, reports, rtdTolerance, windowEnergy,
  type Point, type Study, type TestDate } from './analysis'
import type { View } from './view'

type Props={
  study:Study
  view:View
  change:(update:Partial<View>)=>void
  showTest:(date:TestDate,group:number)=>void
}

type CurveProps={
  points:Point[]
  index:number
  select:(n:number)=>void
  eclipse?:number
}

const fmt=(n:number,digits=1)=>n.toFixed(digits).replace('-','−')
const pixel=([x,y]:[number,number])=>'('+x+', '+y+')'

function Curve({points,index,select,eclipse}:CurveProps){
  const ref=useRef<HTMLDivElement>(null)
  const [width,resize]=useState(500)
  const label=useId()
  useEffect(()=>{
    if(!ref.current)return
    const update=()=>{
      const next=Math.floor(ref.current?.clientWidth??0)
      if(next>0)resize(Math.max(next,196))
    }
    update()
    const observer=new ResizeObserver(update)
    observer.observe(ref.current)
    return ()=>observer.disconnect()
  },[])
  const p=points[index]
  const heat=eclipse!==undefined
  const units=heat?'°C':'A'
  const subject=heat?'第 10 段温度':'GS 6 电流'
  const t0=heat?0:35,t1=heat?95:90
  const v0=heat?-80:9.5,v1=heat?80:18.5
  const span=heat?rtdTolerance:currentTolerance
  const left=37,right=width-14,top=31,bottom=210
  const x=(t:number)=>left+(t-t0)/(t1-t0)*(right-left)
  const y=(v:number)=>bottom-(v-v0)/(v1-v0)*(bottom-top)
  const tx=x(p.t),ty=y(p.value)
  const ticks=heat?[-80,-40,0,40,80]:[10,12,14,16,18]
  const times=heat?(width<345?[0,30,60,90]:[0,15,30,45,60,75,90])
    :(width<345?[35,50,70,90]:[35,45,55,65,75,90])
  const reading=fmt(p.t)+' 分钟，'+fmt(p.value)+' '+units
  function pick(e:PointerEvent<SVGSVGElement>){
    const b=e.currentTarget.getBoundingClientRect()
    if(!b.width||!b.height)return
    const px=(e.clientX-b.left)*width/b.width
    const py=(e.clientY-b.top)*259/b.height
    // A few temperature marks share nearly the same abscissa. Use
    // vertical distance to distinguish them, and allow keyboard access.
    const nearest=points.reduce((best,point,i)=>{
      const d=(x(point.t)-px)**2+(heat?0.12:0)*(y(point.value)-py)**2
      return d<best.d?{i,d}:best
    },{i:index,d:Infinity})
    if(nearest.i!==index)select(nearest.i)
  }
  return <figure className="mc-curve">
    <figcaption aria-live="polite" aria-atomic="true" id={label}>
      <span>轨道时间 <b>{fmt(p.t)} min</b></span>
      <span>{heat?'温度':'电流'} <strong>{fmt(p.value)} {units}</strong></span>
    </figcaption>
    <div ref={ref}>
      <svg viewBox={'0 0 '+width+' 259'} role="img" aria-label={subject+'随轨道时间变化，已选'+reading}
        onPointerDown={e=>{
          if(e.button!==0)return
          e.currentTarget.setPointerCapture(e.pointerId)
          pick(e)
        }}
        onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))pick(e)}}>
        {heat&&<rect x={left} width={x(eclipse)-left} y={top} height={bottom-top} fill="#dfebf0"/>}
        {ticks.map(t=><g key={t}>
          <line x1={left} x2={right} y1={y(t)} y2={y(t)} stroke={t===0?'#91a6b3':'#cddbe2'}/>
          <text textAnchor="end" x={left-7} y={y(t)+4}>{fmt(t,0)}</text>
        </g>)}
        {times.map(t=><g key={t}>
          <line x1={x(t)} x2={x(t)} y1={bottom} y2={bottom+5} stroke="#748f9d"/>
          <text textAnchor="middle" x={x(t)} y={bottom+20}>{t}</text>
        </g>)}
        <text x={left-8} y={16} textAnchor="end">{units}</text>
        <text x={(left+right)/2} y={253} textAnchor="middle">轨道时间 / min</text>
        <path d={'M'+left+' '+top+'V'+bottom+'H'+right} stroke="#8198a3" fill="none"/>
        {heat?<g>
          <text x={(left+x(eclipse))/2} y={16} textAnchor="middle">地影</text>
          <text x={(x(eclipse)+right)/2} y={16} textAnchor="middle">日照</text>
          <line x1={x(eclipse)} y1={top} x2={x(eclipse)} y2={bottom} stroke="#728b97" strokeDasharray="4 4"/>
        </g>:<>
          <polyline points={points.map(q=>x(q.t)+','+y(q.value)).join(' ')}
            stroke="#6e8ea1" strokeWidth="1.2" fill="none"/>
          <polyline points={points.slice(0,index+1).map(q=>x(q.t)+','+y(q.value)).join(' ')}
            stroke="#176983" strokeWidth="2.1" fill="none"/>
        </>}
        <line x1={tx} x2={tx} y1={top} y2={bottom} stroke="#ad5625" strokeDasharray="4 4"/>
        {points.map((q,j)=>heat?
          <path key={j} d={'M'+x(q.t)+' '+(y(q.value)-3.6)+'l3.4 6h-6.8z'}
            fill={q.manual?'#ab571b':'white'} stroke={q.manual?'#954512':'#126780'} strokeWidth="1.45"/>:
          <rect key={j} x={x(q.t)-2.45} y={y(q.value)-2.45} width="4.9" height="4.9" fill="#155772"/>)}
        <path d={'M'+(tx-4)+' '+y(p.value+span)+'h8m-4 0V'+y(p.value-span)+'m-4 0h8'}
          stroke="#ae481c" fill="none" strokeWidth="1.6"/>
        <circle cx={tx} cy={ty} r={5.4} fill="#db6020" stroke="white" strokeWidth={1.8}/>
      </svg>
    </div>
    <div className="mc-trace-picker">
      <button aria-label={subject+'上一个点'} disabled={index<=0} onClick={()=>select(index-1)}><ChevronLeft/></button>
      <input type="range" min="1" max={points.length} step="1" value={index+1}
        aria-label={subject+'图点'} aria-describedby={label} aria-valuetext={'第 '+(index+1)+' 点，'+reading}
        onChange={e=>select(Number(e.target.value)-1)}/>
      <button aria-label={subject+'下一个点'} disabled={index+1>=points.length} onClick={()=>select(index+1)}><ChevronRight/></button>
      <span>{index+1} / {points.length}</span>
    </div>
  </figure>
}

function Current({study,view,change,showTest}:Props) {
  const series=study.current,p=series[view.current]
  const energy=windowEnergy(series,view.current,view.bias)
  const delta=energy.change
  return <section className="mc-plot">
    <header>
      <small>1998.12.01　/　GS 6</small>
      <button onClick={()=>showTest(dates[3],6)} aria-label="对照分组，查看 1998 年 12 月 1 日 GS 6 的电流偏差">
        <ArrowUp/>对照分组</button>
    </header>
    <h3>电流偏低，少了一个模块吗？</h3>
    <p>GS 6 的 RMS 达 21.4%，同样接了 8 块的 GS 7 只有 3.4%。报告指出 GS 6 比早期低约 2–2.5 A，接近单块的贡献，故怀疑有一块失效。</p>
    <Curve points={series} index={view.current} select={i=>change({current:i})}/>
    <p className="mc-legend">方点取自图 4。连线用于梯形积分，竖线端帽表示报告的电流测量不确定度 ±1.5 A。</p>
    <div className="mc-interval">
      <h4>从第一点积分到所选时刻</h4>
      <div className="mc-case">
        <span>电流统一偏移</span>
        <div role="group" aria-label="电流系统偏移情景">
          {[-currentTolerance,0,currentTolerance].map(b=><button key={b} aria-pressed={b===view.bias}
            onClick={()=>change({bias:b})}>{b===0?'原读数':(b>0?'+':'')+fmt(b)+' A'}</button>)}
        </div>
      </div>
      <output aria-live="polite">
        <strong>约 {fmt(energy.wh)} Wh</strong>
        <span>{fmt(energy.dt)} min · {busV} V</span>
      </output>
      <p>{view.current===0?'需选择至少两个点才能得到区间电量。':
        view.bias===0?'积分只覆盖图上已选区间，未补齐首尾。':'在原读数上统一偏移，区间电量'+
        (delta>=0?'增加 ':'减少 ')+fmt(Math.abs(delta))+' Wh。图上的观测点保持原值。'}</p>
    </div>
    <details>
      <summary>同一读数在另一张图上偏多少？</summary>
      <p>图 4 方点 {pixel(p.px)} 给出 {fmt(p.value,2)} A。{p.repeat?
        <>图 6 空心圆 {pixel(p.repeat.px)} 给出 {fmt(p.repeat.value,2)} A，
          相差 {fmt(Math.abs(p.value-p.repeat.value),3)} A。</>:'第一点在图 6 与其他线重叠，未配对。'}</p>
      <p>两图绘制了同一组数据。37 对点的时间差最大约 {fmt(study.gap.min,2)} min，
        电流差最大约 {fmt(study.gap.amps,3)} A。这只能检验读图一致性。</p>
      <a href={reports.flight+'#page=7'} target="_blank" rel="noreferrer">核对图 4 和图 6 <ArrowUpRight/></a>
    </details>
  </section>
}

function Temperature({study,view,change,showTest}:Props){
  const series=study.temperature,p=series[view.thermal]
  const eclipse=study.table[0].eclipseMin
  const cold=series.reduce((a,b)=>a.value<b.value?a:b)
  const hot=series.reduce((a,b)=>a.value>b.value?a:b)
  const jump=(target:Point)=>change({thermal:series.indexOf(target)})
  return <section className="mc-plot">
    <header>
      <small>1996.06.20　/　GS 3　·　第 10 段</small>
      <button onClick={()=>showTest(dates[0],3)} aria-label="对照分组，查看 1996 年 6 月 20 日测温时 GS 3 的接线状态">
        <ArrowUp/>对照分组</button>
    </header>
    <h3>没接供电线，温度还在变化</h3>
    <p>GS 3 当时尚未接入母线，第 10 段背面的铂电阻仍有独立读数。走出地影后，太阳照到模块，温度迅速上升。</p>
    <Curve points={series} index={view.thermal} select={i=>change({thermal:i})} eclipse={eclipse}/>
    <p className="mc-legend">图 8 的空心三角为程序识别，实心三角为人工选点。温度测量不确定度 ±3.5 °C。重叠处未补线。</p>
    <div className="mc-interval">
      <h4>比较影内与日照段的两个温度点</h4>
      <div className="mc-case">
        <span>跳到选点极值</span>
        <div role="group" aria-label="查看温度选点极值">
          <button aria-pressed={p===cold} onClick={()=>jump(cold)}>低温点</button>
          <button aria-pressed={p===hot} onClick={()=>jump(hot)}>高温点</button>
        </div>
      </div>
      <output>
        <strong>相差约 {Math.round(hot.value-cold.value)} °C</strong>
        <span>{fmt(cold.value)} 至 {fmt(hot.value)} °C</span>
      </output>
      <p>这些点来自一次试验的图版。1996 年 11 月温度测量回路开路，后续三次没有可比的温度记录。</p>
    </div>
    <details>
      <summary>温度读数能解释电流偏差吗？</summary>
      <p>选中图 8 的{p.manual?'人工定位':'单独识别'}点 {pixel(p.px)}，约 {fmt(p.t)} min，{fmt(p.value)} °C。
        地影边界按表 1 的 {fmt(eclipse)} min 标示，时间从该图的轨道零点起算。</p>
      <p>1997 年报告第 6.2 节指出，第 10 段断开供电时峰值约为 70 °C，较正常发电工况约高 10 °C。它的温度不能代表整翼，也不能用来解释两年后的 GS 6 电流变化。</p>
      <a href={reports.flight+'#page=7'} target="_blank" rel="noreferrer">核对图 8 <ArrowUpRight/></a>
    </details>
  </section>
}

export function Plots(props:Props){
  return <section className="mc-plots">
    <h2>回看两个试验片段</h2>
    <p>两图各自对应标明的日期。点击图点或拖动滑块读数，按“对照分组”回到当天的接线与偏差记录。</p>
    <div className="mc-evidence"><Current {...props}/><Temperature {...props}/></div>
  </section>
}
