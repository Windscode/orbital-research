import {useEffect,useState} from 'react';
import {ArrowDownToLine,ArrowUpRight,ChevronDown} from 'lucide-react';
import {assetUrl} from './assetUrl';
import AssetDownload from './AssetDownload';
import {observedPeriod,specimenCentroid,swingFit,swingPrediction} from './ProjectSwingData';
import type {Pivot,SwingRecord} from './ProjectSwingData';
import './project-swing.css';

const directory='/data/project-swing/';
const axes=['P1','P2'] as const;
const number=(value:number,places:number)=>value.toFixed(places);
const signed=(value:number,places:number)=>(value<0?'−':'+')+Math.abs(value).toFixed(places);
const asset=(name:string)=>assetUrl(directory+name);
type Pair='all'|[number,number];

function readingHref(axis:Pivot,pair:Pair) {
  const query=new URLSearchParams({section:'swing-inertia'});
  if(axis!=='P1') query.set('axis',axis);
  if(pair!=='all') query.set('pair',pair.join('-'));
  return '#/project?'+query.toString();
}

function Apparatus({data,axis,pair}:{data:SwingRecord;axis:Pivot;pair:Pair}) {
  const [view,setView]=useState<'cad'|'photo'>('cad');
  const p=data.pivots[axis];
  return <section className="sw-apparatus" aria-label="装置与振荡观测">
    <figure className="sw-apparatus-figure">
      <div className={'sw-plate '+(view==='photo'?'sw-photo':'')}>
        {view==='cad'?<>
          <img src={asset('rig.webp')} width="1200" height="784" alt="公开 STL 的等轴测投影，框架两侧横档上各有上、下两个刀口支块。"/>
          {axes.map(id=><a key={id} className={'sw-marker sw-marker-'+id} href={readingHref(id,pair)}
            aria-label={'查看'+id+'支点的三次实测'} aria-current={axis===id?'true':undefined}>{id}</a>)}
        </>:<img src={asset('experiment.webp')} width="916" height="950" alt="FloWave 四幅实验照片。外部固定架支承内部摆架，照片 a 用 P1，照片 b 和 c 用 P2。"/>}
      </div>
      <figcaption><div className="sw-switch" role="group" aria-label="摆架视图">
        <button aria-pressed={view==='cad'} onClick={()=>setView('cad')}>摆架几何</button>
        <button aria-pressed={view==='photo'} onClick={()=>setView('photo')}>实验照片</button></div>
        <p>{view==='cad'?'依据原作者公开的 57,858 个 STL 三角面渲染。图中只显示参与摆动的框架。':'论文图 1。① 固定支架，② 摆架，③ 倾角仪，④ 校准砝码与绳。照片保留原图标注。'}
          {' '}<a href={view==='cad'?data.geometry:data.paper} target="_blank" rel="noreferrer">Gabl 等，2021 ↗</a>
          {view==='photo'&&<> · <a href={asset('experiment.webp')} target="_blank" rel="noreferrer">放大原图 ↗</a></>}</p></figcaption>
    </figure>
    <div className="sw-apparatus-log">
      <h3>同一副框架，换一个支点</h3>
      <p>四个钢制刀口分成上下两对，每次用同一高度的两个刀口支承铝框。摆架称重 {data.bareMass.toFixed(3)} kg，倾角仪和线缆合计 {data.sensorMass.toFixed(3)} kg。两条平行轴的名义间距为 {data.axisSpacing.toFixed(3)} m。</p>
      <div className="sw-tabs" aria-label="观察支点">{axes.map(id=>
        <a href={readingHref(id,pair)} key={id} aria-current={axis===id?'true':undefined}>{id==='P1'?'P1 · 下支点':'P2 · 上支点'}</a>)}</div>
      <table className="sw-runs"><caption>表 {p.table} · 自由振荡的 F2 拟合</caption>
        <thead><tr><th scope="col">释放</th><th scope="col">周期 / s</th><th scope="col">振幅 / °</th><th scope="col">衰减 / s⁻¹</th></tr></thead>
        <tbody>{p.runs.map(r=><tr key={r.run}><th scope="row">{r.run}</th><td>{number(r.period,4)}</td><td>{number(r.amplitude,3)}</td><td>{number(r.decay,5)}</td></tr>)}</tbody>
      </table>
      <p className="sw-note">{axis==='P1'?'下支点离重心很近，完成一次往返需要约 7.3 s。':'上支点到重心的距离约 1.27 m，完成一次往返约需 2.85 s。'} 原文公布各次的拟合参数，逐帧角度记录须向作者申请。</p>
    </div>
  </section>;
}

