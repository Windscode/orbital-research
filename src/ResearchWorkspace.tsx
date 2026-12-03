import {lazy,Suspense,useEffect,useState} from 'react';
import type {ResearchCatalog} from './catalog';
import type {Detail} from './types';
import './research-navigation.css';
const RingObservatory=lazy(()=>import('./RingObservatory'));
const SohoStudy=lazy(()=>import('./SohoStudy'));
const TessStudy=lazy(()=>import('./TessStudy'));
const SpaceWeatherStudy=lazy(()=>import('./SpaceWeatherStudy'));
const ApolloDescentStudy=lazy(()=>import('./ApolloDescentStudy'));
const MissionStudy=lazy(()=>import('./MissionStudy'));
const LandsatStudy=lazy(()=>import('./LandsatStudy'));
const EstimatorStudy=lazy(()=>import('./EstimatorStudy'));
const GalileoStudy=lazy(()=>import('./GalileoStudy'));
const DataStudy=lazy(()=>import('./DataStudy'));
const AeroStudy=lazy(()=>import('./AeroStudy'));
const ThermalCycleStudy=lazy(()=>import('./ThermalCycleStudy'));
const StudyIndex=lazy(()=>import('./StudyIndex'));
const WorkedExamples=lazy(()=>import('./WorkedExamples'));
const ResearchDossiers=lazy(()=>import('./ResearchDossiers'));
const dataStudies=[
 {id:'rings',label:'卡西尼 · 土星环无线电掩星',href:'#/research?view=rings'},
 {id:'soho',label:'SOHO · 恢复日志与 EIT 影像',href:'#/research?view=soho'},
 {id:'tess',label:'TESS · 孔径与凌星光变',href:'#/research?view=tess'},
 {id:'space-weather',label:'GOES-18 / GFZ · 太阳与地磁观测',href:'#/research?view=space-weather'},
 {id:'apollo11',label:'Apollo 11 · 下降事件与通话',href:'#/research?view=apollo11'},
 {id:'landsat',label:'Landsat 7 · 遥感缺测',href:'#/research?view=data&case=landsat7'},
 {id:'aero',label:'NACA 0012 · 压力积分',href:'#/research?view=data&case=naca0012'},
 {id:'data',label:'MRO · 导航星历',href:'#/research?view=data'},
 {id:'galileo',label:'Galileo · 大气观测',href:'#/research?view=data&case=galileo-asi'}
];
function getView(){
 const p=new URLSearchParams(location.hash.split('?')[1]),view=p.get('view');
 if(p.has('topic')||view==='routes')return 'routes';
 if(view==='rings'||view==='soho'||view==='tess'||view==='apollo11'||view==='space-weather')return view;
 if(view==='data')return dataStudies.filter(s=>s.href.includes('view=data')).find(s=>new URLSearchParams(s.href.split('?')[1]).get('case')===p.get('case'))?.id||'data';
 return ['mission','estimation','thermal','examples'].includes(view||'')?view!:'index';
}
export default function ResearchWorkspace(props:{saved:string[];toggleSaved:(id:string)=>void;catalog:ResearchCatalog;onRead:(d:Detail)=>void;completed:string[]}){
 const [view,setView]=useState(getView);
 useEffect(()=>{const change=()=>{const next=getView();setView(next);if(next!==view)window.scrollTo({top:0,behavior:'instant'});};window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change);},[view]);
 const dataViews=dataStudies.map(d=>d.id),modelViews=['examples','thermal','estimation'];
 return <><label className="mobile-facet research-mobile-switch">研究工作区<select aria-label="选择研究工作区" value={view} onChange={e=>{const id=e.target.value;location.hash=dataStudies.find(s=>s.id===id)?.href || (id==='index'?'#/research':'#/research?view='+id)}}><option value="index">研究索引</option><option value="mission">任务解读</option><option value="routes">研究路线</option><optgroup label="公开数据">{dataStudies.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</optgroup><optgroup label="计算实验"><option value="examples">解析基准 · 换热与惯量</option><option value="thermal">轨道昼夜 · 热瞬态</option><option value="estimation">观测中断 · 滤波一致性</option></optgroup></select></label><nav className="research-view-switch" aria-label="研究内容类型"><a href="#/research" aria-current={view==='index'?'page':undefined}>研究索引<span>按题名或资料查找</span></a><a href="#/research?view=mission" aria-current={view==='mission'?'page':undefined}>任务解读<span>科学问题与系统设计</span></a><div className="research-nav-group" data-active={dataViews.includes(view)}><label htmlFor="research-data-nav">公开数据</label><select id="research-data-nav" value={dataViews.includes(view)?view:''} onChange={e=>{const study=dataStudies.find(d=>d.id===e.target.value);if(study)location.hash=study.href;}}><option value="" disabled>选择数据研究</option>{dataStudies.map(d=><option key={d.id} value={d.id}>{d.label}</option>)}</select></div><div className="research-nav-group" data-active={modelViews.includes(view)}><label htmlFor="research-model-nav">计算实验</label><select id="research-model-nav" value={modelViews.includes(view)?view:''} onChange={e=>{location.hash='/research?view='+e.target.value;}}><option value="" disabled>选择计算实验</option><option value="examples">解析基准 · 换热与惯量</option><option value="thermal">轨道昼夜 · 热瞬态</option><option value="estimation">观测中断 · 滤波一致性</option></select></div><a href="#/research?view=routes" aria-current={view==='routes'?'page':undefined}>研究路线<span>资料与实施计划</span></a></nav><Suspense fallback={<p className="content-wrap">正在加载研究内容…</p>}>{view==='rings'?<RingObservatory/>:view==='soho'?<SohoStudy/>:view==='tess'?<TessStudy/>:view==='space-weather'?<SpaceWeatherStudy/>:view==='apollo11'?<ApolloDescentStudy/>:view==='landsat'?<LandsatStudy/>:view==='mission'?<MissionStudy/>:view==='estimation'?<EstimatorStudy/>:view==='galileo'?<GalileoStudy/>:view==='thermal'?<ThermalCycleStudy/>:view==='index'?<StudyIndex saved={props.saved} toggle={props.toggleSaved}/>:view==='aero'?<AeroStudy/>:view==='data'?<DataStudy/>:view==='examples'?<WorkedExamples/>:<ResearchDossiers {...props}/>}</Suspense></>;
}
