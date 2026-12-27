import {useEffect,useRef,useState} from 'react'
import {ArrowUpRight,ArrowRight} from 'lucide-react'
import notes from '../../research/project-public-review-v26.json'
import {conduction,inertia,sampleAge} from './experiments'
import {Readings,Slider,Switch,orange,blue,grid,paper,muted} from '../lessonFigures/Controls'
import TerrainScene from '../relay/TerrainScene'
import {baseline,lineOfSight} from '../relay/ground'
import '../lessonFigures/figures.css'

export const stagePage=(id:string)=>'#/project?section=architecture-study&stage='+id
function MassExample(){
 const [r,setR]=useState(1.2),[shift,setShift]=useState(0)
 const m=inertia(r,shift)
 const x=(d:number)=>166+65*d
 return <>
  <svg className="lf-diagram" viewBox="0 0 400 188" role="img" aria-label={'机体与仪器的质心沿 X 方向相距 '+r+' m，整体质心坐标为 '+m.center.toFixed(3)+' m'}>
    <path d="M20 128H382 M166 16V161" stroke={grid} strokeDasharray="4 3"/>
    {[-2,-1,0,1,2,3].map(k=><g key={k}><path d={'M'+x(k)+' 124v9'} stroke={muted}/><text x={x(k)} y="151" textAnchor="middle" fill={muted}>{k}</text></g>)}
    <text x="383" y="178" textAnchor="end" fill={muted}>X / m</text>
    <path d={'M'+x(shift)+' 82H'+x(shift+r)} stroke="#6788a6" strokeWidth="8"/>
    <rect x={x(shift)-40} y="53" width="80" height="58" rx="3" fill="#446684" stroke={blue}/>
    <text x={x(shift)} y="87" textAnchor="middle" fill={paper}>30 kg</text>
    <rect x={x(shift+r)-14} y="65" width="28" height="34" rx="2" fill={orange}/>
    <text x={x(shift+r)} y="55" textAnchor="middle" fill={orange}>6 kg</text>
    <path d={'M'+x(m.center)+' 28V125'} stroke="#f9d4ab" strokeDasharray="3 3"/>
    <circle cx={x(m.center)} cy="127" r="4.5" fill={orange}/>
    <text x={x(m.center)} y="20" textAnchor="middle" fill={paper}>整机质心</text>
  </svg>
  <Slider label="部件间距" value={r} min={.9} max={2} set={setR} step={.05} show={r.toFixed(2)+' m'}/>
  <Slider label="整体平移" value={shift} min={-1} max={1} set={setShift} step={.05} show={shift.toFixed(2)+' m'}/>
  <Readings rows={[[ '整机质心 X',m.center.toFixed(3)+' m'],['绕质心 Z',m.centroid.toFixed(3)],['绕原点 Z',m.origin.toFixed(3)]]}/>
  <figcaption>惯量用 kg·m² 表示。绕质心的结果由 {m.own.toFixed(2)} 的部件自身惯量和 {m.shift.toFixed(3)} 的平行轴项组成。只平移整体，比较两个惯量读数。</figcaption>
 </>
}

