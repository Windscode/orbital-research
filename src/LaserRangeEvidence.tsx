import {useState} from 'react';
import {ArrowDownToLine, ArrowUpRight} from 'lucide-react';
import {assetUrl} from './assetUrl';
import {binShots, clockTime, closestIndex, fullRateArchive, rangeKm, recordSource, rmsMm, snapshotFile, stations} from './slrObservations';
import type {Dataset, NormalPoint, Session, Shot} from './slrObservations';

export const folder = assetUrl('/data/lageos-slr/');
const signed = (n: number, digits: number) => (n > 0 ? '+' : '') + n.toFixed(digits);

export function Calibration({session}: {session: Session}) {
  const before = session.calibration.find(row => row.span === 1);
  const after = session.calibration.find(row => row.span === 2);
  if (!before || !after) return null;
  const shift = after.delayPs - before.delayPs;
  return <div className="slr-calibration"><h4>过站前后，仪器本身的延迟变了多少？</h4>
    <p>测站用标定目标测量收发链路的延迟。原件第 {before.lineNumber}、{after.lineNumber} 行的两条 <code>41</code> 记录给出了过站前、后的独立读数。</p>
    <dl><div><dt>过站前 · {clockTime(before.seconds)} UTC</dt><dd>{before.delayPs.toFixed(1)} ps</dd></div>
      <div><dt>过站后 · {clockTime(after.seconds)} UTC</dt><dd>{after.delayPs.toFixed(1)} ps</dd></div></dl>
    <p>表中两次标定相减为 <b>{signed(shift,1)} ps</b>，换算为单程等效变化 {signed(rmsMm(shift),2)} mm。H4 已标明测站在交付光时前扣除了系统延迟，因此复算上方距离时沿用交付值。</p>
  </div>;
}

export function PulseWindow({point, shots}: {point: NormalPoint; shots: Shot[]}) {
  const bin = binShots(point, shots), nearest = closestIndex(bin.shots, point.seconds);
  const [index, setIndex] = useState(nearest);
  const shot = bin.shots[index];
  const sameEpoch = Math.abs(shot.seconds - point.seconds) < 1e-7;
  const deltaPs = (shot.flightSeconds - point.flightSeconds) * 1e12;
  const x = (sec: number) => 100 * (sec - bin.start) / point.windowSeconds;
  return <section className="slr-pulses">
    <div className="slr-block-head"><div><small>下里测站 · 全速率档案</small><h3>这个标准点由哪些回波组成？</h3></div><span>{bin.shots.length} 次回波</span></div>
    <p>这个 120 秒窗口从 {clockTime(bin.start)} UTC 开始。下方每条短线是一条 <code>10</code> 号记录，圆点标出标准点采用的发射历元。</p>
    <div className="slr-pulse-rack" role="img" aria-label={`窗口中有 ${bin.shots.length} 条全速率观测，标准点时刻为 ${clockTime(point.seconds,3)} UTC。`}>
      {bin.shots.map(s => <i key={s.seconds} style={{left: x(s.seconds) + '%'}}/>)}
      <b style={{left: x(point.seconds) + '%'}}/><em style={{left: x(shot.seconds) + '%'}}/>
    </div>
    <div className="slr-rack-times"><span>{clockTime(bin.start)}</span><span>{clockTime(bin.end)} UTC</span></div>
    <div className="slr-pulse-select"><label>查看一条回波 <select value={index} onChange={e => setIndex(Number(e.target.value))}>{bin.shots.map((s,i) => <option key={s.seconds} value={i}>第 {i+1} 次 · {clockTime(s.seconds,3)} UTC</option>)}</select></label>
      <button onClick={() => setIndex(nearest)} disabled={index === nearest}>回到同历元回波</button></div>
    <div className="slr-raw"><small>全速率原件 · 第 {shot.lineNumber} 行</small><code>{shot.raw.trimEnd()}</code></div>
    {sameEpoch ? <p>同一个发射历元，单发光时减去标准点光时为 <b>{signed(deltaPs,0)} ps</b>，对应单程 {signed(rmsMm(deltaPs),2)} mm。测站用整个窗口去掉运动趋势后的回波修正这个代表值。</p>
      : <p>这次发射与标准点历元相隔 {signed(shot.seconds - point.seconds,3)} 秒。直接相减会把卫星在两个时刻之间的运动算进去。点「回到同历元回波」可比较同一发射时刻的两个读数。</p>}
    <a className="slr-text-link" href={fullRateArchive} target="_blank" rel="noreferrer">打开 EDC 的 89 条全速率原始记录 <ArrowUpRight size={14}/></a>
  </section>;
}

