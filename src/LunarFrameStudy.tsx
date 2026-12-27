import {canUseNavigationKey} from './navigationKeys';
import {useEffect, useState} from 'react';
import AssetDownload from './AssetDownload';
import {assetUrl} from './assetUrl';
import './lunar-frame-study.css';

type Pixel = {lon:number; lat:number; x:number; y:number; col:number; row:number; dn:number; count:number};
type Site = {id:string; name:string; labels:string[]; projected:Pixel; unrotated:Pixel; left:number; top:number;
  paXYZ:number[]; meXYZ:number[]; referenceErrorMm:number; chordM:number; size:number;
  minM:number; maxM:number; sampledCells:number; version:string};
type Report = {sites:Site[]; versions:Record<string,string>};
type Point = 'projected'|'unrotated';
type Layer = 'height'|'counts';
type Cell = {x:number;y:number};
type Bands = {id:string;height:number[];counts:number[]};
const folder = '/data/lunar-frames/';
const pds = 'https://pds-geosciences.wustl.edu/lro/lro-l-lola-3-rdr-v1/lrolol_1xxx/data/lola_gdr/cylindrical/img/';
const kernel = 'https://naif.jpl.nasa.gov/pub/naif/generic_kernels/fk/satellites/moon_de440_250416.tf';
const table = 'https://naif.jpl.nasa.gov/pub/naif/generic_kernels/spk/planets/de440_and_de441.pdf#page=4';
const pointNames:Record<Point,string> = {projected:'转换后',unrotated:'漏转换'};
const format = (n:number, digits=0) => n.toLocaleString('zh-CN',{minimumFractionDigits:digits,maximumFractionDigits:digits});

function MapWindow({site,layer,point,setPoint,cell,readCell}:{site:Site;layer:Layer;point:Point;setPoint:(p:Point)=>void;cell:Cell|null;readCell:(c:Cell)=>void}) {
  const current=cell??site[point];
  const select=(x:number,y:number)=>readCell({x:Math.min(site.size-1,Math.max(0,Math.floor(x))),y:Math.min(site.size-1,Math.max(0,Math.floor(y)))});
  return <figure className="lunar-map">
    <div className="lunar-grid" aria-label={site.name+' 附近的月面网格，图像上北下南，右方为东'}>
      <img src={assetUrl(folder+site.id+'-'+layer+'.png')} alt={site.name+(layer==='height'?' 高程栅格的分层设色图':' 每个网格内的激光测点数量图')} width="96" height="96"/>
      <button className="lunar-pixel-reader" aria-label="在地图上取样。方向键逐格移动，回车读取当前位置" onClick={event=>{
        if(event.detail===0){select(current.x,current.y);return;}
        const box=event.currentTarget.getBoundingClientRect();
        select((event.clientX-box.left)*site.size/box.width,(event.clientY-box.top)*site.size/box.height);
      }} onKeyDown={event=>{
        if(!canUseNavigationKey(event))return;
        const delta:Record<string,number[]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
        const move=delta[event.key];
        if(move){event.preventDefault();select(current.x+move[0],current.y+move[1]);}
      }}/>
      <svg viewBox={`0 0 ${site.size} ${site.size}`} aria-hidden="true" className="lunar-connector"><line x1={site.projected.x} y1={site.projected.y} x2={site.unrotated.x} y2={site.unrotated.y}/></svg>
      {(['projected','unrotated'] as const).map(k=><button key={k} className={'lunar-mark '+k} style={{left:100*site[k].x/site.size+'%',top:100*site[k].y/site.size+'%'}} aria-label={'读取'+pointNames[k]+'的像元'} aria-pressed={!cell&&point===k} onClick={()=>setPoint(k)}><i aria-hidden="true"/></button>)}
      {cell&&<i className="lunar-crosshair" aria-hidden="true" style={{left:100*(cell.x+.5)/site.size+'%',top:100*(cell.y+.5)/site.size+'%'}}/>}
      <span className="lunar-north" aria-hidden="true">↑ 北</span>
    </div>
    <figcaption>
      {layer==='height'?<><span className="lunar-gradient" aria-hidden="true"/><div className="lunar-scale"><span>{format(site.minM,1)} m</span><span>当地高程</span><span>{format(site.maxM,1)} m</span></div></>:<div className="lunar-count-key">{['0 次','1 次','2 次','≥3 次'].map((s,i)=><span key={s}><i className={'count-'+i}/>{s}</span>)}</div>}
      <p>原网格 96 × 96 格。每格跨 1/1024°，南北约 29.6 米，在此纬度东西约 {(29.61265*Math.cos(site.projected.lat*Math.PI/180)).toFixed(1)} 米。图按原始行列等宽绘制。</p>
    </figcaption>
  </figure>;
}