function PairStudy({data,axis,pair}:{data:SwingRecord;axis:Pivot;pair:Pair}) {
  const fit=swingFit(data,pair);
  const options=data.pivots.P1.runs.flatMap(a=>data.pivots.P2.runs.map(b=>{
    const ids:[number,number]=[a.run,b.run];
    return {ids,...swingFit(data,ids)};
  }));
  const depths=options.map(r=>r.depth*1000);
  const min=Math.min(...depths),max=Math.max(...depths);
  return <section className="pc-study-section sw-balance">
    <h3>两次自由摆，反推同一个重心</h3>
    <p className="pc-prose">一次周期把惯量和重心到支点的距离联系在一起。换到另一条轴，惯量仍由同一副框架决定，距离则多出已知的 1.200 m。选取两次释放，可以同时求出重心和绕横轴的中心惯量。</p>
    <div className="sw-fit-grid">
      <div className="sw-matrix-wrap"><table className="sw-matrix"><caption>任选一格，按行取 P1，按列取 P2。格内为 P1 到重心的距离（mm）。</caption>
        <thead><tr><td/>{data.pivots.P2.runs.map(r=><th scope="col" key={r.run}>P2 第 {r.run} 次</th>)}</tr></thead>
        <tbody>{data.pivots.P1.runs.map(a=><tr key={a.run}><th scope="row">P1 第 {a.run} 次</th>{options.filter(r=>r.ids[0]===a.run).map(r=>
          <td key={r.ids.join('-')}><a href={readingHref(axis,r.ids)} aria-current={pair!=='all'&&r.ids.join('-')===pair.join('-')?'true':undefined}
            style={{backgroundColor:`hsl(151 20% ${90-20*(r.depth*1000-min)/(max-min)}%)`}}
            aria-label={`P1 第 ${r.ids[0]} 次，P2 第 ${r.ids[1]} 次，重心深度 ${number(r.depth*1000,3)} 毫米`}>{number(r.depth*1000,3)}</a></td>)}</tr>)}</tbody>
      </table><a className="sw-all" href={readingHref(axis,'all')} aria-current={pair==='all'?'true':undefined}>以全部六次拟合求解</a></div>
      <div className="sw-result" aria-live="polite" aria-atomic="true">
        <p>{pair==='all'?'全部六次 · 两个支点分别等权平均等效摆长':`本组取值 · P1 第 ${pair[0]} 次 × P2 第 ${pair[1]} 次`}</p>
        <dl><div><dt>P1 轴下方的重心</dt><dd>{number(fit.depth*1000,3)} <small>mm</small></dd></div>
          <div><dt>过重心、平行于刀口的轴向惯量</dt><dd>{number(fit.inertia,4)} <small>kg·m²</small></dd></div></dl>
        <p>独立静态倾斜试验给出 {number(data.pivots.P1.staticDepth*1000,1)} mm，本组相差 {signed((fit.depth-data.pivots.P1.staticDepth)*1000,3)} mm。</p>
      </div>
    </div>
    <p className="sw-note">九格共用六次观测，{number(min,3)}–{number(max,3)} mm 表示重复释放的组合跨度。若要估计置信区间，还需考虑仪器系统误差。由于两轴平行，实验只辨识一个方向的惯量。</p>
    <details className="sw-detail"><summary>怎样从论文的拟合量复算 <ChevronDown size={15}/></summary>
      <p>对每次释放，用角频率 2π/T 和衰减率 λ 求等效摆长 L = g / [(2π/T)² + λ²]，取 g = 9.81 m/s²。下、上支点分别得到 L₁、L₂。设间距为 h，则下支点到重心的距离 d = h(L₂ − h) / (L₁ − L₂ + 2h)，中心惯量 Iₓ = m d(L₁ − d)。</p>
      <p>这里采用小角度、线性黏性阻尼、两轴与重心同一铅垂平面的近似。质量取实验称重后加仪器的 42.280 kg。表中最大拟合振幅为 4.710°。静态试验分别拟合的下、上深度相差 1.2054 m，比名义间距大 5.4 mm。</p>
    </details>
  </section>;
}

