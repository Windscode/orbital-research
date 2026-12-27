import {useState} from 'react'
import {lessonPlan,relayFlow} from '../relay/queue'
import {allocateTorque,type Outage} from './physics'
import {observations} from '../slrData'
import {usePublicData} from '../usePublicData'
import {binShots,clockTime,closestIndex,rangeKm,rmsMm} from '../slrObservations'
import {Plate,Slider,Readings,Status,Switch,orange,blue,grid,muted,paper} from './Controls'

const sign=(v:number,d=2)=>(v>0?'+':'')+v.toFixed(d)
export function Laser(){
 const [i,set]=useState(0)
 const {data,retry,error}=usePublicData(observations)
 if(!data)return <Status error={error} retry={retry}/>
 const points=data.normal.simosato.points,point=points[i]
 const {start,end,shots}=binShots(point,data.full.shots)
 const shot=shots[closestIndex(shots,point.seconds)]
 const same=!!shot&&Math.abs(shot.seconds-point.seconds)<1e-7
 const delta=same?Math.round((shot.flightSeconds-point.flightSeconds)*1e12):0
 const x=(t:number)=>32+336*(t-start)/point.windowSeconds
 return <Plate source="ILRS  /  下里站 7838  /  2026.12.01" title={point.returns+' 次回波，合成一个标准点'}
  caption="短竖线是逐发记录的发射时刻，橙点是 11 记录的历元。只对同历元的光时求差，换算为等效单程距离。相邻发射间包含卫星运动。"
  link={['#/lab?experiment=laser-ranging&station=simosato&point='+(i+1),'展开本窗的逐发记录']}>
   <Switch label="选择下里站标准点" choices={points.map((_,k)=>[String(k),'第 '+(k+1)+' 点'])} set={v=>set(+v)} value={String(i)}/>
   <svg viewBox="0 0 400 148" role="img" className="lf-diagram" aria-label={shots.length+' 个发射时刻，代表历元为 '+clockTime(point.seconds,7)+' UTC'}>
    <text x="32" y="23" fill={paper}>{clockTime(point.seconds,7)} UTC</text>
    <text x="368" y="23" textAnchor="end" fill={muted}>{point.windowSeconds} s</text>
    <path d="M32 82H368" stroke={grid} strokeWidth="2"/>
    {[0,1,2,3,4].map(a=><path key={a} d={'M'+(32+84*a)+' 82v12'} stroke={muted}/>)}
    {shots.map(s=><path d={'M'+x(s.seconds)+' 49V82'} key={s.seconds} stroke={blue} strokeWidth="1.8"/>)}
    <path d={'M'+x(point.seconds)+' 36V95'} stroke={orange} strokeWidth="1.5"/>
    <circle cx={x(point.seconds)} cy="82" r="5" fill={orange}/>
    <text x="22" y="119" fill={muted}>{clockTime(start)}</text><text x="378" y="119" textAnchor="end" fill={muted}>{clockTime(end)}</text>
   </svg>
   <Readings rows={[[ '单程斜距',rangeKm(point.flightSeconds).toFixed(3)+' km'],['双程光时差',same?sign(delta,0)+' ps':'无同历元'],['距离差',same?sign(rmsMm(delta))+' mm':'未比较']]}/>
   <details><summary>核对 CRD 原文与散布</summary><code>{point.raw}</code>{same&&<code>{shot.raw}</code>}<p>第 11 类记录给出窗口散布 {point.rmsPs} ps，折合 {rmsMm(point.rmsPs).toFixed(2)} mm。下方的 10 类记录是该历元的单次发射。</p></details>
 </Plate>
}
export function Wheels(){
 const [loss,setLoss]=useState<Outage>('Z'),[request,setRequest]=useState(6),[limit,setLimit]=useState(8)
 const {applied,wanted,feasible,actual,maxZ}=allocateTorque(loss,request,limit)
 const x=(t:number)=>206+t*9.5
 return <Plate source="控制分配  /  三正交轮与一只斜置轮  /  教学构型"
  title={feasible?'可以满足纯 Z 力矩请求':'保持方向时，力矩还差 '+(request-actual).toFixed(2)+' mN·m'}
  caption="虚线是单轮上限，实条是保持纯 Z 方向时的分配，空心段是无法实现的请求。完好时按最小峰值分配。这里只考察瞬时力矩，轮轴方向为教学假设。"
  link={['#/vehicles?model=odyssey&part=wheels','查看奥德赛号轮组示意']}>
   <Switch label="选择失效轮" value={loss} set={v=>setLoss(v as Outage)} choices={[[ 'none','完好'],['X','失去 X'],['Y','失去 Y'],['Z','失去 Z'],['D','失去斜轮']]}/>
   <svg viewBox="0 0 400 201" className="lf-diagram" role="img" aria-label={'按 X、Y、Z、斜轮排列，轮力矩 '+applied.map(v=>sign(v)).join('、')+' mN·m'}>
    {[0,-limit,limit].map(v=><g key={v}><path d={'M'+x(v)+' 27V169'} stroke={v?orange:muted} strokeDasharray={v?'3 3':undefined}/><text x={x(v)} y="18" textAnchor="middle" fill={v?orange:muted}>{v>0?'+':''}{v}</text></g>)}
    {['X','Y','Z','D'].map((l,i)=>{
      const y=48+i*35
      return <g key={l}>
        <text x="15" y={y+4} fill={loss===l?muted:paper}>{l==='D'?'斜':l}</text>
        <path d={'M39 '+y+'H343'} stroke={grid}/>
        <rect x={Math.min(x(wanted[i]),x(0))} y={y-7} width={Math.abs(wanted[i])*9.5} height="14" fill="none" stroke={orange}/>
        <rect x={Math.min(x(applied[i]),x(0))} y={y-7} width={Math.abs(applied[i])*9.5} height="14" fill={blue}/>
        <text x="389" y={y+4} textAnchor="end" fill={loss===l?muted:paper}>{loss===l?'停用':sign(applied[i])}</text>
      </g>
    })}
    <text x="388" y="190" fill={muted} textAnchor="end">轮轴力矩 / mN·m</text>
   </svg>
   <Slider label="Z 轴请求" min={0} max={10} value={request} step={.5} unit="mN·m" set={setRequest}/>
   <Slider label="单轮上限" min={4} max={12} value={limit} unit="mN·m" set={setLimit}/>
   <Readings rows={[[ '单轮需求峰值',Math.max(...wanted.map(Math.abs)).toFixed(2)],['纯 Z 上限',maxZ.toFixed(2)],['实际输出',actual.toFixed(2)+' mN·m']]}/>
 </Plate>
}

