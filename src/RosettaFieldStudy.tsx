import {canUseNavigationKey} from './navigationKeys';
import {useEffect, useRef, useState} from 'react';
import type {KeyboardEvent, PointerEvent} from 'react';
import {ArrowUpRight, Crosshair, Expand, ScanSearch} from 'lucide-react';
import field from '../research/rosetta-philae-v18.json';
import {assetUrl} from './assetUrl';
import {vehicleImages} from './media';
import {useMediaViewer} from './VisualMedia';
import './rosetta-field.css';

const gallery = vehicleImages('rosetta');
const archive = field.archive;
const side = archive.window;
const defaultWhite = 12;
const black = 0.7;
const unit = 'µW m⁻² sr⁻¹ nm⁻¹';
const sources: Record<string, {label:string; url:string}> = field.sources;

function References({ids}:{ids:string[]}) {
  return <div className="rosetta-references">
    {ids.map(id=><a key={id} href={sources[id].url} target="_blank" rel="noreferrer">
      {sources[id].label}<ArrowUpRight size={12} aria-hidden="true"/>
    </a>)}
  </div>;
}

function RadianceWindow() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [samples,setSamples] = useState<Float32Array|null>(null);
  const [failed,setFailed] = useState(false);
  const [white,setWhite] = useState(defaultWhite);
  const [point,setPoint] = useState({x:archive.points[0].x, y:archive.points[0].y});
  useEffect(()=>{
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(assetUrl(archive.data), {signal:controller.signal});
        if (!response.ok) throw new Error('Image samples unavailable');
        const buffer = await response.arrayBuffer();
        if (buffer.byteLength !== side*side*4) throw new Error('Incomplete image samples');
        const data = new DataView(buffer);
        const values = Float32Array.from({length:side*side},(_,i)=>data.getFloat32(i*4,true));
        if (!controller.signal.aborted) setSamples(values);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void load();
    return ()=>controller.abort();
  },[]);
  useEffect(()=>{
    const ctx = canvas.current?.getContext('2d');
    if (!ctx || !samples) return;
    const rgba = ctx.createImageData(side,side);
    const span = Math.log(white/black);
    for (let i=0;i<samples.length;i++) {
      const gray = Math.round(255*Math.min(1, Math.max(0, Math.log(samples[i]*1e6/black)/span)));
      const offset = i*4;
      rgba.data[offset] = rgba.data[offset+1] = rgba.data[offset+2] = gray;
      rgba.data[offset+3] = 255;
    }
    ctx.putImageData(rgba,0,0);
  },[samples,white]);

  const bound = (value:number)=>Math.max(0,Math.min(side-1,value));
  function pick(e:PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    setPoint({x:bound(Math.floor(side*(e.clientX-rect.left)/rect.width)), y:bound(Math.floor(side*(e.clientY-rect.top)/rect.height))});
  }
  function move(e:KeyboardEvent<HTMLCanvasElement>) {
    if (!canUseNavigationKey(e)) return
    const offsets:Record<string,[number,number]> = {ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1]};
    const delta = offsets[e.key];
    if (!delta) return;
    e.preventDefault();
    setPoint(p=>({x:bound(p.x+delta[0]), y:bound(p.y+delta[1])}));
  }
  const value = samples?.[point.y*side+point.x];
  const x = archive.displayLeft+point.x+1, y = archive.height-archive.displayTop-point.y;
  return <div className="rosetta-window">
    <div className="rosetta-pixels">
      <img src={assetUrl('/images/archive/rosetta-philae-window.webp')} alt="阴影中菲莱的方形机身、向右上伸展的长支腿与下方脚端"/>
      {samples&&<>
        <canvas width={side} height={side} ref={canvas} tabIndex={0} onPointerDown={pick} onKeyDown={move}
          role="group" aria-label="菲莱局部影像，点选像元，或使用方向键移动一个像元" aria-describedby="rosetta-pixel-value"/>
        <span className="rosetta-reticle" aria-hidden="true" style={{left:(point.x+.5)*100/side+'%',top:(point.y+.5)*100/side+'%'}}/>
      </>}
    </div>
    <div className="rosetta-pixel-data">
      <output id="rosetta-pixel-value" aria-live="polite"><Crosshair size={14} aria-hidden="true"/>
        {value===undefined ? (failed?'样本暂未载入，当前显示已保存的局部图。':'正在读取定标像元…') : <>FITS ({x}, {y}) <b>{(value*1e6).toFixed(3)}</b> {unit}</>}
      </output>
      <div className="rosetta-sample-buttons" role="group" aria-label="查看参考像元">{archive.points.map(p=><button key={p.name} type="button"
        disabled={!samples} aria-pressed={p.x===point.x&&p.y===point.y} onClick={()=>setPoint(p)}>{p.name}</button>)}</div>
      <label className="rosetta-stretch">
        <span>显示白点 <b>{white} {unit}</b></span>
        <input type="range" min={4} max={180} value={white} disabled={!samples} aria-label="局部影像显示白点" onChange={e=>setWhite(Number(e.target.value))}/>
      </label>
    </div>
  </div>;
}