function MaterialStudy({data}:{data:SwingRecord}) {
  const density=data.solids.find(s=>s.id==='frame-aluminium')!.density;
  const nominal=swingPrediction(data,density),changed=swingPrediction(data,data.frameDensityCase),fit=swingFit(data,'all');
  const rows=[
    {name:'装仪器后的质量',unit:'kg',real:data.bareMass+data.sensorMass,a:nominal.mass,b:changed.mass,places:4},
    {name:'P1 下方重心深度',unit:'mm',real:fit.depth*1000,a:nominal.depth*1000,b:changed.depth*1000,places:3},
    {name:'横向中心惯量',unit:'kg·m²',real:fit.inertia,a:nominal.inertia,b:changed.inertia,places:4},
    ...axes.map(id=>({name:id+' 周期',unit:'s',real:observedPeriod(data,id),a:nominal[id],b:changed[id],places:6}))
  ];
  return <section className="pc-study-section"><h3>增加铝框密度，为什么两个周期朝相反方向走？</h3>
    <p className="pc-prose">项目从原始合并几何中分出铝框和四个钢支块，再把仪器及线缆近似为 P1 下方 0.917 m 处的一个点质量。地面装配审查器保留安装样例的预测，在旁边列出修改了哪件、哪个输入以及新预测。下面是同一个 STEP 的两次读入。</p>
    <div className="sw-table-scroll" tabIndex={0} role="region" aria-label="两种铝密度与实验对照表"><table className="sw-compare">
      <caption>只改铝框密度（kg/m³）。钢支块保持 7850 kg/m³。</caption>
      <thead><tr><th scope="col">读数</th><th scope="col">实验依据</th><th scope="col">名义 {density}</th><th scope="col">假设 {data.frameDensityCase}</th><th scope="col">模型改变量</th></tr></thead>
      <tbody>{rows.map(r=><tr key={r.name}><th scope="row">{r.name}<small>{r.unit}</small></th><td>{number(r.real,r.name.endsWith('周期')?4:Math.min(4,r.places))}</td><td>{number(r.a,r.places)}</td><td>{number(r.b,r.places)}</td><td>{signed(r.b-r.a,r.places)}</td></tr>)}</tbody>
    </table></div>
    <p className="sw-note">实验列依次来自称重、六次周期反演的深度与惯量、每个支点三次 F2 周期的算术平均。表中计算多保留几位，便于核对小差异。</p>
    <p className="pc-prose">铝框变重使重心下移约 2.08 mm。对 P1，重力把框架拉回平衡位置的力矩系数增加了 5.27%，绕支点的惯量只增加 2.31%，所以往返快了约 104 ms。对 P2，这两项分别增加 2.41% 和 2.47%，周期反而延长约 0.80 ms。改密度还使模型比装仪器后的称重多出约 0.878 kg。</p>
    <details className="sw-detail"><summary>在 AerospaceSimUE 编辑器里看这次改动 <ChevronDown size={15}/></summary>
      <p>在 <strong>Tools → Assembly design review</strong> 打开地面摆架档案。原始算例显示称重合计、CAD 质量和两处支点的周期。打开密度算例后，面板把变化定位到 <code>frame-aluminium</code>，并列显示原密度、提交密度和两套预测。两次都从同一份观测计算实验列。</p>
      <p>面板核对所选 STEP 与振荡记录的文件身份。换入与安装样例不符的观测时，几何仍可查看，测量栏会给出状态提示。安装包自带的 Python 即可查看已有读数。选择实体和生成网格使用外部 CAD 环境。12 月 1 日的工程记录保留了 Windows 与 Ubuntu 接收端一致的数值文本。</p>
    </details>
    <details className="sw-detail"><summary>用两档四面体网格独立积分 <ChevronDown size={15}/></summary>
      <p>把每个四面体关于刀口轴的二次矩逐项积分，再加同一倾角仪点质量。本次从两份原网格重新计算，下面列出同密度、同轴的网格周期减曲面 CAD 周期，单位 ms。</p>
      <div className="sw-table-scroll" tabIndex={0} role="region" aria-label="四面体周期与曲面周期之差"><table className="sw-mesh"><thead><tr><th scope="col">四面体数</th><th scope="col">P1 · {density}</th><th scope="col">P2 · {density}</th><th scope="col">P1 · {data.frameDensityCase}</th><th scope="col">P2 · {data.frameDensityCase}</th></tr></thead>
        <tbody>{data.meshes.map(mesh=><tr key={mesh.cells}><th scope="row">{mesh.cells.toLocaleString('en-US')}</th>{[density,data.frameDensityCase].flatMap(rho=>{
          const grid=swingPrediction(data,rho,mesh.solids),surface=rho===density?nominal:changed;
          return axes.map(axis=><td key={axis+rho}>{signed((grid[axis]-surface[axis])*1000,4)}</td>);
        })}</tr>)}</tbody></table></div>
      <p>更细的网格在四个比较中都更接近 CAD。两种模型共享材料密度和传感器近似，这组对照能检查几何积分，对密度真值或仪器分布仍需实物依据。下载文件保留每档网格、每件实体的体积、一阶矩对应的质心和归一化惯量，足够重算表内周期。</p>
    </details>
  </section>;
}

