import {canUseNavigationKey} from './navigationKeys';
import {useEffect,useRef,useState} from 'react';
import {ArrowDownToLine,ArrowRight,ArrowUpRight,Check,ChevronRight,Focus,Layers2,MapPin} from 'lucide-react';
import AssetDownload from './AssetDownload';
import {assetUrl} from './assetUrl';
import {drawWindow,loadWindow,reflectance,sceneAsset,windowTitle} from './landsatRaster';
import type {SceneManifest,SceneWindow} from './landsatRaster';
import './landsat-study.css';

const itemUrl='https://planetarycomputer.microsoft.com/api/stac/v1/collections/landsat-c2-l2/items/LE07_L2SP_122044_20061220_02_T1';
const scienceReport='https://pubs.usgs.gov/fs/2005/3130/FS-2005-3130.pdf';
const fieldGuide='https://www.usgs.gov/landsat-missions/landsat-collection-2-quality-assessment-bands';
const format=(n:number)=>n.toLocaleString('en-US');
const percent=(part:number,total:number)=>(100*part/total).toFixed(2)+'%';

function WindowMap({scene,id,onSelect}:{scene:SceneManifest;id:string;onSelect:(id:string)=>void}){
  return <figure className="ls-map"><div><img src={sceneAsset('scene.webp')} width="775" height="702" alt="珠江三角洲的整景影像。扫描中线附近较连续，向两侧出现越来越宽的空白。"/>
    {scene.windows.map(w=><button key={w.id} aria-label={'在整景图上选择'+windowTitle(w.id)} aria-pressed={w.id===id}
      style={{left:(100*w.col/scene.width)+'%',top:(100*w.row/scene.height)+'%',width:(100*w.width/scene.width)+'%',height:(100*w.height/scene.height)+'%'}} onClick={()=>onSelect(w.id)}/>)}</div>
    <figcaption>方框标出取样位置。北向上，整景缩略图仅作定位。</figcaption></figure>;
}

function PixelInspector({scene,tile,overlay}:{scene:SceneManifest;tile:SceneWindow;overlay:boolean}){
  const [samples,setSamples]=useState<Uint16Array|null>(null),[attempt,retry]=useState(0),[error,setError]=useState('');
  const [point,setPoint]=useState({x:Math.floor(tile.width/2),y:Math.floor(tile.height/2)});
  const canvas=useRef<HTMLCanvasElement>(null), stage=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const controller=new AbortController();setError('');
    loadWindow(tile,controller.signal).then(data=>{if(!controller.signal.aborted)setSamples(data);})
      .catch(()=>{if(!controller.signal.aborted)setError('窗口数据未能载入或校验未通过。可重试，也可以下载样本离线读取。');});
    return ()=>controller.abort();
  },[tile,attempt]);
  useEffect(()=>{if(canvas.current&&samples)drawWindow(canvas.current,samples,overlay);},[samples,overlay]);
  const {x,y}=point,offset=(y*tile.width+x)*5,qa=samples?.[offset+3]??0,sat=samples?.[offset+4]??0,fill=!!(qa&1);
  const pixelCol=tile.col+x,pixelRow=tile.row+y;
  const [a,b,c,d,e,f]=scene.transform;
  const flags=fill?['填充值']:([[1,'膨胀云'],[3,'高置信云'],[4,'云影'],[5,'雪'],[7,'水体']] as const).filter(([bit])=>qa&(1<<bit)).map(([,name])=>name);
  function findSample(wantFill:boolean){
    if(!samples)return;
    // Prefer a nearby example so the spatial relation to the previous sample is visible.
    for(let distance=1; distance<tile.width*tile.height; distance++){
      const next=(y*tile.width+x+distance)%(tile.width*tile.height);
      if(Boolean(samples[next*5+3]&1)===wantFill){setPoint({x:next%tile.width,y:Math.floor(next/tile.width)});break;}
    }
  }
  const clamp=(n:number,max:number)=>Math.max(0,Math.min(max-1,n));
  return <div className="ls-pixel-grid">
    <figure className="ls-raster"><div className="ls-raster-stage" ref={stage} tabIndex={0} role="group" aria-label="像元选择区，点击或用方向键逐像元移动" onClick={event=>{
      const r=event.currentTarget.getBoundingClientRect();setPoint({x:clamp(Math.floor((event.clientX-r.left)/r.width*tile.width),tile.width),y:clamp(Math.floor((event.clientY-r.top)/r.height*tile.height),tile.height)});
    }} onKeyDown={event=>{
      if(!canUseNavigationKey(event))return;
      const delta:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};const move=delta[event.key];if(!move)return;
      event.preventDefault();setPoint(p=>({x:clamp(p.x+move[0],tile.width),y:clamp(p.y+move[1],tile.height)}));
    }}>
      <img src={sceneAsset(tile.id+'.webp')} alt={windowTitle(tile.id)+'的红绿蓝三波段合成图'} width={tile.width} height={tile.height}/>
      <canvas ref={canvas} width={tile.width} height={tile.height} hidden={!samples} aria-hidden="true"/>
      {samples&&<i className="ls-cross" style={{left:(100*(x+.5)/tile.width)+'%',top:(100*(y+.5)/tile.height)+'%'}}/>}
      <span className="ls-scale" aria-hidden="true"><i/>3 km</span>
    </div><figcaption>11.52 × 11.52 km · 点击图面或用方向键移动十字线</figcaption></figure>
    <div className="ls-readout"><span className="ls-label"><Focus size={15}/> 像元读数</span>
      {error?<p role="alert">{error} <button onClick={()=>retry(v=>v+1)}>重试</button></p>:!samples?<p role="status">正在解码 GeoTIFF 窗口…</p>:<>
        <div className="ls-point" aria-live="polite" aria-atomic="true"><h3>{fill?'扫描空缺':'有观测值'}</h3><p>原景第 <b>{format(pixelCol)}</b> 列、第 <b>{format(pixelRow)}</b> 行 <small>从 0 起算</small></p>
          <dl><div><dt>QA_PIXEL</dt><dd>{qa} <small>bit 0 = {qa&1}</small></dd></div>
            <div><dt>质量解释</dt><dd>{flags.length?flags.join('、'):'未标记上述云、影、雪或水体'}</dd></div>
            <div><dt>红波段 DN</dt><dd>{samples[offset]}{fill&&<small>填充值</small>}</dd></div>
            <div><dt>红波段地表反射率</dt><dd>{fill?'缺测':reflectance(samples[offset]).toFixed(5)}</dd></div>
            <div><dt>QA_RADSAT</dt><dd>{sat} <small>bit 9 = {(sat>>9)&1}</small></dd></div>
            <div><dt>像元中心 E / N（m）</dt><dd>{Math.round(a*(pixelCol+.5)+b*(pixelRow+.5)+c)} / {Math.round(d*(pixelCol+.5)+e*(pixelRow+.5)+f)}</dd></div>
          </dl></div>
        <div className="ls-jump"><button onClick={()=>findSample(true)}>定位缺测点</button><button onClick={()=>findSample(false)}>定位有值点</button></div>
      </>}
    </div></div>;
}

