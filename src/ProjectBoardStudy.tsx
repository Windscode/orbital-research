import {useEffect,useState} from 'react';
import {ArrowDownToLine,ArrowRight,ArrowUpRight} from 'lucide-react';
import review from '../research/project-review-v18.json';
import {assetUrl} from './assetUrl';
import AssetDownload from './AssetDownload';
import {sumRecordedJoules} from './ProjectRecordingData';
import './project-board.css';

type Probe = {
  id:string; material:string; positionM:[number,number,number]; valuesK:[string,string];
  topTriangles:number; tetrahedra:number;
};
type EnergyWindow = {coarseJ:string;fineFirstJ:string;fineSecondJ:string};
type Contact = {id:string;windows:EnergyWindow[]};
type Study = {
  probes:Probe[]; contacts:Contact[]; sampleTimesS:[string,string]; coarseStepUs:number;
  endpointTemperaturesK:Record<string,[string,string][]>;
  cumulativeAbsoluteBudgetJ:number; cumulativeRelativeBudget:number;
  stageContributions:{joint:string;window:number;copperPj:number;adhesivePj:number}[];
};
type View = 'probes'|'contacts';
const dataUrl=(file:string)=>assetUrl('/data/project-board-thermal/'+file);
const signed=(value:number,digits=3)=>(value>0?'+':'')+value.toFixed(digits);
const boardLink='#/project?section=board-probes';
const contactLink='#/project?section=board-contacts';

function materialName(probe:Probe) {
  return probe.material==='silicon_bulk_reference'?'体硅':'烧结氧化铝';
}

function partName(probe:Probe) {
  if (probe.id==='U3') return '栅极驱动器';
  if (probe.id.startsWith('Q2.')) return 'Q2 封装内的芯片 '+probe.id.slice(-1);
  return '贴片电阻';
}

