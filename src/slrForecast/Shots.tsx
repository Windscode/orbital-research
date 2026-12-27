import {clockTime} from '../slrObservations'
import type {Bin} from './analysis'
import {scale,signed,type View,type Change} from './view'

function ShotPlot({bin,removed}:{bin:Bin;removed:boolean}){
  const raw=bin.rows.map(r=>1000*(r.main.residual-bin.center))
  const data=removed&&bin.removed?bin.removed:raw
  const ends=[bin.rows[0].t,bin.rows[bin.rows.length-1].t]
  const model=!removed&&bin.slope!==null?ends.map(t=>(t-bin.epoch)*bin.slope!):[]
  const axis=scale([...data,...model])
  const x=(t:number)=>100*(t-bin.start)/120
  const y=axis.position
  return <div className="sfp-shot-graph">
    <div className="sfp-shot-key"><b>{removed?'去线性趋势后':'减去组均值后'} · mm</b>
      {model.length>0&&<span>虚线为组内拟合</span>}</div>
    <div className="sfp-plot" role="img"
      aria-label={'下里站 '+clockTime(bin.start)+' 起 120 秒内的 '+bin.rows.length+' 次单发。'+
        (removed?'去趋势后的偏差':'相对组均值的偏差')+'从 '+signed(Math.min(...data),1)+' 至 '+signed(Math.max(...data),1)+' 毫米'}>
      {axis.ticks.map(v=><div className={'sfp-tick'+(v===0?' sfp-zero':'')} key={v}
        style={{top:y(v)+'%'}}><span>{v.toFixed(axis.digits)}</span></div>)}
      {model.length>0&&<svg className="sfp-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <line vectorEffect="non-scaling-stroke" x1={x(ends[0])} x2={x(ends[1])} y1={y(model[0])} y2={y(model[1])}/>
      </svg>}
      {bin.rows.map(({t,event},i)=><i key={t} className="sfp-symbol sfp-main" title={
        '第 '+event.line+' 行 · '+clockTime(t,4)+' UTC · '+signed(data[i],2)+' mm'}
        style={{left:x(t)+'%',top:y(data[i])+'%'}}/>)}
      <div className="sfp-times"><span>{clockTime(bin.start)}</span><span>UTC</span><span>{clockTime(bin.start+120)}</span></div>
    </div>
  </div>
}

export function Shots({bins,view,change}:{bins:Bin[];view:View;change:Change}){
  const bin=bins[view.point-1]
  const removed=view.detrend&&bin.removed!==null
  return <section className="sfp-block sfp-shots">
    <div className="sfp-sectionhead">
      <div><small>下里 · HTS 33301　/　89 次单发回波</small>
        <h2>米级偏差和厘米级散布能同时出现吗？</h2></div>
      <div className="sfp-bin-select" role="group" aria-label="选择下里站标准点对应的时间窗">
        {bins.map((b,i)=><button key={b.start} aria-pressed={view.point===i+1} onClick={()=>change({point:i+1})}
          aria-label={'时间窗 '+(i+1)+'，'+b.rows.length+' 次回波'}>{i+1}</button>)}
      </div>
    </div>
    <p>按 UTC 每 120 秒分组。观测期间预报与回波可能持续偏离。用一条直线描述组内变化，再看每次单发离这条线有多远。</p>
    <div className="sfp-shot-body">
      <ShotPlot bin={bin} removed={removed}/>
      <div>
        <h3>第 {view.point} 组 · {bin.rows.length} 次回波</h3>
        <div role="group" className="sfp-choices" aria-label="单发残差显示方式">
          <button onClick={()=>change({detrend:false})} aria-pressed={!removed}>减组均值</button>
          <button onClick={()=>change({detrend:true})} aria-pressed={removed} disabled={bin.removed===null}>去线性趋势</button>
        </div>
        <dl>
          <div><dt>组内 O − C 均值</dt><dd>{signed(bin.center)} m</dd></div>
          <div className="sfp-total" aria-live="polite"><dt>{removed?'去趋势后':'减均值后'} RMS</dt>
            <dd>{(removed?bin.detrended!:bin.scatter).toFixed(2)} mm</dd></div>
          <div><dt>测站报告的组内 RMS</dt><dd>{bin.reported.toFixed(2)} mm</dd></div>
        </dl>
        <p>{bin.slope===null?'这一组只有两次回波。两点可以恰好定出直线，无法再从剩余量估计散布。':
          '拟合斜率 '+signed(bin.slope,2)+' mm/s。这里用 N 作分母。站方使用的趋势函数和筛选细节未在记录中给出，结果不要求相等。'}</p>
      </div>
    </div>
    <details className="sfp-events">
      <summary>展开 {bin.rows.length} 条单发记录<span>CRD 10 · UTC</span></summary>
      <p>该组单发的平均发射时刻为 {clockTime(bin.epoch,4)} UTC。标准点取其中一个实际发射历元，无法用所有往返光时的平均数代替。</p>
      <div className="sfp-scroll" tabIndex={0} role="region" aria-label="下里单发记录，窄屏可横向滚动">
        <table><thead><tr><th>行号</th><th>地面发射 UTC</th><th>往返光时 / s</th><th>HTS 33301 / m</th>
          <th>SGF 33501 / m</th><th>HTS 去趋势 / mm</th></tr></thead>
          <tbody>{bin.rows.map((r,i)=><tr key={r.t}>
            <th scope="row">{r.event.line}</th><td>{clockTime(r.t,7)}</td><td>{r.event.tofS}</td>
            <td>{signed(r.main.residual,4)}</td><td>{signed(r.alternate.residual,4)}</td>
            <td>{bin.removed?signed(bin.removed[i],2):'未拟合'}</td></tr>)}</tbody>
        </table>
      </div>
    </details>
  </section>
}