function locationWindow(){return new URLSearchParams(location.hash.split('?')[1]).get('window')==='center'?'center':'east';}

export default function LandsatStudy(){
  const [scene,setScene]=useState<SceneManifest|null>(null),[id,setId]=useState(locationWindow),[overlay,setOverlay]=useState(false),[failed,setFailed]=useState(false),[attempt,retry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();setFailed(false);
    fetch(sceneAsset('provenance.json'),{signal:controller.signal}).then(r=>{if(!r.ok)throw new Error();return r.json();})
      .then((value:SceneManifest)=>{if(!controller.signal.aborted)setScene(value);}).catch(()=>{if(!controller.signal.aborted)setFailed(true);});
    return ()=>controller.abort();
  },[attempt]);
  useEffect(()=>{
    const sync=()=>setId(locationWindow());
    window.addEventListener('hashchange',sync);
    return ()=>window.removeEventListener('hashchange',sync);
  },[]);
  function selectWindow(next:string){
    if(next===id)return;
    const [route,query]=location.hash.split('?');
    const params=new URLSearchParams(query);
    params.set('window',next);
    location.hash=route+'?'+params.toString();
  }
  const tile=scene?.windows.find(w=>w.id===id);
  return <article className="landsat-study content-wrap">
    <header className="ls-intro"><div><span className="ls-label">Landsat 7 · ETM+ / 对地观测</span><h1>卫星影像里，哪些地方没有被拍到？</h1><p>2006 年 12 月 20 日，Landsat 7 扫过珠江三角洲。目录记录的整景云量为 0%，画面里却横贯着一道道黑带。对照仪器的扫描方式和原文件里的质量标记，可以分清哪里有地表读数、哪里缺测。</p></div>
      <dl><div><dt>获取时间</dt><dd>2006.12.20 · 02:42 UTC</dd></div><div><dt>产品</dt><dd>Collection 2 · Level-2 · Tier 1</dd></div><div><dt>轨道 / 行号</dt><dd>WRS-2 · 122 / 044</dd></div></dl></header>
    {!scene||!tile?<div className="ls-loading" role="status">{failed?<>未能载入观测清单。<button onClick={()=>retry(v=>v+1)}>重新加载</button></>:'正在读取观测清单…'}</div>:<>
      <section className="ls-workbench" aria-label="Landsat 影像阅片台"><header><div><span className="ls-label">珠江三角洲 · 窗口对照</span><h2>在同一景中读两个位置</h2></div><div className="ls-layer" role="group" aria-label="显示图层"><button aria-pressed={!overlay} onClick={()=>setOverlay(false)}>观测影像</button><button aria-pressed={overlay} onClick={()=>setOverlay(true)}><Layers2 size={14}/>标出缺测</button></div></header>
        <div className="ls-work-grid"><div className="ls-window-list"><h3><MapPin size={16}/>选取窗口</h3>{scene.windows.map(w=><button key={w.id} aria-pressed={id===w.id} onClick={()=>selectWindow(w.id)}><strong>{windowTitle(w.id)}{id===w.id&&<Check size={15}/>}</strong><small>{percent(w.fill,w.pixels)} 缺测</small></button>)}<WindowMap scene={scene} id={id} onSelect={selectWindow}/></div>
          <div><PixelInspector key={tile.id} scene={scene} tile={tile} overlay={overlay}/>
            <p className="ls-layer-key"><i className={overlay?'on':''}/>{overlay?'橙色':'黑色'}表示 QA_PIXEL 的填充位。暗色水面仍可能有有效读数，以十字线的质量位为准。</p></div></div>
      </section>
      <section className="ls-body"><div className="ls-science"><h2>一次扫描为什么留下楔形空隙</h2><p>ETM+ 的主扫描镜横向往返时，卫星也在沿轨前进。扫描线校正器原本补偿这段位移，让相邻扫描条带接合。2003 年 5 月 31 日机构失效后，视线在地面划出折线，相邻条带在一侧重叠、另一侧漏扫。漏扫的楔形区域由中线向两侧变宽，重采样到北向上的地图后呈斜条状。</p><p>USGS 给出的约 22% 是典型整景损失。这里两个窗口处于同一组行号、各有 147,456 个像元。靠中线的窗口只有 {format(scene.windows.find(w=>w.id==='center')!.fill)} 个填充值，东侧有 {format(scene.windows.find(w=>w.id==='east')!.fill)} 个。做海岸线、耕地或灾情变化分析时，研究区落在哪里，决定了真正可比较的覆盖面积。</p><a href={scienceReport} target="_blank" rel="noreferrer">USGS 故障说明与跨日期补缝图例<ArrowUpRight size={15}/></a></div>
        <aside><h3>这次采集能回答什么</h3><p>对于两期岸线变化，先在配准后的两景取共同有效区，再检查潮位、云影和浑浊水体。另一日期的像元可以补出视觉连续的地图，填入的岸线属于另一天。</p><p>若模拟这一传感器的覆盖损失，可以将样本掩膜叠到完整参考场上，记录漏掉了哪些区域。两个小窗只描述这景的具体位置。</p></aside></section>
      <section className="ls-files"><h2>原文件与复核</h2><p>两个 GeoTIFF 均保留原投影 UTM 49N 和 30 m 网格。前 3 个波段依次为红、绿、蓝地表反射率的存储整数，随后为 QA_PIXEL 与 QA_RADSAT。页面直接解码同一份下载文件。</p><div className="ls-downloads">
        {scene.windows.map(w=><AssetDownload key={w.id} href={sceneAsset(w.file)} name={'Landsat7-'+w.file}><ArrowDownToLine size={17}/>{windowTitle(w.id)} GeoTIFF <small>{Math.round(w.bytes/1024)} KiB</small></AssetDownload>)}
        <AssetDownload href={sceneAsset('MTL.json')}><ArrowDownToLine size={16}/>原产品元数据</AssetDownload>
        <AssetDownload href={sceneAsset('provenance.json')}><ArrowDownToLine size={16}/>窗口与 SHA-256 清单</AssetDownload>
        <AssetDownload href={assetUrl('/repro/landsat_windows.py')}><ArrowDownToLine size={16}/>原景裁窗脚本</AssetDownload>
      </div><details><summary>复核质量位、计数和像元坐标<ChevronRight size={17}/></summary><p>用 Rasterio 打开所选窗口，依次读取第 4 和第 1 波段。下面的计数只测试填充位，云与阴影需要另外筛选。东侧窗口的 QA_RADSAT bit 9 计数为 {scene.windows[0].dropped}，因此在此产品中，单查 dropped pixel 会漏掉图中的扫描空缺。</p><pre>{'import rasterio\nwith rasterio.open("Landsat7-east.tif") as ds:\n    qa, red = ds.read(4), ds.read(1)\n    fill = (qa & 1) != 0\n    print(int(fill.sum()), qa.size)  # 58716, 147456\n    print(ds.xy(192, 192))          # 像元中心，顺序为行、列'}</pre><p>从整景复核时，在原始各波段提取清单的 col、row、width、height，两个偏移量从 0 起算。脚本先校验六份原文件摘要，并对写出的全部五个波段逐像元回读。颜色显示采用相同的非线性拉伸，科学读数来自未拉伸整数。</p></details>
      <div className="ls-source-links"><a target="_blank" rel="noreferrer" href={itemUrl}>原景 STAC 目录<ArrowUpRight size={14}/></a><a target="_blank" rel="noreferrer" href={fieldGuide}>USGS 质量位定义<ArrowUpRight size={14}/></a><a href="https://www.usgs.gov/landsat-missions/landsat-collection-2-surface-reflectance" target="_blank" rel="noreferrer">地表反射率与比例因子<ArrowUpRight size={14}/></a><a href="#/knowledge?read=lesson%2Fearth-observation-quality">阅读质量掩膜笔记<ArrowRight size={14}/></a></div><small>USGS / Landsat · 本站裁取和显示 · 核查于 2026.11.18</small></section>
    </>}
  </article>;
}