function ProbeReader({study}:{study:Study}) {
  const [selected,setSelected]=useState('U3');
  const probe=study.probes.find(item=>item.id===selected) || study.probes[0];
  const delta=(Number(probe.valuesK[1])-Number(probe.valuesK[0]))*1e9;
  return <>
    <div className="pb-reader">
      <figure className="pb-map">
        <div className="pb-map-plane">
          <img src={dataUrl('probe-layout.webp')} width="1008" height="728" alt="AcubeSAT 星载计算机板局部顶视图。铜线穿过焊盘和过孔，叠加了十一处仿真测点。"/>
          {study.probes.map(point=><button key={point.id} type="button" aria-label={'选择测点 '+point.id}
            aria-pressed={point.id===probe.id} onClick={()=>setSelected(point.id)}
            className="pb-map-pin" title={point.id+' · '+partName(point)} style={{
              left:(point.positionM[0]*1000-121)/18*100+'%',
              top:(-point.positionM[1]*1000-57)/13*100+'%',
            }}><span aria-hidden="true">{point.id}</span></button>)}
          <div className="pb-map-scale" aria-hidden="true">2 mm</div>
        </div>
        <figcaption>SpaceDot 公开板图，裁切范围 18 × 13 mm。金色是焊盘，绿色是顶层走线，圆环是过孔。菱形标记 11 处仿真取温位置。</figcaption>
      </figure>
      <div className="pb-reading">
        <label htmlFor="pb-probe">选择温度测点</label>
        <select id="pb-probe" value={probe.id} onChange={e=>setSelected(e.target.value)}>
          {study.probes.map(p=><option key={p.id} value={p.id}>{p.id} · {partName(p)}</option>)}
        </select>
        <div aria-live="polite" aria-atomic="true">
          <h3>{probe.id} <small>{materialName(probe)}</small></h3>
          <dl>
            <div><dt>板坐标 x / y / z · mm</dt><dd>{probe.positionM.map(v=>(v*1000).toFixed(2)).join(' / ')}</dd></div>
            {study.sampleTimesS.map((t,i)=><div key={t}><dt>{Number((Number(t)*1e9).toPrecision(10))} ns 时的温度 · K</dt><dd>{probe.valuesK[i]}</dd></div>)}
            <div className="pb-delta"><dt>两帧的温度变化</dt><dd>{signed(delta,3)} nK</dd></div>
          </dl>
        </div>
      </div>
    </div>
    <p className="pc-caption">时间标签按名义步长显示。CSV 保留了生产端写出的完整时刻与温度位数。这里的纳开尔文差值用于检查数值回放，不能作为实际温度传感器的精度。</p>
    <details className="pb-details"><summary>展开十一处测点与两帧原读数</summary><div className="pb-table-wrap">
      <table><caption>板坐标使用仿真坐标系，长度单位为毫米。</caption><thead><tr><th scope="col">测点</th><th scope="col">x / y / z</th><th scope="col">62.5 ns · K</th><th scope="col">125 ns · K</th></tr></thead><tbody>
        {study.probes.map(p=><tr key={p.id}><th scope="row">{p.id}</th><td>{p.positionM.map(v=>(v*1000).toFixed(2)).join(' / ')}</td><td>{p.valuesK[0]}</td><td>{p.valuesK[1]}</td></tr>)}
      </tbody></table></div></details>
    <section className="pc-study-section"><h3>从器件位号追到网格表面</h3>
      <p className="pc-prose">SpaceDot 为 AcubeSAT 公开了星载计算机板布局和硬件研制报告。这个地面模型沿用公开布局，在八只电阻的氧化铝体表面取温，高度为 z = 2.15 mm。驱动器和 Q2 封装里的两颗硅片位于 z = 2.00 mm。顶视图沿用 KiCad 向下为正的纵轴，仿真板坐标取相反的 y 符号。</p>
      <dl className="pc-proof-list">
        <div><dt>读入<strong>同一次计算的记录</strong></dt><dd>模型在 3.3 V 条件电源、33 Ω 负载下采样两帧。原测点表的热域摘要与回放记录相连，比较器逐一复核每帧的 36 个量和时间戳。公开摘录保留其中 11 个器件点温和完整热域标识。</dd></div>
        <div><dt>定位<strong>正面、底面和坐标轴</strong></dt><dd>历史网格检查在 Gmsh {review.checks.historicalGmshVersion} 中对上 11 个顶面位置。再将 x、y 互换或把测点移到底面，22 个反向检查都检出了错配。所选 {probe.id} 的材料体有 {probe.tetrahedra} 个四面体，顶面有 {probe.topTriangles} 个三角形。</dd></div>
        <div><dt>回放<strong>旧记录没有坐标时</strong></dt><dd>同名器件可能出现在不同的编译热域。原工程的回放检查覆盖新旧两类记录，旧记录仍显示原温度，并注明位置未记录。10 月的两个 100 µs 日志保留了同名通道，文中只按通道名比较当时的点温。</dd></div>
        <div><dt>范围<strong>125 ns 的读数</strong></dt><dd>两帧足以检查温度是否回放到相应器件。判断长时间散热还需要比较时间步与各接合面输运的能量。下一篇可在一对独立的 100 µs 运行记录中逐窗核查。</dd></div>
      </dl>
      <a className="pb-next" href={contactLink}>查看四处铜面与胶层的换热记录 <ArrowRight size={16}/></a>
    </section>
  </>;
}

function energyRows(contact:Contact,cumulative:boolean,study:Study) {
  const coarseTerms:number[]=[],fineTerms:number[]=[];
  return contact.windows.map(window=>{
    const left=[Number(window.coarseJ)],right=[Number(window.fineFirstJ),Number(window.fineSecondJ)];
    coarseTerms.push(...left);fineTerms.push(...right);
    const a=cumulative?coarseTerms:left,b=cumulative?fineTerms:right;
    const coarse=sumRecordedJoules(a)*1e12,fine=sumRecordedJoules(b)*1e12;
    const difference=sumRecordedJoules([...a,...b.map(value=>-value)])*1e12;
    const limit=study.cumulativeAbsoluteBudgetJ*1e12+study.cumulativeRelativeBudget*Math.max(Math.abs(coarse),Math.abs(fine));
    return {coarse,fine,difference,limit};
  });
}

