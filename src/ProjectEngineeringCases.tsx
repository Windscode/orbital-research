import {useEffect,useState} from 'react';
import {ArrowDownToLine,ArrowUpRight,ChevronDown} from 'lucide-react';
import review from '../research/project-review-v17.json';
import AssetDownload from './AssetDownload';
import {assetUrl} from './assetUrl';

const thermal = review.thermal;
const archive = review.archive;
const complete = thermal.runs.find(run => run.id === 'complete')!;
const integer = new Intl.NumberFormat('en-US');
const samplePath = (name: string) => assetUrl('/data/project-format/' + name);

function Sources({ids}:{ids:string[]}) {
  return <div className="pc-sources">
    <h3>对照阅读</h3>
    {review.sources.filter(source => ids.includes(source.id)).map(source =>
      <a key={source.id} href={source.url} target="_blank" rel="noreferrer">
        <div><strong>{source.title}</strong><p>{source.use}</p></div><ArrowUpRight size={17}/>
      </a>
    )}
  </div>;
}

function EvidenceNote({topic}:{topic:typeof thermal | typeof archive}) {
  return <details className="pc-source-note"><summary>工程记录的版本与读法<ChevronDown size={16}/></summary>
    <p>{topic.recordBasis}</p>
    <dl><div><dt>项目记录</dt><dd>{topic.recordedOn} · {topic.reference}</dd></div>
      <div><dt>实现提交</dt><dd><code>{topic.implementationCommit}</code></dd></div>
      <div><dt>网站核对</dt><dd>{review.reviewedOn}</dd></div></dl>
    <p>{review.executionIdentity}</p>
  </details>;
}

export function RunTimeline() {
  const phases = [
    {name:'装配读取',seconds:thermal.times.assemblyReadSeconds},
    {name:'编译与初始化',seconds:thermal.times.compileAndInitializeSeconds},
    {name:'进程其余时间',seconds:complete.seconds - thermal.times.assemblyReadSeconds - thermal.times.compileAndInitializeSeconds},
  ];
  return <figure className="pc-run-figure">
    <figcaption>七件材料的温度场初始化<time dateTime={thermal.recordedOn}>{thermal.recordedOn}</time></figcaption>
    <div className="pc-run-value">{complete.seconds.toFixed(3)} <small>s</small></div>
    <div className="pc-run-track" aria-hidden="true">{phases.map(p => <i key={p.name} style={{flex:p.seconds}}/>)}</div>
    <dl>{phases.map(p => <div key={p.name}><dt>{p.name}</dt><dd>{p.seconds.toFixed(3)} s</dd></div>)}</dl>
    <p>两段耗时取自运行日志。余项为进程总时长减去这两段。</p>
  </figure>;
}

