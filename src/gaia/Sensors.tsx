import {useEffect, useState} from 'react'
import {ChevronLeft, ChevronRight, Pause, Play} from 'lucide-react'
import {AC_SIZE, AL_SIZE, detectors, RAD, type Instrument} from './instrument'
import {calendar, interval, viewName, type Current, type Position} from './transits'

export type Inspect = {
  current:Current
  change:(patch:Partial<Position>)=>void
}

const channels:Record<Instrument,[string,string,string]>={
  SM:['#a1abe5','寻星','两排寻星器各有一道遮挡。SM1 只接收前视光，SM2 只接收后视光。两路在 AF1 做检测确认。'],
  AF:['#75c4ba','测角','AF1 到 AF9 测量恒星通过的时刻。第四行只有 AF1 到 AF8，最后一个位置留给波前传感器。'],
  BP:['#67aff0','蓝光','蓝光棱镜把星光沿扫描方向展开，形成低分辨率光谱。这里的点位表不含光度 CCD 的曝光时刻。'],
  RP:['#f29174','红光','红光通道和蓝光通道共同提供颜色信息，帮助校正光学系统中随颜色改变的位置偏差。'],
  RVS:['#dbb272','测速','只有第四到第七行布置了径向速度光谱仪。三个窄列略有倾斜，不能按 AF 的行中心原样延长。'],
  WFS:['#dce3e4','波前','两块波前传感器位于焦面的左侧和中央偏右，用于诊断光学对准与聚焦。WFS2 占用第四行 AF9 的位置。'],
  BAM:['#c796c4','基本角','两片 CCD 分属基本角监测的主、备通道。利用干涉条纹监测两架望远镜视线夹角的微小变化。']
}
const kinds=Object.keys(channels) as Instrument[]

