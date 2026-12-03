import FolioLead from './FolioLead';
import PhotoCollections,{photoSelection,selectPhotographs} from './PhotoCollections';
import {matchesResearchTerms} from './researchSearch';
import missionLinks from '../research/mission-media-links.json';
import AssetDownload from './AssetDownload';
import {useEffect,useRef,useState} from 'react';
import {ArrowDownToLine,ArrowLeft,ArrowRight,ArrowUpRight,BookOpen,Camera,ChevronLeft,ChevronRight,Expand,Image as ImageIcon,Search,X,ZoomIn,ZoomOut} from 'lucide-react';
import type {ResearchMedia,MediaKind} from './media';
import {conceptImage,mediaItems,vehicleImages} from './media';
import type {Vehicle,Lesson} from './types';

import {useMediaViewer} from './MediaContext';
export {useMediaViewer} from './MediaContext';
export function ArchiveDialog({item,collection,onClose}:{item:ResearchMedia;collection?:ResearchMedia[];onClose:()=>void}){
  const [id,setId]=useState(item.id);
  useEffect(()=>setId(item.id),[item.id]);
  return <MediaViewer viewer={{id,items:collection?.length?collection:mediaItems}} onChange={setId} onClose={onClose}/>;
}
function MediaViewer({viewer,onChange,onClose}:{viewer:{id:string;items:ResearchMedia[]};onChange:(id:string)=>void;onClose:()=>void}){
  const ref=useRef<HTMLDialogElement>(null),stage=useRef<HTMLDivElement>(null),[zoom,setZoom]=useState(false);
  const index=Math.max(0,viewer.items.findIndex(m=>m.id===viewer.id)),item=viewer.items[index];
  useEffect(()=>{ref.current?.showModal();const original=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=original;};},[]);
  useEffect(()=>{setZoom(false);stage.current?.scrollTo({top:0,left:0});},[item.id]);
  const change=(offset:number)=>onChange(viewer.items[(index+offset+viewer.items.length)%viewer.items.length].id);
  return <dialog ref={ref} className="media-lightbox" aria-label={`影像详情：${item.title}`} onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===ref.current)onClose();}} onKeyDown={e=>{if(e.key==='ArrowRight'){e.preventDefault();change(1);}if(e.key==='ArrowLeft'){e.preventDefault();change(-1);}}}>
    <header><span><ImageIcon size={16}/> ORBITAL / VISUAL ARCHIVE</span><div><span className="mono">{String(index+1).padStart(2,'0')} / {String(viewer.items.length).padStart(2,'0')}</span><button className="icon-button" aria-label="关闭影像详情" onClick={onClose}><X size={23}/></button></div></header>
    <div className="media-lightbox-layout"><div className="lightbox-image-panel"><div ref={stage} className={`lightbox-image-stage ${zoom?'is-zoomed':''}`}><img src={item.src} alt={item.alt}/></div><div className="lightbox-controls"><button onClick={()=>change(-1)} disabled={viewer.items.length<2} aria-label="上一幅影像"><ChevronLeft size={19}/></button><span>{item.kind}</span><button onClick={()=>setZoom(!zoom)} aria-label={zoom?'适应画面':'放大影像'}>{zoom?<ZoomOut size={18}/>:<ZoomIn size={18}/>}<span>{zoom?'适应画面':'放大细节'}</span></button><button onClick={()=>change(1)} disabled={viewer.items.length<2} aria-label="下一幅影像"><ChevronRight size={19}/></button></div></div>
    <aside className="lightbox-notes"><span className={`media-kind kind-${item.kind==='生成概念'?'concept':item.kind==='原理图解'?'diagram':'archive'}`}>{item.kind}</span><h2>{item.title}</h2><p className="lightbox-caption">{item.caption}</p><dl><dt>图像署名</dt><dd>{item.credit}</dd><dt>资料核查</dt><dd>{item.verifiedOn}</dd><dt>使用与理解边界</dt><dd>{item.licenseNote}</dd></dl><div className="lightbox-links">{item.sourceUrl&&<a href={item.sourceUrl} target="_blank" rel="noreferrer">阅读图像原始资料<ArrowUpRight size={15}/></a>}{item.rightsUrl&&<a href={item.rightsUrl} target="_blank" rel="noreferrer">查看媒体使用规则<ArrowUpRight size={15}/></a>}<AssetDownload href={item.src}><ArrowDownToLine size={15}/>下载本站所存图像</AssetDownload></div><p className="lightbox-keyboard">← → 切换影像　·　Esc 返回阅读</p></aside></div>
  </dialog>;
}
export function MediaFigure({item,compact=false,collection}:{item:ResearchMedia;compact?:boolean;collection?:ResearchMedia[]}){
  const open=useMediaViewer();
  return <figure className={`research-figure ${compact?'figure-compact':''} ${item.kind==='原理图解'?'figure-diagram':''}`}><button className="figure-image" onClick={()=>open(item,collection)} aria-label={`放大查看：${item.title}`}><img src={item.src} alt={item.alt} loading="lazy" decoding="async" style={{objectPosition:item.focus||'50% 50%'}}/></button><figcaption><div><span className="media-kind">{item.kind}</span><strong>{item.title}</strong><button aria-label={`打开${item.title}影像详情`} onClick={()=>open(item,collection)}><Expand size={15}/></button></div><p>{item.caption}</p><small>{item.credit}{item.sourceUrl&&<> · <a href={item.sourceUrl} target="_blank" rel="noreferrer">原始资料<ArrowUpRight size={11}/></a></>}</small></figcaption></figure>;
}
export function VehicleMedia({vehicle}:{vehicle:Vehicle}){
  const items=vehicleImages(vehicle.id),[selected,setSelected]=useState(0);
  if(!items.length)return null;
  const current=items[Math.min(selected,items.length-1)];
  return <section className="dossier-media"><MediaFigure item={current} collection={items}/>{items.length>1&&<div className="dossier-filmstrip">{items.map((m,i)=><button key={m.id} aria-label={`选择影像：${m.title}`} aria-pressed={selected===i} onClick={()=>setSelected(i)}><img src={m.src} alt="" loading="lazy"/><span>{m.kind}</span></button>)}</div>}</section>;
}
export function MediaLibrary({vehicles,lessons,onVehicle,onLesson}:{vehicles:Vehicle[];lessons:Lesson[];onVehicle:(v:Vehicle)=>void;onLesson:(l:Lesson)=>void}){
  const open=useMediaViewer(),[kind,setKind]=useState('全部'),[query,setQuery]=useState('');
  const [collection,setCollection]=useState(photoSelection);
  useEffect(()=>{const sync=()=>{setCollection(photoSelection());setKind('全部');setQuery('')};addEventListener('hashchange',sync);return()=>removeEventListener('hashchange',sync)},[]);
  const current=selectPhotographs(mediaItems,collection);
  const types=['全部','实拍影像','官方示意','观测数据图','原理图解','生成概念'];
  const filtered=current.filter(m=>(kind==='全部'||m.kind===kind)&&matchesResearchTerms([m.title,m.caption,m.credit,m.alt,...(m.vehicleIds||[]),...(m.lessonIds||[]),...(m.missionIds||[])].join(' '),query));
  return <><PhotoCollections id={collection} items={mediaItems}/>{collection?<h1 className="archive-collection-title">{collection==='saturn'?'土星与环带':collection==='esa'?'欧洲科学飞行器':'贝努与取样器'}</h1>:<FolioLead open={open}/>}<div className="filter-bar media-filter"><label className="mobile-facet">图像类型<select aria-label="选择图像类型" value={kind} onChange={e=>setKind(e.target.value)}>{types.map(t=><option key={t}>{t}</option>)}</select></label><div className="filter-chips">{types.map(k=><button className={kind===k?'selected':''} aria-pressed={kind===k} key={k} onClick={()=>setKind(k)}>{k}<span>{k==='全部'?current.length:current.filter(m=>m.kind===k).length}</span></button>)}</div><label className="inline-search"><Search size={15}/><input aria-label="搜索影像图鉴" placeholder="搜索任务、原理或署名…" value={query} onChange={e=>setQuery(e.target.value)}/></label></div><div className="visual-library-grid">{filtered.map(m=>{const vehicle=vehicles.find(v=>m.vehicleIds?.includes(v.id)),lesson=lessons.find(l=>m.lessonIds?.includes(l.id));return <article key={m.id} className={`visual-library-card ${m.kind==='原理图解'?'is-diagram':''}`}><button className="library-image" onClick={()=>open(m,filtered)} aria-label={`放大查看：${m.title}`}><img loading="lazy" decoding="async" src={m.src} alt={m.alt} style={{objectFit:m.fit||'contain',objectPosition:m.focus||'50% 50%'}}/></button><div className="library-card-copy"><span className="media-kind">{m.kind}</span><button className="title-button" onClick={()=>open(m,filtered)}><h3>{m.title}<ArrowUpRight size={15}/></h3></button><p>{m.caption}</p><small>{m.credit}</small><div className="library-relations"><button onClick={()=>open(m,filtered)}><Expand size={13}/>查看细节</button>{vehicle&&<button onClick={()=>onVehicle(vehicle)}>相关型号<ArrowRight size={13}/></button>}{lesson&&<button onClick={()=>onLesson(lesson)}>阅读原理<ArrowRight size={13}/></button>}{m.studyHref&&<a href={m.studyHref}>阅读研究档案<ArrowRight size={13}/></a>}{m.missionIds?.map(id=>missionLinks[id as keyof typeof missionLinks]).filter(link=>link&&link.href!==m.studyHref).map(link=><a key={link.href} href={link.href}>{link.title}<ArrowRight size={13}/></a>)}</div></div></article>;})}</div>{!filtered.length&&<div className="empty-state"><ImageIcon size={30}/><p>没有匹配的图像，试试任务名称或切换图像类型。</p></div>}<p className="media-library-note">图注列出作者、采集时间或处理方法。再次使用图像时，请查阅原发布机构的署名与使用条件。</p></>;
}
export function VisualEditorial({onAtlas,onKnowledge,onLibrary}:{onAtlas:()=>void;onKnowledge:()=>void;onLibrary:()=>void}){
  const open=useMediaViewer(), concept=conceptImage;
  const picks=['jwst','iss','apollo-lm'].map(id=>vehicleImages(id)[0]).filter(Boolean);
  return <section className="visual-editorial"><div className="editorial-heading"><div><span className="eyebrow">03 / SPACECRAFT IMAGES</span><h2>飞行器结构<br/><span>与系统组成</span></h2></div><p>任务照片与结构图解，附型号档案、系统说明和建模假设。</p><button className="text-link" onClick={onLibrary}>打开影像图鉴<ArrowUpRight size={17}/></button></div>{concept&&<div className="engineering-feature"><img src={concept.src} alt={concept.alt} loading="lazy"/><div className="engineering-feature-copy"><span className="eyebrow">THE SPACECRAFT, LAYER BY LAYER</span><h3>飞行器系统<br/>与仿真研究专题</h3><p>按推进、姿态、热控与电源系统查看物理耦合、公开数据和仿真假设。</p><div><button className="button primary" onClick={onAtlas}>进入飞行器档案<ArrowUpRight size={16}/></button><button className="text-link" onClick={onKnowledge}>阅读物理原理<ArrowRight size={14}/></button></div></div><button className="feature-credit" onClick={()=>open(concept)}><ImageIcon size={13}/>AI 生成概念 · 非真实型号内部结构<Expand size={13}/></button></div>}{picks.length>0&&<div className="editorial-contact-sheet">{picks.map((m,i)=><button key={m.id} onClick={()=>open(m,picks)}><div><img src={m.src} alt={m.alt} loading="lazy" style={{objectFit:m.fit||'contain'}}/></div><span className="contact-index mono">0{i+1}</span><span><small>{m.kind}</small><strong>{m.title}</strong><em>{m.credit}</em></span><ArrowUpRight size={18}/></button>)}</div>}</section>;
}
