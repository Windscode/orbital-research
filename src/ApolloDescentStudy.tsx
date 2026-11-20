import {useEffect,useState} from 'react';
import {ArrowDownToLine,ArrowRight,ArrowUpRight,BookOpen,Headphones} from 'lucide-react';
import data from '../research/apollo-descent-v18.json';
import {assetUrl} from './assetUrl';
import './flight-record.css';

const folder=assetUrl('/data/apollo11-descent/');
const page='#/research?view=apollo11';
function seconds(get:string){const [h,m,s]=get.split(':').map(Number);return h*3600+m*60+s;}
function readAlarm(){
 const raw=new URLSearchParams(location.hash.split('?')[1]).get('alarm');
 return raw&&/^[1-5]$/.test(raw)?Number(raw)-1:0;
}
function sinceIgnition(get:string){return seconds(get)-seconds(data.ignitionGET);}
function elapsedLabel(value:number){return Math.floor(value/60)+' 分 '+String(value%60).padStart(2,'0')+' 秒';}

export default function ApolloDescentStudy(){
 const [index,setIndex]=useState(readAlarm),[clock,setClock]=useState<'get'|'pdi'>('get');
 useEffect(()=>{const read=()=>setIndex(readAlarm());window.addEventListener('hashchange',read);return()=>window.removeEventListener('hashchange',read);},[]);
 const event=data.events[index],elapsed=sinceIgnition(event.get),delta=elapsed-event.memoSeconds;
 return <article className="flight-record content-wrap">
  <header className="flight-intro"><div><span className="flight-overline">APOLLO 11 / 1969.07.20</span><h1>鹰号下降时的五次告警</h1><p>第一次 1202 到接地，相隔 7 分 18 秒。在这段时间里，登月舱计算机多次恢复运行，机组读出代码，休斯敦接过了部分监视工作。三份一手资料保留了各自看到的过程。</p></div><figure><img src={assetUrl('/images/archive/apollo11-mission-control.webp')} alt="休斯敦任务控制室的航天器通信席"/><figcaption>休斯敦通信席 · NASA / S69-39601</figcaption></figure></header>
  <section className="flight-desk" aria-label="五次告警的档案对照">
   <div className="flight-desk-head"><h2>下降事件对照</h2><div className="flight-clock" role="group" aria-label="时间基准"><button aria-pressed={clock==='get'} onClick={()=>setClock('get')}>任务经过时间</button><button aria-pressed={clock==='pdi'} onClick={()=>setClock('pdi')}>点火后时间</button></div></div>
   <div className="flight-track" role="group" aria-label="选择告警记录">{data.events.map((a,i)=><a key={a.get} href={page+'&alarm='+(i+1)} aria-current={index===i?'step':undefined} aria-label={'第 '+(i+1)+' 次告警 '+a.code}><small>第 {i+1} 次 · {a.program}</small><strong>{a.code}</strong><time>{clock==='get'?a.get:'+'+elapsedLabel(sinceIgnition(a.get))}</time></a>)}</div>
   <div className="flight-evidence" aria-live="polite"><section className="flight-narrative"><span className="flight-overline">告警 {index+1} / {event.program}</span><h3>{event.title}</h3><p>{event.detail}</p><ol className="flight-voices">{event.voice.map(([t,who,line])=><li key={t}><time>{t}</time><div><b>{who}</b><span>{line}</span></div></li>)}</ol><a className="flight-link" href={folder+'air-ground.pdf#page='+(event.page-310)} target="_blank" rel="noreferrer">核对技术通话原稿 · 印刷页 {event.page}{index===0?'–312':''}<ArrowUpRight size={15}/></a></section>
   <section className="flight-paper"><div className="flight-paper-head"><span>任务报告 · 表 5-I</span><span>1969 / MSC-00171</span></div><figure><div className="flight-scan"><img src={folder+'alarm-table.webp'} alt={'月面下降事件表摘录，高亮行 '+event.get+'，代码 '+event.code}/><i style={{top:event.scanPercent+'%'}}/></div><figcaption>印刷页 5-13 局部。黄色横线随所选记录移动。</figcaption></figure><a className="flight-link" href={folder+'report-table.pdf'} target="_blank" rel="noreferrer">展开完整扫描页<ArrowUpRight size={15}/></a></section></div>
   <div className="flight-memo"><div><small>任务报告 GET</small><strong>{event.get}</strong></div><div><small>减去点火时刻 102:33:05</small><strong>+{elapsed} s</strong></div><div><small>MIT 备忘录首页约时</small><strong>+{event.memoSeconds} s</strong></div><p>两列相差 {delta>0?'+'+delta:delta} 秒。备忘录首页给出约数，通话另按发言记时。<a href={data.sources.memo.url} target="_blank" rel="noreferrer">阅读备忘录 ↗</a></p></div>
  </section>
  <div className="flight-interpretation"><section><span className="flight-overline">机上发生了什么</span><h2>周期任务还没算完，下一次已经排到</h2><p>任务报告 §16.2.5 把额外负载追到了交会雷达的角度转换接口。两个交流参考信号频率相同，相位却可以不同。接口把这种差异看成角度变化，持续向计算机送计数请求，每次都占用存储周期。</p><p>MIT 的工程备忘录以每两秒调度一次的导航任务 SERVICER 为例。计算变慢，调度时钟仍按时提出下一次请求。1202 表示没有可分配的任务工作区（core set），1201 表示没有可分配的向量运算区（VAC）。执行恢复时，程序按预置的重启点重新安排必要工作。地面还结合引导表现来判断是否继续下降。</p><a className="flight-link" href={data.sources.report.pdf+'#page=291'} target="_blank" rel="noreferrer">任务报告的异常调查<ArrowUpRight size={15}/></a></section>
  <section className="flight-listening"><Headphones size={22}/><h2>接地之后，听鹰号报平安</h2><p>报告在 102:45:40 同时记下着陆和关机。通话稿在 102:45:59 记录指令长以“静海基地”呼叫休斯敦，在 102:46:04 记录他确认鹰号已经着陆。这段约 15 秒的 NASA 录音截取的是着陆后的地空通话。</p><audio controls preload="none" src={folder+'landed.mp3'} aria-label="阿波罗 11 号着陆后的地空通话"/><a className="flight-link" href={data.sources.audio.url} target="_blank" rel="noreferrer">NASA 历史录音目录<ArrowUpRight size={15}/></a></section></div>
  <section className="flight-reuse"><div><BookOpen size={20}/><h2>重建一份可以核对的事件日志</h2><p>下载五行数据，以下降发动机点火为零点换算秒数。保留备忘录原值，给通话单独建表。对第四、第五次告警，允许两条事件引用同一段通话。这样，回放程序既能复现五次告警，也不会凭空产生第五次地面应答。</p></div><nav><a href={folder+'event-times.csv'} download>五次告警的 CSV <ArrowDownToLine size={16}/></a><a href="#/knowledge?read=lesson%2Fevent-time-reconstruction">事件时间的读法 <ArrowRight size={16}/></a><a href="#/vehicles?read=vehicle%2Fapollo-lm">鹰号登月舱档案 <ArrowRight size={16}/></a></nav></section>
  <details className="flight-sources"><summary>原始资料与摘录范围</summary><p>网页的事件表逐行校读 NASA 报告，通话为按原表时标整理的中文意译。GET 以发射为起点。原稿的「04 06」指第 4 天又 6 小时，即 GET 102 小时。截取版保留印刷页码，整册 PDF 的页序不同。</p>{Object.values(data.sources).map(s=><a key={s.url} href={s.url} target="_blank" rel="noreferrer">{s.title}<ArrowUpRight size={14}/></a>)}<a href={folder+'source-record.json'} download>摘录说明与文件校验值 <ArrowDownToLine size={14}/></a></details>
 </article>;
}