export function Storage(){
 const [minute,setMinute]=useState(15),[capacity,setCapacity]=useState(300)
 const plan=lessonPlan(minute,capacity)
 const {points,final,minimum,complete,lastBit}=relayFlow(plan)
 const x=(s:number)=>42+340*s/plan.span,y=(q:number)=>164-95*q/420
 const curve=points.map(p=>x(p.t)+','+y(p.queue)).join(' ')
 const headline=complete?'全部数据在第 '+((lastBit??0)/60).toFixed(2)+' 分钟发完':final.lost>1e-5?'溢出丢弃 '+final.lost.toFixed(0)+' MB':'窗口结束仍有 '+final.queue.toFixed(0)+' MB 积压'
 return <Plate source="中继链路  /  双工与连续流量假设" title={headline}
  caption="月面端以 4 Mbit/s 发 12 分钟，星地链路以 24 Mbit/s 工作 6 分钟。队列已满时丢弃新到数据，不计传播和重传。1 MB = 8 Mbit。"
  link={['#/lab?experiment=relay&start='+minute+'&capacity='+capacity,'继续试验接收窗口']}>
   <svg viewBox="0 0 400 206" className="lf-diagram" role="img" aria-label={headline+'，不溢出至少需要 '+minimum+' MB'}>
    {[...plan.up,...plan.down].map((w,i)=><g key={i}>
     <text x="6" y={22+i*25} fill={paper}>{i?'发':'收'}</text>
     <path d={'M42 '+(18+i*25)+'H382'} stroke={grid} strokeWidth="5"/>
     <path d={'M'+x(w.start)+' '+(18+i*25)+'H'+x(w.end)} stroke={i?blue:orange} strokeWidth="6"/>
    </g>)}
    {[0,180,360].map(q=><g key={q}><path d={'M42 '+y(q)+'H382'} stroke={grid}/><text x="35" y={y(q)+5} textAnchor="end" fill={muted}>{q}</text></g>)}
    <polygon points={'42,164 '+curve+' 382,164'} fill="#294156"/>
    <path d={'M42 '+y(capacity)+'H382'} stroke={orange} strokeDasharray="5 3"/>
    <polyline points={curve} fill="none" stroke={blue} strokeWidth="2.3"/>
    {[0,5,10,15,20,25].map(v=><text key={v} x={x(v*60)} y="187" fill={muted} textAnchor="middle">{v}</text>)}
    <text x="382" y="64" fill={paper} textAnchor="end">缓存 (MB) · 时间 (min)</text>
   </svg>
   <Slider label="下行开始" value={minute} min={6} max={20} step={.5} unit="min" set={setMinute}/>
   <Slider label="中继缓存" value={capacity} min={60} max={420} step={15} unit="MB" set={setCapacity}/>
   <Readings rows={[[ '避免溢出至少需',minimum.toFixed(0)+' MB'],['已经发出',final.sent.toFixed(0)+' MB'],['丢弃',final.lost.toFixed(0)+' MB']]}/>
 </Plate>
}
