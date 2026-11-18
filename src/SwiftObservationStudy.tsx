import {useEffect, useMemo, useRef, useState} from 'react';
import {ArrowDownToLine, ArrowUpRight, ChevronLeft, ChevronRight} from 'lucide-react';
import review from '../research/swift-observation-v17.json';
import {assetUrl} from './assetUrl';
import AssetDownload from './AssetDownload';
import {cachedResource} from './cachedResource';
import {bands, countColors, fieldMap, halfHourWindows, mapSize, readSwiftObservation} from './swiftObservation';
import type {SwiftObservation} from './swiftObservation';

const localFile = (name: string) => assetUrl('/data/swift-grb050315/' + name);
const observation = cachedResource(async () => {
  const response = await fetch(localFile('observation.json'));
  if (!response.ok) throw new Error('观测数据暂时不可用');
  return readSwiftObservation(await response.json());
});
const fmt = (n: number, digits = 2) => n.toLocaleString('zh-CN', {maximumFractionDigits: digits});

function Source({item}: {item: {title: string; url: string}}) {
  return <a href={item.url} target="_blank" rel="noreferrer">{item.title}<ArrowUpRight size={13} aria-hidden="true"/></a>;
}

function CurveView({data}: {data: SwiftObservation}) {
  const [selected, setSelected] = useState(0), [corrected, setCorrected] = useState(true);
  const graphic = useRef<SVGSVGElement>(null), [width, setWidth] = useState(540);
  useEffect(() => {
    const el = graphic.current;
    if (!el) return;
    const resize = new ResizeObserver(() => { if (el.clientWidth) setWidth(el.clientWidth); });
    resize.observe(el);
    return () => resize.disconnect();
  }, []);
  const rows = data.curve, row = rows[selected];
  const ordinate = corrected ? 8 : 6, error = corrected ? 9 : 7;
  // Both products cover this strictly positive domain, including errors and bin widths.
  const x = (t: number) => 39 + Math.log10(t / 65) / Math.log10(68000 / 65) * (width - 55);
  const y = (v: number) => 168 - Math.log10(v / 0.04) / Math.log10(200 / 0.04) * 154;
  const values = [
    ['源区原计数率', 'RATERAW', fmt(row[4], 3)],
    ['折算到源区的背景', 'RATEBKG', fmt(row[5], 4)],
    ['扣除背景后', 'RATENET', fmt(row[6], 3) + ' ± ' + fmt(row[7], 3)],
    ['仪器修正后', 'RATECOR', fmt(row[8], 3) + ' ± ' + fmt(row[9], 3)],
  ];
  return <div className="swift-view">
    <div className="swift-plot-head"><div><h3>0.3–10 keV 源区光变曲线</h3><span>105 个时间箱 · 计数/秒</span></div>
      <div className="swift-toggle" role="group" aria-label="绘制的计数率">
        <button aria-pressed={!corrected} onClick={() => setCorrected(false)}>扣背景</button>
        <button aria-pressed={corrected} onClick={() => setCorrected(true)}>仪器修正</button>
      </div>
    </div>
    <figure className="swift-curve">
      <svg ref={graphic} viewBox={`0 0 ${width} 202`} role="img" aria-label={`随触发后时间变化的${corrected ? '修正' : '净'}计数率。两轴对数刻度，105 行可通过下方行号逐一读取。`}
        onClick={e => {
          const rect = e.currentTarget.getBoundingClientRect(), px = (e.clientX - rect.left) * width / rect.width;
          const py = (e.clientY - rect.top) * 202 / rect.height;
          const nearest = rows.reduce((best, item, i) => {
            const d = Math.hypot(x(item[0]) - px, y(item[ordinate]) - py);
            return d < best.distance ? {row: i, distance: d} : best;
          }, {row: 0, distance: Infinity});
          setSelected(nearest.row);
        }}>
        {[0.1, 1, 10, 100].map(t => <g key={t}><path d={`M39 ${y(t)}H${width-12}`} className="swift-grid"/><text x={32} y={y(t)+4} textAnchor="end">{t}</text></g>)}
        {[100, 1000, 10000, 50000].map(t => <g key={t}><path d={`M${x(t)} 12V170`} className="swift-grid"/><text x={x(t)} y={191} textAnchor="middle">{fmt(t)}</text></g>)}
        {rows.map((r, i) => <g key={i} className={selected === i ? 'swift-point selected' : 'swift-point'}>
          <path d={`M${x(r[0]-r[1])} ${y(r[ordinate])}H${x(r[0]+r[1])}M${x(r[0])} ${y(r[ordinate]-r[error])}V${y(r[ordinate]+r[error])}`}/>
          <circle cx={x(r[0])} cy={y(r[ordinate])} r={selected === i ? 4.2 : 2.2}/>
        </g>)}
      </svg>
      <figcaption>触发后时间（秒）。横线标出时间箱跨度，竖线取自对应误差列。两轴均为对数刻度。</figcaption>
    </figure>
    <div className="swift-row-picker"><label htmlFor="swift-rate-row">RATEBIN 行号 <b>{selected+1} / {rows.length}</b></label><div>
      <button aria-label="上一条光变记录" disabled={selected === 0} onClick={() => setSelected(selected-1)}><ChevronLeft size={16}/></button>
      <input id="swift-rate-row" type="range" min={1} max={rows.length} value={selected+1} onChange={e => setSelected(Number(e.target.value)-1)}/>
      <button aria-label="下一条光变记录" disabled={selected+1 === rows.length} onClick={() => setSelected(selected+1)}><ChevronRight size={16}/></button>
    </div></div>
    <div className="swift-presets" role="group" aria-label="读取有代表性的时间箱">{[[0, '最初亮段'], [15, '首段末箱'], [104, '末次分箱']].map(([i,label]) =>
      <button key={i} onClick={() => setSelected(Number(i))} aria-pressed={selected === i}>{label}</button>)}</div>
    <section className="swift-bin-reading" aria-live="polite" aria-atomic="true">
      <header><strong>触发后 {fmt(row[0])} 秒</strong><span>箱宽 {fmt(row[2])} s · 有效曝光占 {fmt(row[3]*100)}%</span></header>
      <dl>{values.map(([name, field, val]) => <div key={field}><dt>{name}<small>{field}</small></dt><dd>{val}</dd></div>)}</dl>
    </section>
    <p className="swift-explain">首箱原计数率扣除背景后为 29.694 计数/秒，仪器修正后为 147.201 计数/秒。两列描述同一时刻。修正会考虑收集区域漏掉的点扩散光和曝光等因素。到第 16 箱，修正后的计数率降至 0.360 计数/秒。</p>
    <p className="swift-explain">末箱跨度约 64 分钟，实际有曝光的时间约 {fmt(rows.at(-1)![2]*rows.at(-1)![3],0)} 秒。分箱过程可以跨越观测空档。论文对早期快速衰减的分析使用了光子堆积修正和更多观测资料。</p>
    <div className="swift-links"><Source item={review.sources.pipeline}/><Source item={review.sources.paper}/></div>
  </div>;
}

