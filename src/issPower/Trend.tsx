import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { batches, papers, type Study, type Year } from './analysis'
import type { Change } from './view'

type Props={study:Study;year:number;change:Change}
function YearPlot({study,year,change}:Props){
  const ref=useRef<HTMLDivElement>(null)
  const [width,resize]=useState(540)
  useEffect(()=>{
    if(!ref.current)return
    const ro=new ResizeObserver(entries=>resize(Math.max(216,Math.round(entries[0].contentRect.width))))
    ro.observe(ref.current)
    return ()=>ro.disconnect()
  },[])
  const data=study.annual,now=data[year-2000]
  const top=13,bottom=width<420?175:208
  const height=bottom+34,left=29,right=width-19
  const x=(year:number)=>left+(right-left)*(year-2000)/24
  const y=(n:number)=>bottom-(bottom-top)*n/50
  const points=(field:'count'|'remaining')=>data.filter(v=>field==='count'||v.year>=2020)
    .map(v=>x(v.year)+','+y(v[field])).join(' ')
  const ticks=width<480?[2000,2008,2016,2024]:[2000,2004,2008,2012,2016,2020,2024]
  const pick=(e:PointerEvent<SVGSVGElement>)=>{
    const b=e.currentTarget.getBoundingClientRect()
    const t=((e.clientX-b.left)*width/b.width-left)/(right-left)
    const v=Math.round(Math.max(0,Math.min(1,t))*24)+2000
    if(year!==v)change({year:v})
  }
  return <div className="ip-chart" ref={ref}>
    <div className="ip-key"><span>累计失效</span><span>仍受影响</span><small>单位　串</small></div>
    <svg viewBox={`0 0 ${width} ${height}`} role="img"
      aria-label="2000 至 2024 年末失效串数。两线从 2021 年开始分开，2022 年同时跃升，次年仅供电端的计数回落。下方滑块可逐年查看。"
      onPointerDown={e=>{
        if(e.button!==0||!e.isPrimary)return
        e.currentTarget.setPointerCapture(e.pointerId)
        pick(e)
      }}
      onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))pick(e)}}>
      <rect x={x(2020.5)} y={top} width={right-x(2020.5)} height={bottom-top} fill="#e1f1f0"/>
      {[0,10,20,30,40,50].map(n=><g key={n}>
        <path d={`M${left} ${y(n)}H${right}`} stroke="#c3d3db"/>
        <text x={left-9} y={y(n)+4} textAnchor="end">{n}</text>
      </g>)}
      {ticks.map(t=><text key={t} x={x(t)} y={bottom+22} textAnchor="middle">{t}</text>)}
      <path d={`M${x(year)} ${top}V${bottom}`} stroke="#426174" strokeDasharray="4 3"/>
      <g fill="none" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
        <polyline stroke="#214863" points={points('count')}/>
        <polyline stroke="#c65015" points={points('remaining')}/>
      </g>
      {data.map(v=><circle key={v.year} cx={x(v.year)} cy={y(v.count)} r="2.6" fill="#214863"/>)}
      {data.slice(21).map(v=><rect key={v.year} x={x(v.year)-3} y={y(v.remaining)-3} width="6" height="6" fill="#c65015"/>)}
      <circle cx={x(year)} cy={y(now.count)} r="5" fill="#214863" stroke="#fff" strokeWidth="1.8"/>
      {now.changed>0&&<rect x={x(year)-5} y={y(now.remaining)-5} width="10" height="10"
        fill="#c65015" stroke="#fff" strokeWidth="1.8"/>}
    </svg>
    <div className="ip-slider">
      <button aria-label="上一年" disabled={year===2000} onClick={()=>change({year:year-1})}><ChevronLeft/></button>
      <input type="range" min={2000} max={2024} value={year} aria-label="选取年末"
        aria-valuetext={year+' 年，累计失效 '+now.count+' 串，仍有 '+now.remaining+' 串受影响'}
        onChange={e=>change({year:Number(e.target.value)})}/>
      <button aria-label="下一年" disabled={year===2024} onClick={()=>change({year:year+1})}><ChevronRight/></button>
      <output>{year} 年</output>
    </div>
  </div>
}

function explain(v:Year,prev?:Year){
  if(v.year<2021){
    if(v.year===2018)return '年末曲线读数为 20 串，同份报告题为“截至 2018 年”的分布图却标了 22 串。两者的截止时刻无法核齐，此处沿用年末曲线。'
    return '此时尚未接入卷展翼。两条线重合，'+(!prev?'首年从 0 串起算。':
      v.count===prev.count?'与上年末计数相同。':'比上年末增加 '+(v.count-prev.count)+' 串。')
  }
  if(v.year===2024)return '当年旧翼没有新增失效，六组卷展翼也未报告新串失效。供电端的 22 串与 2019 年的 22 串含义不同。'
  return batches[v.year-2021].join('、')+' 通道在这一年接入卷展翼。'+(
    v.year===2021?'旧翼新增 2 串失效，新翼接替累计失效的 3 串，净减少 1 串。':
    v.year===2022?'1B 左毯因受损与隔离新增 20 串。当年两组新翼共接替 5 串，净增加 15 串。':
    '新翼在 1A 接替 3 串，在 1B 接替 12 串。旧翼累计数仍是 45，供电端计数下降了 15。')
}

export function Trend(props:Props){
  const {study,year,change}=props,now=study.annual[year-2000]
  return <section className="ip-section" id="ip-trend" tabIndex={-1}>
    <header>
      <div>
        <small>2000 — 2024　/　年末计数</small>
        <h2>为什么 2022 年两条线同时跃升？</h2>
      </div>
      <a href={papers.spw25+'#page=13'} target="_blank" rel="noreferrer">原图第 13 页 <ArrowUpRight/></a>
    </header>
    <div className="ip-side">
      <YearPlot {...props}/>
      <div className="ip-annual">
        <div role="group" aria-label="定位到卷展翼接入后的年份">
          {[2021,2022,2023,2024].map(k=><button key={k} aria-pressed={k===year}
            onClick={()=>change({year:k})}>{k}</button>)}
        </div>
        <div aria-live="polite" aria-atomic="true">
          <small>{year} 年末　/　累计失效 − 已接替</small>
          <p className="ip-sum">{now.count} − {now.changed} = <b>{now.remaining}</b> <small>串</small></p>
          <p>{explain(now,study.annual[year-2001])}</p>
        </div>
      </div>
    </div>
    <p className="ip-caption">拖动曲线或下方滑块逐年检查。浅色区从首次接入卷展翼的年份开始。各点取自年末统计图，连线只表示相邻年份的变化。</p>
  </section>
}
