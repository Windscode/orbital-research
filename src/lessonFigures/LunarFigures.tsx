import {useMemo,useState} from 'react'
import {orbit,nominal} from '../lunar/PassPlayer'
import {clockText,observation,toRad,type Body} from '../lunar/geometry'
import {controlData} from '../lunar/reference'
import {usePublicData} from '../usePublicData'
import {Plate,Slider,Readings,Status,Switch,orange,blue,muted,grid,paper} from './Controls'
import {discharge,residuals} from './physics'

const dataLabel='LRO  /  2026.09.02  /  SPICE 重建星历'
const deg=(n:number)=>n.toFixed(2).replace('-0.00','0.00')+'°'
export function Limb(){
 const [body,setBody]=useState<Body>('sun')
 const [delta,setDelta]=useState(55)
 const time=nominal[body].egress+delta
 const p=observation(orbit,time),g=body==='sun'?p.sunAngle:p.earthAngle
 const radius=orbit.radii.moon[0],alpha=Math.asin(radius/(radius+p.height))/toRad
 // Draw in the plane containing the observer, centre and target. The
 // tangent to the reference sphere is horizontal in the sketch.
 const R=414,sy=74,sx=32,cy=sy+R,cx=sx+R/Math.tan(alpha*toRad)
 const end=355,ey=sy-(end-sx)*Math.tan(g*toRad)
 const hidden=delta<0
 const label=body==='sun'?'太阳中心':'地球中心'
 const status=delta===0?'恰好相切':hidden?'被遮挡':'已可见'
 return <Plate source={dataLabel} title={label+' · '+status} link={['#/lab?experiment=lro&t='+time.toFixed(3),'在轨道上查看这一秒']}
  caption="横虚线是探测器视野中与参考月球相切的方向。橙线表示指向目标中心的视线，穿过月球的部分画在月面之后。目标只标方向。">
   <Switch label="选择观测目标" value={body} set={s=>setBody(s as Body)} choices={[[ 'sun','太阳中心'],['earth','地球中心']]}/>
   <svg viewBox="0 0 400 176" className="lf-diagram" role="img" aria-label={label+'在相切方向'+(delta===0?'上':hidden?'以下':'以上')+'，角余量 '+deg(g)}>
    <path d={'M'+sx+' '+sy+'L'+end+' '+ey} stroke={orange} strokeWidth="2"/>
    <circle cx={cx} cy={cy} r={R} fill="#34485c" stroke="#7692ac"/>
    {hidden&&<path d={'M'+sx+' '+sy+'L'+end+' '+ey} stroke={orange} strokeWidth="1.5" opacity=".78" strokeDasharray="3 4"/>}
    <path d={'M'+sx+' '+sy+'H385 M'+cx+' '+sy+'v58'} fill="none" stroke={blue} strokeDasharray="5 3"/>
    <path d={'M'+cx+' 85h11v-11'} stroke={blue} fill="none"/>
    <circle cx={sx} cy={sy} r="4.2" fill={paper}/><circle cx={cx} cy={sy} r="3.4" fill={blue}/>
    <circle cx={end} cy={ey} r="3.4" fill={orange}/>
    <text x="17" y="52" fill={paper}>LRO</text>
    <text x={cx-10} y="112" textAnchor="end" fill={blue}>切点</text>
    <text x="62" y="152" fill={paper}>月球参考面</text>
    <text x="365" y={hidden?ey+18:ey-11} textAnchor="end" fill={orange}>{label}方向</text>
   </svg>
   <Slider label="距中心再现" min={-180} max={180} value={delta} set={setDelta} show={(delta>0?'+':'')+delta+' s'}/>
   <Readings rows={[[ '观测时刻 UTC',clockText(orbit,time,2)],['月球视半径 α',deg(alpha)],['角余量 θ − α',deg(g)]]}/>
 </Plate>
}

