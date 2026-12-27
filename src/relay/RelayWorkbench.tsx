import {useMemo,useState,useSyncExternalStore} from 'react'
import {ArrowUpRight,Radio,Telescope} from 'lucide-react'
import {flowDefaults,planFrom,relayCsv,relayFlow,sampleFlow,type PlanSettings} from './queue'
import {BenchActions,Indicators,Param,parseParam} from './BenchControls'
import ReceptionBench from './ReceptionBench'
import './bench.css'

const subscribe=(update:()=>void)=>{
 window.addEventListener('hashchange',update)
 return ()=>window.removeEventListener('hashchange',update)
}
const hash=()=>location.hash
const mb=(value:number)=>Number(value.toFixed(2))+' MB'
const at=(seconds:number)=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')
const mins=(t:number)=>(t/60).toFixed(2)+' min'
function startSettings(p:URLSearchParams):PlanSettings{
 return {start:parseParam(p,'start',15,0,20,.5),capacity:parseParam(p,'capacity',300,0,720,5),
  up:parseParam(p,'up',4,1,8),down:parseParam(p,'down',24,2,40),minutes:parseParam(p,'minutes',6,2,12),pause:p.get('pause')==='1'}
}
function FlowBench({params}:{params:URLSearchParams}){
 const [s,set]=useState(()=>startSettings(params))
 const plan=useMemo(()=>planFrom(s),[s])
 const {points,final,minimum,overflow,lastBit,complete}=useMemo(()=>relayFlow(plan),[plan])
 const [cursor,seek]=useState(()=>parseParam(params,'at',720,0,plan.span))
 const time=Math.min(plan.span,cursor),current=sampleFlow(points,time)
 const update=(delta:Partial<PlanSettings>)=>set(prev=>({...prev,...delta}))
 const x=(t:number)=>100*t/plan.span
 const max=Math.max(final.arrived,s.capacity)
 const step=Math.ceil(max/200)*50,ceiling=step*4
 const y=(q:number)=>100-100*q/ceiling
 const curve=(k:'arrived'|'sent'|'queue'|'lost')=>points.map(p=>x(p.t)+','+y(p[k])).join(' ')
 const href='#/lab?experiment=relay&'+new URLSearchParams({start:String(s.start),capacity:String(s.capacity),up:String(s.up),down:String(s.down),minutes:String(s.minutes),pause:String(+s.pause),at:String(Math.round(time))}).toString()
 const turn=(t:number)=>seek(Math.min(plan.span,Math.max(0,t)))
 return <section className="rs-bench">
   <div className="rs-heading"><div><span>月面 → 中继星 → 地球 · 假设窗口</span><h2>{mb(final.arrived)} 月面数据，能全部发回吗？</h2></div>
     <BenchActions href={href} makeCsv={()=>relayCsv(plan)} name="orbital-relay-buffer" reset={()=>{set(flowDefaults);seek(720)}}/>
   </div>
   <div className="rs-console">
    <div className="rs-viewport rs-flow">
      <div className="rs-flow-head"><b>{at(time)} <small>分 : 秒</small></b><span>实线为累计量，填色为当前缓存</span></div>
      <div className="rs-flow-chart">
        {[plan.up,plan.down].map((windows,i)=><div className="rs-window" key={i}>
         <span>{i?'下行':'上行'}</span>
         {windows.map(w=><button key={w.start} title={at(w.start)+'–'+at(w.end)} aria-label={'跳到'+(i?'下行':'上行')+'窗口 '+at(w.start)}
           onClick={()=>turn(w.start)} style={{left:x(w.start)+'%',width:x(w.end-w.start)+'%'}}/>)}
        </div>)}
        <div className="rs-plot">
          <svg role="img" aria-label={'缓存、到达量、发出量和丢失量随时间变化。避免溢出至少需 '+mb(minimum)} viewBox="0 0 100 100" preserveAspectRatio="none">
           {[0,25,50,75,100].map(v=><path d={'M0 '+v+'H100'} key={v} stroke="#395066" strokeWidth="1" vectorEffect="non-scaling-stroke"/>)}
           <polygon points={'0,100 '+curve('queue')+' 100,100'} fill="#426e87" opacity=".63"/>
           <polyline points={curve('queue')} stroke="#80aabb" fill="none" strokeWidth="1.5" vectorEffect="non-scaling-stroke"/>
           <path d={'M0 '+y(s.capacity)+'H100'} stroke="#f1f7fc" strokeDasharray="4 5" vectorEffect="non-scaling-stroke"/>
           <polyline points={curve('arrived')} stroke="#ffb580" fill="none" strokeWidth="2.25" vectorEffect="non-scaling-stroke"/>
           <polyline points={curve('sent')} stroke="#7edacc" fill="none" strokeWidth="2.25" vectorEffect="non-scaling-stroke"/>
           <polyline points={curve('lost')} stroke="#ff9695" fill="none" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
          </svg>
          {[0,1,2,3,4].map(i=><span key={i} className="rs-val" style={{top:(100-i*25)+'%'}}>{i*step}</span>)}
          {[0,1,2,3,4].map(i=><span key={i} className="rs-t" style={{left:i*25+'%'}}>{at(plan.span*i/4)}</span>)}
          <div className="rs-probe" style={{left:x(time)+'%'}}/>
          <input type="range" min={0} max={plan.span} step={1} value={time} aria-label="选择中继缓存时刻" aria-valuetext={at(time)} onChange={e=>seek(e.currentTarget.valueAsNumber)}/>
        </div>
      </div>
      <Indicators rows={[[ '已到达',mb(current.arrived)],['已发出',mb(current.sent)],['在缓存',mb(current.queue)],['已丢弃',mb(current.lost)]]}/>
      <div className="rs-jumps"><span>虚线为容量上限</span><button onClick={()=>turn(720)}>停止采集</button><button onClick={()=>turn(s.start*60)}>下行开始</button><button onClick={()=>turn(plan.span)}>期末</button></div>
    </div>
    <aside className="rs-control">
     <h3>分配通信窗口</h3>
     <p>月面端连续发送 12 分钟。移动下行窗口，查看新到的数据有多少必须先存下来。</p>
     <Param label="月面到中继" value={s.up} set={up=>update({up})} min={1} max={8} unit="Mbit/s"/>
     <Param label="中继到地球" value={s.down} set={down=>update({down})} min={2} max={40} unit="Mbit/s"/>
     <Param label="下行开始" value={s.start} set={start=>update({start})} min={0} max={20} step={.5} unit="min"/>
     <Param label="下行持续" value={s.minutes} set={minutes=>update({minutes})} min={2} max={12} unit="min"/>
     <Param label="可用缓存" value={s.capacity} set={capacity=>update({capacity})} min={0} max={720} step={5} unit="MB"/>
     <label className="rs-check"><input type="checkbox" checked={s.pause} onChange={e=>update({pause:e.target.checked})}/>下行窗口正中断开 1 分钟</label>
    </aside>
   </div>
   <div className="rs-results">
    <div className="rs-records">
     <h3>{complete?'最后一比特于 '+at(lastBit!)+' 发出':'发出了 '+mb(final.sent)+'，还差 '+mb(final.lost+final.queue)}</h3>
     <p>按这份计划，若要不丢弃数据，最少需要 <b>{mb(minimum)}</b> 缓存。{overflow===null?'此次没有溢出。':'从第 '+mins(overflow)+' 开始溢出，共丢弃 '+mb(final.lost)+'。'}{final.queue>1e-8?'窗口结束时另有 '+mb(final.queue)+' 等待发送。可以延长下行或增加净速率。':'期末队列已空。'}{final.lost>1e-8?'提高溢出发生之后的下行速率，无法补回已经丢弃的数据。':''}</p>
     <div className="rs-presets">
       <button onClick={()=>update({capacity:Math.ceil(minimum/5)*5})}>调到不溢出的最小档</button>
       <button onClick={()=>{update({start:8});turn(480)}}>把下行提前至 8 分钟</button>
     </div>
    </div>
    <div className="rs-pair">
     <h3>核对流量守恒</h3>
     <p>{at(time)}，累计到达 {mb(current.arrived)}。其中已向地球发出 {mb(current.sent)}，星上仍存 {mb(current.queue)}，另外丢弃了 {mb(current.lost)}。</p>
     <p>1 MB = 8 Mbit。导出文件按秒取值，并加入缓存触顶、清空和窗口切换的精确分段时刻。速率为该时刻起生效的净速率。</p>
    </div>
   </div>
   <details className="rs-method"><summary>连续流量模型与适用边界</summary>
    <p>每段速率不变的时间内，先计算可用数据与下行容量二者的较小值作为发出量，再将超出缓存上限的部分记为丢弃。假设两个方向可同时工作，已排队数据和同一时刻到来的数据都可使用下行能力。早已空闲的下行容量不能留到未来。</p>
    <p>图中的两段链路只用假设的窗口和净速率，未实现特定任务协议、路由调度、报文分片、能耗、重传与传播延迟。这里的“发出”指离开发送端。若关心一条记录是否完整到达，请切换到地面接收实验。</p>
   </details>
   <nav className="rs-links"><a href="#/knowledge?read=lesson%2Frelay-storage">中继与缓存笔记 <ArrowUpRight size={15}/></a><a href="#/vehicles?model=queqiao-2&part=lunar-dish">看鹊桥二号的两副天线 <ArrowUpRight size={15}/></a>
    <a href="https://www.nasa.gov/communicating-with-missions/delay-disruption-tolerant-networking/" target="_blank" rel="noreferrer">NASA · 存储转发与 DTN <ArrowUpRight size={15}/></a>
   </nav>
  </section>
}

export default function RelayWorkbench(){
 const address=useSyncExternalStore(subscribe,hash)
 const params=useMemo(()=>new URLSearchParams(address.split('?')[1]),[address])
 const pass=params.get('case')==='pass'
 return <div className="rs-workbench">
  <nav className="rs-cases" aria-label="通信实验"><a href="#/lab?experiment=relay" aria-current={!pass?'page':undefined}><Radio size={16}/>中继缓存</a><a href="#/lab?experiment=relay&case=pass" aria-current={pass?'page':undefined}><Telescope size={16}/>地面接收</a></nav>
  {pass?<ReceptionBench params={params} key={address}/>:<FlowBench key={address} params={params}/>}
 </div>
}
