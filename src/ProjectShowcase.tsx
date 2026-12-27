import ProjectCasePlate from './ProjectCasePlate';
import ProjectLead from './project/ProjectLead';
import inferenceReview from '../research/project-inference-review-v29.json';
import opticsReview from '../research/project-optics-review-v28.json';
import currentReview from '../research/project-public-review-v26.json';
import {lazy,Suspense,useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {ArrowDownToLine,ArrowRight,ArrowUpRight,BookOpen,Layers3,NotebookPen,ScanLine} from 'lucide-react';
import boardReview from '../research/project-review-v18.json';
import recordingReview from '../research/project-review-v19.json';
import swingReview from '../research/project-review-v20.json';
import review from '../research/project-review-v21.json';
import {assetUrl} from './assetUrl';
import './project-casebook.css';
import './project-bearing.css';

const ThermalInference=lazy(()=>import('./inference/ThermalInference'));
const LunarEclipse=lazy(()=>import('./eclipse/LunarEclipse'));
const ArchitectureStudy=lazy(()=>import('./project/Architecture'));
const ReceptionBench=lazy(()=>import('./relay/ReceptionBench'));
const ThermalMemoryCase = lazy(()=>import('./ProjectEngineeringCases').then(module=>({default:module.ThermalMemoryCase})));
const ArchiveIdentityCase = lazy(()=>import('./ProjectEngineeringCases').then(module=>({default:module.ArchiveIdentityCase})));
const ConductorStudy = lazy(()=>import('./ProjectConductorStudy'));
const HistoricalMaterials = lazy(()=>import('./ProjectMaterialStudy'));
const HistoricalPhysics = lazy(()=>import('./ProjectTechnical'));
const HistoricalFigure = lazy(()=>import('./ProjectTechnical').then(module=>({default:module.ProjectSystemFigure})));
const ReferenceSections = lazy(()=>import('./ProjectReferenceSections'));
const BoardStudy = lazy(()=>import('./ProjectBoardStudy'));
const RecordingStudy = lazy(()=>import('./ProjectRecordingStudy'));
const BearingStudy = lazy(()=>import('./ProjectBearingStudy'));
const SwingStudy = lazy(()=>import('./ProjectSwingStudy'));

const groups = [
  {label:'项目概况',icon:NotebookPen,sections:[{id:'overview',label:'项目概况'}]},
  {label:'工程记录',icon:BookOpen,sections:[
    {id:'lunar-eclipse',label:'月面日食与曝光'},
    {id:'reception',label:'地面接收对照'},
    {id:'thermal-inference',label:'用温度反推热导'},
    {id:'bearing-test',label:'钢板孔壁承压'},
    {id:'swing-inertia',label:'摆架惯量试验'},
    {id:'recording-comparison',label:'设备记录对读'},
    {id:'board-probes',label:'电路板测点'}, {id:'board-contacts',label:'铜面与胶层'},
    {id:'thermal-memory',label:'温度场与内存'}, {id:'file-identity',label:'文件摘要与装配'},
    {id:'conductors',label:'电芯互连'}, {id:'material',label:'材料与初温'}, {id:'technical',label:'电热、流体与接触'},
  ]},
  {label:'软件架构',icon:Layers3,sections:[
    {id:'architecture-study',label:'从装配到实收'},
    {id:'architecture',label:'历史模块记录'}, {id:'pipeline',label:'仿真流程'}, {id:'topics',label:'模型参考'}, {id:'scenarios',label:'研究场景'},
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
  {id:'thermal-inference',date:inferenceReview.reviewedOn,title:'两份温度记录，为什么有两段可行热导？',text:'用关机前后各一包遥测反推发热功率和热导。加入第二个测点，或故意把采样时刻换成收齐时刻。'},
  {id:'lunar-eclipse',date:opticsReview.reviewedOn,title:'月球上的日食',text:'在蓝色幽灵号着陆点复算地球掩日。改变指向、光阑和采样次数，检查同一次曝光能接收多少直射光。'},
  {id:'reception',date:'2026-12-26',title:'八条记录，为什么只有七条收齐？',text:'在合成的地形剖面上改变天线高度，沿同一条采样记录核对入队、发送和地面实收时刻。'},
  {id:'bearing-test',date:'2026-12-01',title:'同一块钢板，两次经过 120 kN',
    text:'沿 4,695 对实测读数找到峰前与峰后的同载荷位移，查看 218 段散斑测量在哪个阶段失去了跟踪。'},
  {id:'swing-inertia',date:'2026-12-01',title:'用两处支点量出摆架的转动惯量',
    text:'把公开实验的三对振荡读数与装配 CAD 摆在一起，核查改变铝框的密度为什么会让两个支点的周期一长一短。'},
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
  {id:'technical',date:'',title:'电热、流体与接触怎样分别检验',text:'从历史工程专题查看计算对象、模型假设和验证记录。'},
];

function ProjectOverview() {
  const [query,setQuery]=useState('');
  const cases=otherCases.filter(item=>(item.title+item.text+item.date).toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <ProjectLead/>
    <section className="pc-overview-body">
      <div><h2>工程手记</h2><label className="pc-journal-search"><input type="search" value={query} onChange={e=>setQuery(e.target.value)} aria-label="搜索工程手记" placeholder="查试件、器件或工程问题"/><small aria-live="polite">{cases.length} / {otherCases.length} 篇</small></label><div className="pc-case-rows">{cases.map(item=><a key={item.id} href={projectHref(item.id)}>
        {item.date?<time dateTime={item.date}>{item.date.replaceAll('-','.')}</time>:<small>基础记录</small>}
        <div><h3>{item.title}</h3><p>{item.text}</p></div><ArrowUpRight size={17}/>
      </a>)}{!cases.length&&<p>没有匹配的手记。<button onClick={()=>setQuery('')}>清除搜索</button></p>}</div></div>
      <div className="as-archive"><ProjectCasePlate/><aside className="pc-overview-aside"><h2>怎样读这个项目</h2>
        <p>阅读实现能说明程序怎样处理输入。对照实测值时，还需要核对试件、传感器、运行配置和记录日期。两条入口分别追踪执行过程与已有验证。</p>
        <a href={projectHref('architecture-study')}>看装配、推进与地面接收<ArrowRight size={15}/></a>
        <a href={projectHref('validation')}>查运行输入、断言与原始数值<ArrowRight size={15}/></a>
        <p className="pc-aside-scope">摆架记录对应地面计量，板卡记录对应地面热工况。每项手记单列试件、数据时间和工程版本，便于回到同一次运行。</p>
      </aside></div>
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
        boardObservations,recordings,comparisonFixtures,swingMeasurements,bearingHistories,bearingOptics]=await Promise.all([
        import('../research/project-deep-dive.json'),import('../research/project-review-v16.json'),
        import('../research/project-review-v15.json'),import('../research/project-technical-v11.json'),
        import('../research/project-review-v17.json'),loadData('project-board-thermal/observations.json'),
        loadData('project-recordings/board-recordings.json'),loadData('project-recordings/channel-fixtures.json'),
        loadData('project-swing/measurements.json'),loadData('project-bearing/histories.json'),loadData('project-bearing/optical.json')
      ]);
      const {siteCorrections:conductorEdits,presentationRecommendations:editorialNotes,...conductorRecord}=conductors;
      const {siteCorrections:materialEdits,...materialRecord}=materials;
      const record={
        format:'orbital-project-notes',version:9,reviewedAt:inferenceReview.reviewedOn,opticsReview,inferenceReview,
        currentReview,historicalBearingStudy:review,bearingHistories,bearingOptics,swingReview,swingMeasurements,recordingReview,recordings,comparisonFixtures,boardReview,boardObservations,fieldAndArchiveReview:fieldReview,recentReview:conductorRecord,materialReview:materialRecord,archiveReviewedAt:report.reviewedAt,
        overview:{title:report.title,scope:currentReview.scope,archive:report.overview},
        architecture:report.architecture,pipeline:report.pipeline,deepTopics:report.deepTopics,scenarios:report.scenarios,
        validation:report.validation,limitations:report.limitations,nextExperiments:report.nextExperiments,
        stories:technical.stories,evidence:[...review.evidence,...swingReview.evidence,...recordingReview.evidence,...boardReview.evidence,...fieldReview.evidence,...report.evidence.map(({id,title,status,detail})=>({id,title,status,detail}))],
      };
      const url=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}));
      const link=document.createElement('a');
      link.href=url;link.download='AerospaceSimUE-notes-'+opticsReview.reviewedOn+'.json';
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
      case 'architecture-study':return <ArchitectureStudy stage={parameters.get('stage')||'geometry'}/>;
      case 'thermal-inference':return <ThermalInference/>;
      case 'lunar-eclipse':return <LunarEclipse hash={hash}/>;
      case 'reception':return <ReceptionBench key={hash} params={parameters} project/>;
      case 'bearing-test':return <BearingStudy params={parameters}/>;
      case 'swing-inertia':return <SwingStudy params={parameters}/>;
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

  return <div className="project-showcase project-casebook as-project" data-project={section}>
    <nav className="pc-band" aria-label="个人项目栏目">
      <div>{groups.map(item=><a key={item.label} href={projectHref(item.sections[0].id)} aria-current={item===group?'true':undefined}>
        <item.icon size={16}/>{item.label}
      </a>)}</div>
      <button onClick={download} disabled={exporting}><ArrowDownToLine size={15}/>{exporting?'正在导出…':'导出项目说明'}</button>
    </nav>
    {notice && <p role="status" className="pc-export-status">{notice}</p>}
    {section!=='overview' && <header className="pc-subhead">
      <a href={projectHref('overview')}>AerospaceSimUE</a><h1>{group.label}</h1>
      {group===groups[1]?<label className="pc-reading-select">切换工程手记<select aria-label="切换工程手记" value={section} onChange={e=>{location.hash=projectHref(e.target.value);}}>{group.sections.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select></label>:<nav aria-label={group.label+'子栏目'}>{group.sections.map(item=><a key={item.id} href={projectHref(item.id)} aria-current={section===item.id?'page':undefined}>{item.label}</a>)}</nav>}
    </header>}
    <div className="pc-panel" ref={main} tabIndex={-1}>
      <Suspense fallback={<p className="pc-loading" role="status">正在打开工程记录…</p>}>{panel()}</Suspense>
    </div>
    <footer className="pc-footer"><span>工程核对 {currentReview.reviewedOn} · 光学与热遥测 {inferenceReview.reviewedOn} · 未运行 UE</span>
      <span>历史试验的版本与运行日期见各记录</span></footer>
  </div>;
}