function LoadedCase({data}:{data:SwingRecord}) {
  const s=data.staticSpecimen,calculated=specimenCentroid(s)*1000;
  return <section className="pc-study-section"><h3>装上试件后，用静态倾斜再查一次</h3>
    <p className="pc-prose">作者还测了一个开口六角试件，边长 280 mm、高 277 mm，底板和侧壁都厚 12 mm，实称 11.270 kg。均匀壁厚与密度给出的重心在底面以上 {number(calculated,3)} mm。移动砝码、测量平衡倾角，又得到三组可以独立比较的试件重心。</p>
    <div className="sw-specimen-study"><figure><a href={asset('specimen.webp')} target="_blank" rel="noreferrer">
      <img src={asset('specimen.webp')} loading="lazy" width="1400" height="1050" alt="FloWave 实验室中，红色开口六角试件放在摆架底部的横梁上。"/></a>
      <figcaption>摆架底部的开口六角试件。原数据集的 Example.jpeg，经缩放转码。 <a href={data.geometry} target="_blank" rel="noreferrer">Gabl 等，2021 ↗</a></figcaption></figure>
      <div className="swing-specimens">{s.sets.map(item=><article key={item.id}><h4>{item.id} · 力臂 {item.lever.toFixed(2)} m</h4>
        <strong>{number(item.height*1000,1)} <small>mm</small></strong><p>{item.settings} 个砝码设置，最大 {item.maxMass.toFixed(1)} kg。相对均匀模型 {signed(item.height*1000-calculated,2)} mm。</p></article>)}</div></div>
    <p className="sw-note">表 4 的 C4 把以上 {s.pooledSettings} 个设置合并拟合，重心为 {number(s.pooledHeight*1000,1)} mm。C2 的偏差约 8.43 mm。三组同时改变了力臂和砝码设置，确定偏差原因还需控制其中一项。这里比较试件重心，六次自由摆记录对应装仪器的空摆架。</p>
  </section>;
}

