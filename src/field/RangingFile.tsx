import {useFieldNumber} from './state'
import {usePublicData} from '../usePublicData'
import {observations} from '../slrData'
import {binShots,clockTime,rmsMm} from '../slrObservations'
import {Retry,Rig,RigReadings} from './FieldRig'

export default function RangingFile(){
 const [windowId,set]=useFieldNumber('point',1,1,5)
 const index=windowId-1
 const {data,error,retry}=usePublicData(observations)
 if(!data)return <Retry error={error} retry={retry}/>
 const points=data.normal.simosato.points,p=points[index]
 const bin=binShots(p,data.full.shots)
 const match=bin.shots.find(row=>row.seconds===p.seconds)
 const delta=match?Math.round((match.flightSeconds-p.flightSeconds)*1e12):null
 const pos=(n:number)=>(n-bin.start)/p.windowSeconds*100
 const sign=(v:number)=>v>0?'+':''
 return <Rig title="标准点与单发回波" sub="SISL 7838 · 2026.12.01" script="lageos_ranging.py"
  action="将标准点带到测距实验" href={'#/lab?experiment=laser-ranging&station=simosato&point='+(index+1)}>
  <div className="rig-options" role="group" aria-label="下里站标准点">{points.map((v,i)=>
    <button key={v.seconds} aria-pressed={i===index} onClick={()=>set(i+1)}>第 {i+1} 窗</button>)}</div>
  <svg className="rig-shots" viewBox="0 0 600 58" preserveAspectRatio="none" role="img" aria-label={'120 秒窗口内的 '+bin.shots.length+' 条单发回波。高线为标准点同历元记录。'}>
    <path d="M0 52H600 M0 5V52 M600 5V52 M300 5V52" stroke="#8b9ca8" strokeWidth="1" strokeDasharray="3 3"/>
    {bin.shots.map(shot=><path key={shot.seconds} d={'M'+pos(shot.seconds)*6+' 52V'+(shot===match?'5':'30')} stroke={shot===match?'#ff8948':'#91c5d9'} strokeWidth={shot===match?4:2} vectorEffect="non-scaling-stroke"/>)}
  </svg>
  <div className="rig-scale"><span>{clockTime(bin.start)}</span><span>120 s · UTC</span><span>{clockTime(bin.end)}</span></div>
  <RigReadings rows={[[ '回波数',bin.shots.length+' / '+p.returns],['单发减标准点',delta===null?'无匹配':sign(delta)+delta+' ps'],['等效单程差',delta===null?'—':sign(delta)+rmsMm(delta).toFixed(2)+' mm']]}/>
  {match&&<div className="rig-raw">{[match,p].map(row=><div key={row.raw}><span>{row===match?'单发':'标准点'}　原件第 {row.lineNumber} 行</span><code>{row.raw}</code></div>)}</div>}
  <p>橙色标出同一发射时刻。只读第三列的双程飞行时间相减，保留原始秒数。</p>
 </Rig>
}