function ContactReader({study}:{study:Study}) {
  const [joint,setJoint]=useState('H1');
  const [cumulative,setCumulative]=useState(true);
  const [index,setIndex]=useState(0);
  const contact=study.contacts.find(c=>c.id===joint) || study.contacts[0];
  const sequence=energyRows(contact,cumulative,study);
  const {coarse,fine,difference,limit}=sequence[index];
  const bound=Math.max(...sequence.map(w=>Math.abs(w.difference)));
  const time=(step:number)=>Number((step*study.coarseStepUs).toFixed(4));
  const over=Math.abs(difference)>limit;
  const temperatures=study.probes.map(p=>{
    const [coarseK,fineK]=study.endpointTemperaturesK[p.id][index];
    return {id:p.id,coarseK,fineK,absoluteK:Math.abs(Number(coarseK)-Number(fineK))};
  });
  const largestDifference=temperatures.reduce((a,b)=>a.absoluteK>=b.absoluteK?a:b);
  return <>
    <div className="pb-contact">
      <div className="pb-controls">
        <label>接合位置<select value={joint} onChange={e=>setJoint(e.target.value)}>{study.contacts.map(c=><option key={c.id}>{c.id}</option>)}</select></label>
        <label>读取范围<select value={cumulative?'sum':'window'} onChange={e=>setCumulative(e.target.value==='sum')}>
          <option value="sum">从起点累计</option><option value="window">仅本区间</option></select></label>
        <label>区间终点<select value={index} onChange={e=>setIndex(Number(e.target.value))}>{sequence.map((_,i)=><option key={i} value={i}>{time(i+1)} µs</option>)}</select></label>
      </div>
      <figure className="pb-energy">
        <figcaption><b>{joint} 的粗步与细步热量差</b><span>热量差 · pJ</span></figcaption>
        <div className="pb-plot"><div className="pb-y-axis" aria-hidden="true"><span>+{bound.toFixed(2)}</span><span>0</span><span>−{bound.toFixed(2)}</span></div>
        <div className="pb-bars">{sequence.map((row,i)=><button key={i} type="button" aria-pressed={i===index}
          aria-label={'读取 '+time(i+1)+' µs 的热量差'} title={time(i+1)+' µs · '+signed(row.difference)+' pJ'} onClick={()=>setIndex(i)}>
          <i className={row.difference<0?'pb-negative':'pb-positive'} style={{height:(Math.abs(row.difference)/bound*50)+'%'}}/>
        </button>)}</div></div>
        <div className="pb-axis"><span>6.25 µs</span><span>50 µs</span><span>100 µs</span></div>
      </figure>
      <div className="pb-contact-reading" aria-live="polite">
        <div><span>{cumulative?'累计区间':'读取区间'}</span><strong>{cumulative?0:time(index)}–{time(index+1)} µs</strong></div>
        <div><span>16 步记录 · pJ</span><strong>{signed(coarse)}</strong></div>
        <div><span>32 步记录 · pJ</span><strong>{signed(fine)}</strong></div>
        <div><span>粗步减细步 · pJ</span><strong>{signed(difference)}</strong></div>
      </div>
      <p className={'pb-budget'+(over?' exceeded':'')}><strong>{over?'超过':'符合'}{cumulative?'原端点限值':'区间诊断尺度'}</strong>允许幅值 {limit.toFixed(3)} pJ，当前幅值 {Math.abs(difference).toFixed(3)} pJ。</p>
    </div>
    <p className="pc-caption">柱高为粗步减细步的热量差，零线上方为正。读数本身以铜面向胶层传热为正。网页按各窗原始焦耳数保留符号求和，最后转成 pJ 显示。累计端点的限值为 1 pJ 加粗细两值中较大绝对值的 1%。单窗沿用这一尺度，便于定位相邻时间步的抵消。</p>
    <section className="pc-study-section"><h3>首窗的温度通过了，接合面还有四项超限</h3>
      <p className="pc-prose">两份原生日志都从相同地面工况出发，一份以 16 步走完 100 µs，另一份以 32 步走完。每个共同端点比较 11 处器件温度，176 项均落在 0.005 K 限值内。最大温差为 0.00469612 K，出现在 56.25 µs 的 Q2 第一颗芯片。</p>
      <p className="pc-prose">对 16 个支承热量通道做同样的端点核对，256 项中有四项在 6.25 µs 超限，分别位于四个板端铜面与胶层接合处。H1 首窗的粗细差为 +6.037 pJ，次窗为 −6.969 pJ。到 12.5 µs，累计差已缩小到 −0.932 pJ。查看区间差时仍能看到两次偏移。</p>
      <details className="pb-details"><summary>查看 {time(index+1)} µs 的十一处器件点温 · 最大差在 {largestDifference.id}</summary>
        <div className="pb-table-wrap"><table><caption>沿用上方选定的区间终点。温度来自 100 µs 历史记录，归档保留了通道名。</caption><thead><tr><th scope="col">器件</th><th scope="col">16 步 · K</th><th scope="col">32 步 · K</th><th scope="col">绝对差 · K</th></tr></thead><tbody>
        {temperatures.map(p=><tr key={p.id}><th scope="row">{p.id}</th><td>{p.coarseK}</td><td>{p.fineK}</td><td>{p.absoluteK.toExponential(5)}</td></tr>)}
        </tbody></table></div></details>
    </section>
    <section className="pc-study-section"><h3>把铜面和胶层的贡献分开读</h3>
      <p className="pc-prose">11 月的另一对短程计算只走到 12.5 µs，用 2 步与 4 步重读前两个窗口。每个时间步都在原有的 24,186 个接触积分点读取两侧温度，覆盖两个积分阶段。每个接合面覆盖约 10.0098 mm²。将面热导、面积和阶段时长一起计入，可拆出两侧温度对粗细差的贡献。下表随所选接合位置切换。</p>
      <div className="pb-table-wrap"><table><caption>{joint} 接合 · 12.5 µs 后续运行，单位 pJ</caption><thead><tr><th scope="col">区间</th><th scope="col">铜面贡献</th><th scope="col">胶层贡献</th><th scope="col">合计差值</th></tr></thead><tbody>
        {study.stageContributions.filter(s=>s.joint===joint).map(s=><tr key={s.window}><th scope="row">{time(s.window-1)}–{time(s.window)} µs</th><td>{signed(s.copperPj,4)}</td><td>{signed(s.adhesivePj,4)}</td><td>{signed(s.copperPj+s.adhesivePj,4)}</td></tr>)}
      </tbody></table></div><p className="pc-caption">头两窗的差值以铜面一侧的贡献为主。此处比较模拟器减小时间步后的数值变化，尚无实物接合面热流测量可用于判断绝对偏差。</p>
      <a className="pb-next" href={boardLink}>查看器件测点的板坐标和原始帧 <ArrowRight size={16}/></a>
      <a className="pb-next" href="#/project?section=recording-comparison">比较记录版本里的累计量和原始增量 <ArrowRight size={16}/></a>
    </section>
  </>;
}