export function ThermalMemoryCase() {
  const [selection,setSelection] = useState(complete.id);
  const [bytes,setBytes] = useState(false);
  const run = thermal.runs.find(item => item.id === selection)!;
  const memory = (value:number) => bytes ? integer.format(value) + ' B' : (value/2**30).toFixed(3) + ' GiB';
  return <article id="project-thermal-memory" className="pc-case">
    <header className="pc-case-head">
      <p className="pc-dateline"><time dateTime={thermal.recordedOn}>2026 年 11 月 12 日</time> · 有限元与软件实现</p>
      <h2>{thermal.title}</h2>
      <p>七件实体材料进入同一次读入，网格共有 18,032,260 个四面体。进程在第一个时间步之前就用完了内存。失败日志显示，原始网格、有限元后端为它重新建立的拓扑和即将写出的温度场，在同一时刻占用了内存。</p>
    </header>
    <section className="pc-facts" aria-label="本次初始化的输入">
      <div><span>原网格四面体</span><strong>{integer.format(thermal.input.tetrahedra)}</strong></div>
      <div><span>独立温度自由度</span><strong>{integer.format(thermal.input.temperatureDofs)}</strong></div>
      <div><span>统一参考初温</span><strong>{thermal.input.referenceTemperatureK} <small>K</small></strong></div>
    </section>
    <p className="pc-prose">每个一次四面体的温度由顶点插值。相邻单元可以共享同一材料的顶点，所以单元数与独立温度数不同。这里的初温是项目给定的初始条件。实体还有 {integer.format(thermal.input.sourceExteriorFaces)} 个原始边界面，它们分别记录热输入应施加在哪里。</p>
    <section className="pc-study-section">
      <h3>六次运行，故障点怎样移动</h3>
      <p className="pc-prose">输入归档相同，进程提交上限 12 GiB，系统可用物理内存保护线 4 GiB。选择一次运行，查看当时停止的位置和随后的代码改动。</p>
      <div className="pc-run-reader">
        <div className="pc-run-picks" role="group" aria-label="选择历史初始化记录">
          {thermal.runs.map(item => <button key={item.id} aria-pressed={item.id === selection} onClick={()=>setSelection(item.id)}>
            <span>{item.label}</span><small>{item.seconds.toFixed(3)} s</small>
          </button>)}
        </div>
        <div className="pc-run-readout" aria-live="polite">
          <div className="pc-run-readout-head"><div><span>{run.result === '完成' ? '初始化完成' : '初始化中止'} · 退出码 {run.exit}</span><h4>{run.label}</h4></div>
            <button aria-label="以字节显示内存读数" aria-pressed={bytes} onClick={()=>setBytes(!bytes)}>{bytes?'单位 B':'单位 GiB'}</button>
          </div>
          <p>{run.observation}</p>
          <dl className="pc-memory-values">
            <div><dt>私有提交峰值</dt><dd>{memory(run.peakPrivateBytes)}</dd></div>
            <div><dt>峰值驻留工作集</dt><dd>{memory(run.peakResidentBytes)}</dd></div>
            <div><dt>系统最小可用</dt><dd>{memory(run.minimumSystemFreeBytes)}</dd></div>
          </dl>
          {run.failedRequestBytes !== null && <p className="pc-request">失败的单次内存申请 <b>{integer.format(run.failedRequestBytes)} B</b></p>}
          <h5>{run.id === 'complete' ? '记录止于何处' : '下一处改动'}</h5><p>{run.decision}</p>
        </div>
      </div>
      <p className="pc-caption">私有提交量衡量进程获得了多少私有内存承诺，工作集衡量当时驻留在物理内存里的页。系统余量是全机读数。上表是监控采样的极值，各次运行到达的程序阶段不同。</p>
    </section>
    <section className="pc-study-section">
      <h3>怎样发现一个节点被接错了</h3>
      <p className="pc-prose">成功读入只回答了容量问题。研究另用两个独立的小实体构造同一个离散问题，一边逐原单元读取，一边让 MFEM 建立完整网格、显式展开积分数据。以下对照来自这组小模型的代码和历史输出。</p>
      <dl className="pc-proof-list">{thermal.comparisons.map(item=><div key={item.label}><dt>{item.label}<strong>{item.quantity}</strong></dt><dd>{item.detail}</dd></div>)}</dl>
      <p className="pc-prose">{thermal.implementationBoundary}</p>
      <RunTimeline/>
    </section>
    <EvidenceNote topic={thermal}/>
    <section className="pc-study-section"><h3>11 月 20 日的机箱索引和板面辐射</h3>
      <p className="pc-prose">后续两次修改各保留了原几何和积分点。要看具体省下了哪笔内存，需要先分清编译几何的阶段和热求解的阶段。</p>
      <dl className="pc-proof-list">
        <div><dt>机箱几何 · 0dd5bb21<strong>137.52 → 90.38 MiB</strong></dt><dd>
          在 1,572,864 个四面体的独立算例中，包围范围只存原坐标的排序编号，判断候选单元是否重叠时仍取原顶点。两次索引分配的私有提交量差 47.14 MiB；输出的 32,953,624 个字节和十一项标量逐一相同。另一个倾斜算例在每个方向都用到 68,628 个不同坐标，超过 16 位无符号整数的编号范围。窄缝模型能通过，与之对应的重叠模型被拒绝。</dd></div>
        <div><dt>地面板辐射 · c8f04a37<strong>9,561,912 个选择位</strong></dt><dd>
          露出和绝热表面原先在每个积分点都存一份漫灰条件。由两份公共参数加上逐点选择位，可保留原材料位置与积分顺序。第一次原生求解中，选择位分配 1,195,240 B，原逐点属性数组占 535,467,072 B。需要逐点独立辐照时，写入者展开自己的副本。对照小算例核查了各点温度和正、负热量。</dd></div>
      </dl>
      <p className="pc-caption">这些数字取自相应工程提交的实测记录，分别统计原数组之上的几何索引分配和一次板卡求解里的表面条件分配。上方六次历史运行的数字则按整个进程统计。</p>
    </section>
    <details className="pc-source-note"><summary>核对输入归档身份<ChevronDown size={16}/></summary>
      <p>7 件材料的温度场输入共 {integer.format(thermal.input.inputBytes)} B。以下为历史台账固定的归档摘要，供持有该版工程档案者复核。</p><code>{thermal.input.inputSha256}</code>
    </details>
    <Sources ids={['mfem-integration','mfem-space','windows-memory']}/>
    <div className="pc-companions">
      <a href="#/resources?read=resource%2Fmfem">查阅 MFEM 工具条目<ArrowUpRight size={15}/></a>
      <a href="#/knowledge?read=lesson%2Ffinite-elements">有限元离散笔记<ArrowUpRight size={15}/></a>
    </div>
  </article>;
}

type FileKind = 'member' | 'container';
type Verification = {kind:'loading'} | {kind:'error'} | {kind:'ready';actualHash:string;actualBytes:number};