function ArchiveDetails() {
  return <details className="rosetta-archive">
    <summary>核对这次曝光与裁切位置</summary>
    <code>{archive.product}</code>
    <p>原始文件名里有 19.57.55.254。读取 FITS 的 DATE-OBS 和独立 PDS 标签的 START_TIME，两者都给出 19:59:24.016 UTC。橙色滤光片曝光 2.45 秒，产品为 L3 定标光谱辐亮度。</p>
    <p>搜寻论文给出拍摄着陆器时距离约 2.7 千米。档案同时给出到彗核中心的距离 4.28701 千米，以及到全幅中心视线与模型表面交点的距离 2.634 千米。菲莱在视场右缘，相机尺度应采用论文针对着陆地点给出的近似值。</p>
    <p>全幅 2048 × 2048。本地保留 FITS 第 1953–2048 列、第 1111–1206 行，从 1 编号，两端均含。为与档案浏览图方向一致，显示时先画第 1206 行。每个方格对应一个原始浮点样本。移动白点只改变屏幕灰度，彩色取样框的读数来自文件。</p>
    <p>黑点固定在 0.7 {unit}，黑白点之间按对数分配灰度。局部的样本排列为从画面左上开始、逐行向右的 32 位小端浮点。FITS 使用 {archive.unit}，像元读数换算为微瓦。</p>
    <References ids={['fits','pdsLabel','iac','paper']}/>
    <a className="rosetta-file" href={assetUrl(archive.data)} download>下载 96 × 96 浮点窗口 · 36 KiB</a>
    <dl className="rosetta-checksum"><dt>原 FITS 的 SHA-256</dt><dd>{archive.rawSHA256}</dd><dt>浮点窗口的 SHA-256</dt><dd>{archive.cutoutSHA256}</dd></dl>
    <a className="rosetta-file" href="#/knowledge?read=lesson%2Fdata-provenance">站内笔记 · 记录数据来源与处理方法<ArrowUpRight size={12} aria-hidden="true"/></a>
  </details>;
}

export default function RosettaFieldStudy() {
  const [stage,setStage] = useState('identified');
  const [view,setView] = useState('window');
  const [after,setAfter] = useState(true);
  const openImage = useMediaViewer();
  const current = field.frames.find(f=>f.id===stage)!;
  const identified = stage==='identified', touching = stage==='touchdown';
  const imageId = identified ? (view==='window'?'philae-window':'abydos-full') : touching ? (after?'agilkia-after':'agilkia-before') : 'philae-leg';
  const image = gallery.find(i=>i.id==='rosetta-'+imageId)!;
  const context = gallery.find(i=>i.id==='rosetta-agilkia-navcam')!;
  return <section className="rosetta-study" aria-labelledby="rosetta-study-title">
    <header className="rosetta-intro">
      <div><h2 id="rosetta-study-title">{field.title}</h2><p>{field.intro}</p></div>
      <button type="button" className="rosetta-context" onClick={()=>openImage(context,gallery)}>
        <img src={context.src} alt={context.alt} loading="lazy" decoding="async"/>
        <span>查看双叶彗核<Expand size={13} aria-hidden="true"/></span>
      </button>
    </header>
    <div className="rosetta-stages" role="group" aria-label="选择菲莱观测日期">
      {field.frames.map(frame=><button key={frame.id} type="button" aria-pressed={stage===frame.id} onClick={()=>setStage(frame.id)}>
        <time dateTime={frame.date.replaceAll('.','-')}>{frame.date}</time><b>{frame.label}</b>
      </button>)}
    </div>
    <div className="rosetta-instrument">
      {identified&&<div className="rosetta-switch" role="group" aria-label="切换最终着陆影像范围">
        <button type="button" aria-pressed={view==='full'} onClick={()=>setView('full')}>2048² 全幅</button>
        <button type="button" aria-pressed={view==='window'} onClick={()=>setView('window')}>96² 暗部局部</button>
      </div>}
      {touching&&<div className="rosetta-switch" role="group" aria-label="比较首次触地前后">
        <button type="button" aria-pressed={!after} onClick={()=>setAfter(false)}>15:30:32 接地前</button>
        <button type="button" aria-pressed={after} onClick={()=>setAfter(true)}>15:35:32 接地后</button>
      </div>}
      <figure className="rosetta-plate">
        <div className="rosetta-plate-header"><span>{current.instrument}</span><strong>{current.scale}</strong></div>
        {identified && view==='window' ? <RadianceWindow/> : <div className="rosetta-image">
          <button type="button" className="rosetta-enlarge" onClick={()=>openImage(image,gallery)} aria-label={'放大查看'+image.title}>
            <img src={image.src} alt={image.alt} decoding="async"/><span><Expand size={14} aria-hidden="true"/>放大</span>
          </button>
          {identified&&<button type="button" className="rosetta-locator" aria-label="进入全幅右侧的菲莱局部" onClick={()=>setView('window')}
            style={{left:archive.displayLeft*100/archive.width+'%',top:archive.displayTop*100/archive.height+'%',width:side*100/archive.width+'%',height:side*100/archive.height+'%'}}/>}
        </div>}
        <figcaption><span>{image.credit}</span><a href={image.rightsUrl} target="_blank" rel="noreferrer">{touching?'CC BY-SA 3.0 IGO':'CC BY-SA 4.0'}</a></figcaption>
      </figure>
      <div className="rosetta-reading">
        <h3>{current.title}</h3><p>{current.reading}</p><p>{current.conclusion}</p>
        {identified&&view==='window'&&<p className="rosetta-instruction"><ScanSearch size={16} aria-hidden="true"/>点击图中像元或选取样点。聚焦图像后可用方向键微调。</p>}
        <References ids={current.sources}/>
        {identified&&<ArchiveDetails/>}
      </div>
    </div>
    <section className="rosetta-other">
      <h3>在拍到机身以前，着陆器传回了哪些线索？</h3>
      {field.observations.map((item,i)=><details key={item.instrument} open={i===0}>
        <summary><span>{item.label}</span><b>{item.instrument}</b></summary>
        <p>{item.text}</p><References ids={item.sources}/>
      </details>)}
      <p className="rosetta-radio">{field.radio}</p><References ids={['ess','paper']}/>
    </section>
  </section>;
}