function TimingExample(){
 const [t,setT]=useState(340),[delay,setDelay]=useState(60)
 const a=sampleAge(t,delay)
 const x=(time:number)=>56+time*.525
 return <>
  <svg className="lf-diagram" viewBox="0 0 400 193" role="img" aria-label={a?'最新可读样本采自 '+a.sampled+' 毫秒，在 '+a.published+' 毫秒发布':'当前没有任何已发布的样本'}>
   {['采样','发布','读取'].map((l,i)=><g key={l}>
     <text x="12" y={42+i*50} fill={paper}>{l}</text><path d={'M56 '+(38+i*50)+'H371'} stroke={grid} strokeWidth="2"/>
   </g>)}
   {[0,100,200,300,400,500,600].map(k=><g key={k}>
    <text x={x(k)} y="164" fill={muted} textAnchor="middle">{k}</text>
    {k+delay<=600&&<path d={'M'+x(k)+' 38L'+x(k+delay)+' 88'} stroke={k===a?.sampled?orange:'#638298'} strokeWidth={k===a?.sampled?'2.5':'1'}/>}
    <circle cx={x(k)} cy="38" r="4.3" fill={k===a?.sampled?orange:blue}/>
    {k+delay<=600&&<circle cx={x(k+delay)} cy="88" r="4" fill={k===a?.sampled?orange:blue}/>}
   </g>)}
   <path d={'M'+x(t)+' 14V145'} stroke={paper} strokeDasharray="4 4"/>
   {a&&<path d={'M'+x(a.published)+' 88L'+x(t)+' 138'} stroke={orange} strokeWidth="2.5"/>}
   <circle cx={x(t)} cy="138" r="5" fill={orange}/>
   <text x="383" y="186" textAnchor="end" fill={muted}>时间 / ms</text>
  </svg>
  <Slider label="读取时刻" min={0} max={600} value={t} set={setT} step={5} unit="ms"/>
  <Slider label="发布延时" min={0} max={160} value={delay} set={setDelay} step={5} unit="ms"/>
  <Readings rows={[[ '采样时刻',a?a.sampled+' ms':'—'],['发布时刻',a?a.published+' ms':'—'],['样本年龄',a?a.age+' ms':'—']]}/>
  <figcaption>{!a?'当前还没有发布的读数。等待第一份数据后再判断年龄。':a.stale?'已过期。虽然只在 '+(t-a.published)+' ms 前写入，样本年龄已超过 120 ms。':'读取有效。年龄从传感器采样时起算，此刻未超过 120 ms。'}</figcaption>
 </>
}

function HeatExample(){
 const [power,setPower]=useState(80),[step,setStep]=useState(5)
 const {samples,final}=conduction(power,step)
 const x=(t:number)=>44+330*t/30,y=(v:number)=>150-120*v/(power/4)
 const curve=samples.map(s=>x(s.t)+','+y(s.difference)).join(' ')
 const ref=Array.from({length:121},(_,i)=>x(i*.25)+','+y(power/4*(1-Math.exp(-.08*i*.25)))).join(' ')
 return <>
  <svg className="lf-diagram" viewBox="0 0 400 194" role="img" aria-label={'后向欧拉求得两节点温差 '+final.difference.toFixed(3)+' K，解析温差 '+final.exact.toFixed(3)+' K'}>
    {[0,.25,.5,.75,1].map(q=><g key={q}><path d={'M44 '+y(power/4*q)+'H374'} stroke={grid}/><text x="36" y={y(power/4*q)+4} textAnchor="end" fill={muted}>{Number((power/4*q).toFixed(2))}</text></g>)}
    <text x="44" y="18" fill={muted}>A − B 温差 / K</text>
    <text x="373" y="179" textAnchor="end" fill={muted}>30 s</text>
    <text x="44" y="179" fill={muted}>0 s</text>
    <polyline points={ref} fill="none" stroke={blue} strokeWidth="2.2"/>
    <polyline points={curve} fill="none" stroke={orange} strokeWidth="2.2"/>
    {samples.map(s=><circle key={s.t} cx={x(s.t)} cy={y(s.difference)} r={step<2?1.7:2.6} fill={orange}/>)}
    <text x="208" y="110" fill={orange}>后向欧拉</text><text x="299" y="110" fill={blue}>解析解</text>
  </svg>
  <Switch label="时间步" value={String(step)} set={v=>setStep(+v)} choices={[[ '10','10 s'],['5','5 s'],['2','2 s'],['1','1 s'],['0.5','0.5 s']]}/>
  <Slider label="发热功率" value={power} set={setPower} min={20} max={160} step={20} unit="W"/>
  <Readings rows={[[ '末端温差',final.difference.toFixed(3)+' K'],['温差误差',final.error.toFixed(3)+' K'],['能量差值',Math.abs(final.balance)<1e-7?'＜ 10⁻⁷ J':final.balance.toExponential(2)+' J']]}/>
  <figcaption>输入热量为 {power*30} J，储能增加 {final.energy.toFixed(3)} J。解析温差 ΔT(t) = P / (2G) × [1 − exp(−2Gt / C)]。试着缩短时间步，两条温差曲线会靠近，能量差值一直很小。</figcaption>
 </>
}

