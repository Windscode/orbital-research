import {useMemo} from 'react'
import {code,DUMP,FIRE,groups,groupNames,lcStamp,MAYBE,quality,season,shortFlags,wheelJump,zoom} from './analysis'
import type {Control} from './controls'
import {clock,format,shotIndex,signed} from './controls'
import {blue,copper,extent,Plot,Stroke} from './Plot'

const flagClass=(q:number)=>q&FIRE?'fire':q&MAYBE?'maybe':''
const slotLabels=['0','5','10','15','20','25','30']
export function Telemetry({data:d,view,jump,change}:Control) {
  const i=view.lc-d.meta.start, q=quality(d,i), k=shotIndex(d,view)
  const t=useMemo(()=>zoom(d,i),[d,i]), selected=t.ticks[k]
  const bounds=extent(t.roll,.01), large=Math.abs(bounds[1]-bounds[0])>100
  const toShot=(j:number)=>change({shot:j+1})
  const label=(j:number)=>'第 '+(j+1)+' 个短采样，SC '+(t.start+j)+'，'+code(t.ticks[j].q)
  const {wheel}=t
  const values=selected.samples
  const tmax=values.length?Math.max(...values):NaN, tmin=values.length?Math.min(...values):NaN
  return <section className="kd-section kd-detail">
    <header className="kd-line">
      <div><small>01　/　飞行遥测</small><h2>一个长采样里发生了什么？</h2></div>
      <div className="kd-toggle kd-event-toggles" role="group" aria-label="切换滚转遥测案例">
        {[[108593,'一次标记'],[108689,'两次标记'],[108605,'卸载一'],[108701,'卸载二']].map(([lc,title])=>
          <button key={lc} type="button" aria-pressed={view.lc===lc} onClick={()=>jump(Number(lc))}>{title}</button>)}
      </div>
    </header>
    <p>每个长采样（LC）约 {format(d.meta.lcSeconds/60,3)} 分钟，同期有 30 个短采样（SC）。
      图中逐点绘出约每 4 秒回传一次的 X 轴指向误差。点选一格，查看这 {format(d.meta.scSeconds,2)} 秒内的读数。</p>
    <div className="kd-zoom">
      <div>
        <Plot title={'LC '+view.lc+' · 绕视轴的误差（角秒）'} digits={large?0:1} bounds={bounds}
          count={30} current={k} change={toShot} label={label}
          footer={slotLabels.map(n=><span key={n}>{n}</span>)}
          legend={<span>{t.size} 条遥测</span>}>
          {t.ticks.map(({q},j)=>!(q&(FIRE|MAYBE))?null:
            <rect key={j} x={j*1000/30} y="0" width={1000/30} height="160"
              fill={q&FIRE?'#f5c491':'#b5dce6'} opacity=".72"/>)}
          <rect x={k*1000/30} y="0" width={1000/30} height="160" fill="#214762" opacity=".13"/>
          <Stroke values={t.roll} bounds={bounds} positions={t.axis.map(v=>v*1000/30)} colour={blue}/>
        </Plot>
        <div className="kd-slots" role="group" aria-label="按短采样检查质量位">
          {t.ticks.map((v,j)=><button key={j} type="button" aria-label={label(j)} title={label(j)}
            className={flagClass(v.q)} aria-pressed={j===k} onClick={()=>toShot(j)}>
            {v.q&FIRE?'●':v.q&MAYBE?'?':''}</button>)}
        </div>
        <div className="kd-line kd-slotkey">
          <span>短采样序号　1 – 30</span>
          <span>● 确定 {t.known.known.length}　? 可能 {t.known.possible.length}</span>
        </div>
        <div className="kd-step">
          <button type="button" disabled={k===0} onClick={()=>toShot(k-1)}>上一个</button>
          <b>第 {k+1} 格 · {code(selected.q)}</b>
          <button type="button" disabled={k===29} onClick={()=>toShot(k+1)}>下一个</button>
        </div>
      </div>
      <div className="kd-spot">
        <header><strong>SC {t.start+k}</strong><span>{clock(selected.time,true)} UTC 约值</span></header>
        <dl>
          <div><dt>质量值</dt><dd>{selected.q}</dd></div>
          <div><dt>滚转读数</dt><dd>{values.length} 个</dd></div>
          <div><dt>最小至最大</dt><dd>{format(tmin,2)}″ 至 {format(tmax,2)}″</dd></div>
          <div><dt>A 的 SAP 通量</dt><dd>{selected.q&32768?'退出精指向':format(selected.sap,0)+' e⁻/s'}</dd></div>
        </dl>
        <p>跨 LC {view.lc}，轮 1 的转速变化为 <b>{signed(wheel?.delta[0]??NaN,1)} rpm</b>，
          轮 3 为 <b>{signed(wheel?.delta[1]??NaN,1)} rpm</b>。取前一 LC 最后一条与后一 LC 第一条遥测，相隔约 {format((wheel?.seconds??NaN)/60,1)} 分钟。</p>
      </div>
    </div>
    <p>{q&DUMP?'本次卸载时误差范围扩大，纵轴随之改变。此时精指向中断，误差读数不能直接换算成星像坐标。':
      '喷气质量位表示这个时间窗内有推力器工作。具体哪只、点火次数和精确时刻无法从该位得出。'}
      喷气信息每 16 秒报告一次。动作靠近短采样分界时，可能无法分配给唯一的一格。
      {t.outside>0?' 此 LC 有一条边缘读数归到相邻 SC，未画入本图。':''}</p>
    <details>
      <summary>短采样标记和时间轴如何对齐？</summary>
      <p>长采样看目标像元表 QUALITY，短采样看 A 星光变表 SAP_QUALITY。按从 1 开始的位号，位 21（1048576）表示确定喷气，位 20（524288）表示可能，位 6（32）指示飞轮卸载。其他位也能同时置位。格子底色只编码喷气两位，读数栏保留原整数。误差曲线在相邻记录相隔超过 6 秒时断开。</p>
      <p>LC 与 SC 由 C05 的首编号按 1 比 30 对齐。四天内各组 30 个短采样的平均时间戳与长采样相差不超过 0.012 秒。LC、SC 的显示采用时间列减 TIMECORR 所得的公共时间戳。绝对星光时标为 BJD<sub>TDB</sub> − 2454833，带有质心与通道修正。</p>
      <p>工程表用测量时刻计算所属 LC、SC。曲线横坐标取工程手册式 2 的连续短采样坐标，逐格计数后落在 0 至 30 的刻度内。两条独立编号公式在 LC 108667 的边缘有一条读数相差一格，保留它参与该 LC 的均值计算。</p>
    </details>
  </section>
}