function BoardSources({view}:{view:View}) {
  const cases=view==='probes'?[review.caseIdentity[0]]:review.caseIdentity.slice(1);
  return <section className="pc-study-section pb-sources"><h3>数据摘录与原始依据</h3>
    <div className="pc-companions">
      <AssetDownload href={dataUrl(view==='probes'?'probes.csv':'contacts.csv')}><ArrowDownToLine size={15}/>{view==='probes'?'十一处点温 CSV':'四处接合逐窗 CSV'}</AssetDownload>
      {view==='contacts'&&<AssetDownload href={dataUrl('common-endpoints.csv')}><ArrowDownToLine size={15}/>全部 27 路粗细步记录 CSV</AssetDownload>}
      {view==='contacts'&&<AssetDownload href={assetUrl('/repro/board_contact_check.py')}><ArrowDownToLine size={15}/>独立 Python 复核程序</AssetDownload>}
      <AssetDownload href={dataUrl('observations.json')}><ArrowDownToLine size={15}/>三组运行摘录 JSON</AssetDownload>
      {view==='probes'&&<AssetDownload href={assetUrl('/repro/acubesat_probe_layout.py')}><ArrowDownToLine size={15}/>从 KiCad 重绘局部底图</AssetDownload>}
    </div>
    {view==='contacts'&&<p className="pc-caption">27 路 CSV 保留每一粗步和与之对应的两个细步。温度用粗步终点与第二细步终点对照，热量则将两细步按方向相加。每处支承分别保留板端、上胶层、下胶层与托盘四个通道。</p>}
    {view==='contacts'&&<code className="pb-command">python board_contact_check.py common-endpoints.csv</code>}
    {cases.map(item=><details className="pb-details" key={item.domain}><summary>{item.label}的出处与热域摘要</summary><p>{item.source}</p><code>{item.domain}</code></details>)}
    {view==='probes'&&<><ul>{review.sources.map(source=><li key={source.url}><p>{source.detail}</p><a href={source.url} target="_blank" rel="noreferrer">{source.title}<ArrowUpRight size={14}/></a></li>)}</ul>
      <p className="pc-caption">底图由 SpaceDot 的 AcubeSAT 公开板布局重绘，板设计与派生底图依 CERN-OHL-P-2.0 发布。<a href={dataUrl('NOTICE.txt')} target="_blank" rel="noreferrer">来源说明</a> · <a href={dataUrl('CERN-OHL-P-2.0.txt')} target="_blank" rel="noreferrer">许可证</a>。</p></>}
  </section>;
}

