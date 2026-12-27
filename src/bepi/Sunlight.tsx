import {useEffect,useState} from 'react'
import {Download,RotateCcw} from 'lucide-react'
import {assetUrl} from '../assetUrl'
import {jsonFile} from './ShapePlate'
import {diskSource,pointSource,readIncidence,type Illumination,type SunSample} from './incidence'

const percent=(x:number)=>(100*x).toFixed(3)+'%'
const deg=(x:number,n=3)=>x.toFixed(n)+'°'

function SolarLimb({sample,angle}:{sample:SunSample;angle:number}) {
 const r=sample.radiusDeg,offset=Math.max(-1.52,Math.min(1.52,(90-angle)/r))
 const y=135-52*offset, high=angle<90-1.52*r, low=angle>90+1.52*r
 const label=high?'整个日面都在受光侧':low?'日面完全落入背面':angle<=90-r?'日面完整露出':angle>=90+r?'日面完全落入背面':'翼面延长线穿过日面'
 return <svg viewBox="0 0 400 270" role="img" aria-label={label+'。太阳中心与法线夹角 '+deg(angle)+', 视半径 '+deg(r)}>
   <defs>
     <clipPath id="bc-seen"><rect x="0" y="0" width="400" height="135"/></clipPath>
     <radialGradient id="bc-solar"><stop stopColor="#fff2c0"/><stop offset="1" stopColor="#ffb465"/></radialGradient>
   </defs>
   <path d="M12 135H388M194 15V244" stroke="#486171" strokeDasharray="3 5"/>
   <g>
    <circle cx="194" cy={high?78:low?192:y} r={high||low?51:52} fill="#283e51" stroke="#a1b3c2" strokeDasharray="2 3"/>
    <circle cx="194" cy={high?78:low?192:y} r={high||low?51:52} clipPath="url(#bc-seen)" fill="url(#bc-solar)"/>
    <path d="M-6 0H6M0 -6V6" transform={`translate(194,${high?78:low?192:y})`} stroke={angle>90?'white':'#4b311c'} strokeWidth="1.5"/>
   </g>
   <path d="M12 135H388" stroke="#a6dfed" strokeWidth="1.5"/>
   <path d="M338 139V43l-4 5m4 -5 4 5" stroke="#849fae" fill="none"/>
   <g fontSize="14" fill="#c3d6e5">
    <text x="15" y="124">受光侧</text><text x="15" y="171">背面</text>
    <text x="324" y="31">法线</text><text x="280" y="164">翼面延长线</text>
   </g>
   <text x="16" y="247" fontSize="13" fill="#b0c4d4">{high||low?'方向示意':'日面放大图'}</text>
 </svg>
}

function SunCurve({angle,r}:{angle:number;r:number}){
 const x=(b:number)=>45+(b-89)*168
 const y=(v:number)=>169-v*7550
 const line=(f:(t:number)=>number)=>Array.from({length:201},(_,i)=>{
   const beta=89+i/100
   return (i?'L':'M')+x(beta).toFixed(2)+' '+y(f(beta)).toFixed(3)
 }).join('')
 return <svg viewBox="0 0 408 215" role="img" aria-label="89 到 91 度间的角度响应，点光源曲线到 90 度归零，日面模型在 90 度之外仍非零。">
   <rect x={x(90-r)} y={y(.02)} width={2*168*r} height={151} fill="#213748"/>
   {[0,1,2].map(n=><g key={n}><text x="36" y={y(n/100)+5} fill="#b7cbd6" fontSize="14" textAnchor="end">{n}%</text><path d={`M45 ${y(n/100)}H381`} stroke="#536977" strokeDasharray="2 4"/></g>)}
   {[89,89.5,90,90.5,91].map(n=><text key={n} x={x(n)} y="193" fill="#b7cbd6" fontSize="14" textAnchor="middle">{n}°</text>)}
   <path d={line(b=>diskSource(b,r))} stroke="#ffc17e" fill="none" strokeWidth="3"/>
   <path d={line(pointSource)} stroke="#9fdfec" fill="none" strokeWidth="2.5" strokeDasharray="6 5"/>
   {angle>=89&&angle<=91&&<g>
     <path d={`M${x(angle)} 12V169`} stroke="#d3e4ed" strokeDasharray="4 4"/>
     {[diskSource(angle,r),pointSource(angle)].map((value,i)=><circle key={i} cx={x(angle)} cy={y(value)} r="4.3" fill={i?'#8adaf2':'#ffb15f'} stroke="#172533"/>)}
   </g>}
 </svg>
}

