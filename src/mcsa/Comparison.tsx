import { ArrowUpRight } from 'lucide-react'
import { bases, busV, dates, limit, reports, type Basis, type Group, type Result, type Study } from './analysis'
import type { View } from './view'

type Display={study:Study;row:Result}
type Controls=Display & {view:View;change:(update:Partial<View>)=>void}
const labels:Record<Basis,string>={bus:'母线功率',all:'折算 84 块',sun:'再校日照',orbit:'每圈电量'}
const descriptions:Record<Basis,string>={
  bus:'调节器输出端，取每次试验日照段的平均功率。',
  all:'按每块平均功率换算到 84 块，先保留当时的太阳辐照。',
  sun:'按 84 块、相对辐照度为 1 折算，仍含温度和指向差异。',
  orbit:'母线功率乘日照时长，估算一圈内送到母线的电量。',
}
const printDate=(d:string)=>d.replaceAll('-','.')
const fixed=(a:number)=>a.toFixed(2)

function Bars({study,row,view,change}:Controls){
  const key=view.basis
  const scale=key==='orbit'?5:6,unit=key==='orbit'?'kWh':'kW'
  const other=row.date===dates[0]?study.table[1]:row
  const delta=other.values[key]-study.table[0].values[key]
  const month=other.date.slice(0,4)+' 年 '+Number(other.date.slice(5,7))+' 月'
  return <section className="mc-bars">
    <header>
      <h2>四次在轨试验</h2><small>点日期查看发电组</small>
    </header>
    <div className="mc-bases" role="group" aria-label="比较口径">
      {bases.map(b=>{
        const help=labels[b]+'（'+(b==='orbit'?'kWh':'kW')+'），'+descriptions[b]
        return <button key={b} title={help} aria-label={help} aria-pressed={key===b}
          onClick={()=>change({basis:b})}>{labels[b]}</button>
      })}
    </div>
    <div className="mc-series" role="group" aria-label={labels[key]+'，以 1996 年 6 月为基准'}>
      {study.table.map(d=><button key={d.date} aria-pressed={row===d}
        aria-label={d.date+' 接线 '+d.ppm+' 块，'+labels[key]+' '+fixed(d.values[key])+' '+unit}
        onClick={()=>change({date:d.date})}>
        <span className="mc-date">{printDate(d.date)}<small>接通 {d.ppm} 块</small></span>
        <span className="mc-track" aria-hidden="true">
          <span style={{width:(d.values[key]/scale*100)+'%'}}/>
        </span>
        <strong>{fixed(d.values[key])} <small>{unit}</small></strong>
      </button>)}
    </div>
    <p className="mc-delta" aria-live="polite">
      {month}比 1996 年 6 月{delta>=0?'多':'少'} <strong>{fixed(Math.abs(delta))} {unit}</strong>
    </p>
    <p>{descriptions[key]}</p>
  </section>
}

function interpretation(g:Group,row:Result){
  if(!g.wired)return '已展开，第二批电缆到 12 月才接通。'
  if(g.rms===null){
    if(g.id>=11)return '与相邻俄制翼共用馈线，无法分开测量。'
    return row.date===dates[1]?'这次未能单独断开馈线，无法取得独立电流。':'表 3 未给这一组的数值。'
  }
  if(g.rms>limit){
    if(g.id===6)return '实测偏低。作者怀疑一块模块失效，尚未证实原因。'
    return '实测反而偏高。测量、接线或热环境变化都有可能。'
  }
  if(g.id===6&&row.date!==dates[3])return '在论文比较范围内。切到 1998 年看偏差怎样变化。'
  return '在论文采用的 12% 比较范围内。大小本身不说明偏高或偏低。'
}

function rmsText(group:Group){
  return !group.wired?'未接':group.rms===null?'缺测':group.rms.toFixed(1)+'%'
}

