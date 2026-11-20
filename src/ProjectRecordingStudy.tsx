import {useEffect,useState} from 'react';
import {ArrowDownToLine,ArrowRight,ArrowUpRight,ChevronDown} from 'lucide-react';
import AssetDownload from './AssetDownload';
import {assetUrl} from './assetUrl';
import review from '../research/project-review-v19.json';
import {boardComparison,compareDeviceFixtures,sumRecordedJoules} from './ProjectRecordingData';
import type {BoardArchive,BoardData,DeviceFixtures} from './ProjectRecordingData';
import './project-recordings.css';

const dataUrl=(name:string)=>assetUrl('/data/project-recordings/'+name);
function selectionHref(changes:Record<string,string>) {
  const params=new URLSearchParams(location.hash.split('?')[1]);
  params.set('section','recording-comparison');
  for (const [key,value] of Object.entries(changes)) params.set(key,value);
  return '#/project?'+params.toString();
}
const groups=['器件点温','电端','支承换热','热收支'];
const examples=[
  {id:'Q2.die1',label:'Q2 的位置'},{id:'heat-radiation',label:'辐射交换的末位差'},{id:'H1.board',label:'H1 板端换热方向'},
];
const pairOptions=[
  {key:'energy',label:'累计能量相同',channel:'energy',run:'bench-B',unit:'J'},
  {key:'voltage',label:'V 与 mV',channel:'voltage',run:'bench-B',unit:'V'},
  {key:'temperature',label:'K 与 °C',channel:'temperature',run:'bench-B',unit:'K'},
  {key:'badTemp',label:'温度错标与多出一帧',channel:'temperature',run:'bench-C',unit:'K'},
  {key:'badVoltage',label:'失效与缺测',channel:'voltage',run:'bench-C',unit:'V'},
];

function downloads() {
  return <div className="pc-companions">
    <AssetDownload href={dataUrl('board-recordings.json')}><ArrowDownToLine size={15}/>三版电路板记录 JSON</AssetDownload>
    <AssetDownload href={dataUrl('channel-fixtures.json')}><ArrowDownToLine size={15}/>设备回归样本 JSON</AssetDownload>
    <AssetDownload href={dataUrl('verify.py')}><ArrowDownToLine size={15}/>独立 Python 复核程序</AssetDownload>
  </div>;
}

function reading(value:string|undefined,unit:string,delta=false) {
  if (value===undefined) return '未记录';
  const number=Number(value);
  if (unit==='J') {
    const pico=number*1e12;
    return (pico>0 && delta?'+':'')+Number(pico.toPrecision(9))+' pJ';
  }
  if (unit==='K') return number.toFixed(12)+' K';
  return Number(number.toPrecision(10))+' '+unit;
}

function ArchiveCaption({archive}:{archive:BoardArchive}) {
  return <div><strong>{archive.label}</strong><span>{archive.revision}</span>
    <small>{archive.timeBasis?'求解器经过时间':'未注明采样时基'} · {archive.probeTable?'含 11 个测点位置':'无测点表'}</small></div>;
}

