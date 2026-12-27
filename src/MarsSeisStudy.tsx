import {useEffect, useMemo, useRef, useState} from 'react';
import {ArrowDownToLine, ArrowUpRight} from 'lucide-react';
import AssetDownload from './AssetDownload';
import {eventStart, eventEnd, nearestTime, seisAxes, shortPeriodCounts, timeWindow} from './marsSeis';
import type {SeisAxis} from './marsSeis';
import {marsArchive, seisAsset, seisFiles} from './marsSeisArchive';
import type {SeisArchive} from './marsSeisArchive';
import './mars-seis.css';

const utc = (ms: number, digits = false) => new Date(ms).toISOString().slice(11, digits ? 23 : 19);
const photoSource = 'https://science.nasa.gov/photojournal/insights-seismometer-on-the-martian-surface/';
const windowLabels = {all:'完整 8 分钟', P:'P 波附近', S:'S 波附近'};
type WindowId = keyof typeof windowLabels;

function Plot({times, values, start, end, cursor, setCursor, picks}:{
  times:number[]; values:(number|null)[]; start:number; end:number; cursor:number; setCursor:(time:number)=>void; picks:SeisArchive['picks'];
}) {
  const chartRef=useRef<SVGSVGElement>(null);
  const [width,setWidth]=useState(754);
  useEffect(()=>{
    const element=chartRef.current;
    if(!element)return;
    const measure=()=>setWidth(Math.max(220,Math.round(element.getBoundingClientRect().width)));
    measure();const observer=new ResizeObserver(measure);observer.observe(element);
    return()=>observer.disconnect();
  },[]);
  const left = width<440?42:58, right = width-12, top = 23, bottom = 151;
  const toX = (time:number) => left + (time - start) / (end - start) * (right-left);
  const geometry = useMemo(() => {
    const {lo:low,hi:high} = timeWindow(times,start,end);
    const visible = values.slice(low,high+1).filter((n):n is number=>n!==null);
    const min = Math.floor(Math.min(...visible)), max = Math.max(min+1,Math.ceil(Math.max(...visible)));
    const toY = (value:number) => bottom-(value-min)/(max-min)*(bottom-top);
    const bins = Math.min(Math.ceil(right-left), high-low+1);
    let path = '';
    // Retain both extremes in their original time order for each horizontal bin.
    for (let b=0;b<bins;b++) {
      const from=low+Math.floor((high-low+1)*b/bins), to=low+Math.floor((high-low+1)*(b+1)/bins);
      let lo=-1, hi=-1;
      for (let i=from; i<to; i++) {
        const val=values[i];
        if (val===null) continue;
        if (lo<0 || val<values[lo]!) lo=i;
        if (hi<0 || val>values[hi]!) hi=i;
      }
      if (lo<0) continue;
      for (const i of (lo===hi ? [lo] : [Math.min(lo,hi),Math.max(lo,hi)])) path+=(path?'L':'M')+toX(times[i]).toFixed(2)+' '+toY(values[i]!).toFixed(2);
    }
    return {min,max,path};
  },[times,values,start,end,left,right]);
  function choose(event: React.PointerEvent<SVGSVGElement>) {
    const bounds=event.currentTarget.getBoundingClientRect();
    const x=(event.clientX-bounds.left)/bounds.width*width;
    setCursor(Math.max(start,Math.min(end,start+(x-left)/(right-left)*(end-start))));
  }
  return <svg ref={chartRef} className="seis-plot" viewBox={`0 0 ${width} 177`} preserveAspectRatio="none" role="img" aria-label="通道随 UTC 变化的计数波形。橙色带为目录拾取误差，蓝线为读数位置。" onPointerDown={choose}>
    <rect x={left} y={top} width={right-left} height={bottom-top} fill="#fbf8ef"/>
    {[0,.5,1].map(f=><g key={f}><line className="seis-grid" x1={left} x2={right} y1={top+(bottom-top)*f} y2={top+(bottom-top)*f}/><text x={left-7} y={top+(bottom-top)*f+4} textAnchor="end">{Math.round(geometry.max-(geometry.max-geometry.min)*f)}</text></g>)}
    {(width<440?[0,.5,1]:[0,.25,.5,.75,1]).map(f=><g key={f}><line className="seis-grid" x1={left+(right-left)*f} x2={left+(right-left)*f} y1={top} y2={bottom}/><text x={left+(right-left)*f} y="170" textAnchor={f===0?'start':f===1?'end':'middle'}>{utc(start+f*(end-start))}</text></g>)}
    {picks.filter(p=>p.ms>=start&&p.ms<=end).map(p=><g key={p.phase}><rect x={toX(p.ms-p.minus*1000)} width={toX(p.ms+p.plus*1000)-toX(p.ms-p.minus*1000)} y={top} height={bottom-top} fill="#eccdb2"/><line x1={toX(p.ms)} x2={toX(p.ms)} y1="15" y2={bottom} stroke="#a45026" strokeDasharray="3 3"/><text className="seis-mark" x={toX(p.ms)} y="12" textAnchor="middle">{p.phase}</text></g>)}
    <path d={geometry.path} fill="none" stroke="#79402a" strokeWidth="1.2" vectorEffect="non-scaling-stroke"/>
    <line x1={toX(cursor)} x2={toX(cursor)} y1={top-1} y2={bottom+1} stroke="#127285" strokeWidth="1.8"/>
  </svg>;
}

