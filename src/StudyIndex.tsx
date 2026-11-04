import {filterStudies} from './studyCatalog';
import {useState} from 'react';
import {ArrowRight,ArrowUpRight,Database,FileCode2,Search} from 'lucide-react';
import './study-index.css';


export default function StudyIndex(){
 const [filter,setFilter]=useState('全部'),[query,setQuery]=useState('');
 const results=filterStudies(filter,query);
 return <div className="study-index content-wrap">
  <header className="study-index-header"><div><span className="study-overline">RESEARCH DESK / 研究与算例</span><h1>数据、模型与复算</h1><p>读取仪器观测、气动力文件或轨道星历。也可以从已知解出发，检查时间步、观测几何和质量分布对结果的影响。</p></div><aside><Database size={22}/><strong>原始文件与计算约定</strong><p>公开数据保留来源和快照；构造算例说明假设。下载文件后可以独立计算。</p></aside></header>
  <div className="study-index-controls"><div role="group" aria-label="筛选研究类型">{['全部','公开数据','解析基准','估计与验证'].map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f}</button>)}</div><label><Search size={16}/><input aria-label="搜索研究与算例" placeholder="搜索气动力、轨道、传热…" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
  <div className="study-result-count" role="status">{results.length} 项可阅读或运行的研究</div>
  <div className="study-index-grid">{results.map(s=><article className={`study-index-card ${s.accent||''}`} key={s.id}><div className="study-card-meta"><span>{s.group} / {s.field}</span><span>{s.code?s.code:<FileCode2 size={17}/>}</span></div><h2><a href={s.href}>{s.title}<ArrowUpRight size={19}/></a></h2><p className="study-card-question">{s.question}</p><dl><div><dt>输入</dt><dd>{s.input}</dd></div><div><dt>计算内容</dt><dd>{s.output}</dd></div></dl><footer><span>{s.files}</span><a href={s.href}>打开研究<ArrowRight size={16}/></a></footer></article>)}</div>
  {!results.length&&<p className="study-empty">没有匹配的研究。可以清空搜索，或切换研究类型。</p>}
  <section className="study-next"><div><span className="study-overline">RESEARCH PLANS</span><h2>研究计划与工具链</h2><p>六条跨学科路线整理所需知识、输入资料与实施顺序；工具目录提供软件入口和起步说明。</p></div><a href="#/research?view=routes">查看研究路线<ArrowUpRight size={17}/></a><a href="#/resources">查找工具与数据<ArrowUpRight size={17}/></a></section>
 </div>;
}