export function SensorMap({current}:Pick<Inspect,'current'>) {
  const {info,events,focus}=current
  const [kind,choose]=useState<Instrument>()
  const active=kind||focus.chip.kind
  const y=(4-info.row)*60.43
  return <>
    <svg className="go-map" viewBox="-531 -272 1076 523" role="img"
      aria-label={viewName(info.view)+'第'+info.row+'行，'+events.length+' 个器件位置，当前 '+focus.name+'。基于毫米图绘制 106 片 CCD。'}>
      <g fontSize="19" fill="#c0cfda" textAnchor="middle">
        <text x="-420" y="-233">SM</text>
        <text x="-85" y="-233">AF1　 —　 AF9</text>
        <text x="191" y="-233">BP</text><text x="299" y="-233">RP</text>
        <text x="423" y="-222">RVS</text>
        <text x="-502" y="-233">行</text>
        {Array.from({length:7},(_,r)=><text key={r} fontWeight="600" x="-502" y={7+(r-3)*60.43}
          fill={r===7-info.row?'#ffb26d':'#c0cfda'}>{7-r}</text>)}
      </g>
      <path d={`M -481 ${y-31} H 153 V ${y+31} H -481Z`} fill="#f09e5121"/>
      {detectors.map(c=>{
        const selected=c.name===focus.name
        const inRow=c.row===info.row&&(c.kind==='AF'||c.kind==='SM'&&c.strip===info.view+1)
        const emph=selected||kind===c.kind||!kind&&inRow
        return <g key={c.name} transform={`translate(${c.al} ${-c.ac}) rotate(${-c.turn/RAD})`}>
          <rect width={AL_SIZE} height={AC_SIZE} x={-AL_SIZE/2} y={-AC_SIZE/2}
            fill={selected?'#ffb475':channels[c.kind][0]} opacity={emph?1:kind?.31:.63}
            stroke={selected?'#ffddb0':'#0f222d'} strokeWidth={selected?3:1.65}/>
          {c.kind==='WFS'&&<path d="M-12 -11L12 11M-12 11L12 -11" stroke="#152536" strokeWidth="3.5"/>}
          <title>{c.name} · {channels[c.kind][1]}</title>
        </g>
      })}
      <g fill="none" stroke="#ffb16e" strokeWidth="2.5">
        <path d={`M-478 ${y} H-462 m-10 -8 10 8 -10 8`}/>
        {info.row===4&&<rect x="112" y="-32" width="49" height="64" rx="2" strokeDasharray="6 4"/>}
      </g>
      {events.map((e,i)=>{
        const prev=events[i-1], on=focus.slot===i
        if(!e.valid)return <path key={e.name} transform={`translate(${e.chip.al} ${y})`}
          d="M-9 -9 9 9M9 -9 -9 9" stroke="#13242e" strokeWidth="4"/>
        return <g key={e.name}>
          {prev?.valid&&<line x1={prev.al} y1={-prev.ac} x2={e.al} y2={-e.ac}
            stroke="#0c2330" strokeWidth={2.9} strokeDasharray={i>focus.slot?'5 4':undefined}/>}
          {on&&<circle cx={e.al} cy={-e.ac} r="14" fill="none" stroke="#131f2c" strokeWidth="4"/>}
          <circle cx={e.al} cy={-e.ac} r={on?8:5} stroke="#0d2535" strokeWidth="2.8"
            fill={i<=focus.slot?'#fff4cb':'#78aea7'}/>
        </g>
      })}
      <g transform="translate(-229 232)" fill="#adc2ce">
        <path d="M-219 0h195m-10 -7 10 7 -10 7" stroke="currentColor" strokeWidth="2" fill="none"/>
        <text x="-8" y="6" fontSize="17">像移方向　+Y</text>
      </g>
      <path d="M 363 215v8h100v-8" stroke="#c5d7df" strokeWidth="2" fill="none"/>
      <text x="413" y="245" fontSize="17" textAnchor="middle" fill="#c5d7df">100 mm</text>
    </svg>
    <div className="go-keys" role="group" aria-label="查看不同器件的用途">
      {kinds.map(k=><button key={k} aria-pressed={kind===k} onClick={()=>choose(k===kind?undefined:k)}
        title={channels[k][1]}><i style={{background:channels[k][0]}}/>{k} <small>{detectors.filter(c=>c.kind===k).length}</small></button>)}
    </div>
    <p className="go-purpose"><strong>{active} · {channels[active][1]}　</strong>{channels[active][2]}</p>
  </>
}

export function Sequence({current,change}:Inspect) {
  const {events,focus,info,t}=current
  const [running,setRunning]=useState(false)
  const last=events.length-1
  function step(i:number){setRunning(false);change({slot:i})}
  useEffect(()=>{
    if(!running)return
    if(focus.slot>=last){setRunning(false);return}
    const next=events[focus.slot+1]
    const id=window.setTimeout(()=>change({slot:next.slot}),250*(next.seconds-focus.seconds))
    return ()=>window.clearTimeout(id)
  },[running,focus.slot,t]) // Timing follows the DR4 intervals at 4×.
  return <div className="go-sequence">
    <header>
      <b>逐片过境</b>
      <span>{viewName(info.view)} · 第 {info.row} 行</span>
      <button onClick={()=>{
        if(!running&&focus.slot===last)change({slot:0})
        setRunning(!running)
      }}>{running?<><Pause/> 暂停</>:<><Play/> 4× 重放</>}</button>
    </header>
    <div className="go-stepper" role="group" aria-label="选择本次过境的 CCD">
      {events.map(e=><button key={e.slot} onClick={()=>step(e.slot)} aria-pressed={e.slot===focus.slot}
        aria-label={e.name+'，'+(e.valid?'曝光中心 '+e.seconds.toFixed(3)+' 秒':'星像拟合未成功')}
        title={e.name} className={!e.valid?'go-bad':''}>{e.slot?'A'+e.slot:'S'+info.view}</button>)}
      {last===8&&<span title="此处是 WFS2，第四行没有 AF9">W2</span>}
    </div>
    <div className="go-scrub">
      <button aria-label="上一片" disabled={focus.slot===0} onClick={()=>step(focus.slot-1)}><ChevronLeft/></button>
      <input aria-label="过境器件" type="range" min={0} max={last} step={1} value={focus.slot}
        aria-valuetext={focus.name+'，'+(focus.valid?focus.seconds.toFixed(3)+' 秒':'无有效星像')}
        onChange={e=>step(Number(e.target.value))}/>
      <button aria-label="下一片" disabled={focus.slot===last} onClick={()=>step(focus.slot+1)}><ChevronRight/></button>
    </div>
    <p>S 为寻星器，A 为测角器件。{info.row===4?'W2 占去 AF9 的位置，本行在 AF8 结束。':'滑块每格代表一片 CCD，间隔由实测时刻决定。'}</p>
  </div>
}