export default function ProjectBoardStudy({view}:{view:View}) {
  const [study,setStudy]=useState<Study>();
  const [error,setError]=useState(false);
  const [attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    setError(false);
    fetch(dataUrl('observations.json'),{signal:controller.signal})
      .then(response=>{if (!response.ok) throw new Error('Data unavailable'); return response.json() as Promise<Study>;})
      .then(setStudy).catch(err=>{if (err.name!=='AbortError') setError(true);});
    return ()=>controller.abort();
  },[attempt]);
  return <article className="pc-case pb-case">
    <header className="pc-case-head"><p className="pc-dateline">AerospaceSimUE · 地面电子板 · {view==='probes'?'2026.11.19 原生回放':'2026.10.20 历史计算，11.19 复核'}</p>
      <h2>{view==='probes'?'地面电路板上的十一处温度测点':'两个时间步之间，铜面向胶层传了多少热'}</h2>
      <p>{view==='probes'?'同是接近 299 K 的读数，一条来自电阻陶瓷，另一条来自封装里的硅片。这份回放把每个器件的板坐标、材料和两帧温度留在了一起。点选板图上的位置，可读到模拟器当时写出的数值。':'工程记录将同一段 100 µs 的换热用两种时间步各算一次。选择一处铜面与胶层的接合位置，先看累计的传热量，再看两个端点之间的差值。'}</p>
    </header>
    {study?(view==='probes'?<ProbeReader study={study}/>:<ContactReader study={study}/>):error?
      <p role="alert">运行摘录读取失败。 <button onClick={()=>setAttempt(a=>a+1)}>重新读取</button></p>:<p className="pc-loading" role="status">正在打开历史运行摘录…</p>}
    <BoardSources view={view}/>
  </article>;
}