type Totals=ReturnType<typeof season>
function Counts({data:d,view,change,stats:t}:Control&{stats:Totals}) {
  const {mode}=view
  const bars=t[mode], max=Math.max(...bars.bins.map(x=>x[1]))
  const rawBins=new Map(t.group.bins)
  return <div className="kd-counts">
    <div className="kd-toggle" role="group" aria-label="全季喷气间隔的统计规则">
      {groups.map(k=><button type="button" key={k} aria-pressed={mode===k}
        onClick={()=>change({mode:k})}>{groupNames[k]}</button>)}
    </div>
    <p>{mode==='dump'?'只取质量值含 32 的窗口。':mode==='raw'?'逐个保留含 1048576 的窗口，相邻两格也计一次间隔。':
      '相邻的确定喷气窗口合为一组，比较每组的首格。'}共有 {bars.slots.length} 个起点，
      略去 {bars.omitted} 个跨未采集行的间隔，余 {bars.spans.length} 段。</p>
    <figure>
      <figcaption><span>间隔 · LC</span><span>约合小时</span><span>出现次数</span></figcaption>
      {bars.bins.map(([step,n])=><div className="kd-bin" key={step}>
        <b>{step}</b><span>{format(step*d.meta.lcSeconds/3600,3)}</span>
        <div><i style={{width:100*n/max+'%'}}/></div><strong>{n}</strong>
      </div>)}
    </figure>
    <p>起点间隔中最常见的是 12 个 LC，合并后出现 {rawBins.get(12)} 次。
      近 12 小时的 24 个 LC 也有 {rawBins.get(24)} 次。相邻标志合并是为描述间隔，组数不能当成点火次数。</p>
  </div>
}
function Unloads({data:d,view,change,stats:t}:Control&{stats:Totals}) {
  const {slots}=t.dump
  const i=slots.indexOf(view.unload-d.meta.first)
  const j=i<0?0:i, n=slots[j], event=d.meta.first+n
  const reference=wheelJump(d,n)
  if(!reference)return null
  const points=Array.from({length:d.wheelStart[n+4]-d.wheelStart[n-3]},(_,i)=>i+d.wheelStart[n-3])
  const a=points.map(k=>d.wheel1[k]), b=points.map(k=>-d.wheel3[k])
  const x=points.map(k=>1000*((d.wheelTime[k]-56728.01285243)*48.9390076863+87434+.0011-event+3)/7)
  const bounds:[number,number]=[2400,5100]
  const inc=(k:number)=>change({unload:d.meta.first+slots[k]})
  return <div className="kd-unload">
    <div className="kd-line">
      <strong>{j+1} / {slots.length}　LC {event}</strong>
      <span>{clock(lcStamp(d,n))} UTC 约值</span>
    </div>
    <div className="kd-scrub">
      <button type="button" disabled={j===0} onClick={()=>inc(j-1)}>前次</button>
      <input type="range" min={1} max={slots.length} step={1} value={j+1}
        aria-label="按飞轮卸载编号切换遥测" aria-valuetext={'第 '+(j+1)+' 次，LC '+event}
        onChange={e=>inc(e.currentTarget.valueAsNumber-1)}/>
      <button type="button" disabled={j===slots.length-1} onClick={()=>inc(j+1)}>后次</button>
    </div>
    <figure className="kd-plot">
      <figcaption><strong>转速绝对值 · rpm</strong>
        <span style={{color:copper}}>轮 1 实线</span><span style={{color:blue}}>轮 3 虚线</span>
      </figcaption>
      <div className="kd-field">
        <div className="kd-y"><span>5100</span><span>3750</span><span>2400</span></div>
        <div className="kd-graph" role="img" aria-label={'LC '+event+' 前后两轮的转速绝对值，浅色带标记卸载长采样'}>
          <svg viewBox="0 0 1000 160" preserveAspectRatio="none" aria-hidden="true">
            <rect x={3000/7} width={1000/7} height="160" fill="#ecd3b6" opacity=".65"/>
            <path d="M0 40H1000 M0 80H1000 M0 120H1000" className="kd-grid"/>
            <Stroke values={a} bounds={bounds} colour={copper} positions={x}/>
            <Stroke values={b} bounds={bounds} colour={blue} positions={x} dashed/>
          </svg>
        </div>
        <div className="kd-labels"><span>前 3 帧</span><span>卸载帧</span><span>后 3 帧</span></div>
      </div>
    </figure>
    <table>
      <thead><tr><th>rpm</th><th>前</th><th>后</th><th>变化</th></tr></thead>
      <tbody>{[0,1].map(k=><tr key={k}>
        <th>轮 {k?3:1}</th>
        <td>{signed(reference.before[k],0)}</td><td>{signed(reference.after[k],0)}</td>
        <td>{signed(reference.delta[k],0)}</td>
      </tr>)}</tbody>
    </table>
    <p>表中保留转向，前后取样相隔 {format(reference.seconds/60,1)} 分钟。卸载让轮组回到可用转速区间，此处两轮的转速绝对值都变大。没有轮轴方向和转动惯量，不能从 rpm 直接算出动量矢量。</p>
  </div>
}