function FileComparison() {
  const [kind,setKind] = useState<FileKind>('container');
  const [retry,setRetry] = useState(0);
  const [verification,setVerification] = useState<Verification>({kind:'loading'});
  const file = archive.fixture[kind];
  useEffect(() => {
    const abort = new AbortController();
    setVerification({kind:'loading'});
    (async () => {
      try {
        const response = await fetch(samplePath(file.file),{signal:abort.signal});
        if (!response.ok) throw new Error('Missing teaching file');
        const buffer = await response.arrayBuffer();
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',buffer));
        const actualHash = Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('');
        if (!abort.signal.aborted) setVerification({kind:'ready',actualHash,actualBytes:buffer.byteLength});
      } catch {
        if (!abort.signal.aborted) setVerification({kind:'error'});
      }
    })();
    return () => abort.abort();
  },[file,retry]);
  function select(value: FileKind) {
    if (value !== kind) {
      setVerification({kind:'loading'});
      setKind(value);
    }
  }
  const unchanged = verification.kind === 'ready' && verification.actualHash === file.sha256 && verification.actualBytes === file.bytes;
  const matches = verification.kind === 'ready' && verification.actualHash === archive.fixture.member.sha256;
  return <section className="pc-study-section">
    <h3>拿两个小文件试一次</h3><p className="pc-prose">{archive.fixture.description} 假设清单要求直接读原生 JSON。选择交给读取器的文件，浏览器会读取本站发布的实际字节并计算 SHA-256。</p>
    <div className="pc-hash-bench">
      <div role="group" aria-label="选择交给读取器的教学文件" className="pc-hash-files">{(['container','member'] as const).map(option=>
        <button key={option} onClick={()=>select(option)} aria-pressed={kind===option}><b>{option==='container'?'ZIP 容器':'原生 JSON'}</b><code>{archive.fixture[option].file}</code></button>
      )}</div>
      <div className="pc-hash-reading" aria-live="polite">
        <span>清单预期 · 原生 JSON 的 SHA-256</span><code>{archive.fixture.member.sha256}</code>
        {verification.kind === 'loading' && <p role="status">正在读取并计算摘要…</p>}
        {verification.kind === 'error' && <p role="status">本次未能读取样本或计算摘要。<button onClick={()=>setRetry(retry+1)}>重试校验</button></p>}
        {verification.kind === 'ready' && <>
          <span>实际读入 · {verification.actualBytes} B</span><code>{verification.actualHash}</code>
          <p className={matches && unchanged ? 'ok' : 'different'}>{!unchanged ? '发布样本与其登记的大小或摘要不同，请重新下载后核查。' : matches ? '相符。清单与读取器都指向同一段 JSON 字节。' : '不同。读取器拿到的是整个归档，登记值对应包内的 JSON。'}</p>
        </>}
      </div>
    </div>
    <p className="pc-caption">把 ZIP 解压后，成员应为 {archive.fixture.member.bytes} B。网页只对当前选择的文件计算摘要，下面的独立检查会解压 ZIP 并逐字节比较。</p>
    <div className="pc-companions">{(['member','container'] as const).map(key=><AssetDownload key={key} href={samplePath(archive.fixture[key].file)} name={archive.fixture[key].file}><ArrowDownToLine size={14}/>{archive.fixture[key].file}</AssetDownload>)}</div>
    <details className="pc-source-note"><summary>用 Python 标准库核对下载的文件<ChevronDown size={16}/></summary>
      <pre>{'from pathlib import Path\nfrom zipfile import ZipFile\nfrom hashlib import sha256\n\nplain = Path("sample-state.json").read_bytes()\nwith ZipFile("sample-state.zip") as archive:\n    member = archive.read("sample-state.json")\nassert member == plain\nprint(len(member), sha256(member).hexdigest())'}</pre>
    </details>
  </section>;
}

export function ArchiveIdentityCase() {
  return <article id="project-file-identity" className="pc-case">
    <header className="pc-case-head">
      <p className="pc-dateline"><time dateTime={archive.recordedOn}>2026 年 11 月 17 日</time> · 工程文件与数据来源</p>
      <h2>{archive.title}</h2>
      <p>一次装配读入在约 44 分钟后报出摘要不符。原生设备包有 {integer.format(archive.memberBytes)} 字节，磁盘上的压缩包有 {integer.format(archive.archivedBytes)} 字节。清单把压缩包的位置和解压后的摘要写在了一起。</p>
    </header>
    <dl className="pc-incident-log">{archive.sequence.map(step=><div key={step.title}><dt>{step.seconds.toFixed(3)} <small>s</small></dt><dd><h3>{step.title}</h3><p>{step.detail}</p></dd></div>)}</dl>
    <p className="pc-prose">{archive.finalBehavior}</p>
    <FileComparison/>
    <EvidenceNote topic={archive}/>
    <Sources ids={['nist-sha','python-zip']}/>
    <div className="pc-companions"><a href="#/knowledge?read=lesson%2Fdata-provenance">数据来源与版本记录<ArrowUpRight size={15}/></a></div>
  </article>;
}