export function Interpolation(){
 const [n,setN]=useState(1)
 const {data,error,retry}=usePublicData(controlData)
 const stats=useMemo(()=>data?residuals(orbit,data.control):[],[data])
 if(!data)return <Status error={error} retry={retry}/>
 const row=stats[n-1]
 const max=stats.length
 const x=(i:number)=>68+i/(max-1)*308,y=(m:number)=>150-(Math.log10(m)+3)*22
 const near=Math.ceil(nominal.perilune/orbit.step),far=Math.ceil(nominal.apolune/orbit.step)
 const curve=(key:'linear'|'hermite')=>stats.map((s,i)=>x(i)+','+y(s[key])).join(' ')
 return <Plate source={dataLabel} title="用未参与拟合的时刻检验位置" link={['#/lab?experiment=lro&plot=terrain&t='+row.t,'查看该处离月面的高度']}
  caption="纵轴为三维位置差，等距相差十倍。每个点对应一个 30 秒区间的中点。两种方法与同源内核在该时刻的直接求值比较，不能据此判断绝对定轨精度。">
   <svg viewBox="0 0 400 194" className="lf-diagram" role="img" aria-label="直线插值的误差在百米量级，Hermite 插值的误差在毫米量级，纵坐标为对数刻度">
    {[[.001,'1 mm'],[.01,'1 cm'],[.1,'10 cm'],[1,'1 m'],[10,'10 m'],[100,'100 m'],[1000,'1 km']].map(([m,l])=><g key={m}>
     <path d={'M67 '+y(+m)+'H378'} stroke={grid}/><text x="58" y={y(+m)+4} fill={muted} textAnchor="end">{l}</text>
    </g>)}
    <path d={'M'+x(n-1)+' 12V163'} stroke={paper} strokeDasharray="3 3"/>
    {(['linear','hermite'] as const).map((key,i)=><g key={key}>
     <polyline points={curve(key)} stroke={i?blue:orange} strokeWidth="2" fill="none"/>
     <circle cx={x(n-1)} cy={y(row[key])} r="4" strokeWidth="1.5" stroke={paper} fill={i?blue:orange}/>
    </g>)}
    <text x="75" y="57" fill={orange}>直线插值</text><text x="75" y="119" fill={blue}>三次 Hermite</text>
    <text x="65" y="179" fill={muted}>00:30</text><text x="225" y="179" fill={muted} textAnchor="middle">01:30</text><text x="380" y="179" fill={muted} textAnchor="end">02:30 UTC</text>
   </svg>
   <Slider label="采样区间" min={1} max={max} value={n} set={setN} show={n+' / '+max}/>
   <Switch label="快速选段" value={String(n)} set={s=>setN(+s)} choices={[[ '1','第一段'],[String(near),'近月点附近'],[String(far),'远月点附近']]}/>
   <Readings rows={[[ '中点 UTC',clockText(orbit,row.t)],['直线位置差',row.linear.toFixed(3)+' m'],['三次位置差',(row.hermite*1000).toFixed(3)+' mm']]}/>
   <details><summary>逐轴检查有符号差值</summary><table><thead><tr><th>轴</th><th>直线 − 参考 / m</th><th>三次 − 参考 / mm</th></tr></thead><tbody>
   {row.dr.map((d,i)=><tr key={i}><th>{'XYZ'[i]}</th><td>{row.dc[i].toFixed(4)}</td><td>{(d*1000).toFixed(4)}</td></tr>)}
   </tbody></table></details>
 </Plate>
}

export function Energy(){
 const [wh,setWh]=useState(600),[eff,setEff]=useState(90),[load,setLoad]=useState(850),[offset,setOffset]=useState(0)
 const {reserve,required,gap,sun}=discharge(orbit,load,wh,eff/100,offset)
 const end=355,zero=136,x=47+(end-47)*Math.min(1,wh/required)
 const top=25,finish=zero-Math.max(0,reserve)/wh*(zero-top)
 return <Plate source="LRO 阴影时长  /  假设负载与储能" title={gap>0?'出影前 '+gap.toFixed(1)+' 秒耗尽':'出影时剩余 '+reserve.toFixed(1)+' Wh'} link={['#/lab?experiment=lro&plot=power&load='+load+'&limb='+offset+'&t='+sun.egress.toFixed(2),'比较整圈净电能']}
  caption="只算阴影段，假定入影时已充满。月缘偏置改变几何遮挡时长。储能与负载都由读者设定，实验室整圈曲线计算理想电能收支，未计电池损耗。">
   <svg viewBox="0 0 400 178" className="lf-diagram" role="img" aria-label={'可用储能 '+wh+' Wh，所需 '+required.toFixed(1)+' Wh，供电缺口 '+gap.toFixed(1)+' 秒'}>
    <path d="M47 25V136H355V25Z" fill="#182b3d" stroke={grid}/>
    <path d={'M47 25L'+x+' '+finish+'V136H47Z'} fill="#345165"/>
    <path d={'M47 25L'+x+' '+finish} stroke={blue} strokeWidth="2.5"/>
    {gap>0&&<><rect x={x} y={25} width={end-x} height="111" fill="#ce6d40" opacity=".32"/><path d={'M'+x+' 25V136H355'} stroke={orange} strokeWidth="2" fill="none"/></>}
    <text x="54" y="18" fill={blue}>{wh} Wh</text>
    <text x="37" y="140" textAnchor="end" fill={muted}>0</text>
    <text x="47" y="160" fill={muted}>入影</text><text x="355" y="160" textAnchor="end" fill={muted}>出影</text>
    <text x="346" y="48" textAnchor="end" fill={paper}>{sun.duration.toFixed(1)} s</text>
   </svg>
   <Slider label="可用储能" min={400} max={1000} value={wh} set={setWh} step={10} unit="Wh"/>
   <Slider label="放电效率" min={75} max={100} value={eff} set={setEff} unit="%"/>
   <Slider label="负载" min={500} max={1400} value={load} set={setLoad} step={10} unit="W"/>
   <Slider label="月缘偏置" min={-5} max={5} value={offset} set={setOffset} step={.5} unit="km"/>
   <Readings rows={[[ '至少需要',required.toFixed(2)+' Wh'],['储能余量',reserve.toFixed(2)+' Wh'],['未供电',gap.toFixed(1)+' s']]}/>
 </Plate>
}