function Ambiguity({data:d,stats:t}:{data:Control['data'];stats:Totals}) {
  return <details>
    <summary>为什么 {t.uncertain.length} 个长采样确认喷气，短采样却只标“可能”？</summary>
    <p>在 {t.raw.slots.length} 个有确定喷气位的 LC 里，{t.confirmed.length} 个至少含一格确定喷气的 SC。
      其余 {t.uncertain.length} 个 LC 只在对应的 SC 留下可能标志。同一个边界附近的动作能确定属于较长的窗口，却不一定能分到单个短窗口。下列编号全部来自归档，不把任意两格推定为同一动作。</p>
    <div className="kd-pairs">{t.uncertain.map(i=>{
      const f=shortFlags(d,i)
      return <div key={i}><strong>LC {i+d.meta.first}</strong>
        <span>可能在第 {f.possible.map(k=>k+1).join('、')} 格</span></div>
    })}</div>
    <p>整季仅标为可能喷气的两个 LC 位于首尾，编号为 {t.possible.map(i=>i+d.meta.first).join(' 和 ')}，均不计入确定窗口。表中小时以 LC 数乘 FITS 的 TIMEDEL 换算，跨缺测的间隔按质量位 65536 剔除。</p>
  </details>
}
export function Season(p:Control) {
  const t=useMemo(()=>season(p.data),[p.data])
  const hours=p.data.meta.lcSeconds/3600
  return <section className="kd-section kd-season">
    <header><small>03　/　整季对照</small><h2>每隔 12 小时喷一次吗？</h2></header>
    <p>JPL 的方案说明给出约 12 小时修正滚转、48 小时卸载角动量的安排。飞行手册记录的是每 12 个长采样（约 {format(12*hours,3)} 小时）自主判断是否需要修正。这里核对 2015 年 4 月 27 日至 7 月 10 日的全部 3,663 个长采样。</p>
    <div className="kd-distribution">
      <Counts {...p} stats={t}/>
      <Unloads {...p} stats={t}/>
    </div>
    <p>含卸载位的 {t.dump.slots.length} 个窗口彼此相隔 96 个长采样。去掉跨缺测的两段，其余 {t.dump.spans.length} 段公共时间戳间隔的中位数为 {format(t.dumpHours,3)} 小时，接近方案里的两天。两只工作轮跨卸载窗口的转速变化中位数分别为 {signed(t.medianJump[0],1)} 和 {signed(t.medianJump[1],1)} rpm。轮 2 和轮 4 在这 {p.data.wheel1.length.toLocaleString('en-US')} 条遥测里均为零。</p>
    <Ambiguity data={p.data} stats={t}/>
  </section>
}
