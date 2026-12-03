import SearchResultType from './SearchResultType';
import { Telescope, RadioTower, Images, PanelsTopLeft, LibraryBig, DraftingCompass, Waypoints, Microscope } from 'lucide-react';
import LessonNav from './LessonNav';
import {studies,studySearchEntries} from './studyCatalog';
import {readSavedList,toggleSavedList} from './savedLists';
import {workedExamples} from './workedExampleIndex';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Atom, BookOpen, Bookmark, Box, Check, CheckCheck, Compass, Crosshair, ExternalLink, FlaskConical, Layers3, LayoutGrid, Orbit, Search, X } from 'lucide-react';

import type { Vehicle, Detail, Source } from './types';
import {homeHeadlines,homeCatalog,useResearchCatalog} from './catalog';
import type {ResearchCatalog} from './catalog';
const BriefingArchiveGuide=lazy(()=>import('./BriefingArchiveGuide'));
const StationIndex=lazy(()=>import('./StationIndex'));
const OrbitLab=lazy(()=>import('./OrbitLab'));
const IntelligenceHub=lazy(()=>import('./IntelligenceHub'));
import HomePage from './HomePage';
import './catalog-reading.css';
const TerraProductPair=lazy(()=>import('./TerraProductPair'));
const ProjectShowcase=lazy(()=>import('./ProjectShowcase'));
const KnowledgeDirectory=lazy(()=>import('./KnowledgeDirectory'));

const VehicleAtlas=lazy(()=>import('./VehicleAtlas'));
import {workflowStepKey} from './researchWorkflow';
const ResearchHub=lazy(()=>import('./ResearchHub'));
const ResearchWorkspace=lazy(()=>import('./ResearchWorkspace'));

import {useMediaViewer} from './MediaContext';
const MediaFigure=lazy(()=>import('./VisualMedia').then(m=>({default:m.MediaFigure})));
const MediaLibrary=lazy(()=>import('./VisualMedia').then(m=>({default:m.MediaLibrary})));
const GaiaReleaseRecord = lazy(()=>import('./GaiaReleaseRecord'));
const BennuSamples = lazy(() => import('./BennuSamples'));
import {rankResearchSearch,searchExcerpt} from './researchSearch';
import {findResearchDetail,parseResearchHash,researchHash,useStudyRecords} from './reading';
const VehicleExplorer = lazy(() => import('./VehicleExplorer'));

const StructuralModesNote=lazy(()=>import('./StructuralModesNote'));
const MethodWorkedNote=lazy(()=>import('./MethodWorkedNote'));
const VehicleInference=lazy(()=>import('./VehicleInference'));
const StudyArchive=lazy(()=>import('./StudyArchive'));
const LessonExtras=lazy(()=>import('./ResearchDetails').then(m=>({default:m.LessonExtras})));
const ResourceExtras=lazy(()=>import('./ResearchDetails').then(m=>({default:m.ResourceExtras})));
const VehicleExtras=lazy(()=>import('./ResearchDetails').then(m=>({default:m.VehicleExtras})));
const VehicleResearch=lazy(()=>import('./ResearchDetails').then(m=>({default:m.VehicleResearch})));
const ReadingWorkspace=lazy(()=>import('./ReadingWorkspace'));
const StudyProgress=lazy(()=>import('./ReadingWorkspace').then(m=>({default:m.StudyProgress})));

const missionStudySearch={id:'europa-clipper-study',title:'Europa Clipper：任务、仪器与系统设计',summary:'科学问题、9 种仪器、工程取舍、任务进程和公开数据。',searchText:'Europa Clipper 木卫二 冰壳 海洋 REASON PIMS EIS MISE SUDA MASPEX 仪器 辐射 太阳翼',label:'研究专题',page:'research?view=mission'};
const numericalLabSearch={id:'numerical-verification-lab',title:'轨道数值验证台',summary:'Euler、RK4 与 Verlet：三种初值、步长求精、误差对照和可复现报告。',searchText:'数值积分 轨道 实验 误差 守恒 能量 角动量 收敛 步长 Euler RK4 velocity Verlet Kepler JSON CSV',label:'交互实验',page:'lab?experiment=numerical'};
const orbitalLabSearch={id:'orbital-mission-lab',title:'三维轨道、变轨与 J₂ 漂移实验',summary:'六种轨道场景、地面轨迹、霍曼转移预算与长期轨道面漂移。',searchText:'地球 轨道 根数 升交点 太阳同步 GEO SSO Hohmann J2 地面轨迹 Δv 摄动',label:'交互实验',page:'lab'};
const intelligenceSourceSearch={id:'intelligence-source-library',title:'情报来源库与搜集流程',summary:'机构、企业、论文、软件数据与专业媒体；关注、检索模板和维护资料包。',searchText:'来源库 搜集 维护 新闻 论文 企业 情报 检索 资料 source',label:'研究情报',page:'intelligence?view=sources'};
const projectSearch={id:'aerospace-sim-ue-project',title:'AerospaceSimUE · 个人仿真项目',summary:'完整网格温场初始化的内存故障、数据包身份、工程架构和历史结果。',searchText:'12 GiB 内存 温度场 初始化 运行记录 ZIP SHA-256 JSON 文件身份 证据 Unreal Engine UE5 SimCore C++20 Bridge RK4 Dormand Prince DP5 ODE 自适应 积分器 六自由度 变质量 惯量 电芯 电路板 双温场 接触 库仑 摩擦 粘滑 供液 CSV 管径 换热 281 地面 672 电芯 20 导体 1356 接口 焦耳热 7S96P 平台 装配 任务 遥测 回放 地月 航天仿真',label:'个人项目',page:'project'};
const numericalLabLessons=['frames-and-time','numerical-integration','orbit-propagation','verification-uncertainty'];
import {modelAddress} from './modelAddress';
import ReadingConnections from './ReadingConnections';
const sectionSymbols:Record<string,typeof Telescope>={home:PanelsTopLeft,research:Telescope,knowledge:Waypoints,intelligence:RadioTower,resources:DraftingCompass,vehicles:Box,lab:Orbit,project:Microscope,images:Images};
const railLabels:Record<string,string>={home:'总览',research:'专题',knowledge:'知识',intelligence:'情报',resources:'工具',vehicles:'型号',lab:'实验',project:'工程',images:'影像'};
const navItems = [{id:'home',label:'总览'},{id:'research',label:'研究专题'},{id:'knowledge',label:'知识库'},{id:'intelligence',label:'研究情报'},{id:'resources',label:'工具与数据'},{id:'vehicles',label:'飞行器档案'},{id:'lab',label:'轨道实验室'},{id:'project',label:'我的研究'},{id:'images',label:'影像图鉴'}];
const route = () => parseResearchHash(location.hash).page;
const detailFromLocation=(data:ResearchCatalog=homeCatalog)=>findResearchDetail(location.hash,data);
function navigate(page:string) { location.hash=`/${page}`; }
const formatDate = (date:string) => date.replaceAll('-','.');

