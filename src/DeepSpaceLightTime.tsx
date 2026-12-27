import './light-time.css'
import {useEffect,useState} from 'react';
import {ArrowDownToLine,ArrowRight,ArrowUpRight,ChevronLeft,ChevronRight} from 'lucide-react';
import record from '../research/voyager-light-time-v18.json';
import {assetUrl} from './assetUrl';

const samples=record.samples,folder=assetUrl('/data/voyager-light-day/');
const keyEpoch=4;
function readEpoch(){
 const value=new URLSearchParams(location.hash.split('?')[1]).get('sample');
 return value&&/^\d+$/.test(value)&&Number(value)<samples.length?Number(value):keyEpoch;
}
const x=(i:number)=>50+i*42.5;
const y=(offset:number)=>151-offset*7;
function pathOf(values:number[]){return values.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v-86400)).join(' ');}
const seconds=(value:number)=>value.toLocaleString('en-US',{minimumFractionDigits:3,maximumFractionDigits:3});
export default function DeepSpaceLightTime(){
 const [index,setIndex]=useState(readEpoch);
 useEffect(()=>{const read=()=>setIndex(readEpoch());window.addEventListener('hashchange',read);return()=>window.removeEventListener('hashchange',read);},[]);
 function selectEpoch(i:number){setIndex(i);const params=new URLSearchParams(location.hash.split('?')[1]);params.set('sample',String(i));history.replaceState(history.state,'','#/lab?'+params);}
 const row=samples[index],down=row.downlinkMinutes*60;
 const reception=Date.parse(row.utc.replace(' ','T')+':00Z');
 const emission=new Date(reception-Math.round(down)*1000).toISOString().slice(0,19).replace('T',' ');
 return <article className="deep-time"><header><span>JPL HORIZONS / VOYAGER 1</span><h2>一光日，在地球上怎样读到？</h2><p>NASA 记录旅行者 1 号在 2026 年 11 月 18 日 10:16:07 UTC 到达距地球一光日的位置。本页对应的星历样本比这一时刻早 7 秒。把两张 JPL 星历表放在同一时间轴上，一张比较同时刻的位置，另一张以地球收到信号的时刻为准。</p></header>
 <div className="deep-time-bench"><section className="deep-chart"><div className="deep-legend"><b>相对 86,400 秒的差值</b><span><i/>同时刻距离 ÷ 光速</span><span><i/>下行光行时</span></div>
 <svg viewBox="0 0 610 286" role="img" aria-label={'11 月 17 至 20 日两种光行时的曲线，当前选中 '+row.utc+' UTC'}>{[-10,-5,0,5,10,15].map(v=><g key={v}><line x1="50" x2="560" y1={y(v)} y2={y(v)} className={v===0?'deep-zero':'deep-grid'}/><text x="40" y={y(v)+4} textAnchor="end">{v>0?'+'+v:v} s</text></g>)}{[0,4,8,12].map(i=><text key={i} x={x(i)} y="271" textAnchor="middle">{samples[i].utc.slice(5,10)}</text>)}<path d={pathOf(samples.map(s=>s.geometricSeconds))} className="deep-geometric"/><path d={pathOf(samples.map(s=>s.downlinkMinutes*60))} className="deep-received"/><line x1={x(index)} x2={x(index)} y1="30" y2="244" className="deep-cursor"/><circle cx={x(index)} cy={y(row.geometricSeconds-86400)} r="5" fill="#77d9cb"/><circle cx={x(index)} cy={y(down-86400)} r="5" fill="#ffd194"/></svg>
 <div className="deep-selector"><button disabled={index===0} aria-label="上一条星历样本" onClick={()=>selectEpoch(index-1)}><ChevronLeft/></button><input type="range" aria-label="选择星历时刻" aria-valuetext={row.utc+' UTC'} min="0" max={samples.length-1} value={index} onChange={e=>selectEpoch(Number(e.target.value))}/><button disabled={index===samples.length-1} aria-label="下一条星历样本" onClick={()=>selectEpoch(index+1)}><ChevronRight/></button></div><p>地心 · UTC · 每 6 小时一条，共 {samples.length} 组。连线用于显示相邻历元的趋势。</p></section>
 <aside aria-live="polite"><small>所选历元 / UTC</small><h3>{row.utc}</h3><dl><div><dt>同时刻距离 ÷ 光速</dt><dd>{seconds(row.geometricSeconds)} <small>s</small></dd></div><div><dt>地球接收的下行光行时</dt><dd>{seconds(down)} <small>s</small></dd></div><div><dt>两种口径相差</dt><dd>{(row.geometricSeconds-down).toFixed(3)} <small>s</small></dd></div></dl><button onClick={()=>selectEpoch(keyEpoch)}>定位事件所在分钟</button></aside></div>
 <section className="deep-epochs"><div><small>地心接收历元 · UTC</small><b>{row.utc}:00</b></div><ArrowRight size={18} aria-hidden="true"/><div><small>对应的星上发射历元 · UTC</small><b>{emission}</b></div><p>从所选的地心接收时刻减去 Horizons 表中第 21 项的单程下行光行时，按秒显示发射历元。这是用星历作的时间换算，具体某个包何时被测站收到，还需要测站日志和包内时标。<a href="https://ssd.jpl.nasa.gov/horizons/manual.html#obsquan" target="_blank" rel="noreferrer">Horizons 观测量说明 ↗</a></p><a href="#/vehicles?read=vehicle%2Fvoyager-1">对照旅行者 PWS 文件里的星上采样时刻 <ArrowUpRight size={14}/></a></section>
 <div className="deep-reading"><section><h3>同一个 UTC，坐标属于哪个时刻？</h3><p>矢量表关闭光时修正（VEC_CORR=NONE）。它在同一历元取地球和旅行者的位置，给出地心距离 RG 以及其对应光时 LT，单位分别为千米和秒。当前行 RG 为 {row.rangeKm.toLocaleString('en-US',{maximumFractionDigits:1})} km。</p><p>观测表第 21 项以地心收到光的时刻为自变量，发射发生在更早的探测器历元。原列 1-way_down_LT 的单位是分，当前原值 {row.downlinkMinutes.toFixed(8)} min。两张表均为 JPL 的历表计算，地面站运行日志还会记录接收站、实际锁定和解码状态。</p></section><section><h3>为什么还要查任务团队的通报？</h3><p>11 月 14 日，堪培拉天线锁定载波，当时没有收到工程和科学数据。任务团队用载波和已有轨迹确认距离里程碑。星历可以回答距离问题，无法从曲线反推当时哪些仪器回传了数据。</p><a href="#/intelligence?read=briefing%2Fvoyager-one-light-day">阅读事件日期与接收记录 <ArrowRight size={15}/></a><a href="https://ssd.jpl.nasa.gov/horizons/manual.html" target="_blank" rel="noreferrer">Horizons 手册与第 21 项定义 <ArrowUpRight size={15}/></a></section></div>
 <details className="deep-files"><summary>查看原始查询、数据表与单位</summary><p>目标 −31，观测中心 500@399，轨迹解 Voyager_1_ST+refit2022_m。页面保留三位秒小数，供复算对照。<a href="https://www.nasa.gov/news-release/nasas-voyager-1-makes-history-reaching-one-light-day-from-earth/" target="_blank" rel="noreferrer">NASA 新闻稿</a>给出 10:16 UTC，<a href="https://science.nasa.gov/image-article/apod-2026-november-20-v-g-r/" target="_blank" rel="noreferrer">NASA 每日天文图</a>给出 10:16:07 UTC。第 5 组取在 10:16:00，此时地心几何距离比一光日短约 {(86400*299792.458-samples[keyEpoch].rangeKm).toFixed(1)} km。冻结响应含完整表头、单位和查询时采用的星历版本。重新查询时解版本可能变化。11 月 20 日 10:16 UTC 的行晚于本次取数时刻，属于查询给出的预报历元。</p><p>原始响应头部的任务年表把发射写成 1977 年 9 月 6 日，NASA 任务履历记为 9 月 5 日。本页保留原始响应。计算只读 $$SOE 与 $$EOE 之间的数值表，任务历史另核官方履历。</p><a href="https://science.nasa.gov/mission/voyager/voyager-1/" target="_blank" rel="noreferrer">查看 NASA 任务履历与发射日期 <ArrowUpRight size={14}/></a><div>{Object.entries(record.sources).map(([kind,src])=><section key={kind}><b>{kind==='vectors'?'地心几何矢量表':'以地心为观测者的星历表'}</b><a href={folder+src.file} download>下载原始 JSON <ArrowDownToLine size={14}/></a><a href={src.url} target="_blank" rel="noreferrer">重复 JPL 查询 <ArrowUpRight size={14}/></a></section>)}<a href={folder+'samples.csv'} download>下载 13 组读数 CSV <ArrowDownToLine size={14}/></a><a href={assetUrl('/repro/voyager_light_day.py')} download>用 Python 从原始两表复算 <ArrowDownToLine size={14}/></a></div></details>
 </article>;
}