export function StationComparison({data, open}: {data: Dataset; open: (id: 'tsukuba' | 'simosato', i: number) => void}) {
  const [index, setIndex] = useState(2);
  const a = data.normal.simosato.points[index], bi = closestIndex(data.normal.tsukuba.points, a.seconds), b = data.normal.tsukuba.points[bi];
  const delta = a.seconds - b.seconds, rangeDelta = rangeKm(a.flightSeconds - b.flightSeconds);
  return <section className="slr-comparison">
    <div className="slr-block-head"><div><small>两站交叉阅读 · 同一颗卫星</small><h3>筑波和下里看到的距离为什么不同？</h3></div></div>
    <p>选一个下里标准点，表格会找出筑波与它时间最接近的记录。两台仪器从不同位置沿各自的视线测距。每个窗口的代表发射时刻取决于实际收到的回波。</p>
    <label>下里标准点 <select value={index} onChange={e => setIndex(Number(e.target.value))}>{data.normal.simosato.points.map((p,i) => <option value={i} key={p.seconds}>第 {i+1} 点 · {clockTime(p.seconds,3)} UTC</option>)}</select></label>
    <div className="slr-table-scroll"><table><caption>各站实际发射历元及观测值</caption><thead><tr><th>测站</th><th>发射 UTC</th><th>斜距 km</th><th>合并回波</th></tr></thead>
      <tbody>{([{id:'simosato',name:'下里',p:a,i:index},{id:'tsukuba',name:'筑波',p:b,i:bi}] as const).map(r => <tr key={r.id}><th><button onClick={() => open(r.id,r.i)} aria-label={`在工作台查看${r.name}第${r.i+1}点`}>{r.name} ↗</button></th><td>{clockTime(r.p.seconds,3)}</td><td>{rangeKm(r.p.flightSeconds).toFixed(3)}</td><td>{r.p.returns.toLocaleString('zh-CN')}</td></tr>)}</tbody></table></div>
    <p>下里的发射比筑波{delta >= 0 ? '晚' : '早'} <b>{Math.abs(delta).toFixed(3)} 秒</b>，测得距离比筑波{rangeDelta >= 0 ? '远' : '近'} <b>{Math.abs(rangeDelta).toFixed(3)} km</b>。这个差值包含观测几何和采样时差。检验测站系统偏差，还需要在各站对应历元计算参考距离并应用相同的改正。</p>
  </section>;
}

const sourceLinks = [
  ['ILRS 标准点形成方法', 'https://ilrs.gsfc.nasa.gov/data_and_products/data/npt/npt_algorithm.html'],
  ['ILRS CRD 2.01 字段手册，见 H4、10、11、20、41 和 50 号记录', 'https://ilrs.gsfc.nasa.gov/docs/2026/crd_v2.01e5.pdf'],
  ['NASA 的 LAGEOS 地球科学任务介绍', 'https://www.nasa.gov/missions/lageos/lageos-an-earth-science-mission-built-for-enduring-precision/'],
  ['ILRS 测距网络与成果 · Pearlman 等（2019）', 'https://doi.org/10.1007/s00190-019-01241-1'],
  ['ILRS 数据中心及资料服务 · Noll 等（2019）', 'https://doi.org/10.1007/s00190-018-1207-2'],
];
export function StationPositionCase() {
  return <section className="slr-position-case"><small>文献实读 · 新疆南山流动站</small>
    <h3>从反射器的斜距反求地面站的位置</h3>
    <p>2023 年 8 月，南山流动测站 7343 对另一颗测地卫星 LAGEOS-2 的两段观测分别贡献了 35 和 32 个标准点。李怡璇等人用这批读数复核了测站坐标，并把新坐标用于另一颗卫星的独立检验。</p>
    <p>第一种解法引入全球测站资料，进行精密定轨与站址估计。第二种把卫星精密轨道固定，求流动站坐标和测距偏差。研究组随后用这两组新坐标计算海洋二号 D 的站星距，并与该站对这颗卫星的实测值相减。</p>
    <div className="slr-table-scroll"><table><caption>海洋二号 D 外部检验 · 原论文表 4</caption><thead><tr><th>采用的站坐标</th><th>残差均值</th><th>标准差</th></tr></thead>
      <tbody><tr><th>初始坐标</th><td>16.28 m</td><td>3.19 m</td></tr><tr><th>精密定轨法</th><td>−0.35 cm</td><td>2.15 cm</td></tr><tr><th>参考轨道检核法</th><td>−0.38 cm</td><td>2.73 cm</td></tr></tbody></table></div>
    <p>更新站址后，两组平均残差均接近零，逐点散布仍有数厘米。论文分别报告均值和标准差，前者描述整组偏移，后者反映不同观测的波动。</p>
    <a className="slr-text-link" href="https://shao.cas.cn/twxjz/wzll/202601/202601yjlw/202604/P020260402358502526543.pdf#page=9" target="_blank" rel="noreferrer">阅读《新疆 SLR 流动站台站坐标解算及应用》表 4 <ArrowUpRight size={14}/></a>
  </section>;
}

export function LaserSources() {
  return <details className="slr-source"><summary>下载观测原件、逐行复算与文献</summary>
    <p>三站的测量由国际激光测距服务（ILRS）汇集，EUROLAS Data Center（德国慕尼黑工业大学 DGFI-TUM）归档。本站保存 EDC 会话页面 Data 区的完整 CRD 文本，恢复空格与换行，每份均保留 H1 至 H9。原始行号对应下方下载文件。</p>
    <div className="slr-source-rows">{stations.map(s => <div key={s.id}><b>{s.name} · 标准点</b><a href={folder + snapshotFile(s.id)} download>下载 CRD <ArrowDownToLine size={14}/></a><a href={recordSource(s)} target="_blank" rel="noreferrer">EDC 会话 {s.normalId} <ArrowUpRight size={14}/></a></div>)}
      <div><b>下里 · 全速率</b><a href={folder + snapshotFile('simosato-full')} download>下载 CRD <ArrowDownToLine size={14}/></a><a href={fullRateArchive} target="_blank" rel="noreferrer">EDC 会话 1169452 <ArrowUpRight size={14}/></a></div></div>
    <p>把复核脚本与四份 CRD 放在同一目录，运行 <code>python lageos_ranging.py</code>。它用十进制定点精度逐行输出光时和距离，将下里的 89 条回波分回各个窗口，并校验存档 SHA-256。</p>
    <a className="slr-text-link" href={assetUrl('/repro/lageos_ranging.py')} download>下载 Python 复核脚本 <ArrowDownToLine size={14}/></a>
    <ul>{sourceLinks.map(([title, url]) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{title} <ArrowUpRight size={13}/></a></li>)}</ul>
  </details>;
}