function TerrainExample(){
 const [t,setT]=useState(8),[mast,setMast]=useState(8)
 const site={...baseline,mast},p=lineOfSight(site,t)
 return <>
  <TerrainScene p={p} site={site}/>
  <Slider label="回放时刻" min={0} max={36} value={t} step={.1} unit="s" set={setT}/>
  <Slider label="天线高度" min={2} max={60} value={mast} step={2} unit="m" set={setMast}/>
  <Readings rows={[[ '目标仰角',p.elevation.toFixed(1)+'°'],['垂直净空',p.clearance.toFixed(2)+' m'],['几何条件',p.visible?'通视':!p.clear?'山脊遮挡':'仰角过低']]}/>
  <figcaption>仰角门限为 6°。在第 8 秒抬高天线，留意最低净空怎样变化。<a href={'#/project?section=reception&step='+Math.round(t*10)+'&mast='+mast}>带入接收实验 <ArrowUpRight size={15}/></a></figcaption>
 </>
}

export default function Architecture({stage}:{stage:string}){
 const current=notes.stages.find(s=>s.id===stage)||notes.stages[0]
 const nav=useRef<HTMLElement>(null)
 useEffect(()=>{
    if(!stage)return
    const id=requestAnimationFrame(()=>{
      nav.current?.scrollIntoView({block:'start',behavior:'instant'})
      nav.current?.querySelector<HTMLElement>('[aria-current]')?.focus({preventScroll:true})
    })
    return ()=>cancelAnimationFrame(id)
 },[stage])
 return <div className="as-study">
   <header><span>只读核对 · {notes.reviewedOn}</span><h2>沿一次试验看系统</h2><p>{notes.scope}</p></header>
   <ol className="as-layers" aria-label="实现层次">{notes.architecture.map((s,i)=><li key={s.area}><small>0{i+1}　/　{s.area}</small><h3>{s.role}</h3><p>{s.detail}</p></li>)}</ol>
   <nav ref={nav} className="as-stages" aria-label="研究环节">{notes.stages.map(s=><a href={stagePage(s.id)} key={s.id} aria-current={current.id===s.id?'page':undefined}>{s.name}</a>)}</nav>
   <div className="as-study-body" key={current.id}>
    <article>
     <h2>{current.topic}</h2><p className="as-study-intro">{current.intro}</p>
     {current.body.map(p=><p key={p}>{p}</p>)}
     <aside>{current.basis}</aside>
     {(current.id==='heat'||current.id==='receipt')&&<a href="#/project?section=thermal-inference">用收到的温度反推热导 <ArrowUpRight size={15}/></a>}
     <a href={current.reference.url} target="_blank" rel="noreferrer">{current.reference.title}<ArrowUpRight size={15}/></a>
    </article>
    <div>
      <figure className="lf-plate"><header><small>独立算例 / 合成数据</small><p>{current.example}</p></header>
       {current.id==='geometry'?<MassExample/>:current.id==='time'?<TimingExample/>:current.id==='heat'?<HeatExample/>:<TerrainExample/>}
      </figure>
      <div className="as-more"><a href={'#/project?section='+current.next}>{current.nextTitle}<ArrowRight size={16}/></a><a href={'#/knowledge?read=lesson%2F'+current.lesson}>读原理笔记 <ArrowUpRight size={15}/></a></div>
    </div>
   </div>
   <details className="as-scope"><summary>哪些结论还需要进一步验证</summary>{notes.limits.map(p=><p key={p}>{p}</p>)}</details>
 </div>
}
