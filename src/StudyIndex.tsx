import {filterStudies,studies} from './studyCatalog';
import {useEffect,useState} from 'react';
import {ArrowRight,ArrowUpRight,Search} from 'lucide-react';
import './study-index.css';


const groups=['全部','任务与系统','公开数据','解析基准','估计与验证'];
function readFilters(){
 const p=new URLSearchParams(location.hash.split('?')[1]),type=p.get('type')||'全部';
 return {type:groups.includes(type)?type:'全部',q:p.get('q')||''};
}
export default function StudyIndex({saved,toggle}:{saved:string[];toggle:(id:string)=>void}){
 const [filters,setFilters]=useState(readFilters),{type:filter,q:query}=filters;
 useEffect(()=>{const restore=()=>setFilters(readFilters());window.addEventListener('hashchange',restore);return()=>window.removeEventListener('hashchange',restore);},[]);
 function update(type:string,q:string,replace=false){const p=new URLSearchParams();if(type!=='全部')p.set('type',type);if(q)p.set('q',q);const address='#/research'+(p.size?'?'+p:'');setFilters({type,q});if(location.hash!==address){if(replace)history.replaceState(history.state,'',address);else location.hash=address;}}

 const results=filterStudies(filter,query);
 return <div className="study-index content-wrap">
  <header className="study-index-header"><div><span className="study-overline">ORBITAL / RESEARCH</span><h1>研究专题</h1><p>读任务档案、检查观测文件，或用公开基准检验自己的模型。每篇列出用到的资料和可以核对的结果。</p></div></header>
  <div className="study-index-controls"><div role="group" aria-label="筛选研究类型">{groups.map(f=><button key={f} aria-pressed={filter===f} onClick={()=>update(f,query)}>{f} <small>{f==='全部'?studies.length:studies.filter(s=>s.group===f).length}</small></button>)}</div><label><Search size={16}/><input aria-label="搜索研究与算例" placeholder="搜索任务、仪器、气动力、轨道…" value={query} onChange={e=>update(filter,e.target.value,true)}/></label></div>
  <div className="study-shortcuts"><span>从手边的资料找</span>{[['FITS 影像或事件表','FITS'],['任务通话','通话'],['地心星历','地心'],['板上测点','测点']].map(([title,q])=><button aria-pressed={query===q&&filter==='全部'} key={q} onClick={()=>update('全部',q)}>{title}</button>)}{(query||filter!=='全部')&&<button className="study-clear" onClick={()=>update('全部','')}>清除筛选</button>}</div>
  <div className="study-result-count" role="status">{results.length} 项可阅读或运行的研究</div>
  <div className="study-index-grid">{results.map(s=><article className={`study-index-card ${s.accent||''}`} key={s.id}><div className="study-card-meta"><span>{s.group} / {s.field}</span><button className="study-bookmark" aria-label={s.title+' · '+(saved.includes('study-'+s.id)?'移出阅读队列':'加入阅读队列')} aria-pressed={saved.includes('study-'+s.id)} onClick={()=>toggle('study-'+s.id)}>{saved.includes('study-'+s.id)?'已收藏':'收藏'}</button></div><h2><a href={s.href}>{s.title}<ArrowUpRight size={19}/></a></h2><p className="study-card-question">{s.question}</p><dl><div><dt>{s.group==='任务与系统'||s.group==='公开数据'?'使用资料':'输入'}</dt><dd>{s.input}</dd></div><div><dt>{s.group==='任务与系统'?'阅读重点':s.group==='公开数据'?'可以检查':'计算结果'}</dt><dd>{s.output}</dd></div></dl><footer><span>{s.files}</span><a href={s.href}>打开研究<ArrowRight size={16}/></a></footer></article>)}</div>
  {!results.length&&<p className="study-empty">没有匹配的研究。可以清空搜索，或切换研究类型。</p>}
  <section className="study-next"><div><span className="study-overline">RESEARCH PLANS</span><h2>研究计划与工具链</h2><p>六条研究路线列出所需知识、输入文件和验收条件。工具目录可按工作任务筛选软件。</p></div><a href="#/research?view=routes">查看研究路线<ArrowUpRight size={17}/></a><a href="#/resources">查找工具与数据<ArrowUpRight size={17}/></a></section>
 </div>;
}
