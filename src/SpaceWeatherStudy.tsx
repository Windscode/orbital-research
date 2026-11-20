import {useEffect,useMemo,useRef,useState} from 'react';
import {ArrowDownToLine,ArrowUpRight,ChevronLeft,ChevronRight} from 'lucide-react';
import {assetUrl} from './assetUrl';
import AssetDownload from './AssetDownload';
import {cachedResource} from './cachedResource';
import {dayKp,fluxAt,kpLabel,readWeatherCsv,timeLabel,weatherDays,weatherHref,weatherSelection,type KpRecord,type WeatherDate,type WeatherManifest,type XrsRow} from './spaceWeather';
import './space-weather.css';

const folder=assetUrl('/data/space-weather/');
const nasa='https://science.nasa.gov/blogs/solar-cycle-25/2024/05/14/strong-solar-flare-erupts-from-sun-15/';
const ncei='https://www.ncei.noaa.gov/products/goes-r-extreme-ultraviolet-xray-irradiance';
const gfz='https://kp.gfz.de/en/data';
async function file(name:string) {
  const response=await fetch(folder+name);
  if(!response.ok)throw new Error('数据文件暂时无法读取。');
  return response;
}
const metadata=cachedResource(async()=>{
  const [manifest,kp]=await Promise.all([file('manifest.json').then(r=>r.json() as Promise<WeatherManifest>),file('gfz-kp.json').then(r=>r.json() as Promise<KpRecord>)]);
  return {manifest,kp};
});
function observationDay(date:WeatherDate) {
  return cachedResource(async()=> {
    const [{manifest,kp},csv]=await Promise.all([metadata.load(),file(date+'.csv').then(r=>r.text())]);
    const day=manifest.days.find(d=>d.date===date);
    if(!day)throw new Error('清单中缺少所选观测日。');
    return {day,rows:readWeatherCsv(csv,date),indices:dayKp(kp,date),gfzSource:manifest.geomagnetic.source};
  });
}
const observations=new Map(weatherDays.map(date=>[date,observationDay(date)]));
type Daily=Awaited<ReturnType<ReturnType<typeof observationDay>['load']>>;
const dateLabels=['地磁活动增强','强磁暴期间','X8.7 耀斑'];
const y=(value:number)=>12+(Math.log10(1e-3)-Math.log10(Math.max(1e-8,Math.min(1e-3,value))))/5*148;
function trace(rows:XrsRow[],band:'a'|'b',position:(minute:number)=>number) {
  let drawing=false;
  return rows.map((row)=>{
    const value=fluxAt(row,band);
    if(value===null){drawing=false;return '';}
    const command=drawing?'L':'M';
    drawing=true;
    return command+position(row.minute).toFixed(2)+' '+y(value).toFixed(2);
  }).join('');
}
function Charts({data,minute,pick,showA}:{data:Daily;minute:number;pick:(n:number)=>void;showA:boolean}) {
  const chart=useRef<HTMLDivElement>(null),[width,setWidth]=useState(854);
  useEffect(()=>{const node=chart.current;if(!node)return;
    const measure=()=>setWidth(Math.max(200,Math.min(1050,Math.round(node.getBoundingClientRect().width))));
    measure();const observer=new ResizeObserver(measure);observer.observe(node);return()=>observer.disconnect();
  },[]);
  const left=width<480?34:50,right=width-(width<480?8:16);
  const x=useMemo(()=>(minute:number)=>left+minute/1440*(right-left),[left,right]);
  const paths=useMemo(()=>({a:trace(data.rows,'a',x),b:trace(data.rows,'b',x)}),[data.rows,x]);
  const ticks=width<480?[0,480,960,1440]:[0,360,720,1080,1440];
  function choose(event:React.PointerEvent<SVGSVGElement>){
    const svg=event.currentTarget,point=svg.createSVGPoint(),matrix=svg.getScreenCTM();
    if(!matrix)return;
    point.x=event.clientX;point.y=event.clientY;
    pick(Math.max(0,Math.min(1439,Math.round((point.matrixTransform(matrix.inverse()).x-left)/(right-left)*1440))));
  }
  return <div className="weather-plots" ref={chart}><div className="weather-plot-title"><strong>GOES-18 · 软 X 射线辐照度</strong><small>W/m² · 对数轴 · 每分钟平均</small></div>
    <svg viewBox={`0 0 ${width} 180`} role="img" aria-label="全天 X 射线辐照度折线，纵轴为十的幂。下方时间控件可逐分读取。" onPointerDown={choose}>
      {[-3,-4,-5,-6,-7,-8].map((e,i)=><g key={e}><line x1={left} x2={right} y1={12+i*29.6} y2={12+i*29.6}/><text x={left-6} y={16+i*29.6} textAnchor="end">{'1e'+e}</text></g>)}
      {showA&&<path d={paths.a} className="weather-a"/>}<path d={paths.b} className="weather-b"/><path className="weather-cross" d={`M${x(minute)} 7V161`}/>
    </svg>
    <div className="weather-plot-title"><strong>GFZ · 行星地磁指数 Kp</strong><small>定值 · 每格 3 小时</small></div>
    <svg viewBox={`0 0 ${width} 114`} role="img" aria-label="当天八个 Kp 三小时区间，条上显示指数级别" onPointerDown={choose}>
      {[0,3,6,9].map(v=><g key={v}><line x1={left} x2={right} y1={79-v*7} y2={79-v*7}/><text x={left-6} y={83-v*7} textAnchor="end">{v}</text></g>)}
      {data.indices.map((v,i)=>v!==null&&<g key={i}><rect className={Math.floor(minute/180)===i?'kp-current':'kp-other'} x={x(i*180)+1} width={(right-left)/8-2} y={79-v*7} height={Math.max(1,v*7)}/><text className="kp-value" x={x(i*180+90)} y={Math.max(12,74-v*7)} textAnchor="middle">{kpLabel(v)}</text></g>)}
      <path className="weather-cross" d={`M${x(minute)} 8V81`}/>{ticks.map(t=><text key={t} x={x(t)} y="103" textAnchor={t===1440?'end':t===0?'start':'middle'}>{timeLabel(t)}</text>)}
    </svg></div>;
}
const valueText=(v:number|null)=>v===null?'无有效读数':v.toExponential(4)+' W/m²';
export default function SpaceWeatherStudy(){
  const [selection,setSelection]=useState(()=>weatherSelection(location.hash)),{date,minute}=selection;
  const [loaded,setLoaded]=useState<Daily|null>(null),[failure,setFailure]=useState(''),[attempt,setAttempt]=useState(0),[showA,setShowA]=useState(false);
  useEffect(()=>{const sync=()=>setSelection(weatherSelection(location.hash));window.addEventListener('hashchange',sync);return()=>window.removeEventListener('hashchange',sync);},[]);
  useEffect(()=>{let active=true;setFailure('');observations.get(date)!.load().then(v=>{if(active)setLoaded(v);}).catch(()=>{if(active)setFailure('这一天的观测文件未读全。');});return()=>{active=false;};},[date,attempt]);
  const data=loaded?.day.date===date?loaded:null;
  const pick=(v:number)=>{history.replaceState(history.state,'',weatherHref(date,v));setSelection({date,minute:v});};
  const row=data?.rows[minute],bin=Math.floor(minute/180),kp=data?.indices[bin];
  return <article className="weather-study content-wrap"><header className="weather-heading"><div><span>太阳与地球 / 观测档案</span><h1>2024 年 5 月的耀斑与地磁暴</h1><p>把 2024 年 5 月的两个观测系统调到同一世界时。GOES-18 每分钟给出一个全日面软 X 射线平均值，GFZ 用地面台站的磁场扰动编制三小时指数。</p></div><figure><img src={assetUrl('/data/space-weather/sdo-may14-flare.webp')} alt="太阳右缘的明亮耀斑与日面活动区"/><figcaption>5 月 14 日 · SDO 极紫外影像</figcaption></figure></header>
  <section className="weather-console" aria-label="观测记录比较"><header><div><span>GOES-18 / GFZ</span><h2>观测日对照</h2></div><div className="weather-days" aria-label="选择观测日期">{weatherDays.map((d,i)=><a key={d} href={weatherHref(d)} aria-current={d===date?'date':undefined}><b>05.{d.slice(-2)}</b>{dateLabels[i]}</a>)}</div></header>
  {failure?<p role="alert">{failure} <button onClick={()=>setAttempt(v=>v+1)}>重新读取</button></p>:!data||!row?<p role="status">正在读取所选日期的 1,440 条记录…</p>:<>
    <div className="weather-controls"><div><i/> B 通道 · 0.1–0.8 nm</div><label><input type="checkbox" checked={showA} onChange={e=>setShowA(e.target.checked)}/>同时看 A 通道 · 0.05–0.4 nm</label></div>
    <Charts data={data} minute={minute} pick={pick} showA={showA}/>
    <div className="weather-scrub"><button disabled={!minute} aria-label="前一分钟" onClick={()=>pick(minute-1)}><ChevronLeft size={18}/></button><label><span>读取时刻 <b>{timeLabel(minute)} UTC</b></span><input aria-label="读取 UTC 分钟" aria-valuetext={timeLabel(minute)+' UTC'} type="range" min={0} max={1439} value={minute} onChange={e=>pick(Number(e.target.value))}/></label><button disabled={minute===1439} aria-label="后一分钟" onClick={()=>pick(minute+1)}><ChevronRight size={18}/></button><button className="weather-peak" onClick={()=>pick(data.day.peakMinute)}>定位 B 通道日峰</button></div>
    <dl className="weather-readouts"><div><dt>B 通道的一分钟</dt><dd>{valueText(fluxAt(row,'b'))}</dd><small>{timeLabel(minute)} 起 · {row.bn} 个样本 · 质量标志 {row.bf}</small></div><div><dt>{showA?'A 通道的一分钟':'同一时刻所属的 Kp 区间'}</dt><dd>{showA?valueText(fluxAt(row,'a')):kp==null?'无定值':kpLabel(kp)}</dd><small>{showA?`${row.an} 个样本 · 质量标志 ${row.af}`:`${timeLabel(bin*180)}–${timeLabel((bin+1)*180)} UTC · 左端计入`}</small></div>{showA&&<div><dt>该三小时的 Kp</dt><dd>{kp==null?'无定值':kpLabel(kp)}</dd><small>{timeLabel(bin*180)}–{timeLabel((bin+1)*180)} UTC</small></div>}</dl>
    <details className="weather-quality"><summary>这一天的采样与质量标志</summary><p>B 通道 {data.day.usableB.toLocaleString()} 个分钟值通过本页筛选，其中 {data.day.fullMinutesB.toLocaleString()} 个由完整的 60 次测量组成。当前行参与平均 {row.bn} 次，被排除输入的标志位并集为 {row.bx}。平均值本身的质量由另一列 xrsb_flag 记录。</p><p>曲线保留质量标志为 0、有效样本数为 1 至 60、通量在文件有效范围内的分钟。遇到其他记录会断开折线。GFZ 在这一周的 40 个区间均标为 def。8.667 写作 9−，9.000 写作 9o，属于相邻的两个离散级别。</p><p>5 月 10 日 20:55 只有 38 次测量参与平均。剔除标志 384 包含 128（仪器模式无效）和 256（输入缺失），这一分钟平均值的质量标志仍为 0。</p><a href={weatherHref('2024-05-10',1255)}>读取 20:55 的质量记录 ↗</a></details>
  </>}</section>
  <section className="weather-interpret"><div><h2>先看地面，再看太阳</h2><p>从 5 月 10 日 21 时读起，GFZ 的三小时定值为 9−。进入 11 日 00 时，下一格升至 9o。把光标在这三小时里移动，可以看到 GOES 每分钟都有新读数，Kp 只对应整格。</p><a href={weatherHref('2024-05-11',0)}>跳到 11 日 00:00 UTC <ArrowUpRight size={15}/></a></div><div><h2>同一场耀斑的两种读数</h2><p>5 月 14 日 16:51 开始的一分钟，GOES-18 B 通道记录 8.5653 × 10⁻⁴ W/m²。当时 GFZ 的 15–18 时区间为 2−。NASA 公告给这次事件的业务等级为 X8.7。这里读取的是 GOES-18 的科学版分钟平均，文件保留了具体卫星、版本与时间窗。</p><a href={nasa} target="_blank" rel="noreferrer">NASA 事件公告与 SDO 原图 <ArrowUpRight size={15}/></a></div><div><h2>用到低轨阻力模型，还缺什么？</h2><p>XRS 测量的是特定波段辐照度。要估算一颗卫星的沿轨损失，还需要轨迹、热层密度驱动、姿态与迎风面积，以及阻力系数和质量。采用 MSIS 时还要备齐太阳射电流量和地磁历史，单个 Kp 不能填写这张输入表。</p><a href="#/knowledge?read=lesson%2Fthermosphere-drag">查热层模型输入清单 <ArrowUpRight size={15}/></a></div></section>
  {data&&<section className="weather-files"><div><h2>把这次读数带回去</h2><p>用 Python、h5py 和 NumPy 读取三个日文件。按 UTC 的分钟起点匹配 GFZ 区间，CSV 有两通道通量、质量、样本数和剔除标志。已对齐表还列出 Kp 区间的起点和不包含的终点，同一 Kp 在 180 行分钟记录中重复出现。文件清单附原地址与 SHA-256。</p></div><nav aria-label="下载观测数据">{[[data.day.file,'所选日原始 netCDF'],[data.day.csv,'所选日分钟表 CSV'],[data.day.paired,'已对齐的 XRS 与 Kp 表 CSV'],['gfz-kp.json','GFZ 五日定值 JSON'],['extract.py','提取与统计脚本'],['manifest.json','版本与文件校验值']].map(([f,label])=><AssetDownload key={f} href={folder+f}>{label}<ArrowDownToLine size={15}/></AssetDownload>)}</nav><footer><a href={data.day.source} target="_blank" rel="noreferrer">NOAA 原文件</a><a href={ncei} target="_blank" rel="noreferrer">NCEI 产品说明</a><a href={gfz} target="_blank" rel="noreferrer">GFZ 数据与接口</a><a href="https://doi.org/10.5880/Kp.0001" target="_blank" rel="noreferrer">GFZ / Matzka 等 · CC BY 4.0</a></footer></section>}
  </article>;
}
