import {lazy,Suspense,useEffect,useMemo,useState} from 'react';
import {ArrowRight,ArrowUpRight,Bookmark,BookOpen,Check,GitBranch,Search} from 'lucide-react';
import type {KnowledgeGraphData,Lesson} from './types';
import {rankResearchSearch} from './researchSearch';
import './knowledge-directory.css';

const KnowledgeMap=lazy(()=>import('./KnowledgeMap'));
const readings=[
  {lesson:'flight-configuration',label:'飞行试验',question:'两套地面模拟器给出不同结果，怎样复查？',asset:'SOHO · 事故调查与载荷复验',href:'#/research?view=soho&stage=mode'},
  {lesson:'earth-observation-quality',label:'遥感影像',question:'哪些像元真的观测到了地表？',asset:'Landsat 7 · 五波段 GeoTIFF',href:'#/research?view=data&case=landsat7'},
  {lesson:'space-environment',label:'空间环境',question:'耀斑达到峰值时，地面磁场也在剧烈扰动吗？',asset:'GOES-18 与 GFZ · 分钟与三小时',href:'#/research?view=space-weather'},
  {lesson:'systems-engineering',label:'工程验收',question:'两帧温度一样，帧间的能量也一样吗？',asset:'AerospaceSimUE · 三份归档',href:'#/project?section=recording-comparison'}
];
type Props={lessons:Lesson[];graph:KnowledgeGraphData;onRead:(l:Lesson)=>void;saved:string[];toggle:(id:string)=>void;completed:string[];children:React.ReactNode};
export default function KnowledgeDirectory({lessons,graph,onRead,saved,toggle,completed,children}:Props){
  const read=()=>{const p=new URLSearchParams(location.hash.split('?')[1]);return {field:graph.domains.find(d=>d.label===p.get('field'))?.label||'全部',query:p.get('q')||''};};
  const [filters,setFilters]=useState(read),{field,query}=filters;
  const params=new URLSearchParams(location.hash.split('?')[1]),graphMode=params.get('view')==='graph',node=params.get('node');
  useEffect(()=>{const sync=()=>setFilters(read());window.addEventListener('hashchange',sync);return()=>window.removeEventListener('hashchange',sync);},[graph]);
  function address(field:string,q:string,graphView=false){
    const p=new URLSearchParams();if(graphView)p.set('view','graph');if(field!=='全部')p.set('field',field);if(q)p.set('q',q);
    return '#/knowledge'+(p.size?'?'+p.toString():'');
  }
  function update(field:string,q:string,typing=false){
    const href=address(field,q);setFilters({field,query:q});
    if(location.hash!==href){if(typing)history.replaceState(history.state,'',href);else location.hash=href;}
  }
  const entries=useMemo(()=>lessons.map(item=>({id:item.id,title:item.title,summary:item.summary,searchText:[item.category,...item.body,...(item.bodyHeadings||[]),item.formula||''].join(' '),label:item.category,item})),[lessons]);
  const results=useMemo(()=>rankResearchSearch(entries.filter(v=>field==='全部'||v.label===field),query),[entries,field,query]);
  return <div className="content-wrap inner-page knowledge-directory"><header className="kd-header"><div><span>研究笔记</span><h1>知识与方法</h1><p>查找一个工程问题，读它的建模假设、实际例子和原始资料。</p></div>
      <div className="kd-toggle" role="navigation" aria-label="知识浏览方式"><a href={address(field,query)} aria-current={!graphMode?'page':undefined}><BookOpen size={17}/>笔记目录</a><a href={address(field,query,true)} aria-current={graphMode?'page':undefined}><GitBranch size={17}/>知识图谱</a></div></header>
    {graphMode?<Suspense fallback={<p>正在读取概念关系…</p>}><KnowledgeMap key={node||'graph'} graph={graph} lessons={lessons} onRead={onRead} completed={completed} initialNode={node}/></Suspense>:<>
      <section className="kd-readings" aria-label="从具体问题开始">{readings.map(r=><article key={r.lesson}><small>{r.label}</small><h2>{r.question}</h2><a href={r.href}>{r.asset}<ArrowUpRight size={14}/></a><button onClick={()=>{const found=lessons.find(l=>l.id===r.lesson);if(found)onRead(found);}}>方法笔记 <ArrowRight size={14}/></button></article>)}</section>
      <div className="kd-library"><aside className="kd-fields"><h2>研究领域</h2><div role="group" aria-label="按研究领域筛选笔记">{['全部',...graph.domains.map(d=>d.label)].map(d=><button key={d} aria-pressed={field===d} onClick={()=>update(d,query)}>{d}<small>{d==='全部'?lessons.length:lessons.filter(l=>l.category===d).length}</small></button>)}</div></aside>
        <section className="kd-list"><div className="kd-find"><label><Search size={17}/><input aria-label="搜索知识库" value={query} placeholder="搜索术语、仪器或正文内容" onChange={e=>update(field,e.target.value,true)}/></label><span role="status">{results.length} 篇</span></div>
        {results.map(({item})=><article key={item.id}><div><small>{item.category} · {item.level}{completed.includes(item.id)&&<span><Check size={12}/>已读</span>}</small><button className="kd-title" onClick={()=>onRead(item)}><h3>{item.title}</h3><ArrowUpRight size={16}/></button><p>{item.summary}</p></div>
          <button className="kd-save" onClick={()=>toggle(item.id)} aria-label={(saved.includes(item.id)?'取消收藏':'收藏')+item.title} aria-pressed={saved.includes(item.id)}><Bookmark size={16} fill={saved.includes(item.id)?'currentColor':'none'}/></button></article>)}
        {!results.length&&<div className="kd-empty"><p>当前领域没有匹配的笔记。</p><button onClick={()=>update('全部','')}>查看全部笔记</button></div>}</section></div>
    </>}
    <details className="kd-records"><summary>学习记录与备份 <span>{completed.length} 篇已读</span></summary>{children}</details>
  </div>;
}