export function Clock({current,change,medianTime}:Inspect & {medianTime:number}) {
  const {focus:e,t,events}=current
  const previous=events[e.slot-1]
  const compare=previous?interval(previous,e):undefined
  return <section className="go-clock">
    <header className="go-strip">
      <div><small>电荷转移 / TDI</small><h2>{e.name} 的曝光窗口</h2></div>
      <span>{e.valid?(e.used?'测角解已用':'未用于沿扫描测角解'):'无有效星像'}</span>
    </header>
    <div className="go-clock-grid">
      <div>
        <div className="go-metrics" aria-live="polite">
          <div><span>距 SM 时标</span><b>{e.valid?'+'+e.seconds.toFixed(4):'—'} <small>s</small></b></div>
          <div><span>窗口中心 μ</span><b>{e.valid?e.mu:'—'} <small>px</small></b></div>
          <div><span>电荷门</span><b>{e.valid?e.gate===0?'全长':'G'+e.gate:'—'}</b></div>
        </div>
        <div className="go-line-label"><span>转移起点</span>
          <span>{e.valid?e.lines.toLocaleString('en-US')+' / 4,500 行':'未显示失败拟合'} → 读出</span>
        </div>
        <div className="go-tdi">{e.valid&&<i style={{width:e.lines/45+'%'}}/>}</div>
        {e.valid?<p>按每行 982.8 μs，门控时长约为 <b>{(e.exposure*1000).toFixed(3)} ms</b>。满长有 4,500 个时钟周期，其中 4,494 行感光。时标位于曝光中心。</p>
          :<p>处理状态 {e.status}，本次拟合没有得到可用位置。保留原始槽号，跳过星像标点和曝光校核。</p>}
      </div>
      <div className="go-clock-right">
        {compare?<><h3>{previous.name.split('_')[0]} → {e.name.split('_')[0]} 实测相隔 {compare.seconds.toFixed(4)} s</h3>
          <p>两片的门控长度{e.lines===previous.lines?'相同，曝光中心的相对偏移为零。':
            <>从 {previous.lines} 行变为 {e.lines} 行，第二个曝光中心相对等长门控{compare.shift<0?'提前':'推迟'} <b>{(Math.abs(compare.shift)*1000).toFixed(2)} ms</b>。</>}</p>
          <p>扣除门控差后约 <b>{compare.centre.toFixed(4)} s</b>，同门相邻 AF 样本的中位数为 {medianTime.toFixed(4)} s。剩余差异还受列间距和扫描状态影响。</p></>
          :<><h3>为什么亮星只转移很少几行？</h3>
          <p>越亮的恒星越容易使电荷饱和。开启不同的门可以缩短累积时间，测量时刻也会跟着改变。SM 使用固定的 12 号门，AF 可以逐片变化。</p>
          <button className="go-jump" onClick={()=>change({slot:3})}>检查 AF2 到 AF3 <ChevronRight/></button></>}
      </div>
    </div>
    <div className="go-raw">
      <span>{e.valid?calendar(e.tcb,true)+' TCB':'未采用该槽时刻'}</span>
      <span>ccd_proc_flags　{e.flags}</span>
      <span>AC 平均速率　{t[7].toFixed(3)} px/s</span>
    </div>
  </section>
}
