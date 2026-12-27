import {useFieldNumber} from './state'
import type {Point} from '../themis/brightness'
import {usePublicData} from '../usePublicData'
import {sceneData} from '../themis/data'
import {ThermalMap,frame} from '../themis/ThermalMap'
import {address,coordinates,hour,pairs,pointSample} from '../themis/brightness'
import {RangeInput,Retry,Rig,RigReadings} from './FieldRig'
import '../themis/themis.css'

const view=frame({x:120,y:90})
export default function MarsFile(){
 const [x,east]=useFieldNumber('x',120,0,240),[y,south]=useFieldNumber('y',90,0,180),[index,set]=useFieldNumber('scene',0,0,4)
 const point={x,y}
 const select=(p:Point)=>{if(p.x!==x)east(p.x);if(p.y!==y)south(p.y)}
 const {data,error,retry}=usePublicData(sceneData)
 if(!data)return <Retry error={error} retry={retry}/>
 const {catalog:c,scenes}=data
 const f=scenes[index],s=f.info,v=pointSample(c,f,point),pos=coordinates(c,point)
 const pair=index<2?pairs[0]:index<4?pairs[1]:pairs[2]
 return <Rig title="读一个投影亮温像元" sub="PDS3 · THEMIS  /  IRPBT1" script="themis_pair.py"
   href={address({...point,pair,side:1,mode:'local'})} action="打开同一地点的两次观测">
   <label className="rig-choice">过境日期<select value={index} onChange={e=>set(Number(e.target.value))}>
    {scenes.map((g,i)=><option key={g.info.id} value={i}>{g.info.observed.slice(0,10)}　地方时 {hour(g.info.solar)}</option>)}
   </select></label>
   <div className="rig-lunar">
     <ThermalMap catalog={c} field={f} slot={index===pair.a?'A':'B'} values={f.k} ramp={s.solar>12?'warm':'cold'} domain={f.domain} view={view} point={point} select={select} side={1}/>
     <div>
       <h4>{s.id}</h4>
       <p>{pos.lat.toFixed(4)}° N　{pos.lon.toFixed(4)}° E</p>
       <RigReadings rows={[[ '原件行 / 列',v.line+' / '+v.sample],['像元 DN',v.dn||'0 · 空值'],['比例因子',s.scale],['偏移量 / K',s.offset],['太阳黄经',s.ls.toFixed(2)+'°'],['亮温',v.dn?v.k.toFixed(3)+' K':'无读数']]}/>
     </div>
   </div>
   <RangeInput label="东西方向" value={point.x} max={240} set={x=>select({...point,x})} readout={point.x+' / 240'}/>
   <RangeInput label="南北方向" value={point.y} max={180} set={y=>select({...point,y})} readout={point.y+' / 180'}/>
   <p>{v.dn?'亮温 = '+v.dn+' × '+s.scale+' + '+s.offset+' K。':'不将零值参与计算。'}色标随过境变化。原始字节来自每份 IMG 的局部窗口，行列从 1 起算。</p>
 </Rig>
}
