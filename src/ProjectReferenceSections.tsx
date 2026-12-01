import {useEffect,useRef,useState} from 'react';
import {ArrowRight,ArrowUpRight,ChevronDown,FileCode2,Search} from 'lucide-react';
import report from '../research/project-deep-dive.json';
import fieldReview from '../research/project-review-v17.json';
import boardReview from '../research/project-review-v18.json';
import recordingReview from '../research/project-review-v19.json';
import earlier from '../research/project-review-v20.json';
import latest from '../research/project-review-v21.json';

const statusLabels: Record<string,string> = {
  implemented:'源码已实现','test-code':'测试代码',recorded:'运行记录',planned:'拟做实验','not-found':'待确认',
};
const newEvidence = [...latest.evidence,...earlier.evidence,...recordingReview.evidence,...boardReview.evidence,...fieldReview.evidence];
const evidence = [...newEvidence,...report.evidence.map(record=>({...record,section:''}))];

function Status({value}:{value:string}) {
  return <span className={`proj-status ${value}`}>{statusLabels[value] || value}</span>;
}

function Heading({title,description}:{title:string;description:string}) {
  return <header className="proj-heading"><div><h2>{title}</h2><p>{description}</p></div></header>;
}

function EvidenceLinks({ids}:{ids:string[]}) {
  return <div className="proj-refs pc-refs"><FileCode2 size={14}/>{ids.map(id=>
    <a key={id} href={'#/project?section=evidence&entry=' + encodeURIComponent(id)}>
      {evidence.find(record=>record.id===id)?.title || id}<ArrowUpRight size={12}/>
    </a>
  )}</div>;
}

type ChartData = {
  xLabel:string;yLabel:string;reference?:number;
  series:{label:string;points:{x:number;y:number}[]}[];
};

function RecordChart({chart}:{chart:ChartData}) {
  const points = chart.series.flatMap(series=>series.points);
  const xValues = points.map(p=>p.x);
  const yValues = points.map(p=>p.y);
  if (chart.reference !== undefined) yValues.push(chart.reference);
  const xMin=Math.min(...xValues),xMax=Math.max(...xValues),yMin=Math.min(...yValues),yMax=Math.max(...yValues);
  const x=(value:number)=>76+(value-xMin)/(xMax-xMin||1)*440;
  const y=(value:number)=>192-(value-yMin)/(yMax-yMin||1)*140;
  const fmt=(value:number)=>Math.abs(value)<.01 && value!==0 ? value.toExponential(3) : value.toFixed(6);
  return <figure className="proj-record-chart">
    <figcaption>{chart.yLabel}随{chart.xLabel}的变化</figcaption>
    <svg viewBox="0 0 560 245" role="img" aria-label={`${chart.xLabel}与${chart.yLabel}的历史记录，图下附有数值表`}>
      {[0,.5,1].map(fraction=>{
        const tick=yMin+fraction*(yMax-yMin);
        return <g key={fraction}><path d={`M76 ${y(tick)}H516`} stroke="#c7d5ca" strokeDasharray="3 4"/>
          <text x="66" y={y(tick)+4} textAnchor="end" fill="#536555" fontSize="10">{fmt(tick)}</text></g>;
      })}
      {chart.reference!==undefined && <path d={`M76 ${y(chart.reference)}H516`} stroke="#a26a3c" strokeDasharray="6 4"/>}
      {chart.series.map(s=><g key={s.label}>
        <polyline points={s.points.map(p=>`${x(p.x)},${y(p.y)}`).join(' ')} stroke="#396747" strokeWidth="2" fill="none"/>
        {s.points.map(p=><g key={p.x}><circle cx={x(p.x)} cy={y(p.y)} r="4" fill="#396747"/>
          <text x={x(p.x)} y="214" textAnchor="middle" fill="#526b5f" fontSize="11">{p.x}</text></g>)}
      </g>)}
      <text x="296" y="237" textAnchor="middle" fill="#647568" fontSize="10">{chart.xLabel}</text>
    </svg>
    <details><summary>数值记录 <ChevronDown size={13}/></summary>
      <table><thead><tr><th>{chart.xLabel}</th><th>{chart.yLabel}</th></tr></thead>
        <tbody>{points.map((p,i)=><tr key={i}><td>{p.x}</td><td>{p.y}</td></tr>)}</tbody>
      </table>
      {chart.reference!==undefined && <p>虚线标记独立积分参考值 {chart.reference}。实线连接离散记录。</p>}
    </details>
  </figure>;
}