function BoardDesk({data,params}:{data:BoardData;params:URLSearchParams}) {
  const reference=data.archives.find(a=>a.id==='located')!;
  const candidate=data.archives.find(a=>a.id===params.get('archive')) || data.archives.find(a=>a.id==='interval')!;
  const channel=data.channels.find(c=>c.id===params.get('channel')) || data.channels.find(c=>c.id==='Q2.die1')!;
  const index=data.channels.indexOf(channel),id=channel.id;
  const verdict=boardComparison(reference,candidate,channel,index);
  const energy=channel.method==='cumulative';
  const point=reference.probeTable?.points[channel.id];
  const [previous,current]=candidate.frames;
  const original=current.increments[id];
  const residual=original===undefined?null:sumRecordedJoules([Number(original),Number(previous.values[index]),-Number(current.values[index])]);
  return <section className="pr-board" aria-labelledby="pr-board-title">
    <div className="pr-board-head"><div><p>地面板卡 · 3.3 V 条件电源 / 33 Ω 负载</p><h3 id="pr-board-title">原始归档对读</h3></div>
      <div className="pr-clock"><span>名义记录长度</span><strong>125 <small>ns</small></strong></div></div>
    <div className="pr-controls"><label>观测通道<select value={id} onChange={e=>{location.hash=selectionHref({channel:e.target.value});}}>
      {groups.map(group=><optgroup label={group} key={group}>{data.channels.filter(c=>c.group===group).map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</optgroup>)}
    </select></label><label>与测点定位版比对<select value={candidate.id} onChange={e=>{location.hash=selectionHref({archive:e.target.value});}}>
      {data.archives.map(a=><option key={a.id} value={a.id}>{a.label}{a.id==='located'?'（同档自检）':''} · {a.revision}</option>)}
    </select></label></div>
    <div className="pr-quick"><span>选读</span>{examples.map(e=><a key={e.id} aria-current={id===e.id && candidate.id==='interval'?'true':undefined}
      href={selectionHref({channel:e.id,archive:'interval'})}>{e.label}</a>)}</div>
    <div className="pr-record" aria-live="polite">
      <div className="pr-pair"><ArchiveCaption archive={reference}/><span aria-hidden="true">∥</span><ArchiveCaption archive={candidate}/></div>
      <div className="pr-rowtable"><table><caption>{channel.label} · {energy?'自起点累计':'时刻点值'}，两列均为求解器记录</caption>
        <thead><tr><th scope="col">名义时刻</th><th scope="col">测点定位版</th><th scope="col">{candidate.id==='located'?'同一归档':candidate.label+'版'}</th></tr></thead>
        <tbody>{reference.frames.map((f,i)=><tr key={f.sequence}><th scope="row">{(Number(f.timeS)*1e9).toFixed(1)} ns</th>
          <td>{reading(f.values[index],channel.unit)}</td><td>{reading(candidate.frames[i].values[index],channel.unit)}</td></tr>)}</tbody></table></div>
      <div className={'pr-verdict'+(verdict.comparable?'':' pr-caution')}><strong>{verdict.label}</strong><p>{verdict.explanation}</p></div>
      {point && <figure className="pr-probe"><div className="pr-probe-plane">
        <img src={assetUrl('/data/project-board-thermal/probe-layout.webp')} width="1008" height="728" alt="AcubeSAT 板局部，标记位于所选器件的板面投影。"/>
        <i aria-hidden="true" style={{left:(Number(point.positionM[0])*1000-121)/18*100+'%',top:(-Number(point.positionM[1])*1000-57)/13*100+'%'}}/>
      </div><figcaption><b>{channel.label}</b><p>十字标记对应定位版的 x、y 投影。板坐标 x、y、z 依次为 {point.positionM.map(v=>Number((Number(v)*1000).toFixed(6))).join('、')} mm。</p>
        <p>材料 <code>{point.material}</code></p><a href="#/project?section=board-probes">SpaceDot 底图与测点出处 <ArrowUpRight size={13}/></a></figcaption></figure>}
      {energy && <div className="pr-second"><p>第二个采样窗 · 62.5–125 ns</p><dl>
        <div><dt>参考归档原始增量</dt><dd>{reading(reference.frames[1].increments[id],channel.unit,true)}</dd></div>
        <div><dt>候选归档原始增量</dt><dd>{reading(candidate.frames[1].increments[id],channel.unit,true)}</dd></div>
        <div><dt>候选的累计端点相减</dt><dd>{reading(String(Number(current.values[index])-Number(previous.values[index])),channel.unit,true)}</dd></div>
      </dl>{residual!==null && <p className="pr-residual">候选原始增量减去两端点的精确差值 <strong>{residual===0?'0':(residual>0?'+':'')+residual.toExponential(6)} J</strong>。</p>}</div>}
    </div>
    <details className="pr-exact"><summary>原时间戳、原单位读数与归档标识<ChevronDown size={15}/></summary>
      <p>时刻以秒记，能量以焦耳记。以下数字保留归档写出的十进制文本；主表为阅读做了舍入。</p>
      {[reference,candidate].map((arch,i)=><div className="pr-exact-run" key={i}><b>{i===0?'参考':'候选'} · {arch.label}</b><p>运行标识 <code>{arch.runId}</code></p>
        <ul>{arch.frames.map(f=><li key={f.sequence}><code>{f.timeS} s</code><span>{f.values[index]} {channel.unit}
          {f.increments[id]!==undefined?' · 窗内 '+f.increments[id]+' J，自 '+f.intervalStartS+' s 起':''}</span></li>)}</ul>
        <p>遥测文件 {arch.streamBytes.toLocaleString('en-US')} B · SHA-256 <code>{arch.streamSha256}</code></p></div>)}
    </details>
  </section>;
}

function DeviceDesk({data,params}:{data:DeviceFixtures;params:URLSearchParams}) {
  const choice=pairOptions.find(c=>c.key===params.get('case')) || pairOptions[0];
  const compare=compareDeviceFixtures(data.runs['bench-A'],data.runs[choice.run],choice.channel);
  const energy=choice.channel==='energy';
  const raw=(value:{value:number;unit:string;increment?:number;quality?:string}|undefined)=>{
    if (!value) return '缺读数';
    const label=value.value+' '+(value.unit==='degC'?'°C':value.unit);
    if (value.quality==='invalid') return label+' · 无效';
    if (energy && value.increment!==undefined) return label+' · 窗内 '+(Math.abs(value.increment)<1e-9?reading(String(value.increment),'J',true):value.increment+' J');
    return label;
  };
  return <section className="pc-study-section pr-fixtures"><h3>把故障放回回放面板</h3>
    <p className="pc-prose">工程的回归测试另外构造了三份短记录。参考档 A 有 1 s 和 2 s 两帧，B 改用另一套电压和温度单位，C 故意错标温度、增加采样时刻并留下无效电压。这里重算这些输入，读数来自软件测试。</p>
    <label className="pr-case-label">复核内容<select value={choice.key} onChange={e=>{location.hash=selectionHref({case:e.target.value});}}>
      {pairOptions.map(c=><option key={c.key} value={c.key}>{c.label}</option>)}</select></label>
    <div aria-live="polite"><div className="pr-rowtable"><table><caption>按原始时刻对齐 · 归档 A 与 {choice.run.slice(-1)}</caption>
      <thead><tr><th scope="col">时刻</th><th scope="col">参考 A</th><th scope="col">候选 {choice.run.slice(-1)}</th><th scope="col">逐帧判读</th></tr></thead>
      <tbody>{compare.rows.map(r=><tr key={r.time}><th scope="row">{r.time} s</th><td>{raw(r.a)}</td><td>{raw(r.b)}</td><td>{r.detail}</td></tr>)}</tbody></table></div>
      <p className="pr-fixture-result">可比较的端点 <b>{compare.compared}</b> 对，需核查的时刻 <b>{compare.differences}</b> 个{compare.firstDifference!==undefined?'，首处在 '+compare.firstDifference+' s':''}。{compare.compared>0?'已比较端点的最大读数差为 '+Number(compare.maximum.toPrecision(8))+' '+choice.unit+'。':''}
        {compare.converted>0?'其中 '+compare.converted+' 对完成了单位换算。':''}
        {compare.invalid>0?'包含无效读数的对数为 '+compare.invalid+'。':''}</p>
      {energy && <p className="pr-analysis">在 100000 J 附近，相邻两个双精度数相隔约 14.55 pJ。第二窗向两边各走 4 pJ，累计栏仍会显示同一个数。分别读取保存的带符号增量，A 减 B 为 <strong>+8 pJ</strong>。这是用来检出舍入丢失的构造量级。</p>}
      {choice.key==='badTemp' && <p className="pr-analysis">在 1 s，错标为 273.15 °C 的值会换算到 546.30 K。1.5 s 只有 C 有读数；2 s 的 V 是电压单位。三处需要核查，只有首处能形成温差。</p>}
      {choice.key==='badVoltage' && <p className="pr-analysis">1 s 的 3.25 V 带无效标记；2 s 的候选帧没有电压通道。1.5 s 虽有一帧温度，两侧都没有该时刻的电压，不能据此补画一个 0 V 点。</p>}
      {(choice.key==='temperature'||choice.key==='voltage') && <p className="pr-analysis">{choice.key==='voltage'?'3250 mV 与 3.25 V 写成同一单位后相等。':'绝对温度的两个零点相差 273.15，0 °C 对应 273.15 K。'} 两档的帧序号分别为 7、8 和 10、11；采样时刻一致，保留各自的运行身份即可对读。</p>}
    </div>
  </section>;
}

function Basis() {
  return <section className="pc-study-section"><h3>下载与复核</h3>
    <p className="pc-prose">把以下三个文件放在同一目录，运行命令即可对照全部 36 路的两帧数值，并单独打印所选通道的原始增量、累计差或测点位置。只需 Python 3.9 及以上的标准库。</p>
    {downloads()}<code className="pb-command pr-command">python verify.py --channel H1.board</code>
    <p className="pc-caption">摘录按原归档的十进制数字文本保留 216 个端点值，附带三份遥测文件各自的字节数和 SHA-256。两份较新版还各有 44 个独立保存的区间增量。地面板卡数据取自模型；测试用的三份 A/B/C 记录单独下载。</p>
    <details className="pc-source-note"><summary>本次核对了哪些工程记录<ChevronDown size={16}/></summary><p>{review.scope}</p>
      <p>截至 11 月 20 日，工程台账报告三项原生产品回归在独立编辑器环境通过。其中在真实板卡例子上，面板选择 Q2 第一颗芯片，用同一归档自检两个时刻，均无差异。下面的三版本演示按公布的字段在网页重新对读。</p>
      <p>热传输比较脚本的 14 项回归已在本次资料核对中重新执行。脚本覆盖保留区间符号、粗细步抵消以及不同时钟或几何来源的拒收。原生算例运行日期仍取各自记录。</p></details>
    <div className="pc-sources"><h3>单位和数值表示</h3>
      {review.sources.map(s=><a key={s.url} href={s.url} target="_blank" rel="noreferrer"><div><strong>{s.title}</strong><p>{s.detail}</p></div><ArrowUpRight size={16}/></a>)}</div>
    <div className="pc-companions"><a href="#/project?section=board-probes">在板布局上定位 Q2<ArrowRight size={15}/></a>
      <a href="#/project?section=board-contacts">查看粗细步的热量抵消<ArrowRight size={15}/></a></div>
  </section>;
}

export default function ProjectRecordingStudy({params}:{params:URLSearchParams}) {
  const [study,setStudy]=useState<{board:BoardData;fixtures:DeviceFixtures}>();
  const [error,setError]=useState(false),[attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    async function read<T,>(name:string):Promise<T> {
      const response=await fetch(dataUrl(name),{signal:controller.signal});
      if (!response.ok) throw new Error('Recording unavailable');
      return response.json() as Promise<T>;
    }
    setError(false);
    Promise.all([read<BoardData>('board-recordings.json'),read<DeviceFixtures>('channel-fixtures.json')])
      .then(([board,fixtures])=>{if (!controller.signal.aborted) setStudy({board,fixtures});})
      .catch(()=>{if (!controller.signal.aborted) setError(true);});
    return ()=>controller.abort();
  },[attempt]);
  return <article className="pc-case pr-case"><header className="pc-case-head">
    <p className="pc-dateline">AerospaceSimUE · 设备遥测与回放 · 2026.11.20</p>
    <h2>三份电路板记录，哪一份能定位 Q2 芯片？</h2>
    <p>同一块模拟星载计算机板，三份历史归档留下了相同的 72 个端点读数。打开最早的文件可以读到芯片温度；要确定它在板上的哪个位置，还得找到随记录一起保存的测点表。切换归档和通道，可以逐项查出后来补进了什么。</p>
  </header>
    {study?<><BoardDesk data={study.board} params={params}/>
      <p className="pc-prose">第二窗的 22 路能量中，有 10 路的原始增量与两个已存累计值的精确差在低位不相等。选择“辐射交换的末位差”可看到一例，两者相差约 2.647 × 10<sup>−23</sup> J，是该增量在双精度表示中的一个相邻间隔。这个差值说明记录的数字经过了舍入，实物测量精度需要另有实验依据。</p>
      <DeviceDesk data={study.fixtures} params={params}/></>:error?
      <p role="alert">记录未能打开。<button onClick={()=>setAttempt(n=>n+1)}>重新读取</button></p>:<p role="status" className="pc-loading">正在读取三份原始归档摘录…</p>}
    <Basis/>
  </article>;
}