function SunTrial({data}:{data:Illumination}){
 const read=()=>readIncidence(location.hash.split('?')[1]||'')
 const [selection,change]=useState(read)
 useEffect(()=>{
   const sync=()=>change(read())
   window.addEventListener('hashchange',sync)
   return ()=>window.removeEventListener('hashchange',sync)
 },[])
 const {day,beta}=selection
 const sample=data.days[day-1]
 const current=sample.wings[0]
 const radius=sample.radiusDeg
 const angle=beta??current.betaDeg
 const region=angle>=90+radius?'太阳全部落在背面。':angle<=90-radius?'整个太阳都照着正面。':'一部分日面仍能照到正面。'
 const apply=(value:number|null,d=day)=>{
    change({day:d,beta:value})
    const [route,query]=location.hash.split('?')
    const p=new URLSearchParams(query)
    p.set('day',String(d))
    if(value===null)p.delete('beta')
    else p.set('beta',String(value))
    history.replaceState(history.state,'',route+'?'+p)
 }
 const physical=beta===null?'MPO · 内核方向':'MPO · 假设转角'
 return <>
   <div className="bcs-inspect">
    <label className="bcs-date">2026 年 8 月
      <select aria-label="选择巡航采样日" value={day} onChange={e=>apply(null,Number(e.target.value))}>
        {data.days.map((s,i)=><option key={s.utc} value={i+1}>{i+1} 日</option>)}
      </select>
      12:00 UTC
    </label>
    <div>太阳视向距离 <b>{(sample.distanceKm/1e6).toFixed(3)} 百万 km</b></div>
    <div>太阳视半径 <b>{deg(radius,4)}</b></div>
   </div>
   <div className="bcs-board">
    <div className="bcs-disc">
     <div className="bcs-label">{physical} <b>{deg(angle)}</b></div>
     <SolarLimb sample={sample} angle={angle}/>
     <span>{region}</span>
    </div>
    <div className="bcs-values">
     <div aria-live="polite" className="bcs-totals">
      <div>均匀日面 <output>{percent(diskSource(angle,radius))}</output></div>
      <div>点光源 <output>{percent(pointSource(angle))}</output></div>
     </div>
     <SunCurve angle={angle} r={radius}/>
     <span>正面辐照度占比 · 阴影带表示日面有一部分落在背面</span>
    </div>
    <div className="bcs-slide">
      <label htmlFor="bc-angle">调节入射角</label>
      <output htmlFor="bc-angle" aria-live="off">{deg(angle)}</output>
      <input id="bc-angle" type="range" min="89" max="91" step=".001" value={angle.toFixed(3)} aria-valuetext={deg(angle)} onChange={e=>apply(Number(e.target.value))}/>
      <button onClick={()=>apply(90)}>正好 90°</button>
      <button onClick={()=>apply(null)}><RotateCcw size={14}/>恢复内核方向</button>
    </div>
   </div>
   <div className="bcs-after">
     <div>
       <h3>同一时刻，三片翼的朝向</h3>
       <p>表内始终使用 ESA 的姿态记录。点光源将太阳缩成一个方向，结果是入射角的余弦，背面截为零。若把太阳看作均匀发亮的圆盘，正对太阳时结果依然为 100%，擦边时还需累计太阳中心以外的光线。</p>
     </div>
     <table>
      <caption>8 月 {day} 日 12:00 UTC · 未加假设转角</caption>
      <thead><tr><th>翼面</th><th>入射角</th><th>均匀日面</th></tr></thead>
      <tbody>{sample.wings.map((s,i)=><tr key={s.frame}><th scope="row">{['MPO','MTM +X','MTM −X'][i]}</th><td>{deg(s.betaDeg)}</td><td>{percent(s.fraction)}</td></tr>)}</tbody>
     </table>
   </div>
   <details className="bcs-method">
     <summary>光照模型的假设、复算与 12 份文件</summary>
     <p>每天取一个时刻。太阳中心取相对于 −121 的视方向，J2000 下用 CN+S 计入收敛光行时与恒星光行差，然后在接收时刻旋转到 MPO 系。用太阳翼坐标系的 +Z 轴表示受光面法线。所选日的光行时为 {sample.lightTime.toFixed(3)} s。MPO 入射角在只用同时几何位置时为 {deg(current.geometricDeg,5)}，改正后为 {deg(current.betaDeg,5)}。</p>
     <p>姿态与转角来自测量型 CK，位置来自 ESA 飞行动力学第 259 期 SPK 与 DE432s。<a href="https://www.iau.org/common/Uploaded%20files/IAUGA2015-Resolution-B3-recommended-nominal-conversion.pdf">IAU 2015 B3</a> 给出太阳标称半径 695,700 km。视向距离包含光行时修正。视半径 α 取标称半径与该距离之比的反正弦。日面图表示角度关系，数值按各方向投影的余弦积分，不对每个边缘点单独修正像差。忽略太阳边缘昏暗、各翼间的位置差、航天器或天体遮挡、器件的角度响应和转换效率。</p>
     <p>对均匀日面每个方向，将法线点积的正值乘微元立体角后积分，除以正入射值 π sin²α。详见 <a href="https://pbr-book.org/4ed/Radiometry,_Spectra,_and_Color/Radiometry">投影立体角与辐照度</a>。网页计算投影边界围成的面积，Python 脚本则分环数值积分。蓝线与橙线都按同一距离的正入射值归一化。</p>
     <div className="bc-downloads"><a download href={assetUrl('/repro/bepi_sun.py')}><Download size={15}/>受光复算脚本</a><a download href={assetUrl('/data/bepi/sun.json')}><Download size={15}/>31 天的法线与日向量</a></div>
     <p>安装 NumPy 和 SpiceyPy，运行 <code>python bepi_sun.py --cache kernels --output sun.json</code>。首次运行需下载约 129 MB 的内核。网页仅请求提取的数值。</p>
     <ul>{Object.keys(data.files).map(k=><li key={k}><a href={data.host+k}>{k}</a></li>)}</ul>
   </details>
 </>
}

export default function Sunlight(){
 const [data,setData]=useState<Illumination>()
 const [failed,setFailed]=useState(false)
 const [attempt,retry]=useState(0)
 useEffect(()=>{
   const controller=new AbortController()
   jsonFile<Illumination>('sun',controller.signal).then(d=>{
     if(!controller.signal.aborted)setData(d)
   }).catch(()=>{if(!controller.signal.aborted)setFailed(true)})
   return ()=>controller.abort()
 },[attempt])
 return <section className="bc-sun">
   <h2>阳光沿着翼面擦过</h2>
   <p>转移舱分离前，两条长翼和 MPO 的单翼同时展开。如果太阳中心恰好落在板面的延长线上，正面还能接到多少阳光？这里比较理想平面的受光比例，不能用来推算整翼发电量。</p>
   {data?<SunTrial data={data}/>:failed?<button onClick={()=>{setFailed(false);retry(n=>n+1)}}>重新载入太阳方向</button>:<p role="status">读取太阳方向…</p>}
 </section>
}
