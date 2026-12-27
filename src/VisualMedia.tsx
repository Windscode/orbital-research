import AssetDownload from './AssetDownload';
import {useEffect,useRef,useState} from 'react';
import {ArrowDownToLine,ArrowRight,ArrowUpRight,ChevronLeft,ChevronRight,Expand,Image as ImageIcon,X,ZoomIn,ZoomOut} from 'lucide-react';
import type {ResearchMedia} from './media';
import {conceptImage,mediaItems,vehicleImages} from './media';
import type {Vehicle} from './types';
import {exposure,publication} from './missionArchive/dates';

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
  const taken=exposure(item),released=publication(item);
  useEffect(()=>{ref.current?.showModal();const original=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=original;};},[]);
  useEffect(()=>{setZoom(false);stage.current?.scrollTo({top:0,left:0});},[item.id]);
  const change=(offset:number)=>onChange(viewer.items[(index+offset+viewer.items.length)%viewer.items.length].id);
  return <dialog ref={ref} className="media-lightbox" aria-label={`影像详情：${item.title}`} onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===ref.current)onClose();}} onKeyDown={e=>{if(e.key==='ArrowRight'){e.preventDefault();change(1);}if(e.key==='ArrowLeft'){e.preventDefault();change(-1);}}}>
    <header><span><ImageIcon size={16}/> ORBITAL / VISUAL ARCHIVE</span><div><span className="mono">{String(index+1).padStart(2,'0')} / {String(viewer.items.length).padStart(2,'0')}</span><button className="icon-button" aria-label="关闭影像详情" onClick={onClose}><X size={23}/></button></div></header>
    <div className="media-lightbox-layout"><div className="lightbox-image-panel"><div ref={stage} className={`lightbox-image-stage ${zoom?'is-zoomed':''}`}><img src={item.src} alt={item.alt}/></div><div className="lightbox-controls"><button onClick={()=>change(-1)} disabled={viewer.items.length<2} aria-label="上一幅影像"><ChevronLeft size={19}/></button><span>{item.kind}</span><button onClick={()=>setZoom(!zoom)} aria-label={zoom?'适应画面':'放大影像'}>{zoom?<ZoomOut size={18}/>:<ZoomIn size={18}/>}<span>{zoom?'适应画面':'放大细节'}</span></button><button onClick={()=>change(1)} disabled={viewer.items.length<2} aria-label="下一幅影像"><ChevronRight size={19}/></button></div></div>
    <aside className="lightbox-notes"><span className={`media-kind kind-${item.kind==='生成概念'?'concept':item.kind==='原理图解'?'diagram':'archive'}`}>{item.kind}</span><h2>{item.title}</h2><p className="lightbox-caption">{item.caption}</p>
      <dl>
        {item.instrument&&<><dt>任务与设备</dt><dd>{item.instrument}</dd></>}
        {item.sourceTitle&&<><dt>原题</dt><dd lang="en">{item.sourceTitle}</dd></>}
        <dt>图像署名</dt><dd>{item.credit}</dd>
        {taken&&<><dt>拍摄</dt><dd><time dateTime={taken}>{taken}</time></dd></>}
        {released&&<><dt>资料发布</dt><dd><time dateTime={released}>{released}</time></dd></>}
        {item.captureNote&&<><dt>影像记录</dt><dd>{item.captureNote}</dd></>}
        <dt>资料核查</dt><dd>{item.verifiedOn}</dd>
        <dt>使用与理解边界</dt><dd>{item.licenseNote}</dd>
      </dl>
      <div className="lightbox-links">{item.sourceUrl&&<a href={item.sourceUrl} target="_blank" rel="noreferrer">阅读图像原始资料<ArrowUpRight size={15}/></a>}{item.rightsUrl&&<a href={item.rightsUrl} target="_blank" rel="noreferrer">查看媒体使用规则<ArrowUpRight size={15}/></a>}<AssetDownload href={item.src}><ArrowDownToLine size={15}/>下载本站所存图像</AssetDownload></div><p className="lightbox-keyboard">← → 切换影像　·　Esc 返回阅读</p></aside></div>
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
export function VisualEditorial({onAtlas,onKnowledge,onLibrary}:{onAtlas:()=>void;onKnowledge:()=>void;onLibrary:()=>void}){
  const open=useMediaViewer(), concept=conceptImage;
  const picks=['jwst','iss','apollo-lm'].map(id=>vehicleImages(id)[0]).filter(Boolean);
  return <section className="visual-editorial"><div className="editorial-heading"><div><span className="eyebrow">03 / SPACECRAFT IMAGES</span><h2>飞行器结构<br/><span>与系统组成</span></h2></div><p>任务照片与结构图解，附型号档案、系统说明和建模假设。</p><button className="text-link" onClick={onLibrary}>打开影像图鉴<ArrowUpRight size={17}/></button></div>{concept&&<div className="engineering-feature"><img src={concept.src} alt={concept.alt} loading="lazy"/><div className="engineering-feature-copy"><span className="eyebrow">THE SPACECRAFT, LAYER BY LAYER</span><h3>飞行器系统<br/>与仿真研究专题</h3><p>按推进、姿态、热控与电源系统查看物理耦合、公开数据和仿真假设。</p><div><button className="button primary" onClick={onAtlas}>进入飞行器档案<ArrowUpRight size={16}/></button><button className="text-link" onClick={onKnowledge}>阅读物理原理<ArrowRight size={14}/></button></div></div><button className="feature-credit" onClick={()=>open(concept)}><ImageIcon size={13}/>AI 生成概念 · 非真实型号内部结构<Expand size={13}/></button></div>}{picks.length>0&&<div className="editorial-contact-sheet">{picks.map((m,i)=><button key={m.id} onClick={()=>open(m,picks)}><div><img src={m.src} alt={m.alt} loading="lazy" style={{objectFit:m.fit||'contain'}}/></div><span className="contact-index mono">0{i+1}</span><span><small>{m.kind}</small><strong>{m.title}</strong><em>{m.credit}</em></span><ArrowUpRight size={18}/></button>)}</div>}</section>;
}
