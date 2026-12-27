import { canUseNavigationKey } from '../navigationKeys'
import {ArrowDown,ChevronLeft,ChevronRight} from 'lucide-react'
import {clockTime,rmsMm} from '../slrObservations'
import type {Pass,Study} from './analysis'
import {pick,scale,signed,visit,type Change,type View} from './view'

export function Stations({study,view,change}:{study:Study;view:View;change:Change}){
  return <div className="sfp-stations" role="group" aria-label="选择测站">
    {study.passes.map(p=><button key={p.id} aria-pressed={p.id===view.station}
      onClick={()=>change({station:p.id,point:p.info.defaultPoint,detrend:false})}>
      <strong>{p.info.name}<span> {p.s.site}</span></strong>
      <small>{p.confirmed?'原报相符':'候选预报'}<span> · {p.matching}/5</span></small>
    </button>)}
  </div>
}

type Focus={pass:Pass;point:number;change:Change}
function Graph({pass,point,change}:Focus){
  const {points,primary,alternate}=pass
  const times=points.map(p=>p.t)
  const start=times[0],end=times[times.length-1]
  const axis=scale(points.flatMap(p=>[p.main.residual,p.alternate.residual]))
  const x=(t:number)=>100*(t-start)/(end-start)
  const y=axis.position
  const active=points[point-1]
  const keys:Record<string,number>={ArrowLeft:point-1,ArrowDown:point-1,ArrowUp:point+1,ArrowRight:point+1,Home:1,End:points.length}
  const setPoint=(p:number)=>change({point:Math.min(points.length,Math.max(1,p))})
  return <div className="sfp-graph">
    <div className="sfp-key"><b>O − C · 米</b>
      <span><i/>{primary.title}</span><span><i/>{alternate.title}</span>
    </div>
    <div className="sfp-plot" role="slider" tabIndex={0} aria-label="选择标准点，左、右方向键逐点查看"
      aria-valuemin={1} aria-valuemax={points.length} aria-valuenow={point}
      aria-valuetext={'第 '+point+' 点，'+clockTime(active.t)+' UTC，'+primary.title+' 残差 '+signed(active.main.residual)+' 米，'+alternate.title+' 残差 '+signed(active.alternate.residual)+' 米'}
      onKeyDown={e=>{if(!canUseNavigationKey(e))return;if(Object.hasOwn(keys,e.key)){e.preventDefault();setPoint(keys[e.key])}}}
      onClick={e=>{
        const rect=e.currentTarget.getBoundingClientRect()
        setPoint(pick(times,(e.clientX-rect.left)/rect.width))
      }}>
      {axis.ticks.map(v=><div className={'sfp-tick'+(v===0?' sfp-zero':'')} key={v}
        style={{top:y(v)+'%'}}><span>{v.toFixed(axis.digits)}</span></div>)}
      <div className="sfp-guide" style={{left:x(active.t)+'%'}}/>
      <svg className="sfp-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {(['main','alternate'] as const).map(k=><polyline key={k} vectorEffect="non-scaling-stroke"
          points={points.map(p=>x(p.t)+','+y(p[k].residual)).join(' ')}/>)}
      </svg>
      {(['main','alternate'] as const).map(k=>points.map((p,i)=><i key={k+i} aria-hidden="true"
        className={'sfp-symbol sfp-'+k+(i+1===point?' sfp-sel':'')}
        style={{left:x(p.t)+'%',top:y(p[k].residual)+'%'}}/>))}
      <div className="sfp-times"><span>{clockTime(start)}</span><span>UTC</span><span>{clockTime(end)}</span></div>
    </div>
    <div className="sfp-stepper">
      <button aria-label="上一个标准点" disabled={point===1} onClick={()=>setPoint(point-1)}><ChevronLeft/></button>
      <div>标准点 <strong>{String(point).padStart(2,'0')}</strong> / {points.length}
        <span>{clockTime(active.t,1)} UTC</span>
      </div>
      <button aria-label="下一个标准点" disabled={point===points.length} onClick={()=>setPoint(point+1)}><ChevronRight/></button>
    </div>
  </div>
}

export function Compare({pass,point,change}:Focus){
  const {primary,alternate,confirmed,points}=pass
  const p=points[point-1]
  return <section className="sfp-comparison" aria-label="对比两份预报">
    <Graph pass={pass} point={point} change={change}/>
    <aside className="sfp-readout">
      <div aria-live="polite" aria-atomic="true">
        <small>第 {point} 点　/　观测减计算</small>
        <div className="sfp-results">
          <div><strong>{signed(p.main.residual)} <span>m</span></strong>
            <b>{primary.title} · {confirmed?'原报':'候选'}</b></div>
          <div><strong>{signed(p.alternate.residual)} <span>m</span></strong>
            <b>{alternate.title} · 替代</b></div>
        </div>
        <p>换用替代预报，残差变化 <b>{signed(p.alternate.residual-p.main.residual)} m</b>，按未舍入值作差。正残差表示改正后的实测距离更长。</p>
      </div>
      <div className="sfp-proof">
        <p>{confirmed?'下里站记录的预报类型、年份、起点、提供方和序号均与 HTS 文件吻合。':
          pass.id==='tsukuba'?'测站写的起点是 12 月 1 日 12 时。DGF 文件从 11 月 30 日 00 时起算。':
          '测站写的序号是 08341，SGF 文件的序号为 33401。'}
          {!confirmed&&' 仅作候选比对。'}</p>
        <button onClick={()=>visit('headers')}>核对预报头 <ArrowDown/></button>
      </div>
    </aside>
    <p className="sfp-mean">本弧段 {points.length} 点等权平均
      <b>{primary.title}　{signed(pass.mean)} m</b><b>{alternate.title}　{signed(pass.otherMean)} m</b>
      <span>点击图中时刻或用方向键选点。连线只连接相邻观测。</span>
    </p>
  </section>
}

export function Events({pass,point,change}:Focus){
  const {primary,alternate,points,confirmed}=pass
  return <details className="sfp-events">
    <summary>逐点核对 {points.length} 条标准点记录<span>CRD 11 · UTC</span></summary>
    <p>选择点号可切换全页。两列 O − C 采用同一条光时记录，相减时观测值抵消，留下两份计算的差。组内 RMS 是站方去趋势后报告的双程时间散布，按 c/2 换为单程毫米。</p>
    <div className="sfp-scroll" tabIndex={0} role="region" aria-label="按时刻比较两份预报，窄屏可横向滚动">
      <table>
        <thead><tr><th>点号</th><th>行号</th><th>地面发射 UTC</th><th>往返光时 / s</th>
          <th>{primary.title} · {confirmed?'原报':'候选'} / m</th><th>{alternate.title} / m</th>
          <th>回波数</th><th>组内 RMS / mm</th></tr></thead>
        <tbody>{points.map((p,i)=><tr key={p.t} className={i+1===point?'sfp-current':''}>
          <th scope="row"><button aria-pressed={point===i+1} aria-label={'选择第 '+(i+1)+' 个标准点'}
            onClick={()=>change({point:i+1})}>{String(i+1).padStart(2,'0')}</button></th>
          <td>{p.event.line}</td><td>{clockTime(p.t,6)}</td><td>{p.event.tofS}</td>
          <td>{signed(p.main.residual)}</td><td>{signed(p.alternate.residual)}</td>
          <td>{p.event.count}</td><td>{rmsMm(p.event.rmsPs).toFixed(2)}</td></tr>)}</tbody>
      </table>
    </div>
  </details>
}
