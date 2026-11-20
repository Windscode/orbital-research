import {useEffect,useRef,useState} from 'react';
import {ArrowRight,ArrowUpRight,Bookmark,Check,GitCompareArrows,Layers3,Search,X} from 'lucide-react';
import ToolSelectionGuide,{toolTasks} from './ToolSelectionGuide';
import {accessLabels,resourceAccess} from './resourceAccess';
import {rankResearchSearch} from './researchSearch';
import {isApplicationEvidence} from './UsageEvidence';
import {directoryCategories as categories,directoryDefaults as defaults,readToolRoute,toolDirectoryHash} from './toolDirectoryRoute';
import type {DirectoryFilters} from './toolDirectoryRoute';
import type {Resource} from './types';

const pageSize=18;
const taskIds=toolTasks.map(task=>task.id);
function comparisonSources(resource:Resource){
  const evidence=resource.usageEvidence??[];
  const applications=evidence.filter(isApplicationEvidence);
  if(applications.length)return <ul>{applications.map(e=><li key={e.sourceUrl}><a href={e.sourceUrl} target="_blank" rel="noreferrer">{e.organization} · {e.evidenceType}</a><p>{e.context}</p></li>)}</ul>;
  const platform=evidence.filter(e=>e.evidenceType==='相关软件平台案例');
  if(platform.length)return <>任务资料确认使用所属软件平台，未明确是否用了此附加模块。<ul>{platform.map(e=><li key={e.sourceUrl}><a href={e.sourceUrl} target="_blank" rel="noreferrer">{e.organization}</a></li>)}</ul></>;
  return <ul>{evidence.map(e=><li key={e.sourceUrl}><a href={e.sourceUrl} target="_blank" rel="noreferrer">{e.organization} · {e.evidenceType}</a><p>{e.context}</p></li>)}</ul>;
}
const comparisonRows:{name:string;value:(r:Resource)=>React.ReactNode}[]=[
  {name:'工程阶段',value:r=>r.workflow?.join(' / ')||r.category},
  {name:'输入',value:r=>r.inputs||'参见原始文档'},
  {name:'输出',value:r=>r.outputs||'参见原始文档'},
  {name:'许可',value:r=>r.license},
  {name:'语言与接口',value:r=>r.language},
  {name:'适用边界',value:r=>r.limitations||'参见原始文档'},
  {name:'应用资料',value:comparisonSources}
];
export default function ResourceDirectory({resources,onRead,saved,toggle}:{resources:Resource[];onRead:(r:Resource)=>void;saved:string[];toggle:(id:string)=>void}){
  const [route,setRoute]=useState(()=>readToolRoute(location.hash,taskIds,resources.map(r=>r.id)));
  const {task,filters,compare,showCompare}=route;
  const [limit,setLimit]=useState(pageSize);
  const comparisonRef=useRef<HTMLElement>(null);
  const focusComparison=()=>{comparisonRef.current?.focus({preventScroll:true});comparisonRef.current?.scrollIntoView({behavior:'instant',block:'start'});};
  useEffect(()=>{if(showCompare)focusComparison();},[showCompare]);
  useEffect(()=>{
    const sync=()=>setRoute(readToolRoute(location.hash,taskIds,resources.map(r=>r.id)));
    window.addEventListener('hashchange',sync);window.addEventListener('popstate',sync);
    return()=>{window.removeEventListener('hashchange',sync);window.removeEventListener('popstate',sync);};
  },[resources]);
  useEffect(()=>{setLimit(pageSize);},[task,filters.category,filters.access,filters.query,filters.depth,filters.applications]);
  function writeState(nextFilters:DirectoryFilters,nextCompare:string[],show:boolean,replace=false){
    const hash=toolDirectoryHash(location.hash,nextFilters,nextCompare,show);
    if(hash!==location.hash){if(replace)history.replaceState(history.state,'',hash);else history.pushState(null,'',hash);}
    setRoute({task,filters:nextFilters,compare:nextCompare,showCompare:show});
  }
  function filter<K extends keyof DirectoryFilters>(key:K,value:DirectoryFilters[K]){writeState({...filters,[key]:value},compare,showCompare,key==='query'&&!!filters.query);}
  function reset(){writeState(defaults,compare,showCompare);}
  const selectedTask=toolTasks.find(t=>t.id===task);
  const filtered=resources.filter(r=>(!selectedTask||selectedTask.tools.includes(r.id))&&
    (filters.depth==='全部内容'||(filters.depth==='含操作步骤'?!!r.starterWorkflow?.length:!r.starterWorkflow?.length))&&
    (filters.category==='全部'||r.category===filters.category)&&
    (filters.access==='全部许可'||accessLabels[resourceAccess(r)]===filters.access)&&
    (!filters.applications||r.usageEvidence?.some(isApplicationEvidence)));
  const results=rankResearchSearch(filtered.map(r=>({...r,label:r.kind,searchText:[r.id,r.category,r.kind,r.details,r.language,r.license,r.inputs,r.outputs,r.limitations,...(r.starterWorkflow||[]),...(r.selectionQuestions||[]),...r.tags,...(r.workflow||[]),...(r.usageEvidence||[]).map(e=>e.organization+' '+e.context)].join(' ')})),filters.query);
  const comparing=compare.map(id=>resources.find(r=>r.id===id)).filter((r):r is Resource=>!!r);
  function toggleCompare(id:string){
    const next=compare.includes(id)?compare.filter(x=>x!==id):[...compare,id].slice(0,3);
    writeState(filters,next,next.length>=2&&showCompare);
  }
  const hasFilters=Object.keys(defaults).some(k=>filters[k as keyof typeof defaults]!==defaults[k as keyof typeof defaults]);
  return <>
    <ToolSelectionGuide selected={task} resources={resources} onRead={onRead}/>
    <div className="directory-filters resource-page-filters">
      <div className="filter-chips" role="group" aria-label="工具领域">{categories.map(c=><button key={c} className={filters.category===c?'selected':''} aria-pressed={filters.category===c} onClick={()=>filter('category',c)}>{c}</button>)}</div>
      <div className="directory-controls">
        <select aria-label="工具许可筛选" value={filters.access} onChange={e=>filter('access',e.target.value)}>{['全部许可',...Object.values(accessLabels)].map(l=><option key={l}>{l}</option>)}</select>
        <select aria-label="资源内容深度" value={filters.depth} onChange={e=>filter('depth',e.target.value)}>{['全部内容','含操作步骤','资源索引'].map(d=><option key={d}>{d}</option>)}</select>
        <select aria-label="机构应用资料筛选" value={filters.applications?'case':'all'} onChange={e=>filter('applications',e.target.value==='case')}><option value="all">全部资料类型</option><option value="case">有任务或机构应用资料</option></select>
        <label className="inline-search"><Search size={15}/><input aria-label="搜索工具与数据" placeholder="名称、文件格式或应用机构" value={filters.query} onChange={e=>filter('query',e.target.value)}/></label>
      </div>
    </div>
    <div className="results-heading"><span aria-live="polite">{selectedTask?selectedTask.title+' · ':''}{results.length} 个匹配资源</span>{hasFilters&&<button onClick={reset}>清除目录筛选</button>}</div>
    <div className="resource-grid expanded-resources">{results.slice(0,limit).map(r=>{
      const evidence=r.usageEvidence?.find(isApplicationEvidence);
      return <article key={r.id} className="resource-card">
        <div className="resource-card-top"><span className="resource-icon"><Layers3 size={25} strokeWidth={1.2}/></span><button className={'icon-button '+(saved.includes(r.id)?'is-saved':'')} onClick={()=>toggle(r.id)} aria-label={(saved.includes(r.id)?'取消收藏':'收藏')+r.title}><Bookmark size={16} fill={saved.includes(r.id)?'currentColor':'none'}/></button></div>
        <div className="resource-detail-level">{r.starterWorkflow?.length?'含操作步骤':'资源索引'}</div>
        <div className="resource-type">{r.kind}<span>{accessLabels[resourceAccess(r)]}</span></div>
        <button className="title-button" onClick={()=>onRead(r)}><h3>{r.title}<ArrowUpRight size={17}/></h3></button>
        <p>{r.summary}</p>
        <div className="resource-flow">{(r.workflow||r.tags).slice(0,3).map(s=><span key={s}>{s}</span>)}</div>
        {r.inputs&&<dl className="resource-io"><dt>输入</dt><dd>{r.inputs}</dd><dt>输出</dt><dd>{r.outputs}</dd></dl>}
        {evidence&&<details className="resource-case-note" open={filters.applications||undefined} key={'record-'+Number(filters.applications)}><summary><Check size={14}/>工程记录 · {evidence.organization}</summary><p>{evidence.context}</p><a href={evidence.sourceUrl} target="_blank" rel="noreferrer">阅读任务原文<ArrowUpRight size={13}/></a></details>}
        <div className="resource-bottom"><button className="text-link" onClick={()=>onRead(r)}>{r.starterWorkflow?.length?'查看步骤与来源':'查看资源与文档'}<ArrowRight size={14}/></button><button className={compare.includes(r.id)?'compare active':'compare'} disabled={!compare.includes(r.id)&&compare.length>=3} onClick={()=>toggleCompare(r.id)} aria-label={r.title+' 对比'} aria-pressed={compare.includes(r.id)}>{compare.includes(r.id)?<Check size={13}/>:<GitCompareArrows size={13}/>}对比</button></div>
      </article>;
    })}</div>
    {results.length===0&&<div className="empty-state resource-directory-empty"><Search size={28}/><p>当前条件下没有匹配资源。</p>{hasFilters&&<button onClick={reset}>清除目录筛选</button>}{selectedTask&&<a href="#/resources">浏览全部任务</a>}</div>}
    {results.length>limit&&<div className="load-more"><button className="button secondary" onClick={()=>setLimit(limit+pageSize)}>继续展开工具目录 <span>还有 {results.length-limit} 项</span><ArrowRight size={16}/></button></div>}
    {compare.length>0&&<div className="comparison-dock" aria-label="已选对比工具"><div className="resource-selected-tools">{comparing.map(r=><button key={r.id} aria-label={'从对比移除'+r.title} onClick={()=>toggleCompare(r.id)}>{r.title}<X size={12}/></button>)}</div>{compare.length<2?<span className="tool-comparison-hint">再选一个工具即可对比</span>:<button className="button primary" onClick={()=>showCompare?focusComparison():writeState(filters,compare,true)}>比较 {compare.length} 个工具</button>}<button className="icon-button" aria-label="清空工具对比" onClick={()=>writeState(filters,[],false)}><X size={17}/></button></div>}
    {showCompare&&comparing.length>=2&&<section ref={comparisonRef} tabIndex={-1} aria-label="工具能力对比" className="atlas-comparison tool-compare-panel"><div><h3>工具能力对比</h3><button className="icon-button" onClick={()=>writeState(filters,compare,false)} aria-label="关闭工具对比"><X size={18}/></button></div><div className="comparison-scroll"><table><thead><tr><th scope="col">选型依据</th>{comparing.map(r=><th scope="col" key={r.id}>{r.title}</th>)}</tr></thead><tbody>{comparisonRows.map(row=><tr key={row.name}><th scope="row">{row.name}</th>{comparing.map(r=><td key={r.id}>{row.value(r)}</td>)}</tr>)}</tbody></table></div></section>}
  </>;
}