function CoverageView({data}: {data: SwiftObservation}) {
  const [windowIndex, setWindowIndex] = useState(-1), [bandIndex, setBandIndex] = useState(0);
  const windows = useMemo(() => halfHourWindows(data), [data]);
  const h = data.eventHeader;
  const period = windows[windowIndex] || {start: h.TSTART, stop: h.TSTOP, ontime: h.ONTIME};
  const map = useMemo(() => fieldMap(data, period.start, period.stop, bands[bandIndex]), [data, period.start, period.stop, bandIndex]);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(mapSize, mapSize);
    map.cells.forEach((count, i) => {
      let step = countColors.length - 1;
      while (count < countColors[step][0]) step--;
      const [, r, g, b] = countColors[step];
      img.data.set([r, g, b, 255], i*4);
    });
    ctx.putImageData(img, 0, 0);
  }, [map]);
  const span = period.stop-period.start, rate = period.ontime > 0 ? fmt(map.count / period.ontime, 3) : '缺测';
  const label = (t: number) => fmt((t-h.TSTART)/3600);
  function downloadSelection() {
    const header = 'EVENTS_ROW,TIME_s,X_pixel,Y_pixel,PI_channel,GRADE';
    const lines = map.indices.map(i => [i+1,...data.events[i]].join(','));
    const url = URL.createObjectURL(new Blob([[header,...lines].join('\n')+'\n'], {type:'text/csv;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = `swift-00111063000-w4-${windowIndex < 0 ? 'all' : 'window'+(windowIndex+1)}-pi${bands[bandIndex].low}-${bands[bandIndex].high}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <div className="swift-view">
    <h3>观测期间，XRT 有多久在积累事件？</h3>
    <p className="swift-explain">w4 窗口的 PC 指向文件横跨 {fmt((h.TSTOP-h.TSTART)/3600)} 小时。514 段有效时间（GTI）合计 {fmt(h.ONTIME)} 秒，乘上头字段 DEADC 后，净曝光为 {fmt(h.EXPOSURE/3600)} 小时。第一段结束至下一段之间隔了 {fmt((data.gti[1][0]-data.gti[0][1])/60)} 分钟。</p>
    <div className="swift-coverage-chart" role="img" aria-label="从事件文件起点起按半小时分箱，各柱高度为 GTI 覆盖比例。第二箱为空。">
      {windows.map((w,i) => <span key={i} style={{flexGrow: w.stop-w.start}} className={i === windowIndex ? 'selected' : ''}><i style={{height: (100*w.ontime/(w.stop-w.start))+'%'}}/></span>)}
    </div>
    <div className="swift-band-axis"><span>0 小时</span><span>每柱为本时段 GTI 占比</span><span>{label(h.TSTOP)} 小时</span></div>
    <div className="swift-filter"><label>事件文件时段<select value={windowIndex} onChange={e => setWindowIndex(Number(e.target.value))}>
      <option value={-1}>完整记录</option>{windows.map((w,i) => <option key={i} value={i}>{label(w.start)}–{label(w.stop)} 小时</option>)}</select></label>
      <label>能量通道<select value={bandIndex} onChange={e => setBandIndex(Number(e.target.value))}>{bands.map((b,i) => <option key={i} value={i}>{b.label}</option>)}</select></label>
    </div>
    <div className="swift-field-grid">
      <figure className="swift-map"><div><canvas width={mapSize} height={mapSize} ref={canvas} role="img" aria-label={`天空计数图，${map.plotted} 条有坐标的事件，X 向右、Y 向上，覆盖 1 至 1000 像素。`}/>
        {period.ontime > 0 && <i aria-hidden="true" className="swift-target" style={{left:((data.sourceSky[0]-.5)/10)+'%',bottom:((data.sourceSky[1]-.5)/10)+'%'}}/>}
        {period.ontime === 0 && <strong>此段无有效曝光</strong>}</div>
        <figcaption>圆圈标记 NASA 公布的暴源位置。天空 X、Y 各 1–1000 像素，Y 向上。每格合并 8 × 8 像素。</figcaption>
        <div aria-label="每格事件计数的色标" className="swift-map-scale">{countColors.map(([threshold,r,g,b], i) => <span key={threshold}><i style={{background: `rgb(${r},${g},${b})`}}/>{['0','1','2–3','4–7','8–15','16+'][i]}</span>)}</div>
      </figure>
      <div className="swift-map-reading" aria-live="polite" aria-atomic="true"><h4>{windowIndex < 0 ? '完整视场' : label(period.start)+'–'+label(period.stop)+' 小时'}</h4>
        <dl><div><dt>事件记录</dt><dd>{fmt(map.count,0)} 条</dd></div><div><dt>可绘入天图</dt><dd>{fmt(map.plotted,0)} 条</dd></div>
          <div><dt>GTI 时长</dt><dd>{fmt(period.ontime)} s</dd></div><div><dt>占时段跨度</dt><dd>{fmt(100*period.ontime/span)}%</dd></div>
          <div><dt>每 GTI 秒的事件数</dt><dd>{rate}</dd></div></dl>
      </div>
    </div>
    <p className="swift-explain">首半小时留下 2,201 条事件，GTI 合计 694.52 秒。接下来的半小时没有有效曝光。全文件有 3 条记录缺失天空坐标，保留在事件总数中。图的固定色标表示全视场计数，包含周围天体和背景。圆圈中心由观测产品的天球投影换算，落在 X = {fmt(data.sourceSky[0],1)}、Y = {fmt(data.sourceSky[1],1)}。</p>
    <details className="swift-event-table"><summary>读取所选事件的原始行号和字段</summary>
      {map.count > 0 ? <><p>表中显示前 {Math.min(map.count,4)} 行。TIME 为任务秒，PI 为脉冲不变能道，GRADE 表示 CCD 上的电荷分布形状。同一读出帧里的事件可以具有相同的 TIME。</p>
        <div><table><caption>EVENTS 选取记录</caption><thead><tr>{['原行','TIME (s)','X','Y','PI','GRADE'].map(k=><th key={k} scope="col">{k}</th>)}</tr></thead>
          <tbody>{map.indices.slice(0,4).map(i=><tr key={i}><th scope="row">{i+1}</th>{data.events[i].map((v,j)=><td key={j}>{j===0 ? v.toFixed(6) : v}</td>)}</tr>)}</tbody></table></div>
        <button onClick={downloadSelection}><ArrowDownToLine size={14}/>下载所选 {fmt(map.count,0)} 行 CSV</button></>
        : <p>此时段与通道选择没有事件记录。</p>}
    </details>
    <div className="swift-links"><AssetDownload href={localFile('sky-counts.png')} name="swift-grb050315-w4-sky-counts.png"><ArrowDownToLine size={14}/>完整天图 PNG</AssetDownload><Source item={review.sources.selection}/><Source item={review.sources.instrument}/></div>
  </div>;
}

export default function SwiftObservationStudy() {
  const [data, setData] = useState(observation.peek), [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0), [view, setView] = useState<'curve'|'coverage'>('curve');
  useEffect(() => {
    let mounted = true;
    observation.load().then(result => { if (mounted) { setData(result); setFailed(false); } })
      .catch(() => { if (mounted) setFailed(true); });
    return () => { mounted = false; };
  }, [retry]);
  return <section className="swift-observation">
    <header className="swift-study-intro"><span>SWIFT / XRT · 2005.03.15–16</span><h2>GRB 050315 的 X 射线余辉</h2>
      <p>Swift 的 BAT 触发后，XRT 用光子计数模式记录了余辉。这里可以读取同一观测的两份 FITS。一份列出整个视场里的事件，另一份给出暴源的亮度随时间如何变化。</p><small>ObsID {review.observationId} · 归档处理版本 3.16.06</small></header>
    <div className="swift-view-switch" role="group" aria-label="Swift 观测产品">
      <button aria-pressed={view === 'curve'} onClick={() => setView('curve')}>源区光变曲线</button>
      <button aria-pressed={view === 'coverage'} onClick={() => setView('coverage')}>事件天图与曝光</button>
    </div>
    {data ? <><div hidden={view !== 'curve'}><CurveView data={data}/></div><div hidden={view !== 'coverage'}><CoverageView data={data}/></div></>
      : <div className="swift-load" role="status">{failed ? <>观测表未能加载。<button onClick={() => {setFailed(false); setRetry(n => n+1);}}>重新载入</button></> : '正在读取归档观测数据…'}</div>}
    <div className="swift-downloads">
      <AssetDownload href={localFile('ratebin.csv')} name="swift-00111063000-ratebin.csv"><ArrowDownToLine size={15}/>105 行光变记录 CSV</AssetDownload>
      <details><summary>FITS 原件、表头和复核方法</summary>
        <div className="swift-file-records">{review.files.map(f => <article key={f.name}><h4>{f.label}</h4><code>{f.name}</code><p>{f.hdus.join(' / ')}</p>
          <div className="swift-links"><AssetDownload href={localFile(f.name)}><ArrowDownToLine size={14}/>本站原件 · {fmt(f.compressedBytes/1024,1)} KiB</AssetDownload><Source item={{title: 'HEASARC 原址', url: review.archive+f.path}}/></div>
          <dl><dt>gzip SHA-256</dt><dd>{f.sha256}</dd><dt>解压 FITS SHA-256</dt><dd>{f.fitsSha256}</dd></dl></article>)}</div>
        <p className="swift-explain">事件 TIME 以任务秒计，TIMEZERO 为 0。曲线表的 TIME 已减去触发时刻 132613181.952 秒。比较两份文件的时刻时，要为曲线 TIME 加回这个零点。事件文件首个有效段距触发约 83.55 秒。两表采用 TT 时标。</p>
        <p className="swift-explain">曲线 FRACEXP 的 TUNIT4 标为 s，同一 FITS 的字段注释将其定义为曝光比例。本页按字段注释显示百分数。105 行 RATEBIN 中每行都有有限的计数率误差，图中数值均取自这张归档表。</p>
        <p className="swift-explain">将两份 .gz 和脚本放在同一目录，安装 Astropy 后执行以下命令，可核验文件哈希及各表校验和，并重新导出绘图数据和光变曲线 CSV。</p>
        <pre>python swift_xrt_reference.py . --export result</pre>
        <div className="swift-links"><AssetDownload href={assetUrl('/repro/swift_xrt_reference.py')}><ArrowDownToLine size={14}/>复核脚本</AssetDownload><Source item={review.sources.grb}/><Source item={review.sources.cloud}/></div>
        <p className="swift-credit">{review.credit} 本站于 {review.reviewedOn} 核验原件。<a href={review.sources.policy.url} target="_blank" rel="noreferrer">数据使用说明 ↗</a></p>
      </details>
    </div>
  </section>;
}
