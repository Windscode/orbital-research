import {updateField,useField,useFieldNumber} from './state'
import {clockText,groundHeight,observation} from '../lunar/geometry'
import {orbit} from '../lunar/PassPlayer'
import {controlData} from '../lunar/reference'
import {TrackMap} from '../lunar/TrackMap'
import {usePublicData} from '../usePublicData'
import {RangeInput,Retry,Rig,RigReadings} from './FieldRig'

const labels={full:'首条亮边',center:'圆心',any:'完整圆面'}
const span=(v:number)=>v.toFixed(3)+' s'
export default function LunarFile({id}:{id:string}){
 const [t,seek]=useFieldNumber('sample'),criterion=useField('contact')
 const keys=Object.keys(labels) as (keyof typeof labels)[]
 const edge=keys[criterion]
 const {data,error,retry}=usePublicData(controlData)
 if(!data)return <Retry error={error} retry={retry}/>
 const p=observation(orbit,t),ground=groundHeight(data,t)
 const map=id==='lroc-quickmap'||id==='moon-data-cn'
 const {earth,sun}=data.reference
 const latCell=orbit.radii.moon[0]*Math.PI/(180*16)
 return <Rig title={map?'星下点与地形':'月固系状态样本'} sub="LRO  /  2026.09.02 UTC"
   script="lro_pass.py" href={'#/lab?experiment=lro&t='+t+(map?'&plot=terrain':'')} action="在环月实验中打开此刻">
   <div className="rig-lunar">
     <div><TrackMap point={p} seek={seek}/></div>
     <div>
       <h4>{clockText(orbit,t)} UTC</h4>
       <p>{t%orbit.step?'采样间插值':'orbit.json · 样本 '+(t/orbit.step+1)}　/　MOON_ME_DE421</p>
       <RigReadings rows={map?[
         ['纬度 · 北为正',p.lat.toFixed(4)+'°'],['经度 · 东为正',p.lon.toFixed(4)+'°'],
         ['参考球以上',p.height.toFixed(3)+' km'],['地形高程',(ground*1000).toFixed(0)+' m'],
         ['径向离地',(p.height-ground).toFixed(3)+' km'],
         ['格网东西间距',(latCell*Math.cos(p.lat*Math.PI/180)).toFixed(3)+' km'],
       ]:[...['X','Y','Z'].map((k,i)=>[k+' / km',p.r[i].toFixed(4)]),
           ...['X','Y','Z'].map((k,i)=>['V'+k+' / km/s',p.v[i].toFixed(6)])]}/>
     </div>
   </div>
   <RangeInput label="样本时刻" readout={clockText(orbit,t)} value={t} max={orbit.span} step={1} set={seek}/>
   {id==='spiceypy'?<>
    <div className="rig-options" role="group" aria-label="复现判据">{keys.map((k,i)=>
      <button key={k} aria-pressed={edge===k} onClick={()=>updateField({contact:i,sample:Math.round(sun[k][1])})}>{labels[k]}</button>)}</div>
    <RigReadings rows={[[ '太阳复现 · 起点后',span(sun[edge][1])],['地球复现 · 起点后',span(earth[edge][1])],['相隔',span(earth[edge][1]-sun[edge][1])]]}/>
    <p>读自 control.json 的 reference 区间右端。切换判据后，图上跳到太阳复现的最近一秒。</p>
   </>:<p>{map?'每度 16 格，南北间距约 1.895 km。底图使用 LROC，数值来自 LOLA。':'位置与速度相对月心。这里没有航天器姿态，橙线仅标示星下点的移动。'}</p>}
 </Rig>
}
