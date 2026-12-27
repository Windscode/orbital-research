import './laser-ranging.css'
import {useEffect, useRef, useState} from 'react';
import {ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight} from 'lucide-react';
import {observations,folder} from './slrData';
import {archiveDate, clockTime, closestIndex, rangeKm, recordSource, rmsMm, stations} from './slrObservations';
import type {StationId} from './slrObservations';
import LaserRangeChart from './LaserRangeChart';
import {Calibration, LaserSources, PulseWindow, StationComparison, StationPositionCase} from './LaserRangeEvidence';

function selectionFromHash() {
  const params = new URLSearchParams(location.hash.split('?')[1]);
  const station = stations.find(s => s.id === params.get('station')) ?? stations[0];
  const n = params.get('point') ?? '';
  return {id: station.id, index: /^\d+$/.test(n) && Number(n) > 0 ? Number(n) - 1 : station.defaultPoint - 1};
}

export default function LaserRanging() {
  const [data, setData] = useState(observations.peek);
  const [error, setError] = useState(''), [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState(selectionFromHash);
  const bench = useRef<HTMLElement>(null);
  useEffect(() => {
    let alive = true;
    observations.load().then(result => {if (alive) setData(result);}).catch(e => {if (alive) setError(String(e));});
    return () => {alive = false;};
  },[attempt]);
  useEffect(() => {
    const sync = () => setSelected(selectionFromHash());
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  },[]);
  const station = stations.find(s => s.id === selected.id)!;
  function select(id: StationId, index: number, scroll = false) {
    setSelected({id, index});
    const query = new URLSearchParams({experiment: 'laser-ranging', station: id, point: String(index + 1)});
    history.replaceState(history.state, '', '#/lab?' + query);
    if (scroll) bench.current?.scrollIntoView({block:'start'});
  }
  if (error) return <div className="slr-state" role="alert"><p>观测档案载入失败。{error}</p><button onClick={() => {setError(''); setAttempt(n => n + 1);}}>重新载入</button></div>;
  if (!data) return <p className="slr-state" role="status">正在读取三座测站的 CRD 观测原件…</p>;
  const session = data.normal[station.id], points = session.points;
  const index = selected.index < points.length ? selected.index : station.defaultPoint - 1;
  const point = points[index], nearestMet = session.met[closestIndex(session.met, point.seconds)];
  const count = points.reduce((sum, p) => sum + p.returns, 0);
  const closest = points.reduce((min, p) => p.flightSeconds < min.flightSeconds ? p : min, points[0]);
  return <article className="slr-study">
    <header className="slr-intro">
      <figure><img src={folder + 'lageos-1.webp'} width="1000" height="756" alt="LAGEOS-1 金属球体的表面嵌满圆形角反射器"/>
        <figcaption><a href="https://www.nasa.gov/image-article/lageos-i-satellite-1976/" target="_blank" rel="noreferrer">LAGEOS-1 · NASA / MSFC <ArrowUpRight size={12}/></a></figcaption></figure>
      <div><small>测地卫星观测 · {archiveDate} UTC</small><h2>一颗测地卫星，<br/>三座激光测站</h2>
        <p>1976 年升空的 LAGEOS-1 至今仍把地面发来的激光反射回去。12 月 1 日，格林贝尔特记录到一次先靠近、再远离的过站。约四小时后，筑波和下里同时段看到了这颗卫星。</p>
        <p>档案里共有 22 个标准点（normal points，NP）。每个点都代表测站在一段时间窗内筛选、合并的多次回波；下里还公开了对应的每一发记录。</p></div>
    </header>
    <section className="slr-bench" ref={bench} aria-label="测站实测读数">
      <div className="slr-station-menu" role="group" aria-label="选择测站">{stations.map(s => <button key={s.id} aria-pressed={station.id === s.id} onClick={() => select(s.id,s.defaultPoint - 1)}><strong>{s.name}</strong><small>{s.english} · {s.pad}</small></button>)}</div>
      <div className="slr-bench-title"><div><small>{station.region} · {station.code} / {station.pad}</small><h3>{station.name}的这次过站</h3></div>
        <p>{clockTime(points[0].seconds)}–{clockTime(points.at(-1)!.seconds)} UTC<br/>{points.length} 个标准点 · {count.toLocaleString('zh-CN')} 次入选回波</p></div>
      <div className="slr-console">
        <LaserRangeChart points={points} selected={index} onSelect={i => select(station.id,i)}/>
        <aside className="slr-meter" aria-label="所选标准点读数">
          <div className="slr-steppers"><button aria-label="上一个标准点" disabled={index === 0} onClick={() => select(station.id,index - 1)}><ChevronLeft size={17}/></button>
            <label><span className="slr-sr-only">选择标准点</span><select value={index} onChange={e => select(station.id,Number(e.target.value))}>{points.map((p,i) => <option value={i} key={p.seconds}>标准点 {i+1} / {points.length}</option>)}</select></label>
            <button aria-label="下一个标准点" disabled={index === points.length - 1} onClick={() => select(station.id,index + 1)}><ChevronRight size={17}/></button></div>
          <dl aria-live="polite"><div><dt>地面发射 UTC</dt><dd>{clockTime(point.seconds,3)}</dd></div>
            <div><dt>光的往返时间</dt><dd>{(point.flightSeconds * 1000).toFixed(6)} <small>ms</small></dd></div>
            <div className="slr-range-value"><dt>测站到反射器的等效斜距</dt><dd>{rangeKm(point.flightSeconds).toLocaleString('en-US',{minimumFractionDigits:3,maximumFractionDigits:3})} <small>km</small></dd></div></dl>
        </aside>
      </div>
      <div className="slr-point-evidence">
        <div className="slr-raw"><small>CRD 11 · 标准点原件第 {point.lineNumber} 行</small><code>{point.raw.trimEnd()}</code></div>
        <dl className="slr-stats"><div><dt>标准点窗口</dt><dd>{point.windowSeconds} s</dd></div><div><dt>合并回波</dt><dd>{point.returns.toLocaleString('zh-CN')} 次</dd></div><div><dt>去趋势后 RMS</dt><dd>{point.rmsPs.toFixed(1)} ps</dd></div><div><dt>等效单程离散度</dt><dd>{rmsMm(point.rmsPs).toFixed(2)} mm</dd></div></dl>
      </div>
      <details className="slr-notes"><summary>读这条记录时，哪些数可以直接比较？</summary>
        <div className="slr-reading"><div><h4>斜距与高度</h4><p>历元事件字段为 2，时标指向地面发射；H4 的量距类型也是 2，光走了一个来回。把秒数乘以真空光速 299,792,458 m/s，再除以二，得到等效斜距。斜距还取决于测站位置与观测方向，不能直接当成卫星高度。</p></div>
          <div><h4>回波质量</h4><p>本站在这个窗口记录的返回率是 {point.returnPercent.toFixed(2)}%，整段去趋势后的 RMS 是 {session.passRmsPs.toFixed(1)} ps。窗内 RMS 表示入选回波围绕趋势的散布。要评估轨道误差，还需用独立星历建立残差并估计系统偏差。{station.id === 'simosato' ? '下里将返回率记为 0.0%，同一行仍给出了实际合并的回波数。' : ''}</p></div>
          <div><h4>仪器与天气</h4><p>{station.id === 'greenbelt' ? '此次由 MOBLAS-7 观测。' : ''}C1 给出的激光器主波长为 {session.primaryNm} nm，标称重复频率 {session.laserHz.toLocaleString('zh-CN')} Hz。进入大气的光束为 {session.wavelength} nm（C0）。接收端使用 {session.detector} 探测器和 {session.timer} 计时器。最近一条气象记录在 {clockTime(nearestMet.seconds,2)} UTC，气压 {nearestMet.hPa.toFixed(2)} hPa，气温 {nearestMet.kelvin.toFixed(2)} K，相对湿度 {nearestMet.humidity}%。</p></div>
          <div><h4>从反射面到质心</h4><p>H4 表明本站已扣除测站系统延迟，交付的距离仍包含大气传播影响，参考点也尚未移到卫星质心。比较精密轨道时，需要给光路建模，采用与反射器、测站探测系统匹配的质心改正。</p></div></div>
        <Calibration session={session}/>
        <div className="slr-raw"><small>本会话的 H4 字段</small><code>{session.header}</code></div>
        <a className="slr-text-link" href={recordSource(station)} target="_blank" rel="noreferrer">核对{station.name}的会话头与仪器配置 <ArrowUpRight size={14}/></a>
        <a className="slr-text-link" href={`https://ilrs.gsfc.nasa.gov/network/stations/active/${station.code}_station_info.html`} target="_blank" rel="noreferrer">ILRS 测站档案 <ArrowUpRight size={14}/></a>
      </details>
      <p className="slr-pass-note"><b>本次采样中的最短斜距</b> {rangeKm(closest.flightSeconds).toFixed(3)} km，出现在 {clockTime(closest.seconds,3)} UTC。{station.id === 'greenbelt' ? '其后还有三个点，距离逐步增加。最低样本只限定了记录中的最近值，两点之间的最近时刻还需另行估计。' : '本站最后一个标准点仍在靠近，档案止于此处，未记录到本次过站的距离转折。'}</p>
    </section>
    {station.id === 'simosato' ? <PulseWindow key={point.seconds} point={point} shots={data.full.shots}/> :
      <section className="slr-pulse-invite"><div><small>日本 · 下里测站</small><h3>从一个标准点追到单发回波</h3><p>下里的五个窗口分别收录 2、4、18、29 和 36 次回波。打开第三个窗口，可直接对照同一发射时刻的全速率记录和标准点。</p></div><button onClick={() => select('simosato',2,true)}>检查这 18 次回波 <ArrowDownRight size={16}/></button></section>}
    <aside className="lab-observation-note"><div><small>保留当前标准点　/　{station.name} · {index+1}</small><h2>换一份轨道预报，距离会差多少？</h2><p>以 {clockTime(point.seconds,3)} UTC 为发射时刻，沿两条传播路径分别解算往返光时，查对流层和反射器的改正量。</p></div><a href={'#/research?view=slr-forecast&station='+station.id+'&point='+(index+1)}>核对预报 <ArrowUpRight size={15}/></a></aside>
    <StationComparison data={data} open={(id,i) => select(id,i,true)}/>
    <aside className="lab-observation-note"><div><small>LAGEOS-1 · 光学结构</small><h2>一束光如何返回测站？</h2><p>取球面上一枚 38.1 mm 的棱镜，改变光源方位，沿三个背面跟踪同一束光。</p></div><a href="#/lab?experiment=corner-cube">跟踪光路 <ArrowUpRight size={15}/></a></aside>
    <StationPositionCase/>
    <LaserSources/>
  </article>;
}