function Banks({row,view,change}:Controls){
  const g=row.groups[view.group-1]
  return <section className="mc-bank">
    <header>
      <h2>各组的电流偏差</h2><time dateTime={row.date}>{printDate(row.date)}</time>
    </header>
    <div className="mc-stations">
      <span>翼根 · GS 1</span><i/><span>翼尖 · GS 12</span>
    </div>
    <div className="mc-groups" role="group" aria-label="选择发电组，读实测与模型电流的均方根差">
      {row.groups.map(item=>{
        const tone=!item.wired?'open':item.rms===null?'missing':item.rms>limit?'high':'normal'
        const name='GS '+item.id
        return <button key={item.id} data-state={tone} aria-pressed={item===g}
          onClick={()=>change({group:item.id})}
          aria-label={name+'，第 '+item.start+' 至 '+item.end+' 段，'+item.ppm+' 块，'+rmsText(item)}>
          <span>{name}</span>
          <i aria-hidden="true">{Array.from({length:item.ppm/2},(_,j)=><i key={j}/>)}</i>
          <b>{rmsText(item)}</b>
        </button>
      })}
    </div>
    <p className="mc-focus" aria-live="polite" aria-atomic="true">
      <strong>GS {g.id}　·　第 {g.start}–{g.end} 段，{g.ppm} 块</strong>
      <span>{interpretation(g,row)}</span>
    </p>
    <p>每列一个翼段，上下各一块光伏模块。百分比是实测与模型电流的均方根差（RMS）。缺测表示原报告没有给出该组的独立数值。</p>
  </section>
}

export function Comparison(props:Controls){
  return <div className="mc-observe" id="mc-observations" tabIndex={-1}>
    <Bars {...props}/><Banks {...props}/>
  </div>
}

export function Delivery({study,row}:Display){
  const base=study.table[0],last=study.table[3]
  return <section className="mc-delivery">
    <header className="mc-section-heading">
      <div><small>{printDate(row.date)}　/　日照段平均</small><h2>从电池片到母线</h2></div>
      <a href={reports.flight+'#page=6'} rel="noreferrer" target="_blank">核对表 2 <ArrowUpRight/></a>
    </header>
    <div className="mc-flow">
      <div><span>光伏模块合计</span><strong>{fixed(row.ppmKW)} <small>kW</small></strong><p>模型计算</p></div>
      <div className="mc-drop"><span>翼内线束</span><b>−{fixed(row.harnessKW)} kW</b></div>
      <div><span>太阳翼根部</span><strong>{fixed(row.baseKW)} <small>kW</small></strong><p>模型计算</p></div>
      <div className="mc-drop"><span>电缆及调节器</span><b>−{fixed(row.downstreamKW)} kW</b></div>
      <div className="mc-bus"><span>送到母线</span><strong>{fixed(row.busKW)} <small>kW</small></strong>
        <p>实测电流 × {busV} V</p></div>
    </div>
    <div className="mc-equations">
      <div>
        <h3>统一接线和辐照条件</h3>
        <p className="mc-equation">{fixed(row.busKW)} × 84 / {row.ppm} ÷ {row.insolation.toFixed(3)}
          <strong> ≈ {fixed(row.values.sun)} kW</strong></p>
        <p>整翼有 42 段、84 块模块，分成 12 组。先把 {row.ppm} 块换算到 84 块，再除以当时的相对辐照度。</p>
      </div>
      <div>
        <h3>一圈能送出多少电？</h3>
        <p className="mc-equation">{fixed(row.busKW)} × {row.sunMin.toFixed(1)} / 60
          <strong> ≈ {row.values.orbit.toFixed(3)} kWh</strong></p>
        <p>只乘日照的 {row.sunMin.toFixed(1)} 分钟。另有 {row.eclipseMin.toFixed(1)} 分钟位于地影内，储能和用电负载另计。</p>
      </div>
    </div>
    <p className="mc-finding">按表中折算值，首末两次从 <strong>{fixed(base.reportedKW)}</strong> 降至
      <strong> {fixed(last.reportedKW)} kW</strong>。按论文采用的 2.5 年间隔平摊，相对起点每年约降
      <strong> {study.annual.toFixed(1)}%</strong>。四次取样不能确定中间每一年的变化。</p>
  </section>
}
