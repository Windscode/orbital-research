import {useMemo} from 'react'
import {useFieldNumber} from './state'
import {flowDefaults,planFrom,relayFlow} from '../relay/queue'
import {baseline,groundPass} from '../relay/ground'
import {solveThermal,thermalDefaults} from '../thermalCycle'
import {Rig,RangeInput,RigReadings} from './FieldRig'

function BufferCheck(){
 const [capacity,set]=useFieldNumber('capacity',300,0,600,5)
 const {final,minimum,lastBit}=relayFlow(planFrom({...flowDefaults,capacity}))
 return <Rig title="中继占用量" sub="本站连续模型 · 非 ION 日志"
   href={'#/lab?experiment=relay&capacity='+capacity+'&at=720'} action="带入中继实验">
   <RangeInput label="缓存上限" value={capacity} set={set} max={600} step={5} readout={capacity+' MB'}/>
   <div className="rig-gauge" aria-hidden><i style={{width:100*final.sent/final.arrived+'%'}}/></div>
   <RigReadings rows={[[ '已发出',final.sent+' MB'],['溢出丢弃',final.lost+' MB'],['最后发出时刻',lastBit?Number(lastBit.toFixed(2))+' s':'未发出']]}/>
   <p>需要 {minimum} MB 才能保留全部到达量。蓝色为最终发出比例，橙色为丢弃。试着把容量调到刚好够用。</p>
 </Rig>
}
function AccessCheck(){
 const [mast,set]=useFieldNumber('mast',8,2,60,2)
 const r=useMemo(()=>groundPass({...baseline,mast}),[mast])
 return <Rig title="从通视到收齐" sub="本站合成过境 · 非 STK 报告"
   href={'#/lab?experiment=relay&case=pass&mast='+mast+'&step=360'} action="对比两次完整过境">
   <RangeInput label="天线高度" value={mast} set={set} min={2} max={60} step={2} readout={mast+' m'}/>
   {(['visible','linked','transfer'] as const).map((key,i)=><div className="rig-band" key={key}>
     <span>{['几何可用','建立链路','实际传输'][i]}</span>
     <svg viewBox="0 0 360 14" role="img" aria-label={['几何','链路','传输'][i]+'有效时段'} preserveAspectRatio="none">
       <path stroke={i===2?'#ffa566':'#94d1d9'} strokeWidth={1.04}
        d={r.frames.slice(0,-1).map((v,k)=>v[key]?'M'+(k+.5)+' 0V14':'').join('')}/>
     </svg>
     <b>{[r.visible,r.link,r.transmitting][i].toFixed(1)} s</b>
   </div>)}
   <RigReadings rows={[[ '已收齐',r.final.complete+' / 8'],[ '接收字节',r.final.sent.toLocaleString('en-US')+' B'],['末条残量',r.final.partial.toLocaleString('en-US')+' B']]}/>
   <p>三行共用 0 至 36 s 时间轴。传输线停止延长时，先看待发队列是否已经清空。</p>
 </Rig>
}
function HeatCheck(){
 const [cycles,set]=useFieldNumber('cycles',6,1,12)
 const r=useMemo(()=>solveThermal({...thermalDefaults,cycles},30),[cycles])
 const path=(key:'bus'|'radiator')=>r.points.map((v,i)=>(i?'L':'M')+(600*v.time/(cycles*thermalDefaults.period)).toFixed(2)+' '+(330-v[key]).toFixed(3)).join('')
 return <Rig title="圈末温度比较" sub="本站两节点模型 · 非 COMSOL 输出" script="thermal_cycle_reference.py"
   href="#/research?view=thermal" action="研究温度时序与步长">
   <RangeInput label="传播圈数" value={cycles} set={set} min={1} max={12} readout={cycles+' 圈'}/>
   <svg className="rig-temperature" viewBox="0 0 600 80" role="img" aria-label="同一温度范围内的设备与散热板温度曲线，阴影区为地影。" preserveAspectRatio="none">
     {Array.from({length:cycles},(_,i)=><rect key={i} x={600*(i+2/3)/cycles} width={200/cycles} height={80} fill="#091320"/>)}
     <path d={path('bus')} stroke="#ffa566" fill="none" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
     <path d={path('radiator')} stroke="#94d1d9" fill="none" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
   </svg>
   <div className="rig-scale"><span>0 h</span><span>250 至 330 K · 阴影为地影</span><span>{1.5*cycles} h</span></div>
   <RigReadings rows={[[ '设备 · 橙',r.finalBus.toFixed(2)+' K'],['散热板 · 蓝',r.finalRadiator.toFixed(2)+' K'],[cycles===1?'相对初始温差':'与上圈末温差',r.periodicDifference.toFixed(2)+' K']]}/>
   <p>温差取两个节点分别与一圈前相比的绝对值中较大者。圈末温差很小，仍需检查圈内峰值和相位。</p>
 </Rig>
}
export default function SystemCheck({id}:{id:string}){
 if(id==='ansys-stk')return <AccessCheck/>
 if(id==='nasa-ion')return <BufferCheck/>
 return <HeatCheck/>
}
