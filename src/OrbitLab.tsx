import {lazy,Suspense,useEffect,useState} from 'react';
import {ArrowUpRight,Compass,FlaskConical,Globe2,Orbit,Radio,Route} from 'lucide-react';
import OrbitObservatory from './OrbitObservatory';
import {PerturbationStudy,TransferStudy} from './OrbitalStudies';
import './light-time.css';
import './laser-ranging.css';
import notes from '../research/orbital-lab-v9.json';
const DeepSpaceLightTime=lazy(()=>import('./DeepSpaceLightTime'));
const NumericalWorkbench=lazy(()=>import('./NumericalWorkbench'));
const LaserRanging = lazy(() => import('./LaserRanging'));
const tabs = [
  {id:'observe', icon:Globe2, title:'轨道与地面轨迹', detail:'空间几何 · 坐标与时间'},
  {id:'transfer', icon:Route, title:'双脉冲变轨', detail:'速度矢量 · 机动代价'},
  {id:'j2', icon:Compass, title:'J₂ 长期漂移', detail:'扁率摄动 · 太阳同步'},
  {id:'laser-ranging', icon:Radio, title:'卫星激光测距', detail:'LAGEOS-1 · 三站实测'},
  {id:'light-time', icon:Orbit, title:'深空光行时', detail:'旅行者 1 号 · 地心星历'},
  {id:'numerical', icon:FlaskConical, title:'数值积分验证', detail:'误差 · 守恒 · 收敛'},
];
function currentExperiment(){
  const value = new URLSearchParams(location.hash.split('?')[1]).get('experiment');
  return tabs.find(tab => tab.id === value)?.id ?? 'observe';
}
export default function OrbitLab(){
  const [tab, setTab] = useState(currentExperiment);
  useEffect(() => {
    const update = () => setTab(currentExperiment());
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
 return <div className="orbital-lab-v9"><div className="orbital-lab-intro"><div><span className="lab-kicker">ORBITAL MECHANICS / INTERACTIVE STUDIES</span><h1>轨道实验室</h1><p>在地面轨迹图上观察一圈飞行，比较两次点火的速度变化，或读取地面激光测站和深空星历的实际记录。</p></div></div><label className="mobile-facet lab-mobile-switch">实验<select aria-label="选择轨道实验" value={tab} onChange={e=>{setTab(e.target.value);location.hash='/lab?experiment='+e.target.value}}>{tabs.map(item=><option value={item.id} key={item.id}>{item.title}</option>)}</select></label><nav className="orbital-lab-tabs slr-lab-tabs" aria-label="轨道实验工作区">{tabs.map(item=><button key={item.id} aria-pressed={tab===item.id} onClick={()=>{setTab(item.id);location.hash=`/lab?experiment=${item.id}`;}}><item.icon size={22}/><span><strong>{item.title}</strong><small>{item.detail}</small></span></button>)}</nav><div className="orbital-lab-body">{tab==='observe'?<OrbitObservatory/>:tab==='transfer'?<TransferStudy/>:tab==='j2'?<PerturbationStudy/>:tab==='laser-ranging'?<Suspense fallback={<p className="lab-status">载入激光测距档案…</p>}><LaserRanging/></Suspense>:tab==='light-time'?<Suspense fallback={<p>正在载入旅行者星历…</p>}><DeepSpaceLightTime/></Suspense>:<Suspense fallback={<p className="lab-status">载入数值实验…</p>}><NumericalWorkbench/></Suspense>}</div>{tab==='j2'&&<aside className="lab-observation-note"><div><small>低轨环境 · 公开观测</small><h2>磁暴那几天，怎样准备阻力模型的输入？</h2><p>本实验只改变 J₂ 引力项。要估算磁暴期间的沿轨衰减，还要引入随时间变化的密度与弹道参数。可以先读 2024 年 5 月的三小时 Kp 原表，核对哪些驱动需要另外取数。</p></div><a href="#/research?view=space-weather&day=2024-05-11&minute=0">查看磁暴观测 <ArrowUpRight size={15}/></a></aside>}{tab==='observe'&&<aside className="lab-observation-note"><div><small>地面轨迹与真实观测</small><h2>星下点经过一条线，相机拍到一条带</h2><p>轨迹图给出卫星正下方的位置。传感器横向扫过的宽度、漏扫位置和云层还会改变可用的地表覆盖。打开 2006 年 12 月 20 日的珠江三角洲影像，在同一景里比较中线和东侧的缺口。</p></div><a href="#/research?view=data&case=landsat7">查看 Landsat 7 观测 <ArrowUpRight size={15}/></a></aside>}{tab==='light-time'&&<aside className="lab-observation-note"><div><small>另一份深空接收记录</small><h2>射线何时穿环，天线何时收到？</h2><p>卡西尼 RSS 原表同时记录发射、穿环与抵达地球的时刻。到 B 环中心取同一条记录，读取环面时刻与地面接收时刻的差值。</p></div><a href="#/research?view=rings&radius=107000">对照卡西尼原始剖面 <ArrowUpRight size={15}/></a></aside>}{tab==='numerical'&&<aside className="lab-observation-note"><div><small>与任务星历对照</small><h2>积分收敛之后，轨迹还会偏多少？</h2><p>这里用解析轨道检查积分器。火星勘测轨道器专题则用 JPL Horizons 的 289 个状态作参照，可以分别查看径向、切向和法向的位置差。</p></div><a href="#/research?view=data">打开 MRO 星历研究 <ArrowUpRight size={15}/></a></aside>}{tab!=='light-time'&&tab!=='laser-ranging'&&<section className="orbital-theory"><header><div><span className="lab-kicker">METHODS & REFERENCES</span><h2>计算依据与复核方法</h2></div><a href="#/knowledge?read=lesson%2Forbit-propagation">阅读轨道传播笔记<ArrowUpRight size={15}/></a></header><div className="orbital-theory-grid">{notes.theory.map(item=><details key={item.id}><summary>{item.title}<span>+</span></summary><code>{item.formula}</code><p>{item.explanation}</p><ol>{item.derivation.map(step=><li key={step}>{step}</li>)}</ol><ul>{item.pitfalls.map((p:string)=><li key={p}>{p}</li>)}</ul></details>)}</div><div className="orbital-source-list">{notes.sources.map(s=><a key={s.id} href={s.url} target="_blank" rel="noreferrer">{s.title}<ArrowUpRight size={12}/></a>)}</div><p className="lab-footnote">预设是说明轨道类型的实验初态，不对应真实航天器的当前轨道。计算结果可复核，但不构成任务规划或导航产品。</p></section>}</div>;
}