export default function LunarFrameStudy() {
  const [report,setReport]=useState<Report|null>(null);
  const [failed,setFailed]=useState(false), [attempt,setAttempt]=useState(0);
  const [id,setId]=useState('apollo11'), [layer,setLayer]=useState<Layer>('height'), [point,setPoint]=useState<Point>('projected');
  const [cell,setCell]=useState<Cell|null>(null),[bands,setBands]=useState<Bands|null>(null),[bandError,setBandError]=useState(false),[retry,setRetry]=useState(0);
  const needBands=cell!==null&&bands?.id!==id;
  useEffect(()=>{
    const controller=new AbortController();
    setFailed(false);
    fetch(assetUrl(folder+'report.json'),{signal:controller.signal}).then(r=>{
      if(!r.ok) throw Error('report');
      return r.json() as Promise<Report>;
    }).then(r=>{if(!controller.signal.aborted)setReport(r);}).catch(()=>{if(!controller.signal.aborted)setFailed(true);});
    return ()=>controller.abort();
  },[attempt]);
  useEffect(()=>{
    if(!needBands)return;
    const controller=new AbortController();
    setBandError(false);
    async function readBands(){
      const response=await fetch(assetUrl(folder+id+'-pixels.json'),{signal:controller.signal});
      if(!response.ok)throw Error('raster');
      const data=await response.json();
      if(data.width!==96||data.height!==96||data.order!=='row-major'||
        data.elevationDn?.length!==96*96||data.counts?.length!==96*96)throw Error('grid');
      if(!controller.signal.aborted)setBands({id,height:data.elevationDn,counts:data.counts});
    }
    readBands().catch(()=>{if(!controller.signal.aborted)setBandError(true);});
    return ()=>controller.abort();
  },[id,needBands,retry]);
  if(!report)return <div className="lunar-loading" role="status">{failed?<><p>月面窗口的复算记录未能加载。</p><button onClick={()=>setAttempt(v=>v+1)}>重新加载</button></>:'正在读取五个参考点和测高记录…'}</div>;
  const site=report.sites.find(s=>s.id===id)??report.sites[0];
  const pixelsReady=bands?.id===site.id;
  const index=cell?cell.y*site.size+cell.x:0;
  const pixel=cell?{
    lon:site.projected.lon+(cell.x+.5-site.projected.x)/1024,lat:site.projected.lat-(cell.y+.5-site.projected.y)/1024,
    col:site.left+cell.x,row:site.top+cell.y,dn:pixelsReady?Number(bands.height[index]):0,count:pixelsReady?Number(bands.counts[index]):0
  }:site[point];
  const reading=cell&&!pixelsReady;
  const pickPoint=(p:Point)=>{setPoint(p);setCell(null);};
  return <article className="lunar-study" aria-labelledby="lunar-study-title">
    <header className="lunar-intro"><p className="lunar-byline">月球激光测距 · JPL / LRO–LOLA</p>
      <h3 id="lunar-study-title">把月面反射器标回地图</h3>
      <p>阿波罗 11 号在月面留下了一组激光反射器。论文给出它的两套月固坐标，同时也留下了一道制图难题。取同一个三维位置，把主惯性轴直接当作地图坐标，这个点会落在约 831 米外。下面用五组真实坐标和月球轨道器的激光测高资料，找出两个点各自落在哪一格。</p>
    </header>
    <div className="lunar-station-picker"><label htmlFor="lunar-site">反射器</label><select id="lunar-site" value={id} onChange={e=>{setId(e.target.value);setCell(null);setBandError(false);}}>{report.sites.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>
      <div role="group" aria-label="月面地图图层" className="lunar-controls">{(['height','counts'] as const).map(k=><button key={k} aria-pressed={layer===k} onClick={()=>setLayer(k)}>{k==='height'?'地形高程':'激光测点数'}</button>)}</div>
    </div>
    <div className="lunar-layout">
      <MapWindow site={site} layer={layer} point={point} setPoint={pickPoint} cell={cell} readCell={setCell}/>
      <section className="lunar-readout" aria-label="地图像元读数">
        <p className="lunar-readout-label">误用参考系的位置差</p><strong className="lunar-distance">{format(site.chordM,1)} <small>m</small></strong>
        <p>两组坐标被画在同一图上时，两点在月固三维空间的直线距离。选一个标记，或点地图任意位置，读取那一格的两个波段。</p>
        <div className="lunar-points" role="group" aria-label="选择像元">{(['projected','unrotated'] as const).map(k=><button key={k} aria-pressed={!cell&&point===k} onClick={()=>pickPoint(k)}><i className={k}/>{pointNames[k]}</button>)}{cell&&<span>正在查看自选像元</span>}</div>
        <dl aria-live="polite"><div><dt>{cell?'像元中心经纬':'月面经纬'}</dt><dd>{pixel.lon.toFixed(5)}° E<br/>{Math.abs(pixel.lat).toFixed(5)}° {pixel.lat<0?'S':'N'}</dd></div><div><dt>原图列 / 行</dt><dd>{pixel.col} / {pixel.row}<small>从 0 计数</small></dd></div><div><dt>地面高程</dt><dd>{reading?'—':<>{format(pixel.dn*0.5,1)} m<small>原始 DN {pixel.dn} × 0.5 m</small></>}</dd></div><div><dt>本格激光测点</dt><dd>{reading?'—':pixel.count+' 次'}</dd></div></dl>
        {reading?<p className="lunar-reading-note" role="status">{bandError?<><span>本区像元数据未能打开。 </span><button onClick={()=>setRetry(n=>n+1)}>重新读取</button></>:'正在读取本区像元…'}</p>:<p className="lunar-reading-note">{pixel.count===0?'此格没有直接测点。成图时可用相邻测量插值，因此高程波段仍有数值。':'此格包含直接测点。一个网格给出一个地形高程，无法从该值单独辨认反射器。'} 此窗口共有 {format(site.sampledCells)} / {format(site.size**2)} 格有直接测点。</p>}
      </section>
    </div>
    <details className="lunar-note"><summary>从论文里的 XYZ 到影像行列</summary>
      <p>Park 等人把同一批月球激光测距解列在两套轴下。使用 DE440 主惯性轴列作为输入，把表中另一列保留作独立检查。下面是 {site.name} 的月心直角坐标，单位为米。</p>
      <div className="lunar-table-wrap"><table><thead><tr><th scope="col">坐标轴</th>{['X','Y','Z'].map(a=><th key={a} scope="col">{a}</th>)}</tr></thead><tbody>{[['论文 PA 输入',site.paXYZ],['SPICE 旋转结果',site.meXYZ]].map(([name,xyz])=><tr key={String(name)}><th scope="row">{name}</th>{(xyz as number[]).map((n,i)=><td key={i}>{n.toFixed(3)}</td>)}</tr>)}</tbody></table></div>
      <p>NAIF 的 tkfram(31009) 返回从制图系到父系 31008 的矩阵，转置后才是这里需要的方向。复算与论文右列相差 {site.referenceErrorMm.toFixed(3)} 毫米。该差值检验抄录和旋转方向，两列原数均已按毫米舍入。实际定位的物理不确定度需另查论文。</p>
      <p>目标系 MOON_ME_DE440_ME421 是 DE440 给出的平均地球方向实现，与 LOLA 图签采用的 DE421 制图轴接近对齐。按东经 0–360°、月心纬度和标签的西、北边界定位像元。GeoTIFF 以 1,737,400 米参考球、180° 中央经线建立等距圆柱投影。读投影米坐标和用图签直接计算行列得到相同的格。</p>
      <div className="lunar-sources"><a href={table} target="_blank" rel="noreferrer">Park 等，表 1</a><a href={kernel} target="_blank" rel="noreferrer">JPL 月固系定义</a><a href="https://naif.jpl.nasa.gov/pub/naif/toolkit_docs/C/cspice/tkfram_c.html" target="_blank" rel="noreferrer">tkfram 旋转方向</a><a href="https://proj.org/en/stable/operations/projections/eqc.html" target="_blank" rel="noreferrer">PROJ 投影参数</a></div>
    </details>
    <details className="lunar-note"><summary>为何高程有值，激光测点却是零？</summary>
      <p>这两份 LOLA 产品使用 2009 年 7 月 13 日至 2011 年 1 月 31 日的测量，版本 {site.version}。LDEM 是地形网格，解码后给出相对参考球的表面高度。LDEC 统计每格贡献的观测点。覆盖稀疏处可能仍能画出连续地形。颜色按每个窗口的最低与最高高程分别拉伸。</p>
      <p>两张图均为 30,720 列、15,360 行。高程每像元 16 位，一行确为 61,440 字节。测点计数只有 8 位，其标签中的 RECORD_BYTES 仍写了 61,440。实际 IMG 总长 471,859,200 字节，除以行数可得一行 30,720 字节。复算按实际总长、列数和位宽取字节；下载的 GeoTIFF 将计数无损扩为 16 位，放在第二波段。</p>
      <div className="lunar-sources"><a href={pds+site.labels[0]} target="_blank" rel="noreferrer">本区 LDEM 高程标签</a><a href={pds+site.labels[1]} target="_blank" rel="noreferrer">本区 LDEC 计数标签</a><a href="https://doi.org/10.17189/1520642" target="_blank" rel="noreferrer">NASA PDS 数据集</a></div>
    </details>
    <details className="lunar-note"><summary>用本地软件重做这五个窗口</summary>
      <p>将复算包解压到同一个文件夹。包内有五幅双波段 GeoTIFF、原始图签、论文数表、原始参考系文件、比对结果与脚本。网页使用同一批像元的 JSON 数组，按行存放，已与 GeoTIFF 逐值比对。在 Python 3.12 环境安装依赖后，第二行可离线运行。</p>
      <pre><code>{'python -m pip install spiceypy=='+report.versions.SpiceyPy+' pyproj=='+report.versions.pyproj+' rasterio=='+report.versions.Rasterio+' numpy==2.5.5\npython lunar_frames.py\npython lunar_frames.py --check-source'}</code></pre>
      <p>最后一行从 PDS 重读十段原始影像，检查返回字节范围、文件长度和每段摘要，再比对本地每个像元。它还从 JPL 取得月球姿态二进制核，以 pxform 在 J2000 检查离线固定旋转。已复核的底层版本为 {report.versions.CSPICE}、PROJ {report.versions.PROJ}、GDAL {report.versions.GDAL}。</p>
      <div className="lunar-sources"><a href={assetUrl(folder+site.id+'-pixels.json')} target="_blank" rel="noreferrer">{site.name} 两波段原值（JSON）</a><a href={assetUrl(folder+'report.json')} target="_blank" rel="noreferrer">五个窗口的复算记录（JSON）</a></div>
    </details>
    <footer className="lunar-downloads"><AssetDownload href={assetUrl(folder+'lunar-frame-kit.zip')}>下载全部复算资料（ZIP）</AssetDownload><AssetDownload href={assetUrl(folder+site.id+'.tif')}>{site.name} 双波段 GeoTIFF</AssetDownload><a href={table} target="_blank" rel="noreferrer">原论文与坐标表</a></footer>
  </article>;
}
