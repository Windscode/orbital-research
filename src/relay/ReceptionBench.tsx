import {useEffect,useMemo,useRef,useState} from 'react'
import {ArrowUpRight,Pause,Play,SkipBack,SkipForward} from 'lucide-react'
import {baseline,groundPass,groundCsv,hz,lastTick,reception,recordSize,recordState,type Run,type Site} from './ground'
import TerrainScene from './TerrainScene'
import {BenchActions,Indicators,Param,parseParam} from './BenchControls'
import './bench.css'

const defaultB={...baseline,mast:36}
const stamp=(n:number|null)=>n===null?'—':n.toFixed(1)+' s'
const volume=(n:number)=>n.toLocaleString('en-US')+' B'
const q=(n:number)=>n.toFixed(1)+'°'
const label=(s:Site)=>s.mast+' m · '+s.mask+'° · '+s.rate+' kbit/s'+(s.interrupt?' · 断电 3 s':'')
const progress=(n:number)=>100*n/recordSize+'%'
function siteSettings(p:URLSearchParams):Site{
  return {mast:parseParam(p,'mast',defaultB.mast,2,60,2),rate:parseParam(p,'rate',defaultB.rate,64,256,8),mask:parseParam(p,'mask',defaultB.mask,1,15),interrupt:p.get('off')==='1'}
}
function ranges(run:Run,where:(p:Run['final'])=>boolean){
  const spans:{start:number;end:number}[]=[]
  for(const [k,p] of run.frames.entries()){
    if(k===lastTick||!where(p))continue
    if(spans.at(-1)?.end===k)spans.at(-1)!.end++
    else spans.push({start:k,end:k+1})
  }
  return spans
}
function Bands({run,tick,seek}:{run:Run;tick:number;seek:(k:number)=>void}){
 const strips=useMemo(()=>[
  {name:'通视',duration:run.visible,spans:ranges(run,p=>p.visible)},
  {name:'建链',duration:run.link,spans:ranges(run,p=>p.linked)},
  {name:'实传',duration:run.transmitting,spans:ranges(run,p=>p.transfer>0)},
 ],[run])
 return <div className="rs-tracks" aria-label="几何可见、链路建立和实际传输时段">{strips.map(s=>
   <div key={s.name}><span>{s.name}</span><div className="rs-lane">
    <i style={{left:tick/lastTick*100+'%'}}/>
    {s.spans.map(span=><button key={span.start} onClick={()=>seek(span.start)}
      title={stamp(span.start/hz)+' – '+stamp(span.end/hz)}
      aria-label={s.name+'时段 '+(span.start/hz)+' 至 '+(span.end/hz)+' 秒，跳转至起点'}
      style={{left:100*span.start/lastTick+'%',width:100*(span.end-span.start)/lastTick+'%'}}/>)}
   </div><b>{stamp(s.duration)}</b></div>
 )}</div>
}
function PairSummary({run,base,seek}:{run:Run;base:Run;seek:(k:number)=>void}){
 const leftover=(r:Run)=>r.final.partial?volume(r.final.partial):'无'
 const rows=[
  ['几何通视',stamp(base.visible),stamp(run.visible)],
  ['建链时间合计',stamp(base.link),stamp(run.link)],
  ['实际传输',stamp(base.transmitting),stamp(run.transmitting)],
  ['完整记录',String(base.final.complete)+' / 8',String(run.final.complete)+' / 8'],
  ['未收齐的尾段',leftover(base),leftover(run)],
  ['窗口结束仍在队列',volume(base.final.queued),volume(run.final.queued)],
  ['队满拒收',base.final.dropped+' 条',run.final.dropped+' 条']
 ]
 return <div className="rs-pair">
  <header><h3>窗口结束时的两次结果</h3><button onClick={()=>seek(lastTick)}>跳到 36.0 s <SkipForward size={13}/></button></header>
  <table><thead><tr><th>整段统计</th><th>A · 固定</th><th>B · 当前</th></tr></thead>
   <tbody>{rows.map(([n,a,b])=><tr key={n}><th>{n}</th><td>{a}</td><td className={a!==b?'different':''}>{b}</td></tr>)}</tbody>
  </table>
  <p><b>A</b> {label(base.site)}<br/><b>B</b> {label(run.site)}</p>
 </div>
}