function Modal({children,onClose,className='',label}:{children:React.ReactNode;onClose:()=>void;className?:string;label:string}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(()=>{const el=ref.current;el?.showModal();const original=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=original;};},[]);
  return <dialog className={`modal ${className}`} ref={ref} aria-label={label} onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===ref.current)onClose();}}><div className="modal-inner">{children}</div></dialog>;
}
function SourceLinks({sources}:{sources:Source[]}) { return <div className="sources"><h4>引用资料</h4>{sources.map((s,i)=><a key={i} href={s.url} target="_blank" rel="noreferrer"><span className="mono">{String(i+1).padStart(2,'0')}</span><span className="source-title-host">{s.title}<small>{new URL(s.url).hostname}</small></span><ArrowUpRight size={15}/></a>)}</div>; }
function PageHeading({index,kicker,title,description,children}:{index:string;kicker:string;title:string;description:string;children?:React.ReactNode}) { return <header className="page-heading"><div className="eyebrow"><span>{index} /</span> {kicker}</div><h1>{title}</h1><p>{description}</p>{children}</header>; }
function SaveButton({id,saved,toggle}:{id:string;saved:string[];toggle:(id:string)=>void}) { return <button className={`icon-button save-button ${saved.includes(id)?'is-saved':''}`} aria-label={saved.includes(id)?'从阅读队列移除':'加入阅读队列'} aria-pressed={saved.includes(id)} onClick={e=>{e.stopPropagation();toggle(id);}}><Bookmark size={16} fill={saved.includes(id)?'currentColor':'none'}/></button>; }