function Recorder({archive}:{archive:SeisArchive}) {
  const recorderRef=useRef<HTMLDivElement>(null);
  const [axis,setAxis]=useState<SeisAxis>('BHU'), [windowId,setWindow]=useState<WindowId>('all');
  const [detrend,setDetrend]=useState(true), [cursorTime,setCursorTime]=useState(archive.picks[0].ms);
  const trace=archive.traces[axis], meta=archive.channels.find(c=>c.axis===axis)!;
  const residual=useMemo(()=>shortPeriodCounts(trace.counts),[trace]);
  const largest=useMemo(()=>residual.reduce<number>((best,value,i)=>value!==null && Math.abs(value)>Math.abs(residual[best]??0)?i:best,50),[residual]);
  const pick=archive.picks.find(p=>p.phase===windowId);
  const start=pick ? Math.floor(pick.ms/1000)*1000-30_000 : eventStart;
  const end=pick ? start+60_000 : eventEnd;
  const {lo,hi}=timeWindow(trace.times,start,end);
  const index=Math.max(lo,Math.min(hi,nearestTime(trace.times,cursorTime)));
  const activeTime=trace.times[index];
  function selectWindow(value:WindowId) {
    setWindow(value);
    if(value!=='all')setCursorTime(archive.picks.find(p=>p.phase===value)!.ms);
  }
  function returnToWaveform(){
    recorderRef.current?.focus({preventScroll:true});
    recorderRef.current?.scrollIntoView({block:'start',behavior:'instant'});
  }
  function exportCsv() {
    const rows=['channel,utc,raw_counts,counts_minus_101_sample_mean'];
    for(let i=lo;i<=hi;i++) {
      rows.push(['XB.ELYSE.02.'+axis,new Date(trace.times[i]).toISOString(),trace.counts[i],residual[i]?.toFixed(6)??''].join(','));
    }
    const url=URL.createObjectURL(new Blob([rows.join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download='S0173a-'+axis+'-'+windowId+'.csv';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <>
    <div className="seis-recorder" ref={recorderRef} role="region" tabIndex={-1} aria-label="SEIS 波形读数台">
      <header><div><span className="seis-station">XB.ELYSE.02</span><h4>火星地表的八分钟</h4></div><span className="seis-mode">20 Hz · 原始计数</span></header>
      <div className="seis-controls"><fieldset><legend>仪器通道</legend>{seisAxes.map(a=><button key={a} aria-pressed={a===axis} onClick={()=>setAxis(a)}>{a}</button>)}</fieldset>
        <fieldset><legend>时间窗口</legend>{(Object.keys(windowLabels) as WindowId[]).map(k=><button key={k} aria-pressed={windowId===k} onClick={()=>selectWindow(k)}>{windowLabels[k]}</button>)}</fieldset>
        <label className="seis-display">显示量<select value={detrend?'short':'raw'} onChange={e=>setDetrend(e.target.value==='short')}><option value="short">扣除局部均值</option><option value="raw">原始计数</option></select></label></div>
      <figure><figcaption><strong>{axis}</strong> {detrend?'计数减去 5 秒局部均值':'数字计数'}<span>2019-05-23 · UTC</span></figcaption>
        <Plot times={trace.times} values={detrend?residual:trace.counts} start={start} end={end} cursor={activeTime} setCursor={setCursorTime} picks={archive.picks}/>
      </figure>
      <label className="seis-scrub">读数位置<input type="range" aria-label="逐样本移动读数位置" value={index} min={lo} max={hi} step={1} aria-valuetext={utc(activeTime,true)+' UTC，'+trace.counts[index]+' 计数'} onChange={e=>setCursorTime(trace.times[Number(e.target.value)])}/></label>
      <div className="seis-readout"><span>样本 UTC<strong>{utc(activeTime,true)}</strong></span><span>原始计数<strong>{trace.counts[index]}</strong></span><span>扣除局部均值<strong>{residual[index]?.toFixed(2)??'窗口不足'}</strong></span><button onClick={exportCsv}><ArrowDownToLine size={15}/>导出当前通道与窗口 CSV</button></div>
      <p className="seis-note">点击波形取样，或用滑块的方向键每次移动一个样本。绘图时保留各时段的最大、最小值。局部均值取前后各 50 个样本加上当前值，两端各 2.5 秒留空。纵轴随通道和时间窗口缩放。</p>
    </div>
    <div className="seis-findings">
      <section><h4>哪一组到时属于这次解算？</h4><p>事件文件保留了不同震源解。沿 <code>preferredOriginID → arrival → pickID</code> 关联，得到下列人工拾取。点时间可放大对应的一分钟。</p><dl>{archive.picks.map(p=><div key={p.phase}><dt>{p.phase} 波</dt><dd><button onClick={()=>{selectWindow(p.phase);returnToWaveform();}}>{p.utc.slice(11,-1)} UTC</button><small>±{p.plus} 秒 · {p.channel}</small></dd></div>)}</dl><p>两次拾取相隔 <strong>{((archive.picks[1].ms-archive.picks[0].ms)/1000).toFixed(3)} 秒</strong>。目录在 BHZ 上标注到时，图中显示的是仪器的 U、V、W 轴。竖线把目录时间对回相同的时钟。</p><p>{axis} 在这八分钟里偏离局部均值最远的样本出现在 <button className="seis-peak" onClick={()=>{setWindow('all');setDetrend(true);setCursorTime(trace.times[largest]);returnToWaveform();}}>{utc(trace.times[largest],true)} UTC</button>（{residual[largest]!.toFixed(1)} 计数）。这个尖峰标出单轴振幅的极值，目录还给出了波到达的时间误差。</p></section>
      <section><h4>{axis} 测的是哪个方向？</h4><p>这三根轴倾斜安装。StationXML 使用从北顺时针的方位角和向下为正的倾角。切换通道，可查当时生效的方向与仪器响应。</p><dl><div><dt>方位角 / 倾角</dt><dd>{meta.azimuth}° / {meta.dip}°</dd></div><div><dt>参考频率 {meta.frequency} Hz</dt><dd>{meta.sensitivity.toExponential(5)} counts / ({meta.unit})</dd></div><div><dt>响应有效期</dt><dd>{meta.start} 至 {meta.end}</dd></div></dl><p>文件给出 {meta.stages} 级响应。提取地表速度要处理频率响应，再按通道方向旋转。单个频率的灵敏度只描述该频点的增益。</p></section>
    </div>
    <div className="seis-source-links seis-next"><a href="#/research?view=insight">将这三轴计数还原为地速 →</a><a href="#/research?view=insight&panel=site">查着陆区测量和机械臂姿态 →</a></div>
    <details className="seis-sources"><summary>下载原件，重复这次读片</summary>
      <p>SEIS 仪器在火星采集数据，地面将下传的 CCSDS 包转换为归档产品。这里保存的是 EarthScope 返回的三个文件。波形含 {seisAxes.reduce((sum,a)=>sum+archive.traces[a].recordCount,0)} 条 512 字节记录，每轴 {trace.counts.length.toLocaleString('en-US')} 个样本。观测、校准和事件解释分别来自不同的文件。</p>
      <AssetDownload className="seis-kit" href={seisAsset('s0173a-files.zip')}><ArrowDownToLine size={15}/>整套下载 · 原件、脚本与核对结果</AssetDownload>
      <ul>{seisFiles.map(f=><li key={f.name}><div><strong>{f.format} · {f.label}</strong><small>{f.name}</small></div><AssetDownload href={seisAsset(f.name)}>下载</AssetDownload><a href={f.url} target="_blank" rel="noreferrer">原始查询<ArrowUpRight size={13}/></a></li>)}</ul>
      <p>独立核查可使用 EarthScope 的 pymseed 与 libmseed。把三个文件和脚本放在同一目录，安装 <code>pymseed==1.1.0</code> 后运行 <code>python verify_seis.py</code>。输出各轴记录数、时间范围、原文件和所有样本的 SHA-256，以及目录到时。</p>
      <div className="seis-source-links"><AssetDownload href={seisAsset('verify_seis.py')}>下载复算脚本</AssetDownload><AssetDownload href={seisAsset('reference.json')}>独立解码结果</AssetDownload><a href="https://www.seis-insight.eu/en/science/seis-data/seis-data-description" target="_blank" rel="noreferrer">SEIS 下传与归档</a></div>
      <p>波形与台站资料来自 InSight Mars SEIS Data Service（2019，CC BY 4.0），由 IPGP、JPL、CNES、ETHZ、ICL、MPS、ISAE-Supaero、LPG 和 MFSC 提供。事件标注来自 InSight Marsquake Service。本站解码、扣除局部均值并绘图。</p>
      <div className="seis-source-links"><a href="https://science.nasa.gov/mission/insight/" target="_blank" rel="noreferrer">NASA · SEIS 的部署位置</a><a href="https://doi.org/10.18715/SEIS.INSIGHT.XB_2016" target="_blank" rel="noreferrer">XB 数据集</a><a href="https://doi.org/10.12686/a21" target="_blank" rel="noreferrer">MQS V14 目录说明</a><a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">波形许可</a></div>
    </details>
  </>;
}

export default function MarsSeisStudy() {
  const [archive,setArchive]=useState(marsArchive.peek);
  const [error,setError]=useState(false),[attempt,setAttempt]=useState(0);
  useEffect(()=>{let active=true;setError(false);marsArchive.load().then(data=>{if(active)setArchive(data);}).catch(()=>{if(active)setError(true);});return()=>{active=false;};},[attempt]);
  return <article className="mars-seis-study"><header className="seis-intro"><div><p className="seis-kicker">InSight / SEIS &nbsp;·&nbsp; 2019.05.23</p><h3>S0173a 火震的三轴波形</h3><p>在火星埃律西昂平原，InSight 的机械臂把 SEIS 地震仪放到了着陆器前方的地面上。对照三轴波形和火震服务的事件目录，可以查看 P 波和 S 波抵达 ELYSE 测站的时间。</p></div><figure><img src={seisAsset('pia23177.webp')} alt="火星地表上的圆顶防风隔热罩，地震仪安装在罩内" width="360" height="210"/><figcaption><a href={photoSource} target="_blank" rel="noreferrer">SEIS 防风隔热罩 · NASA/JPL-Caltech</a></figcaption></figure></header>
    {archive?<Recorder archive={archive}/>:error?<div className="seis-status" role="status"><p>波形或元数据未能完整读入。</p><button onClick={()=>setAttempt(x=>x+1)}>重新读取三个文件</button></div>:<p className="seis-status" role="status">正在读取三轴波形、台站元数据与事件目录…</p>}
  </article>;
}