export default function ReceptionBench({params,project=false}:{params:URLSearchParams;project?:boolean}){
 const [site,setSite]=useState(()=>siteSettings(params))
 const [tick,setTick]=useState(()=>parseParam(params,'step',184,0,lastTick))
 const [selected,pick]=useState(()=>parseParam(params,'record',8,1,8)-1)
 const [playing,setPlaying]=useState(false),[speed,setSpeed]=useState(1)
 const [showA,setA]=useState(()=>params.get('show')==='a')
 const panel=useRef<HTMLDivElement>(null)
 const a=useMemo(()=>groundPass(baseline),[])
 const b=useMemo(()=>groundPass(site),[site])
 const active=showA?a:b,frame=active.frames[tick]
 const records=frame.reports
 const pair=[a,b] as const
 function seek(k:number){setPlaying(false);setTick(Math.max(0,Math.min(lastTick,k)))}
 function patch(change:Partial<Site>){setPlaying(false);setSite(s=>({...s,...change}));setA(false)}
 function reset(){seek(184);setSpeed(1);pick(7);setA(false);setSite(defaultB)}
 const tags=project?'#/project?section=reception':'#/lab?experiment=relay&case=pass'
 const target=tags+'&mast='+site.mast+'&rate='+site.rate+'&mask='+site.mask+'&off='+Number(site.interrupt)+'&step='+tick+'&record='+(selected+1)+(showA?'&show=a':'')
 function locate(k:number){
    seek(k)
    const area=panel.current
    if(area&&area.getBoundingClientRect().top<76){
      area.scrollIntoView({behavior:'instant',block:'start'})
      area.querySelector<HTMLInputElement>('.rs-clock input')?.focus({preventScroll:true})
    }
 }
 useEffect(()=>{
  if(!playing)return
  const timer=window.setInterval(()=>setTick(v=>Math.min(v+1,lastTick)),100/speed)
  const stop=()=>{if(document.hidden)setPlaying(false)}
  const observer=new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)setPlaying(false)})
  if(panel.current)observer.observe(panel.current)
  document.addEventListener('visibilitychange',stop)
  return ()=>{window.clearInterval(timer);observer.disconnect();document.removeEventListener('visibilitychange',stop)}
 },[playing,speed])
 useEffect(()=>{if(tick===lastTick)setPlaying(false)},[tick])
 return <section className="rs-bench">
  <div className="rs-heading"><div><span>地面接收 · 合成试验</span><h2>最后一条记录，能收齐吗？</h2></div>
   <BenchActions href={target} reset={reset} makeCsv={()=>groundCsv(a,b)} name="orbital-station-comparison"/>
  </div>
  <div className="rs-console" ref={panel}>
    <div className="rs-viewport">
      <div className="rs-scene-box">
       <TerrainScene site={active.site} p={frame}/>
       <div className="rs-scene-label"><b>{showA?'A':'B'}</b> {reception(frame)}</div>
      </div>
      <Indicators rows={[[ '目标仰角',q(frame.elevation)],['最小净空',frame.clearance.toFixed(1)+' m'],['尚未传输',volume(frame.queued)],['已收齐',frame.complete+' / 8']]}/>
      <div className="rs-clock">
       <button aria-label={playing?'暂停接收回放':'播放接收回放'} onClick={()=>{if(tick===lastTick)setTick(0);setPlaying(v=>!v)}}>{playing?<Pause size={16} fill="currentColor"/>:<Play size={16} fill="currentColor"/>}</button>
       <button aria-label="上一帧" onClick={()=>seek(tick-1)} disabled={!tick}><SkipBack size={14}/></button>
       <output>{stamp(frame.t)}</output>
       <button aria-label="下一帧" onClick={()=>seek(tick+1)} disabled={tick===lastTick}><SkipForward size={14}/></button>
       <input type="range" min={0} max={lastTick} step={1} value={tick} aria-label="接收回放时间" aria-valuetext={stamp(frame.t)} onChange={e=>seek(e.currentTarget.valueAsNumber)}/>
       <select aria-label="接收回放倍速" value={speed} onChange={e=>setSpeed(+e.target.value)}>{[.5,1,2,4].map(v=><option key={v} value={v}>{v}×</option>)}</select>
      </div>
      <Bands run={active} tick={tick} seek={seek}/>
    </div>
    <aside className="rs-control">
     <h3>同一航迹，两个测站方案</h3>
     <div className="rs-choice" role="group" aria-label="观察方案">
       <button aria-pressed={showA} onClick={()=>setA(true)}>A · 基准</button>
       <button aria-pressed={!showA} onClick={()=>setA(false)}>B · 修改后</button>
     </div>
     <p>固定 A 的天线高 8 m、仰角门限 6°、净速率 128 kbit/s。改变下列参数，回放会切换到 B 的同一时刻。</p>
     <Param label="B 天线离地高度" min={2} max={60} step={2} value={site.mast} set={mast=>patch({mast})} unit="m"/>
     <Param label="B 仰角门限" min={1} max={15} value={site.mask} set={mask=>patch({mask})} unit="°"/>
     <Param label="B 净速率" min={64} max={256} step={8} value={site.rate} set={rate=>patch({rate})} unit="kbit/s"/>
     <label className="rs-check"><input type="checkbox" checked={site.interrupt} onChange={e=>patch({interrupt:e.target.checked})}/>B 发射机在 16 至 19 秒断电</label>
     <div className="rs-presets">
       <button onClick={()=>{patch({...baseline,rate:136});locate(tick)}}>只提速</button>
       <button onClick={()=>{patch(defaultB);locate(tick)}}>只抬高天线</button>
       <button onClick={()=>{patch({...baseline,interrupt:true});locate(tick)}}>只中断供电</button>
     </div>
    </aside>
  </div>
  <div className="rs-results">
    <div className="rs-records">
      <header><h3>跟踪一条记录</h3><small>{showA?'A':'B'} · {stamp(frame.t)}</small></header>
      <div className="rs-record-buttons" role="group" aria-label="按计划采样时刻选择记录">
        {records.map((r,i)=><button key={r.sample} aria-label={'第 '+(i+1)+' 条，'+r.sample+' 秒采样，'+recordState(r,frame.t)} aria-pressed={selected===i}
         onClick={()=>pick(i)}><b>{String(i+1).padStart(2,'0')}</b><span>{r.sample} s</span><i><em style={{width:progress(r.sent)}}/></i></button>)}
      </div>
      <p>第 {selected+1} 条 · 当前{recordState(records[selected],frame.t)}，已收到 {volume(records[selected].sent)} / 48,000 B。下方列出整次试验中该记录的时间，点选任一时间可跳到相应帧。</p>
      <table className="rs-epochs"><thead><tr><th>方案</th><th>采样</th><th>入队</th><th>起传</th><th>收齐</th></tr></thead>
       <tbody>{pair.map((run,k)=>{
         const r=run.reports[selected]
         return <tr key={k}><th>{k?'B':'A'}</th>{[r.sample,r.admitted?r.ready:null,r.begin,r.complete].map((time,j)=>
           <td key={j}>{time===null?(r.dropped&&j===1?'已拒绝':'—'):<button onClick={()=>{setA(!k);locate(Math.round(time*hz))}}>{stamp(time)}</button>}</td>)}</tr>
       })}</tbody>
      </table>
      <details><summary>当前帧的数据守恒</summary><p>{frame.captured} 条采样 × 48,000 B = {volume(frame.pending*recordSize)} 正在写入 + {volume(frame.queued)} 在队列 + {volume(frame.sent)} 到达接收端 + {volume(frame.dropped*recordSize)} 被拒绝。接收端已经有 {frame.complete} 条完整记录，还有 {volume(frame.partial)} 属于未收齐的记录。</p></details>
    </div>
    <PairSummary run={b} base={a} seek={locate}/>
  </div>
  <details className="rs-method"><summary>本算例怎样计算，有哪些限制？</summary>
   <p>采用网站自建的二维剖面，距离和高度以米为单位，图中纵向放大仅为显示。0 至 36 秒内目标水平距离为 5900 − 85t，高度为 260 + 2.4t(36 − t)。以天线相位中心到目标的直线减去合成地形高度，在每段折线两端取最小垂直净空。净空严格为正且仰角达到门限时，记作通视。</p>
   <p>以 0.1 s 为一步，在左端检查条件。连续通视且上电满 0.8 秒才开始传输。每 4 秒采一次，每条 48,000 字节，0.6 秒后尝试整条入队。队列按先入先出服务，容量 192,000 字节，空间不足时拒绝新记录。发射机断电后保留队列与接收端片段，恢复时重新建链。以最后一个字节所在步的右端作为收齐时间。最后一帧只表示期末状态。</p>
   <p>这里用短时、平面、理想净速率的假设隔离出几何和时序效应。未处理频率、绕射、噪声、误码、纠错和光行时，不能据此评估真实站点或预测具体任务。数据完全在页面生成，未接入 UE 运行时、原始记录或实际设备。</p>
  </details>
  <nav className="rs-links">{project?<a href="#/lab?experiment=relay">继续研究中继缓存 <ArrowUpRight size={15}/></a>:<a href="#/project?section=architecture-study">回到 AerospaceSimUE 的架构笔记 <ArrowUpRight size={15}/></a>}<a href="#/knowledge?read=lesson%2Fcommunications-link">读链路预算 <ArrowUpRight size={15}/></a></nav>
 </section>
}