function SourceFiles({data}:{data:SwingRecord}) {
  return <section className="pc-study-section sw-files"><h3>原文、几何与复算文件</h3>
    <p className="pc-prose">Roman Gabl、Thomas Davey、Edd Nixon 与 David M. Ingram 于 2021 年发表这套装置。本站转码了论文图 1 和数据集中的试件照片，用原始 STL 重新渲染摆架，并按表 1、3–6 摘录了本页用到的观测。原论文、几何及本文的改编图均依 CC BY 4.0 署名。</p>
    <div className="sw-source-links">
      <a href={data.paper} target="_blank" rel="noreferrer">实验论文 · Applied Sciences 11, 5345 <ArrowUpRight size={15}/></a>
      <a href="https://www.research.ed.ac.uk/en/datasets/cad-files-for-the-swing-to-measure-the-centre-of-gravity-and-mome/" target="_blank" rel="noreferrer">爱丁堡大学 · 原始 IGES / STL 数据目录 <ArrowUpRight size={15}/></a>
      <a href={data.license} target="_blank" rel="noreferrer">原图与原数据的署名许可 <ArrowUpRight size={15}/></a>
      <AssetDownload href={asset('measurements.json')}>观测、部件质量属性与网格摘录（JSON） <ArrowDownToLine size={15}/></AssetDownload>
      <AssetDownload href={asset('verify.py')}>独立复算程序（Python 标准库） <ArrowDownToLine size={15}/></AssetDownload>
    </div><p className="sw-note">把两个下载文件放在同一文件夹，运行 <code>python verify.py</code>。程序输出九组配对、六次总解、两档网格的密度预测和六角试件的静态对照。本次重新积分了地面样例网格。Windows 编辑器和 Ubuntu 接收端的读入对照沿用 12 月 1 日工程运行记录。</p>
  </section>;
}

export default function ProjectSwingStudy({params}:{params:URLSearchParams}) {
  const [data,setData]=useState<SwingRecord|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
  useEffect(()=>{
    const abort=new AbortController();
    setError(false);
    fetch(asset('measurements.json'),{signal:abort.signal}).then(response=>{
      if(!response.ok) throw new Error('measurement file unavailable');
      return response.json();
    }).then(value=>{if(!abort.signal.aborted)setData(value);}).catch(()=>{if(!abort.signal.aborted)setError(true);});
    return ()=>abort.abort();
  },[attempt]);
  const axis:Pivot=params.get('axis')==='P2'?'P2':'P1';
  const match=/^([123])-([123])$/.exec(params.get('pair') || '');
  const pair:Pair=match?[Number(match[1]),Number(match[2])]:'all';
  return <article className="pc-case sw-study">
    <header className="pc-case-head"><p className="pc-dateline">AerospaceSimUE · 地面装配计量 · 2026.12.01</p><h2>用两处支点量出摆架的转动惯量</h2>
      <p>一台秤可以称出整个框架有多重，却看不出质量集中在哪里。爱丁堡大学 FloWave 团队让同一个摆架分别绕上下两条轴自由振荡。AerospaceSimUE 把这六次测量与工程师手上的 CAD 摆在了一起。</p></header>
    {data?<><Apparatus data={data} axis={axis} pair={pair}/><PairStudy data={data} axis={axis} pair={pair}/><MaterialStudy data={data}/><LoadedCase data={data}/><SourceFiles data={data}/></>
      :error?<p className="sw-load" role="status">摆架数据未能读取。<button onClick={()=>setAttempt(x=>x+1)}>重新读取</button></p>:<p className="sw-load" role="status">正在读取六次振荡和零件数据…</p>}
  </article>;
}