export default function App() {
  const [page,setPage]=useState(route);
  const [selectedProgram,setSelectedProgram]=useState('ground-replay');
  const [programEpoch,setProgramEpoch]=useState(0);

  const [menuOpen,setMenuOpen]=useState(false);
  const mobileToggle=useRef<HTMLButtonElement>(null);
  const [detail,setDetailState]=useState<Detail|null>(detailFromLocation);
  const study=useStudyRecords();
  const currentPage=useRef(route());
  const currentHash=useRef(location.hash),pendingReaderClose=useRef(false);
  function closeReader(){
    setDetailState(null);
    const depth=history.state?.orbitalReaderDepth;
    if(Number.isInteger(depth)&&depth>0){pendingReaderClose.current=true;history.go(-depth);}
    else {const hash=researchHash(route(),null,location.hash);history.replaceState(null,'',hash);currentHash.current=hash;setLocationVersion(n=>n+1);}
  }
  function setDetail(next:Detail|null){
    if(!next){closeReader();return;}
    setDetailState(next);const hash=researchHash(route(),next,location.hash);
    if(location.hash!==hash){const previous=parseResearchHash(location.hash).read?history.state?.orbitalReaderDepth:0;const depth=Number.isInteger(previous)&&previous>0?previous+1:1;history.pushState({orbitalReaderDepth:depth},'',hash);currentHash.current=hash;}
  }
  const [searchOpen,setSearchOpen]=useState(false);
  const [savedOnly,setSavedOnly]=useState(false);
  const [query,setQuery]=useState('');
  const [searchScope,setSearchScope]=useState('全部');
  const [searchLimit,setSearchLimit]=useState(24);
  useEffect(()=>setSearchLimit(24),[query,searchScope,savedOnly,searchOpen]);
  const openMedia=useMediaViewer();
  const [,setLocationVersion]=useState(0);
  const requestedRead=parseResearchHash(location.hash).read;
  const researchParams=new URLSearchParams(location.hash.split('?')[1]);
  const requestedModel=researchParams.get('model');
  const modelPart=researchParams.get('part')||undefined;
  const calculationPage=page==='research'&&!researchParams.has('topic')&&researchParams.get('view')!=='routes';
  const requiresCatalog=!['home','lab','project'].includes(page)&&!calculationPage;
  const catalog=useResearchCatalog(requiresCatalog||searchOpen||!!requestedModel||!!(requestedRead&&requestedRead!=='about'));
  const {mediaItems,lessons,resources,vehicles,briefings,workflows,dossiers,graph:knowledgeGraph}=catalog.data;
  const lessonImages=(id:string)=>mediaItems.filter(m=>m.lessonIds?.includes(id));
  const modelVehicle=requestedModel&&!requestedRead?vehicles.find(v=>v.id===requestedModel&&v.model):undefined;
  const pageReady=!requiresCatalog||catalog.status==='ready';
  const missingRead=catalog.status==='ready'&&!!requestedRead&&!detailFromLocation(catalog.data);
  const studyLabels=new Map([['about','关于本站'] as const,...lessons.map(l=>[l.id,l.title] as const),...resources.map(r=>[r.id,r.title] as const),...vehicles.map(v=>[v.id,v.name] as const),...briefings.map(b=>[b.id,b.title] as const),...workflows.flatMap(w=>w.steps.map(s=>[workflowStepKey(w.id,s.id),`${w.shortTitle} / ${s.title}`] as const))]);
  useEffect(()=>{if(catalog.status==='ready'&&!pendingReaderClose.current)setDetailState(detailFromLocation(catalog.data));},[catalog.data,catalog.status]);
  const [saved,setSaved]=useState<string[]>(()=>{try{const value=JSON.parse(localStorage.getItem('orbital-reading-list')||'[]');return Array.isArray(value)?value.filter((v)=>typeof v==='string'):[];}catch{return[];}});
  const [toast,setToast]=useState('');
  const toastTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const flash=(message:string)=>{setToast(message);clearTimeout(toastTimer.current);toastTimer.current=setTimeout(()=>setToast(''),2600);};
  const toggleSaved=async(id:string)=>{const {values,persisted}=await toggleSavedList('orbital-reading-list',id,saved);setSaved(values);flash(persisted?(values.includes(id)?'已加入阅读队列':'已移出阅读队列'):'已在本次会话保存；浏览器未允许本地存储');};
  useEffect(()=>{const change=()=>{if(currentHash.current===location.hash&&!pendingReaderClose.current)return;const closing=pendingReaderClose.current;pendingReaderClose.current=false;if(closing)history.replaceState(null,'',researchHash(route(),null,location.hash));currentHash.current=location.hash;setLocationVersion(n=>n+1);const next=route();setPage(next);setMenuOpen(false);setSearchOpen(false);setDetailState(closing?null:detailFromLocation(catalog.data));if(currentPage.current!==next){window.scrollTo({top:0,behavior:'instant'});}currentPage.current=next;};window.addEventListener('hashchange',change);window.addEventListener('popstate',change);return()=>{window.removeEventListener('hashchange',change);window.removeEventListener('popstate',change);};},[catalog.data]);
  const activeStudy=studies.filter(s=>s.href===location.hash||location.hash.startsWith(s.href+'&')).sort((a,b)=>b.href.length-a.href.length)[0];
  const readerTitle=detail?.kind==='about'?'关于本站':detail?.kind==='vehicle'?detail.item.name:detail?.item.title;
  const pageTitle=readerTitle||(modelVehicle?modelVehicle.name+' 三维构型':null)||activeStudy?.title||navItems.find(n=>n.id===page)?.label||'轨研';
  useEffect(()=>{document.title=pageTitle+' · ORBITAL 航天仿真研究站';},[pageTitle]);
  useEffect(()=>{const sync=(e:StorageEvent)=>{if(e.key===null||e.key==='orbital-reading-list')setSaved(current=>readSavedList('orbital-reading-list',current));};window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync);},[]);
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key==='k'){e.preventDefault();setMenuOpen(false);setSavedOnly(false);setSearchOpen(v=>!v);setQuery('');setSearchScope('全部');}};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key);},[]);
  const allEntries=useMemo(()=>!searchOpen?[]:[
    ...studySearchEntries([
    ...catalog.data.collectionEntries,
    {id:'bennu-contact',title:'OSIRIS-REx · 贝努采样接触序列',summary:'逐帧阅读 SamCam 影像与对应的资料记录。',searchText:'贝努 碎石 TAG SAMCAM 触地 采样',label:'公开数据研究',page:'home?exposure=1'},
    {id:'wing-dimensions',title:'同尺陈列 · 太阳翼展开宽度',summary:'按同一标尺比较四种双翼航天器的公开横向跨度。',searchText:'翼展 模型 Dawn InSight Lucy OSIRIS',label:'飞行器档案',page:'vehicles'},
    {id:'software-casebook',title:'工程软件实例 · 输入、运行与验收',summary:'读取原始软件样本，对照原件和技术文档。',searchText:'软件案例 BDF pyNastran REBOUND 结构 仿真 GNSS',label:'工具与数据',page:'resources?bench=pynastran'},
    {id:'plate-mro',title:'SPICE · 火星轨道器的星下轨迹',summary:'在火星地形上查看 289 组状态和前两小时的轨迹。',searchText:'MRO CSPICE Horizons MOLA 火星 软件 图版',label:'工程图版',page:'resources?plate=mro-groundtrack'},
    {id:'plate-su2',title:'SU2 · 翼型跨声速流场',summary:'查看 NACA 0012 算例的局部马赫数、声速线和流线。',searchText:'马赫 SU2 翼型 流体力学 CFD',label:'工程图版',page:'resources?plate=su2-mach'},
    {id:'plate-gdal',title:'GDAL · 珠江口的近红外河网',summary:'以假彩色查看 Landsat 7 的河网、植被和扫描缺口。',searchText:'GDAL Landsat 近红外 缺测 遥感',label:'工程图版',page:'resources?plate=landsat-delta'},
    {id:'plate-gmsh',title:'Gmsh · 光学转接环的体网格',summary:'旋转剖面，下载转接环的几何和原生网格。',searchText:'Gmsh 四面体 网格 剖切 msh geo 教学几何',label:'工程图版',page:'resources?plate=optical-ring'},
    {id:'atlas-overview',title:'知识图谱 · 全站关系',summary:'按学科、概念和关联类型追踪先修与验证关系。',searchText:'知识星图 圆环 弦图 先修 耦合 关系网络',label:'知识库',page:'knowledge?view=graph'},
    {id:'software-atlas',title:'工程软件与数据索引',summary:'用任务与许可矩阵查找软件，旋转或剖开 Gmsh 样件。',searchText:'软件目录 标志 工具图表 许可 分布矩阵 网格 剖面 Gmsh',label:'工具与数据',page:'resources'},
    {id:'landsat7-scene',title:'Landsat 7：珠江三角洲影像与扫描空缺',summary:'在两个 GeoTIFF 窗口读取像元、质量位与实际缺测覆盖。',searchText:'遥感 载荷故障 Landsat ETM+ SLC-off 缺测 QA_PIXEL QA_RADSAT 质量位 GeoTIFF USGS WRS 地表反射率',label:'公开数据研究',page:'research?view=data&case=landsat7'},missionStudySearch,numericalLabSearch,orbitalLabSearch,intelligenceSourceSearch,projectSearch,{id:'estimation-study',title:'观测中断与滤波一致性',summary:'200 次独立试验，比较缺测、噪声错配与固定偏置；逐时 ANEES / ANIS、误差带与独立 Python 复算。',searchText:'Kalman KF NIS NEES 滤波 估计 协方差 偏置 噪声 观测 Monte Carlo',label:'计算算例',page:'research?view=estimation'},{id:'galileo-asi-study',title:'Galileo 木星大气原始观测',summary:'8 行压力和 821 行大气温度，按原始采样时间读数、选区、单位转换与统计；附 PDS 原文件和 Python。',searchText:'Galileo ASI PDS 木星 仪器 压力 温度 采样 TAB CSV Python',label:'公开数据研究',page:'research?view=data&case=galileo-asi'},{id:'thermal-cycle-study',title:'轨道昼夜：两节点热瞬态',summary:'设备与散热板温度时序、日照与地影切换、能量残差和步长检查；提供独立 Python 复算。',searchText:'热控 温度 热容 热导 辐射 eclipse thermal transient Python CSV',label:'计算算例',page:'research?view=thermal'},{id:'naca0012-pressure-study',title:'NACA 0012：压力积分与气动力',summary:'3 个迎角、每组 513 个压力点；逐面元积分与采样敏感性，比较压力阻力和总阻力。',searchText:'NASA TMR CFD CFL3D SA Cp Cl Cd 气动 翼型 压力 升力 阻力 积分 Python',label:'公开数据研究',page:'research?view=data&case=naca0012'},{id:'mro-data-study',title:'MRO 火星轨道复算',summary:'289 个公开星历样本、二体传播、RTN差值与步长验证；附原始数据和 Python 脚本。',searchText:'MRO Horizons SPICE 火星 星历 二体 数据 复算 RTN',label:'公开数据研究',page:'research?view=data'},...workedExamples.map(e=>({id:'example-'+e.id,title:e.title,summary:e.summary,searchText:e.subtitle+' '+e.lessonIds.join(' ')+' '+e.resourceIds.join(' ')+' JSON CSV Python 复算',label:'计算算例',page:'research?view=examples&case='+e.id}))
    ]),
    ...dossiers.map(d=>({id:d.id,title:d.title,summary:d.summary,searchText:[d.question,...d.domains,...d.dataChecklist,...d.investigation.map(s=>s.detail)].join(" "),label:"研究专题",page:`research?topic=${d.id}`})),
    ...lessons.map(item=>({id:item.id,title:item.title,summary:item.summary,searchText:[item.id,item.category,item.formula,...item.sources.map(s=>s.title+' '+s.url),...item.body,item.pitfall,item.exercise,...(item.objectives||[]),...(item.applications||[]),...(item.steps||[]).map(s=>s.title+' '+s.detail)].join(' '),label:'知识库',detail:{kind:'lesson',item} as Detail})),
    ...resources.map(item=>({id:item.id,title:item.title,summary:item.summary,searchText:[item.id,item.sourceTitle,item.url,item.docsUrl,item.language,item.category,item.kind,item.details,...item.tags,item.inputs,item.outputs,item.limitations,...(item.workflow||[]),...(item.starterWorkflow||[]),...(item.selectionQuestions||[]),...(item.usageEvidence||[]).map(e=>e.organization+' '+e.context)].join(' '),label:'工具与数据',detail:{kind:'resource',item} as Detail})),
    ...vehicles.map(item=>({id:item.id,title:item.name,summary:item.summary,searchText:[item.id,item.organization,item.family,item.country,item.mission,...item.sources.map(s=>s.title+' '+s.url),...(item.studyQuestions||[]),...(item.dataProducts||[]).map(d=>d.name+' '+d.description),...(item.history||[]),...(item.systems||[]).map(s=>s.name+' '+s.function),...item.publicData.map(d=>d.parameter+' '+d.value),...item.inference.map(d=>d.parameter+' '+d.method),item.model?.review?.configuration,...(item.model?.review?.features||[]).map(f=>f.title+' '+f.detail)].join(' '),label:'飞行器档案',detail:{kind:'vehicle',item} as Detail})),
    ...briefings.map(item=>({id:item.id,title:item.title,summary:item.summary,searchText:[item.id,item.category,item.analysis,item.implication,...(item.technicalNotes||[]).map(n=>n.title+' '+n.detail),item.source.title,...(item.additionalSources||[]).map(s=>s.title),...item.tags].join(' '),label:'研究情报',detail:{kind:'briefing',item} as Detail})),
    ...workflows.map(program=>({id:program.id,title:program.shortTitle,summary:program.summary,searchText:[program.title,program.question,...program.contract.map(c=>c.value),...program.steps.map(s=>s.title+' '+s.detail),...program.validation,...program.pitfalls].join(' '),label:'研究方案',program})),
    ...(catalog.data.intelligenceSources??[]).map(source=>({id:'source-'+source.id,title:source.name,summary:source.description,searchText:[source.url,source.type,...source.topics,...source.whatToLookFor,...source.queryExamples,source.accessNote].join(' '),label:'情报来源',page:'intelligence?view=sources&source='+source.id})),
    ...mediaItems.map(media=>({id:media.id,title:media.title,summary:media.caption,searchText:[media.kind,media.credit,...(media.vehicleIds||[]),...(media.lessonIds||[]),...(media.missionIds||[])].join(' '),label:'影像图鉴',media}))
  ],[catalog.data,searchOpen]);
  const matches=rankResearchSearch(allEntries.filter(e=>!savedOnly||saved.includes(e.id)),query);
  const scopeCounts=new Map<string,number>();
  for(const entry of matches)scopeCounts.set(entry.label,(scopeCounts.get(entry.label)||0)+1);
  const scopes=['全部','知识库','个人项目','交互实验','公开数据研究','计算算例','研究专题','研究方案','工具与数据','飞行器档案','机构原模','ESA 发布模型','工程实例','研究情报','情报来源','影像图鉴'].filter(scope=>scope==='全部'||scope===searchScope||scopeCounts.has(scope));
  const scopeCount=(scope:string)=>scope==='全部'?matches.length:scopeCounts.get(scope)||0;
  const results=matches.filter(e=>searchScope==='全部'||e.label===searchScope);
  const openSearch=(onlySaved=false)=>{setMenuOpen(false);setSavedOnly(onlySaved);setQuery('');setSearchScope('全部');setSearchOpen(true);};
  useEffect(()=>{
    const nav=document.getElementById('primary-navigation'),link=nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if(nav&&link&&nav.scrollWidth>nav.clientWidth){const offset=link.getBoundingClientRect().left-nav.getBoundingClientRect().left;nav.scrollLeft+=offset-(nav.clientWidth-link.offsetWidth)/2;}
  },[page]);
  const go=(id:string)=>navigate(id);
  const openModel=(v:Vehicle,part?:string)=>{
    const hash=modelAddress(location.hash,v.id,part);
    if(location.hash!==hash)history.pushState({orbitalModelLayer:true},'',hash);
    currentHash.current=hash;setDetailState(null);setSearchOpen(false);setLocationVersion(n=>n+1);
  };
  const closeModel=()=>{
    if(history.state?.orbitalModelLayer){history.back();return;}
    const hash=modelAddress(location.hash);history.replaceState(history.state,'',hash);
    currentHash.current=hash;setLocationVersion(n=>n+1);
  };
  const rememberPart=(part?:string)=>{
    if(!modelVehicle)return;
    const hash=modelAddress(location.hash,modelVehicle.id,part);
    if(hash!==location.hash){history.replaceState(history.state,'',hash);currentHash.current=hash;}
  };


  return <>
    <a className="skip-link" href="#main-content" onClick={e=>{e.preventDefault();document.getElementById('main-content')?.focus();}}>跳转到内容</a>
    <header className="site-header signal-header"><a className="rail-home" href="#/home" aria-label="返回研究站总览"><span className="orbit-signet" aria-hidden="true"><i/><b/></span></a><a className="brand" href="#/home" aria-label="轨研首页"><span className="orbit-signet" aria-hidden="true"><i/><b/></span><span><b>ORBITAL</b><small>轨研 · 航天仿真</small></span></a>
      <div className="signal-location"><span>研究站</span><i>/</i><b>{navItems.find(n=>n.id===page)?.label || '总览'}</b></div>
      <nav id="primary-navigation" aria-label="主要导航">{navItems.map(n=>{const Symbol=sectionSymbols[n.id] || LibraryBig;return <a className={page===n.id?'active':''} href={`#/${n.id}`} key={n.id} title={n.label} aria-label={n.label} onClick={()=>setMenuOpen(false)} aria-current={page===n.id?'page':undefined}><Symbol size={19} strokeWidth={1.55}/><span className="rail-short">{railLabels[n.id]}</span><span className="rail-full">{n.label}</span></a>})}</nav>
      <div className="header-tools"><button className="search-trigger" onClick={()=>openSearch()} aria-label="搜索研究站"><Search size={16}/><span>搜索任务、软件或资料</span><kbd>Ctrl K</kbd></button><button className="icon-button saved-trigger" onClick={()=>openSearch(true)} aria-label={`阅读队列，${saved.length}项`}><Bookmark size={18}/>{saved.length>0&&<span className="saved-count">{saved.length}</span>}</button><button ref={mobileToggle} className="icon-button station-trigger" onClick={()=>setMenuOpen(true)} aria-label="打开导航" aria-expanded={menuOpen} aria-controls="station-index"><LayoutGrid size={18}/><span>站点索引</span></button></div>
    </header>
    {menuOpen&&<Suspense fallback={null}><StationIndex returnFocus={mobileToggle.current} close={()=>setMenuOpen(false)}/></Suspense>}

    <main id="main-content" data-section={page} tabIndex={-1}><Suspense fallback={<CatalogStatus/>}>{!pageReady&&<CatalogStatus error={catalog.status==='error'} onRetry={catalog.retry}/>}
    {page==='home'&&<HomePage briefings={homeHeadlines} onSearch={()=>openSearch()}/>}

    {pageReady&&page==='research'&&<ResearchWorkspace saved={saved} toggleSaved={toggleSaved} catalog={catalog.data} onRead={setDetail} completed={lessons.filter(l=>study.entries[l.id]?.completed).map(l=>l.id)}/>}
    {pageReady&&page==='knowledge'&&<KnowledgeDirectory lessons={lessons} graph={knowledgeGraph} saved={saved} toggle={toggleSaved} onRead={item=>setDetail({kind:'lesson',item})} completed={lessons.filter(l=>study.entries[l.id]?.completed).map(l=>l.id)}>
      <StudyProgress total={lessons.length} completed={lessons.filter(l=>study.entries[l.id]?.completed).length} notes={lessons.filter(l=>study.entries[l.id]?.note).length} onExport={study.exportRecords}/>
      <StudyArchive entries={study.entries} labels={studyLabels} onRestore={study.restore}/>
    </KnowledgeDirectory>}

    {pageReady&&page==='resources'&&<div className="content-wrap inner-page research-page software-hub-page"><ResearchHub key={programEpoch} workflows={workflows} selectedId={selectedProgram} onSelect={setSelectedProgram} resources={resources} lessons={lessons} vehicles={vehicles} onRead={setDetail} saved={saved} toggle={toggleSaved} records={study.entries} onUpdate={study.update}/></div>}

    {pageReady&&page==='intelligence'&&<div className="content-wrap inner-page"><IntelligenceHub briefings={briefings} onRead={item=>setDetail({kind:'briefing',item})} saved={saved} toggle={toggleSaved}/></div>}

    {pageReady&&page==='vehicles'&&<div className="content-wrap inner-page vehicle-gallery-page"><VehicleAtlas vehicles={vehicles} onRead={v=>setDetail({kind:'vehicle',item:v})} onModel={openModel} saved={saved} toggle={toggleSaved}/></div>}

    {pageReady&&page==='images'&&<div className="content-wrap inner-page visual-library-page"><MediaLibrary vehicles={vehicles} lessons={lessons} onVehicle={v=>setDetail({kind:'vehicle',item:v})} onLesson={l=>setDetail({kind:'lesson',item:l})}/></div>}
    {page==='lab'&&<div className="content-wrap inner-page"><OrbitLab/></div>}

    {page==='project'&&<ProjectShowcase/>}

    {!navItems.some(n=>n.id===page)&&<div className="content-wrap inner-page"><PageHeading index="404" kicker="OFF TRAJECTORY" title="页面未找到" description="页面地址无效，请从导航或研究总览打开内容。"/><button className="button primary" onClick={()=>go('home')}>返回总览<ArrowRight size={17}/></button></div>}
    </Suspense></main>
    <ReadingConnections page={page} href={location.hash||'#/home'} title={readerTitle||(modelVehicle?modelVehicle.name+' 三维构型':null)||(researchParams.has('bench')?(resources.find(r=>r.id===researchParams.get('bench'))?.title||'工程软件')+' 实例':pageTitle)}/>
    <footer className="site-footer"><div className="footer-main"><a className="brand" href="#/home"><span className="orbit-signet" aria-hidden="true"><i/><b/></span><span><b>ORBITAL</b><small>航天仿真 · 独立研究档案</small></span></a><div><a href="#/knowledge">知识库</a><a href="#/resources">工具与数据</a><a href="#/images">影像图鉴</a><a href="#/project">我的研究</a><button onClick={()=>setDetail({kind:'about'})}>关于本站<ArrowUpRight size={13}/></button></div><button className="back-top" onClick={()=>window.scrollTo({top:0,behavior:'smooth'})}>回到顶部 <ArrowUpRight size={14}/></button></div><div className="footer-bottom"><span>© 2026 轨研 ORBITAL · 独立航天仿真研究</span><span><i className="status-dot"/> SPACEFLIGHT / MODELS / RESEARCH</span><span>最近更新 2026.12.03</span></div></footer>

    {searchOpen&&<Modal onClose={()=>setSearchOpen(false)} label={savedOnly?'阅读队列':'全站搜索'} className="search-modal"><div className="search-modal-head"><Search size={20}/><input autoFocus value={query} onChange={e=>setQuery(e.target.value)} placeholder={savedOnly?'搜索我的阅读队列…':'搜索知识、工具、飞行器或影像…'} aria-label="全站搜索关键词"/><button className="icon-button" onClick={()=>setSearchOpen(false)} aria-label="关闭搜索"><X size={20}/></button></div><div className="search-mode"><button className={!savedOnly?'active':''} onClick={()=>setSavedOnly(false)}>全部内容 <span>{catalog.status==='ready'?allEntries.length:'…'}</span></button><button className={savedOnly?'active':''} onClick={()=>setSavedOnly(true)}><Bookmark size={13}/> 阅读队列 <span>{saved.length}</span></button></div><div className="search-scope" role="group" aria-label="搜索内容类型">{scopes.map(scope=><button key={scope} className={searchScope===scope?'active':''} aria-pressed={searchScope===scope} onClick={()=>setSearchScope(scope)}>{scope}<span>{catalog.status!=='ready'?'…':scopeCount(scope)}</span></button>)}</div><label className="search-scope-mobile">结果类型<select aria-label="选择搜索结果类型" value={searchScope} onChange={e=>setSearchScope(e.target.value)}>{scopes.map(scope=><option key={scope} value={scope}>{scope}　{scopeCount(scope)}</option>)}</select></label><div className="search-results">{catalog.status!=='ready'&&<CatalogStatus error={catalog.status==='error'} onRetry={catalog.retry}/ >}{catalog.status==='ready'&&results.slice(0,searchLimit).map(e=><button key={e.id} className="search-result" onClick={()=>{setSearchOpen(false);if('media' in e)openMedia(e.media);else if('page' in e){go(e.page);window.scrollTo({top:0});}else if('program' in e){setSelectedProgram(e.program.id);setProgramEpoch(v=>v+1);go(`resources?plan=${e.program.id}`);window.scrollTo({top:0});}else setDetail(e.detail);}}><SearchResultType id={e.id} label={e.label} image={'media' in e?e.media.src:undefined}/><div><strong>{e.title}</strong><p>{searchExcerpt(e,query)}</p></div><ArrowUpRight size={16}/></button>)}{catalog.status==='ready'&&results.length>searchLimit&&<button className="search-next-batch" onClick={()=>setSearchLimit(n=>n+24)}>再显示 {Math.min(24,results.length-searchLimit)} 项（还余 {results.length-searchLimit} 项）</button>}{catalog.status==='ready'&&results.length===0&&<EmptyState text={savedOnly?'当前筛选下没有已收藏条目。可切换内容类型或搜索词。':'当前筛选没有匹配内容。可切换类型，或试试「轨道」「SPICE」「Apollo」。'}/>}</div><div className="search-modal-footer"><span>{catalog.status==='ready'?results.length+' 项结果':'正在加载完整目录'} · 标题优先 · 空格分隔多关键词</span><span><kbd>Esc</kbd> 关闭</span></div></Modal>}

    {requestedRead&&requestedRead!=='about'&&!pendingReaderClose.current&&(catalog.status!=='ready'||missingRead)&&<Modal onClose={()=>closeReader()} label="资料加载" className="reader-modal"><button className="icon-button" aria-label="关闭资料加载" onClick={()=>closeReader()}><X size={20}/></button>{catalog.status==='ready'?<div className="empty-state"><h2>没有找到这个资料条目</h2><p>链接中的条目标识可能已变更。</p><button className="button secondary" onClick={()=>closeReader()}>返回当前页面</button></div>:<CatalogStatus error={catalog.status==='error'} onRetry={catalog.retry}/>}</Modal>}
    {requestedModel&&!modelVehicle&&!requestedRead&&catalog.status==='ready'&&<Modal label="型号链接" onClose={closeModel}><div className="empty-state"><h2>没有找到这个模型</h2><button className="button primary" onClick={closeModel}>返回目录</button></div></Modal>}
    {modelVehicle&&<Modal onClose={closeModel} label={`${modelVehicle.name} 三维结构`} className="model-modal"><div className="reader-toolbar"><span><Box size={16}/> ORBITAL / 3D STRUCTURE LAB</span><button className="icon-button" onClick={closeModel} aria-label="关闭三维模型"><X size={22}/></button></div><Suspense fallback={<div className="empty-state">正在加载三维引擎…</div>}><VehicleExplorer key={modelVehicle.id} initialPart={modelPart} vehicle={modelVehicle} onPartChange={rememberPart} onRead={()=>setDetail({kind:'vehicle',item:modelVehicle})}/></Suspense></Modal>}
    {detail&&(detail.kind==='about'||catalog.status==='ready')&&<Modal key={detail.kind==='about'?'about':detail.item.id} onClose={()=>setDetail(null)} label={detail.kind==='about'?'关于本站':'研究详情'} className="reader-modal"><div className="reader-toolbar"><span><Orbit size={16}/> ORBITAL <i>/</i> {detail.kind==='lesson'?'方法笔记':detail.kind==='resource'?'工程软件与数据':detail.kind==='briefing'?'研究情报':detail.kind==='vehicle'?'飞行器档案':'关于本站'}</span><div>{detail.kind!=='about'&&<SaveButton id={detail.item.id} saved={saved} toggle={toggleSaved}/>}<button className="icon-button" onClick={()=>setDetail(null)} aria-label="关闭详情"><X size={22}/></button></div></div><Suspense fallback={<p className="reader-lead" role="status">正在打开正文与资料…</p>}><ReadingWorkspace id={detail.kind==='about'?'about':detail.item.id} record={study.entries[detail.kind==='about'?'about':detail.item.id]} onUpdate={v=>study.update(detail.kind==='about'?'about':detail.item.id,v)} onCopyLink={async()=>{try{await navigator.clipboard.writeText(`${location.origin}${location.pathname}${researchHash(route(),detail,location.hash)}`);flash('条目链接已复制');}catch{flash('无法写入剪贴板，请复制浏览器地址栏');}}}>
      {detail.kind==='lesson'&&<><span className="eyebrow">FIELD NOTE / {detail.item.category} · {detail.item.level}</span><h1>{detail.item.title}</h1><p className="reader-lead">{detail.item.summary}</p><LessonNav id={detail.item.id}/>{['radio-occultation','catalogue-crossmatch'].includes(detail.item.id)&&<section className="data-reading-link"><span>笔记中的原始观测</span><a href={detail.item.id==='radio-occultation'?'#/research?view=rings&radius=107000&field=tau':'#/resources?bench=gaia-archive'}>{detail.item.id==='radio-occultation'?'在 B 环中心对照噪声门限':'在双图中选读 M67 恒星'} <ArrowUpRight size={15}/></a></section>}{detail.item.id==='event-time-reconstruction'&&<section className="data-reading-link"><span>SamCam · 2020 年 10 月 20 日</span><p>沿着取样头的边缘找一块碎石，对照接触前后它的位置。</p><a href="#/images">对读相隔 1.219 秒的曝光 <ArrowUpRight size={15}/></a></section>}<h2 id="reader-methods" tabIndex={-1}>正文</h2><div className="reader-prose">{detail.item.body.map((p,i)=><section key={i}>{detail.item.bodyHeadings?.[i]&&<h3>{detail.item.bodyHeadings[i]}</h3>}<p>{p}</p></section>)}</div>{lessonImages(detail.item.id)[0]&&<MediaFigure item={lessonImages(detail.item.id)[0]} collection={lessonImages(detail.item.id)}/>}<LessonExtras lesson={detail.item} lessons={lessons} onRead={l=>setDetail({kind:'lesson',item:l})} position="before"/><MethodWorkedNote key={detail.item.id} id={detail.item.id}/>{detail.item.id==='structural-dynamics'&&<StructuralModesNote/>}{detail.item.formula&&<><h2>核心关系与约定</h2><pre className="formula-block">{detail.item.formula}</pre></>}<div className="research-callout"><span>常见误区</span><p>{detail.item.pitfall}</p></div><div className="research-callout exercise"><span><FlaskConical size={15}/> 动手检查</span><p>{detail.item.exercise}</p></div><LessonExtras lesson={detail.item} lessons={lessons} onRead={l=>setDetail({kind:'lesson',item:l})} position="after"/><SourceLinks sources={detail.item.sources}/>{numericalLabLessons.includes(detail.item.id)&&<section className="reader-lab-link"><span className="eyebrow">TRY IT IN THE BROWSER</span><h2>相关数值实验</h2><p>同一初态下比较 Euler、RK4 和 Verlet，用误差曲线、步长求精与导出报告检验自己的判断。</p><button className="button primary" onClick={()=>go('lab?experiment=numerical')}>打开数值验证台<ArrowUpRight size={15}/></button></section>}</>}
      {detail.kind==='resource'&&<><span className="eyebrow">TOOL SELECTION / {detail.item.kind}</span><h1>{detail.item.title}</h1><p className="reader-lead">{detail.item.summary}</p><div className="reader-actions"><a className="button primary" href={detail.item.url} target="_blank" rel="noreferrer">访问官方项目<ExternalLink size={15}/></a><a className="button secondary" href={detail.item.docsUrl} target="_blank" rel="noreferrer">阅读文档<ArrowUpRight size={15}/></a></div><div className="resource-facts"><div><span>研究领域</span><strong>{detail.item.category}</strong></div><div><span>语言 / 接口</span><strong>{detail.item.language}</strong></div><div><span>许可</span><strong>{detail.item.license}</strong></div><div><span>核查日期</span><strong>{detail.item.verifiedOn}</strong></div></div><h2>功能与适用范围</h2><div className="reader-prose">{detail.item.details.split('\n').filter(Boolean).map((p,i)=><p key={i}>{p}</p>)}</div><div className="tags">{detail.item.tags.map(t=><span key={t}>{t}</span>)}</div><ResourceExtras resource={detail.item} resources={resources} onRead={r=>setDetail({kind:'resource',item:r})}/><SourceLinks sources={[{title:detail.item.sourceTitle,url:detail.item.url},{title:'官方文档与使用说明',url:detail.item.docsUrl}]}/></>}
      {detail.kind==='briefing'&&<><span className="eyebrow">RESEARCH SIGNAL / {detail.item.category} · {formatDate(detail.item.date)}</span><h1>{detail.item.title}</h1><p className="reader-lead">{detail.item.summary}</p><div className="briefing-evidence-dates"><div><span>来源发布日期</span><strong>{formatDate(detail.item.publishedOn||detail.item.date)}</strong></div>{detail.item.scheduled&&<div><span>{detail.item.scheduled.label}</span><strong>{formatDate(detail.item.scheduled.date)}</strong></div>}{detail.item.eventDate!==undefined&&<div><span>事件日期</span><strong>{detail.item.eventDate?formatDate(detail.item.eventDate):'来源未明确'}</strong></div>}{detail.item.verifiedOn&&<div><span>本站核查</span><strong>{formatDate(detail.item.verifiedOn)}</strong></div>}{(detail.item.eventDateNote||detail.item.dateNote)&&<p>{detail.item.eventDateNote||detail.item.dateNote}</p>}</div>{detail.item.id==='gaia-dr4-release'&&<GaiaReleaseRecord/>}{detail.item.id==='bennu-sample-ledger'&&<Suspense fallback={<p>正在打开馆藏图版…</p>}><BennuSamples/></Suspense>}{detail.item.id==='voyager-one-light-day'&&<section className="data-reading-link"><span>JPL Horizons 地心星历</span><p>逐时对照两张表，查看原始分钟列和 13 组读数。</p><a href="#/lab?experiment=light-time">打开光行时实验 <ArrowUpRight size={15}/></a></section>}{detail.item.id==='swift-science-mission-end-2026'&&<Suspense fallback={<p>正在加载观测包说明…</p>}><BriefingArchiveGuide/></Suspense>}<h2>技术进展与研究背景</h2><div className="reader-prose"><p>{detail.item.analysis}</p></div><div className="research-callout exercise"><span><Crosshair size={15}/> 研究用途与后续资料</span><p>{detail.item.implication}</p></div>{detail.item.id==='terra-data-transition'&&<Suspense fallback={<p>正在打开颗粒记录…</p>}><TerraProductPair/></Suspense>}{detail.item.technicalNotes?.map(note=><section className="reader-prose" key={note.title}><h2>{note.title}</h2><p>{note.detail}</p>{note.sources&&<div className="briefing-note-sources">{note.sources.map(s=><a key={s.url} href={s.url} target="_blank" rel="noreferrer">{s.title} ↗</a>)}</div>}</section>)}<div className="tags">{detail.item.tags.map(t=><span key={t}>{t}</span>)}</div>{!!detail.item.relatedResources?.length&&<div className="reader-related"><span>继续研究：相关工具与数据</span><div>{detail.item.relatedResources.map(id=>{const r=resources.find(r=>r.id===id);return r?<button key={id} onClick={()=>setDetail({kind:'resource',item:r})}>{r.title}<ArrowUpRight size={12}/></button>:null;})}</div></div>}<SourceLinks sources={[detail.item.source,...(detail.item.additionalSources||[])]}/><p className="reader-footnote">以上是基于公开资料的研究解读。原始事件、数据版本与适用范围以所链接的一手来源为准。</p></>}
      {detail.kind==='vehicle'&&<><span className="eyebrow">VEHICLE DOSSIER / {detail.item.organization}</span><h1>{detail.item.name}</h1><p className="reader-lead">{detail.item.summary}</p><div className="vehicle-reader-status"><span className="pill">{detail.item.type}</span><span>{detail.item.status}</span></div><VehicleExtras vehicle={detail.item} onModel={openModel}/><h2><span className="legend-dot verified"/> 公开参数与数据说明</h2><p className="reader-footnote">保留来源给出的构型、单位与口径，不把不同版本拼接为一套确定模型。</p><div className="data-table">{[...detail.item.dimensions.map(d=>({parameter:d.label,value:d.value,sourceUrl:d.sourceUrl})),...detail.item.publicData].map((d,i)=><div key={i}><span>{d.parameter}</span><strong>{d.value}</strong><a href={d.sourceUrl} target="_blank" rel="noreferrer" aria-label={`${d.parameter}的来源`}><ArrowUpRight size={15}/></a></div>)}</div><VehicleInference vehicle={detail.item}/><VehicleResearch vehicle={detail.item}/><div className="research-callout"><span>模型适用边界</span><ul>{detail.item.limitations.map(l=><li key={l}>{l}</li>)}</ul></div><SourceLinks sources={detail.item.sources}/><p className="reader-footnote">核查日期：{detail.item.verifiedOn} · 图示为依据公开资料重建的构型示意，非工程尺寸图。</p></>}
      {detail.kind==='about'&&<><span className="eyebrow">AN INDEPENDENT RESEARCH OBSERVATORY</span><h1>关于轨研 ORBITAL</h1><p className="reader-lead">轨研 ORBITAL 是围绕航天仿真、学习与工程探索搭建的个人研究站。</p><div className="reader-prose"><h2>研究主题</h2><p>本站整理轨道与任务分析、飞行动力学、控制、多物理场和工程验证资料，并记录 AerospaceSimUE 的实现进度、代码依据与实验结果。</p><h2>资料来源与模型限制</h2><p>知识与工具条目链接到官方资料；飞行器档案区分公开值、推断方法与未知量。没有公开证据的重心、惯量、气动系数不会被填成精确数字。AerospaceSimUE 的能力说明依据本地现有文档和源码，明确标出尚未闭合的验证范围。</p><h2>关于这个版本</h2><p>本版更新于 2026 年 12 月 3 日，各条目保留独立核查日期。研究情报为人工整理的资料快照。首页使用真实任务影像，影像图鉴分别标记实拍、官方示意、观测数据图、本站图解及 AI 概念图，并保留署名和使用条件。三维构型与内部布局均为研究示意；轨道实验室包含开普勒二体传播、圆轨道霍曼升轨、平面变换预算、一阶 J₂ 平均漂移示意及数值积分验证。模型、坐标约定和适用边界随实验说明，不能替代真实任务星历或高保真任务分析。情报来源库记录查阅用途与核查状态，维护时结合来源库与补充搜索。</p><h2>你的阅读队列</h2><p>书签仅保存在当前浏览器的本地存储中，无需账户。已读标记与个人研究笔记也保存在当前浏览器，可在知识库导出和恢复学习记录，恢复时仅新增条目并保留已有记录；研究方案的人工检查进度也包含在备份中。清除浏览器数据会清除这些本地记录，网站不会上传阅读信息。</p></div><div className="research-callout exercise"><span>项目仓库</span><p><a href="https://github.com/Windscode/orbital-research" target="_blank" rel="noreferrer">查看网站源码与更新记录 ↗</a></p></div></>}
      {detail.kind!=='about'&&workflows.some(w=>[...w.lessonIds,...w.resourceIds,...w.vehicleIds].includes(detail.item.id))&&<section className="reader-programs"><h2>关联研究方案</h2><p>沿着输入约定、研究步骤和结果检查继续探索。</p>{workflows.filter(w=>[...w.lessonIds,...w.resourceIds,...w.vehicleIds].includes(detail.item.id)).map(w=><button key={w.id} onClick={()=>{setSelectedProgram(w.id);setProgramEpoch(v=>v+1);go(`resources?plan=${w.id}`);window.scrollTo({top:0});}}><span><small>{w.code}</small><strong>{w.shortTitle}</strong></span><ArrowUpRight size={18}/></button>)}</section>}
      {detail.kind!=='about'&&dossiers.some(d=>[...d.lessonIds,...d.resourceIds,...d.vehicleIds,...d.briefingIds].includes(detail.item.id))&&<section className="reader-programs"><h2>相关研究专题</h2><p>查看模型层级、数据检查和跨学科研究步骤。</p>{dossiers.filter(d=>[...d.lessonIds,...d.resourceIds,...d.vehicleIds,...d.briefingIds].includes(detail.item.id)).map(d=><button key={d.id} onClick={()=>go(`research?topic=${d.id}`)}><span><small>{d.code}</small><strong>{d.title}</strong></span><ArrowUpRight size={18}/></button>)}</section>}
    </ReadingWorkspace></Suspense></Modal>}
    {toast&&<div className="toast" role="status"><Check size={16}/>{toast}</div>}
  </>;
}
function EmptyState({text}:{text:string}){return <div className="empty-state"><Compass size={36} strokeWidth={1}/><p>{text}</p></div>}

function CatalogStatus({error=false,onRetry}:{error?:boolean;onRetry?:()=>void}){return <div className="catalog-status" role="status"><Orbit size={30} strokeWidth={1}/><h2>{error?'资料暂时未能加载':'正在打开研究资料'}</h2><p>{error?'请检查网络连接并重试；若网站刚更新，也可刷新页面。已有笔记仍保留在当前浏览器。':'按需加载当前工作区所需的内容。'}</p>{error&&<button className="button secondary" onClick={onRetry}>重试加载</button>}</div>;}
