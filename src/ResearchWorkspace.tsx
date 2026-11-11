import {lazy,Suspense,useEffect,useState} from 'react';
import type {ResearchCatalog} from './catalog';
import type {Detail} from './types';
import './research-navigation.css';
const MissionStudy=lazy(()=>import('./MissionStudy'));
const EstimatorStudy=lazy(()=>import('./EstimatorStudy'));
const GalileoStudy=lazy(()=>import('./GalileoStudy'));
const DataStudy=lazy(()=>import('./DataStudy'));
const AeroStudy=lazy(()=>import('./AeroStudy'));
const ThermalCycleStudy=lazy(()=>import('./ThermalCycleStudy'));
const StudyIndex=lazy(()=>import('./StudyIndex'));
const WorkedExamples=lazy(()=>import('./WorkedExamples'));
const ResearchDossiers=lazy(()=>import('./ResearchDossiers'));
const getView=()=>{const p=new URLSearchParams(location.hash.split('?')[1]);return p.get('view')==='mission'?'mission':p.get('view')==='estimation'?'estimation':p.get('view')==='thermal'?'thermal':p.has('topic')||p.get('view')==='routes'?'routes':p.get('view')==='examples'?'examples':p.get('view')==='data'?(p.get('case')==='naca0012'?'aero':p.get('case')==='galileo-asi'?'galileo':'data'):'index';};
export default function ResearchWorkspace(props:{catalog:ResearchCatalog;onRead:(d:Detail)=>void;completed:string[]}){
 const [view,setView]=useState(getView);
 useEffect(()=>{const change=()=>{const next=getView();setView(next);if(next!==view)window.scrollTo({top:0,behavior:'instant'});};window.addEventListener('hashchange',change);return()=>window.removeEventListener('hashchange',change);},[view]);
 const dataViews=['aero','data','galileo'],modelViews=['examples','thermal','estimation'];
 return <><nav className="research-view-switch" aria-label="研究内容类型"><a href="#/research" aria-current={view==='index'?'page':undefined}>研究索引<span>问题、输入与输出</span></a><a href="#/research?view=mission" aria-current={view==='mission'?'page':undefined}>任务解读<span>科学问题与系统设计</span></a><div className="research-nav-group" data-active={dataViews.includes(view)}><label htmlFor="research-data-nav">公开数据</label><select id="research-data-nav" value={dataViews.includes(view)?view:''} onChange={e=>{location.hash=e.target.value==='aero'?'/research?view=data&case=naca0012':e.target.value==='galileo'?'/research?view=data&case=galileo-asi':'/research?view=data';}}><option value="" disabled>选择数据研究</option><option value="aero">NACA 0012 · 压力积分</option><option value="data">MRO · 导航星历</option><option value="galileo">Galileo · 大气观测</option></select></div><div className="research-nav-group" data-active={modelViews.includes(view)}><label htmlFor="research-model-nav">计算实验</label><select id="research-model-nav" value={modelViews.includes(view)?view:''} onChange={e=>{location.hash='/research?view='+e.target.value;}}><option value="" disabled>选择计算实验</option><option value="examples">解析基准 · 换热与惯量</option><option value="thermal">轨道昼夜 · 热瞬态</option><option value="estimation">观测中断 · 滤波一致性</option></select></div><a href="#/research?view=routes" aria-current={view==='routes'?'page':undefined}>研究路线<span>资料与实施计划</span></a></nav><Suspense fallback={<p className="content-wrap">正在加载研究内容…</p>}>{view==='mission'?<MissionStudy/>:view==='estimation'?<EstimatorStudy/>:view==='galileo'?<GalileoStudy/>:view==='thermal'?<ThermalCycleStudy/>:view==='index'?<StudyIndex/>:view==='aero'?<AeroStudy/>:view==='data'?<DataStudy/>:view==='examples'?<WorkedExamples/>:<ResearchDossiers {...props}/>}</Suspense></>;
}
