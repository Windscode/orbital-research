import {lazy,Suspense,useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {ArrowDownToLine,ArrowRight,ArrowUpRight,BookOpen,Layers3,NotebookPen,ScanLine} from 'lucide-react';
import {ArchiveIdentityCase,RunTimeline,ThermalMemoryCase} from './ProjectEngineeringCases';
import review from '../research/project-review-v17.json';
import './project-casebook.css';

const ConductorStudy = lazy(()=>import('./ProjectConductorStudy'));
const HistoricalMaterials = lazy(()=>import('./ProjectMaterialStudy'));
const HistoricalPhysics = lazy(()=>import('./ProjectTechnical'));
const HistoricalFigure = lazy(()=>import('./ProjectTechnical').then(module=>({default:module.ProjectSystemFigure})));
const ReferenceSections = lazy(()=>import('./ProjectReferenceSections'));

const groups = [
  {label:'项目概况',icon:NotebookPen,sections:[{id:'overview',label:'项目概况'}]},
  {label:'工程记录',icon:BookOpen,sections:[
    {id:'thermal-memory',label:'温度场与内存'}, {id:'file-identity',label:'文件摘要与装配'},
    {id:'conductors',label:'电芯互连'}, {id:'material',label:'材料与初温'}, {id:'technical',label:'电热、流体与接触'},
  ]},
  {label:'软件架构',icon:Layers3,sections:[
    {id:'architecture',label:'模块与接口'}, {id:'pipeline',label:'仿真流程'}, {id:'topics',label:'模型参考'}, {id:'scenarios',label:'研究场景'},
  ]},
  {label:'验证与依据',icon:ScanLine,sections:[
    {id:'validation',label:'运行和测试'}, {id:'evidence',label:'实现说明'}, {id:'limitations',label:'范围与后续实验'},
  ]},
];

function projectHref(section:string) {
  return section==='overview' ? '#/project' : '#/project?section='+encodeURIComponent(section);
}

function subscribe(notify:()=>void) {
  window.addEventListener('hashchange',notify);
  window.addEventListener('popstate',notify);
  return ()=>{
    window.removeEventListener('hashchange',notify);
    window.removeEventListener('popstate',notify);
  };
}

const getProjectHash=()=>location.hash;
const otherCases=[
  {id:'file-identity',date:'2026-11-17',title:'一次读了 44 分钟才发现的文件错配',
    text:'沿三份运行记录找到 ZIP 和 JSON 的引用错误，下载同内容的小样本，用浏览器核对两个摘要。'},
  {id:'conductors',date:'2026-11-11',title:'电池组的二十件互连导体各自发了多少热',
    text:'从七个并联组的连接图选择一组，按件查看 0.1 s 条件计算的焦耳热与端面电功校验。'},
  {id:'material',date:'2026-11-04',title:'材料数据怎样落到支承板的每一个温度节点',
    text:'从材料比热的温度插值，到 33,379 个自由度的非均匀初温与整份装配的读入记录。'},
];

function ProjectOverview() {
  return <>
    <section className="pc-masthead">
      <div><p className="pc-dateline">个人研究项目 · C++20 / Unreal Engine 5</p><h1>Aerospace<wbr/>SimUE</h1>
        <h2>从实体装配到多物理场仿真</h2>
        <p>一块支承板进入仿真，需要带上自己的网格、材料、安装位置和边界条件。AerospaceSimUE 把这些输入交给 C++ 物理内核，让热、电和力学模块在同一份装配上计算，再把运行结果交给 Unreal 展示与回放。</p>
        <div className="pc-leading-links"><a href={projectHref('thermal-memory')}>阅读温度场调试记录<ArrowRight size={16}/></a>
          <a href={projectHref('architecture')}>查看模块与接口<ArrowUpRight size={15}/></a></div>
      </div><RunTimeline/>
    </section>
    <section className="pc-overview-body">
      <div><h2>工程手记</h2><div className="pc-case-rows">{otherCases.map(item=><a key={item.id} href={projectHref(item.id)}>
        <time dateTime={item.date}>{item.date.replaceAll('-','.')}</time>
        <div><h3>{item.title}</h3><p>{item.text}</p></div><ArrowUpRight size={17}/>
      </a>)}</div></div>
      <aside className="pc-overview-aside"><h2>怎样读这个项目</h2>
        <p>代码里有一条调用路径、一个小模型通过了对照、完整装配成功读入，分别回答不同的问题。沿以下两个入口，可以核查某一项结果究竟覆盖到了哪一步。</p>
        <a href={projectHref('pipeline')}>跟一次仿真步，看状态如何提交<ArrowRight size={15}/></a>
        <a href={projectHref('validation')}>查运行输入、断言与原始数值<ArrowRight size={15}/></a>
        <p className="pc-aside-scope">目前有装配读入、局部多物理场计算和有限工况的验证记录。完整任务的连续运行仍在研究中。</p>
      </aside>
    </section>
  </>;
}

export default function ProjectShowcase() {
  const hash=useSyncExternalStore(subscribe,getProjectHash);
  const parameters=new URLSearchParams(hash.split('?')[1]);
  const requested=parameters.get('section') || 'overview';
  const group=groups.find(item=>item.sections.some(section=>section.id===requested)) || groups[0];
  const selected=group.sections.find(item=>item.id===requested) || group.sections[0];
  const section=selected.id;
  const entry=parameters.get('entry') || '';
  const current=useRef(section);
  const main=useRef<HTMLDivElement>(null);
  const [exporting,setExporting]=useState(false);
  const [notice,setNotice]=useState('');

  useEffect(()=>{
    const changed=current.current!==section;
    current.current=section;
    if (changed && !(section==='evidence' && entry)) {
      window.scrollTo({top:0,behavior:'instant'});
      main.current?.focus({preventScroll:true});
    }
  },[section,entry]);

  async function download() {
    if (exporting) return;
    setExporting(true);setNotice('');
    try {
      const [{default:report},{default:conductors},{default:materials},{default:technical}]=await Promise.all([
        import('../research/project-deep-dive.json'),import('../research/project-review-v16.json'),
        import('../research/project-review-v15.json'),import('../research/project-technical-v11.json'),
      ]);
      const {siteCorrections:conductorEdits,presentationRecommendations:editorialNotes,...conductorRecord}=conductors;
      const {siteCorrections:materialEdits,...materialRecord}=materials;
      const record={
        format:'orbital-project-notes',version:2,reviewedAt:review.reviewedOn,implementationCommit:review.implementationCommit,
        currentReview:review,recentReview:conductorRecord,materialReview:materialRecord,archiveReviewedAt:report.reviewedAt,
        overview:{title:report.title,scope:review.scope,archive:report.overview},
        architecture:report.architecture,pipeline:report.pipeline,deepTopics:report.deepTopics,scenarios:report.scenarios,
        validation:report.validation,limitations:report.limitations,nextExperiments:report.nextExperiments,
        stories:technical.stories,evidence:[...review.evidence,...report.evidence.map(({id,title,status,detail})=>({id,title,status,detail}))],
      };
      const url=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}));
      const link=document.createElement('a');
      link.href=url;link.download='AerospaceSimUE-notes-'+review.reviewedOn+'.json';
      document.body.append(link);link.click();link.remove();
      window.setTimeout(()=>URL.revokeObjectURL(url),1000);
      setNotice('已导出本期案例和历次工程记录。');
    } catch {
      setNotice('资料未能全部读取，请稍后重新导出。');
    } finally {
      setExporting(false);
    }
  }

  function panel() {
    switch(section) {
      case 'overview':return <ProjectOverview/>;
      case 'thermal-memory':return <ThermalMemoryCase/>;
      case 'file-identity':return <ArchiveIdentityCase/>;
      case 'conductors':return <ConductorStudy/>;
      case 'material':return <HistoricalMaterials/>;
      case 'technical':return <><HistoricalPhysics/><HistoricalFigure/></>;
      default:return <ReferenceSections section={section} entry={entry}/>;
    }
  }

  return <div className="project-showcase project-casebook">
    <nav className="pc-band" aria-label="个人项目栏目">
      <div>{groups.map(item=><a key={item.label} href={projectHref(item.sections[0].id)} aria-current={item===group?'true':undefined}>
        <item.icon size={16}/>{item.label}
      </a>)}</div>
      <button onClick={download} disabled={exporting}><ArrowDownToLine size={15}/>{exporting?'正在导出…':'导出项目说明'}</button>
    </nav>
    {notice && <p role="status" className="pc-export-status">{notice}</p>}
    {section!=='overview' && <header className="pc-subhead">
      <a href={projectHref('overview')}>AerospaceSimUE</a><h1>{group.label}</h1>
      <nav aria-label={group.label+'子栏目'}>{group.sections.map(item=><a key={item.id} href={projectHref(item.id)} aria-current={section===item.id?'page':undefined}>{item.label}</a>)}</nav>
    </header>}
    <div className="pc-panel" ref={main} tabIndex={-1}>
      <Suspense fallback={<p className="pc-loading" role="status">正在打开工程记录…</p>}>{panel()}</Suspense>
    </div>
    <footer className="pc-footer"><span>工程版本 <code>{review.implementationCommit.slice(0,12)}</code> · {review.implementationDate}</span>
      <span>本次核对 {review.reviewedOn} · 原运行日期见各记录</span></footer>
  </div>;
}
