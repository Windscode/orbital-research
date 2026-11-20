import {lazy,Suspense,useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {ArrowDownToLine,ArrowRight,ArrowUpRight,BookOpen,Layers3,NotebookPen,ScanLine} from 'lucide-react';
import boardReview from '../research/project-review-v18.json';
import review from '../research/project-review-v19.json';
import {assetUrl} from './assetUrl';
import './project-casebook.css';

const ThermalMemoryCase = lazy(()=>import('./ProjectEngineeringCases').then(module=>({default:module.ThermalMemoryCase})));
const ArchiveIdentityCase = lazy(()=>import('./ProjectEngineeringCases').then(module=>({default:module.ArchiveIdentityCase})));
const ConductorStudy = lazy(()=>import('./ProjectConductorStudy'));
const HistoricalMaterials = lazy(()=>import('./ProjectMaterialStudy'));
const HistoricalPhysics = lazy(()=>import('./ProjectTechnical'));
const HistoricalFigure = lazy(()=>import('./ProjectTechnical').then(module=>({default:module.ProjectSystemFigure})));
const ReferenceSections = lazy(()=>import('./ProjectReferenceSections'));
const BoardStudy = lazy(()=>import('./ProjectBoardStudy'));
const RecordingStudy = lazy(()=>import('./ProjectRecordingStudy'));

const groups = [
  {label:'项目概况',icon:NotebookPen,sections:[{id:'overview',label:'项目概况'}]},
  {label:'工程记录',icon:BookOpen,sections:[
    {id:'recording-comparison',label:'设备记录对读'},
    {id:'board-probes',label:'电路板测点'}, {id:'board-contacts',label:'铜面与胶层'},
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
  {id:'recording-comparison',date:'2026-11-20',title:'三份电路板记录，哪一份能定位 Q2 芯片？',
    text:'按通道对读三代归档。可单独取出两帧的读数和区间量，检查温度错标、缺测与反向热量。'},
  {id:'board-probes',date:'2026-11-19',title:'沿板上走线找到十一处器件测点',
    text:'从 AcubeSAT 公开的器件布局找到 R46 与 Q2，核对仿真板坐标和顶层材料表面的温度。'},
  {id:'board-contacts',date:'2026-11-19',title:'同一段 100 微秒，四处接合面的换热差了多少',
    text:'切换 16 步与 32 步的逐窗记录，看到 H1 热量差怎样在相邻两个区间中相抵。'},
  {id:'file-identity',date:'2026-11-17',title:'一次读了 44 分钟才发现的文件错配',
    text:'沿三份运行记录找到 ZIP 和 JSON 的引用错误，下载同内容的小样本，用浏览器核对两个摘要。'},
  {id:'thermal-memory',date:'2026-11-12',title:'温度场初始化时，内存花在了哪里',
    text:'对照六次运行，查看内存峰值、退出位置和最终读入的材料与网格。'},
  {id:'conductors',date:'2026-11-11',title:'电池组的二十件互连导体各自发了多少热',
    text:'从七个并联组的连接图选择一组，按件查看 0.1 s 条件计算的焦耳热与端面电功校验。'},
  {id:'material',date:'2026-11-04',title:'材料数据怎样落到支承板的每一个温度节点',
    text:'从材料比热的温度插值，到 33,379 个自由度的非均匀初温与整份装配的读入记录。'},
];

function ProjectOverview() {
  return <>
    <section className="pc-masthead">
      <div><p className="pc-dateline">个人研究项目 · C++20 / Unreal Engine 5</p><h1>Aerospace<wbr/>SimUE</h1>
        <h2>星载设备的电热仿真与回放</h2>
        <p>电阻的热怎样传到支架？两份温度读数能否追到同一颗芯片？AerospaceSimUE 用 C++ 计算装配的电、热与力学状态，在 Unreal 中回放。这里保留电路板地面工况的读数、电池互连的逐件热量，以及大网格读入时留下的失败记录。</p>
        <div className="pc-leading-links"><a href={projectHref('recording-comparison')}>对读三份地面板卡归档<ArrowRight size={16}/></a>
          <a href={projectHref('architecture')}>查看模块与接口<ArrowUpRight size={15}/></a></div>
      </div><a className="pb-cover" href={projectHref('board-probes')}><figure><div className="pb-cover-plane">
        <img src={assetUrl('/data/project-board-thermal/probe-layout.webp')} width="1008" height="728" alt="AcubeSAT 顶层板布局局部，可见铜线、过孔与器件焊盘。"/>
        </div><figcaption><span>AcubeSAT 星载计算机板<small>SpaceDot 公开布局 · AerospaceSimUE 器件测点记录</small></span><ArrowUpRight size={18}/></figcaption></figure></a>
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
      const loadData=async (path:string)=>{
        const response=await fetch(assetUrl('/data/'+path));
        if (!response.ok) throw new Error('Project records unavailable');
        return response.json();
      };
      const [{default:report},{default:conductors},{default:materials},{default:technical},{default:fieldReview},
        boardObservations,recordings,comparisonFixtures]=await Promise.all([
        import('../research/project-deep-dive.json'),import('../research/project-review-v16.json'),
        import('../research/project-review-v15.json'),import('../research/project-technical-v11.json'),
        import('../research/project-review-v17.json'),loadData('project-board-thermal/observations.json'),
        loadData('project-recordings/board-recordings.json'),loadData('project-recordings/channel-fixtures.json')
      ]);
      const {siteCorrections:conductorEdits,presentationRecommendations:editorialNotes,...conductorRecord}=conductors;
      const {siteCorrections:materialEdits,...materialRecord}=materials;
      const record={
        format:'orbital-project-notes',version:4,reviewedAt:review.reviewedOn,implementationCommit:review.implementationCommit,
        currentReview:review,recordings,comparisonFixtures,boardReview,boardObservations,fieldAndArchiveReview:fieldReview,recentReview:conductorRecord,materialReview:materialRecord,archiveReviewedAt:report.reviewedAt,
        overview:{title:report.title,scope:review.scope,archive:report.overview},
        architecture:report.architecture,pipeline:report.pipeline,deepTopics:report.deepTopics,scenarios:report.scenarios,
        validation:report.validation,limitations:report.limitations,nextExperiments:report.nextExperiments,
        stories:technical.stories,evidence:[...review.evidence,...boardReview.evidence,...fieldReview.evidence,...report.evidence.map(({id,title,status,detail})=>({id,title,status,detail}))],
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
      case 'recording-comparison':return <RecordingStudy params={parameters}/>;
      case 'board-probes':return <BoardStudy view="probes"/>;
      case 'board-contacts':return <BoardStudy view="contacts"/>;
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
