import AssetDownload from './AssetDownload';
import {useLayoutEffect,useRef,useState} from 'react';
import {ArrowDownToLine,ArrowRight,ArrowUpRight,ChevronLeft,ChevronRight,Expand,Image as ImageIcon,ZoomIn,ZoomOut} from 'lucide-react';
import type {ResearchMedia} from './media';
import {conceptImage,vehicleImages} from './media';
import type {Vehicle} from './types';
import {exposure,publication} from './missionArchive/dates';

import {useMediaViewer} from './MediaContext';
export {useMediaViewer} from './MediaContext';

export function ArchiveImage({ item, change, canNavigate }: {
  item: ResearchMedia
  change: (offset: number) => void
  canNavigate: boolean
}) {
  const layout = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const notes = useRef<HTMLElement>(null)
  const [zoom, setZoom] = useState(false)
  const [imageState, setImageState] = useState<'loading' | 'loaded' | 'failed'>('loading')
  const taken = exposure(item), released = publication(item)
  useLayoutEffect(() => {
    setZoom(false)
    setImageState('loading')
    layout.current?.scrollTo({ top: 0 })
    stage.current?.scrollTo({ top: 0, left: 0 })
    notes.current?.scrollTo({ top: 0 })
  }, [item.id])

  return (
    <div className="media-lightbox-layout" ref={layout}>
      <div className="lightbox-image-panel">
        <div
          ref={stage}
          className={'lightbox-image-stage' + (zoom ? ' is-zoomed' : '')}
          tabIndex={zoom ? 0 : -1}
          role="region"
          aria-label={zoom ? '放大的影像，可用方向键平移' : '影像画面'}
          onKeyDown={(e) => {
            if (zoom && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) e.stopPropagation()
          }}
        >
          {imageState === 'failed' ? (
            <div className="preview-failure">
              <p role="alert">图像未能载入。说明和资料来源仍可查看。</p>
              <button type="button" onClick={() => {
                stage.current?.focus()
                setImageState('loading')
              }}>重试载入图像</button>
            </div>
          ) : (
            <>
              {imageState === 'loading' && <span className="preview-reading" role="status">正在读取图像…</span>}
              <img
                key={item.id}
                src={item.src}
                alt={item.alt}
                onLoad={() => setImageState('loaded')}
                onError={() => {
                  setZoom(false)
                  setImageState('failed')
                }}
              />
            </>
          )}
        </div>
        <div className="lightbox-controls">
          <button type="button" onClick={() => change(-1)} disabled={!canNavigate} aria-label="上一幅影像">
            <ChevronLeft size={19} />
          </button>
          <span>{item.kind}</span>
          <button
            type="button"
            disabled={imageState === 'failed'}
            onClick={() => setZoom(!zoom)}
            aria-label={zoom ? '适应画面' : '放大影像'}
          >
            {zoom ? <ZoomOut size={18} /> : <ZoomIn size={18} />}
            <span>{zoom ? '适应画面' : '放大细节'}</span>
          </button>
          <button type="button" onClick={() => change(1)} disabled={!canNavigate} aria-label="下一幅影像">
            <ChevronRight size={19} />
          </button>
        </div>
      </div>
      <aside ref={notes} className="lightbox-notes"><span className={`media-kind kind-${item.kind==='生成概念'?'concept':item.kind==='原理图解'?'diagram':'archive'}`}>{item.kind}</span><h2>{item.title}</h2><p className="lightbox-caption">{item.caption}</p>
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
      <div className="lightbox-links">{item.sourceUrl&&<a href={item.sourceUrl} target="_blank" rel="noreferrer">阅读图像原始资料<ArrowUpRight size={15}/></a>}{item.rightsUrl&&<a href={item.rightsUrl} target="_blank" rel="noreferrer">查看媒体使用规则<ArrowUpRight size={15}/></a>}<AssetDownload href={item.src}><ArrowDownToLine size={15}/>下载本站所存图像</AssetDownload></div><p className="lightbox-keyboard">← → 切换影像　·　Esc 返回阅读</p></aside>
    </div>
  )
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