function Architecture() {
  const [index,setIndex]=useState(0);
  const layer=report.architecture[index];
  return <section id="project-architecture">
    <Heading title="软件架构" description="沿一份输入从几何定义追到 Unreal 回放。选择一层查看它接收的数据、负责的计算和交出的结果。"/>
    <div className="proj-architecture">
      <div className="proj-layer-tabs" role="group" aria-label="架构层选择">
        {report.architecture.map((item,i)=><button key={item.id} className={i===index?'active':''} onClick={()=>setIndex(i)} aria-pressed={i===index}>
          <div><strong>{item.title}</strong><small>{item.subtitle}</small></div><ArrowRight size={17}/>
        </button>)}
      </div>
      <article className="proj-layer-detail" aria-live="polite"><h3>{layer.title}</h3><p>{layer.role}</p>
        <div className="proj-io"><div><span>输入</span>{layer.inputs.map(s=><p key={s}>{s}</p>)}</div>
          <ArrowRight size={22}/><div><span>输出</span>{layer.outputs.map(s=><p key={s}>{s}</p>)}</div></div>
        <ul>{layer.details.map(s=><li key={s}>{s}</li>)}</ul><EvidenceLinks ids={layer.evidenceIds}/>
      </article>
    </div>
  </section>;
}

function Pipeline() {
  const [index,setIndex]=useState(0);
  const step=report.pipeline[index];
  return <section id="project-pipeline">
    <Heading title="从任务输入到遥测回放" description="选择运行阶段，检查谁提供本步初态、谁能提交新状态，以及遥测最终记录了什么。"/>
    <div className="proj-pipeline"><div className="proj-pipeline-track" role="group" aria-label="仿真流程步骤">
      {report.pipeline.map((item,i)=><button className={index===i?'active':''} onClick={()=>setIndex(i)} key={item.id} aria-pressed={index===i}>
        <span>{item.order}</span><strong>{item.title}</strong><ArrowRight size={14}/>
      </button>)}
    </div><div className="proj-pipeline-detail" aria-live="polite"><div><h3>{step.title}</h3><p>{step.operation}</p></div>
      <dl><dt>输入</dt><dd>{step.input}</dd><dt>输出</dt><dd>{step.output}</dd><dt>检查内容</dt><dd>{step.inspect}</dd></dl>
    </div><EvidenceLinks ids={step.evidenceIds}/></div>
  </section>;
}

function Models() {
  return <section id="project-topics">
    <Heading title="物理模型与数值求解" description="打开一个模型可查状态量、离散方式、边界条件和对应的代码记录。"/>
    <div className="proj-topics">{report.deepTopics.map((t,i)=><details key={t.id} open={i===0}>
      <summary><div><h3>{t.title}</h3><p>{t.summary}</p></div><Status value={t.status}/><ChevronDown size={17}/></summary>
      <div className="proj-topic-body">{t.equation && <pre>{t.equation}</pre>}
        <div className="proj-topic-points">{t.points.map(p=><article key={p.title}><h4>{p.title}</h4><p>{p.detail}</p></article>)}</div>
        <div className="proj-scope"><strong>适用范围</strong><ul>{t.limits.map(s=><li key={s}>{s}</li>)}</ul></div>
        <EvidenceLinks ids={t.evidenceIds}/>
      </div>
    </details>)}</div>
  </section>;
}

function Scenarios() {
  const [index,setIndex]=useState(0);
  const scene=report.scenarios[index];
  return <section id="project-scenarios"><Heading title="研究场景" description="沿项目中的调用路径阅读输入、操作顺序和可观察结果。"/>
    <div className="proj-scenario-picker" role="group" aria-label="研究场景选择">
      {report.scenarios.map((item,i)=><button key={item.id} className={index===i?'active':''} aria-pressed={index===i} onClick={()=>setIndex(i)}>{item.title}</button>)}
    </div>
    <article className="proj-scenario" aria-live="polite">
      <div className="proj-scenario-intro"><Status value={scene.status}/><h3>{scene.title}</h3><p>{scene.question}</p>
        <h4>可观察量</h4><div className="proj-observables">{scene.observables.map(s=><span key={s}>{s}</span>)}</div></div>
      <ol>{scene.steps.map((s,i)=><li key={s.title}><span>{i+1}</span><div><h4>{s.title}</h4><p>{s.detail}</p></div></li>)}</ol>
      <div className="proj-scope"><strong>场景限制</strong>{scene.limits.map(s=><p key={s}>{s}</p>)}</div>
      <EvidenceLinks ids={scene.evidenceIds}/>
    </article>
  </section>;
}

function Validation() {
  const [filter,setFilter]=useState('all');
  return <section id="project-validation"><Heading title="验证与对照数据" description="承压试验可核对同一载荷在峰前与峰后的两组位移；摆架可回查论文里的六次释放和两档网格；板卡记录可追到器件和采样时刻。运行结果和测试用例分别列出。"/>
    <div className="proj-validation-filter" role="group" aria-label="验证证据类型">
      {[['all','全部'],['recorded','运行记录'],['test-code','测试代码']].map(([id,label])=><button key={id} onClick={()=>setFilter(id)} aria-pressed={filter===id} className={filter===id?'active':''}>{label}</button>)}
    </div>
    <div className="pc-latest-validations">{newEvidence.filter(e=>filter==='all'||e.status===filter).map(e=><a key={e.id} href={'#/project?section='+e.section}>
      <strong>{e.title}</strong><span>{e.detail}</span><ArrowUpRight size={16}/></a>)}</div>
    <div className="proj-validations">{report.validation.filter(v=>filter==='all'||v.status===filter).map(v=>
      <article key={v.id}><Status value={v.status}/><h3>{v.title}</h3><p>{v.method}</p>
        {v.chart && <RecordChart chart={v.chart}/>}<ul>{v.assertions.map(s=><li key={s}>{s}</li>)}</ul>
        <div className="proj-record-result"><strong>记录结论</strong><p>{v.result}</p></div>
        <p className="proj-record-scope">{v.scope}</p><small>{v.sourceIdentity}</small><EvidenceLinks ids={v.evidenceIds}/>
      </article>
    )}</div>
  </section>;
}

function Evidence({entry}:{entry:string}) {
  const [query,setQuery]=useState('');
  const linked=useRef<HTMLDetailsElement>(null);
  const matched=evidence.filter(e=>[e.title,e.id,e.detail].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  useEffect(()=>{
    const target=linked.current;
    if (target) {
      target.open=true;
      target.scrollIntoView({block:'center',behavior:'instant'});
      target.querySelector('summary')?.focus({preventScroll:true});
    }
  },[entry]);
  return <section id="project-evidence"><Heading title="实现与记录索引" description="按模块查找一项结论，展开可查其依据与适用范围。"/>
    <label className="proj-evidence-search"><Search size={17}/><input aria-label="筛选项目实现说明" placeholder="搜索摆架、密度、温度场、积分器…" value={query} onChange={event=>setQuery(event.target.value)}/>
      <span>{matched.length} / {evidence.length}</span></label>
    <div className="proj-evidence-list">{matched.map(e=>
      <details key={e.id} id={'evidence-'+e.id} ref={e.id===entry?linked:undefined}>
        <summary><FileCode2 size={18}/><h3>{e.title}</h3><Status value={e.status}/><ChevronDown size={16}/></summary>
        <div><p>{e.detail}</p>{e.section && <a href={'#/project?section='+e.section}>查看对应的工程记录 <ArrowUpRight size={14}/></a>}</div>
      </details>
    )}{matched.length===0 && <p className="proj-empty">没有匹配的条目。可改用“材料”“回滚”或“摘要”等词。</p>}</div>
  </section>;
}

function Limits() {
  return <section id="project-limitations" className="proj-future"><div>
    <Heading title="工程范围" description={'下列条目保留 '+report.reviewedAt+' 版工程背景。此后的器件测点、接合换热以及 12 月摆架实测的适用范围，可在对应手记中核查。'}/>
    <a href="#/project?section=swing-inertia" className="pc-limits-link">地面摆架的两轴观测与材料假设 <ArrowUpRight size={14}/></a>
    {report.limitations.map(item=><details key={item.id}><summary>{item.title}<ChevronDown size={14}/></summary>
      <p>{item.detail}</p><EvidenceLinks ids={item.evidenceIds}/></details>)}</div><div>
    <Heading title="拟做实验" description="这些研究安排保留问题、方法和需要准备的条件。"/>
    {report.nextExperiments.map(item=><details key={item.id}><summary>{item.title}<ChevronDown size={14}/></summary>
      <p>{item.question}</p><dl><dt>方法</dt><dd>{item.method}</dd><dt>验收</dt><dd>{item.acceptance}</dd><dt>前置条件</dt><dd>{item.prerequisites.join('，')}</dd></dl>
      <EvidenceLinks ids={item.evidenceIds}/></details>)}</div>
  </section>;
}

export default function ProjectReferenceSections({section,entry}:{section:string;entry:string}) {
  const panels:Record<string,React.ReactNode>={
    architecture:<Architecture/>,pipeline:<Pipeline/>,topics:<Models/>,scenarios:<Scenarios/>,
    validation:<Validation/>,evidence:<Evidence key={entry} entry={entry}/>,limitations:<Limits/>
  };
  return <div className="pc-library">{panels[section]}
    <p className="pc-archive-date">架构及历史条目按 {report.reviewedAt} 版归档，新增案例核对至 {latest.reviewedOn}。各项数值见条目所列的原记录日期。</p>
  </div>;
}
