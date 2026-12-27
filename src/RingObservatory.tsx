import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { ArrowDownToLine, ArrowUpRight, ChevronDown, Orbit, Radio, ScanLine } from 'lucide-react'
import metadata from '../research/saturn-rings-v25.json'
import photographs from '../research/media-saturn-v25.json'
import { assetUrl } from './assetUrl'
import {
  trace,
  traceIndex,
  fmtKm,
  type RingRow,
  type Band,
  type RingTrace,
} from './ringSignals'
import { usePublicData } from './usePublicData'
import './ring-observatory.css'
import './cassini/disclosure.css'

const CassiniGeometry = lazy(() => import('./cassini/CassiniGeometry'))

const regions = [
  { id: 'wide', label: '整片主环', lo: 73700, hi: 144980 },
  { id: 'b', label: 'B 环中部', lo: 98000, hi: 116000 },
  { id: 'division', label: '卡西尼环缝', lo: 117000, hi: 123000 },
  { id: 'encke', label: '恩克缝两侧', lo: 132800, hi: 134400 },
] as const
type Quantity = 'power' | 'tau'
const views = photographs.filter(
  (p) => p.id.includes('sunlit') || p.id.includes('unlit'),
)
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v))
function locationState() {
  const p = new URLSearchParams(location.hash.split('?')[1])
  const region = regions.find((z) => z.id === p.get('zone')) || regions[0]
  const requested = Number(p.get('radius') || 120000)
  return {
    region,
    radius: clamp(
      Math.round((Number.isFinite(requested) ? requested : 120000) / 10) * 10,
      region.lo,
      region.hi,
    ),
    band: (p.get('band') === 'S' ? 'S' : 'X') as Band,
    geometry: p.get('geometry') === '1',
    quantity: (p.get('field') === 'tau' ? 'tau' : 'power') as Quantity,
  }
}
type Controls = ReturnType<typeof locationState>
function scopePaths(
  rows: RingRow[],
  column: number,
  lo: number,
  hi: number,
  yMax: number,
) {
  // Keep both extrema of each screen bin in acquisition order, including narrow gaps.
  const path: string[] = []
  for (let i = 0; i < rows.length; ) {
    const bin = Math.floor(((rows[i][0] - lo) / (hi - lo)) * 880)
    let j = i,
      low = i,
      high = i
    while (
      j < rows.length &&
      Math.floor(((rows[j][0] - lo) / (hi - lo)) * 880) === bin
    ) {
      if (rows[j][column] < rows[low][column]) low = j
      if (rows[j][column] > rows[high][column]) high = j
      j++
    }
    for (const n of [
      ...new Set([i, Math.min(low, high), Math.max(low, high), j - 1]),
    ]) {
      const r = rows[n],
        x = ((r[0] - lo) / (hi - lo)) * 880,
        y = 185 - (r[column] / yMax) * 175
      path.push((path.length ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2))
    }
    i = j
  }
  return path.join(' ')
}
function exportRows(rows: RingRow[]) {
  const blob = new Blob(
    [
      [
        'radius_km,tau_X,tau_S,power_X,power_S,threshold_X,threshold_S',
        ...rows.map((r) => r.join(',')),
      ].join('\r\n'),
    ],
    { type: 'text/csv;charset=utf-8' },
  )
  const url = URL.createObjectURL(blob),
    a = document.createElement('a')
  a.href = url
  a.download = 'cassini-rss-' + rows[0][0] + '-' + rows.at(-1)![0] + 'km.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function SignalReader({ data }: { data: RingTrace }) {
  const [state, setState] = useState(locationState),
    [image, setImage] = useState(0)
  const drag = useRef(false)
  const arrivedAtGeometry = useRef(state.geometry)
  const geometryBlock = useRef<HTMLElement>(null)
  useEffect(() => {
    if (arrivedAtGeometry.current) {
      arrivedAtGeometry.current = false
      geometryBlock.current?.scrollIntoView({ block: 'start' })
    }
  }, [])
  useEffect(() => {
    const sync = () => setState(locationState())
    addEventListener('hashchange', sync)
    addEventListener('popstate', sync)
    return () => {
      removeEventListener('hashchange', sync)
      removeEventListener('popstate', sync)
    }
  }, [])
  const { region, radius, band, quantity } = state,
    { lo, hi } = region
  const change = (patch: Partial<Controls>) => {
    const next = { ...state, ...patch }
    next.radius = clamp(
      Math.round(next.radius / 10) * 10,
      next.region.lo,
      next.region.hi,
    )
    setState(next)
    const p = new URLSearchParams({
      view: 'rings',
      radius: String(next.radius),
      band: next.band,
      field: next.quantity,
      zone: next.region.id,
    })
    if (next.geometry) p.set('geometry', '1')
    history.replaceState(history.state, '', '#/research?' + p)
  }
  const row = data.rows[traceIndex(radius, data)]
  const span = useMemo(
    () => data.rows.slice(traceIndex(lo, data), traceIndex(hi, data) + 1),
    [data, lo, hi],
  )
  const cols = quantity === 'power' ? [3, 4] : [1, 2]
  const yMax = quantity === 'power' ? 1.12 : 9
  const lines = useMemo(
    () =>
      [...(quantity === 'power' ? [3, 4] : [1, 2, 5, 6])].map((c) =>
        scopePaths(span, c, lo, hi, yMax),
      ),
    [span, lo, hi, quantity, yMax],
  )
  const marker = metadata.landmarks.find((m) => m.radiusKm === radius)
  const localRegions = metadata.regions.filter(
    (r) => r.minKm <= radius && r.maxKm >= radius,
  )
  const selectRadius = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    change({
      radius:
        lo + clamp((e.clientX - rect.left) / rect.width, 0, 1) * (hi - lo),
    })
  }
  const marks = quantity === 'power' ? [0, 0.5, 1] : [0, 2, 4, 6, 8]
  const photo = views[image]
  return (
    <>
      <section className="rss-console">
        <div className="rss-titlebar">
          <span>
            <Radio size={17} /> CANBERRA · DSS-43
          </span>
          <b>双频接收剖面</b>
          <small>REV 007　/　EGRESS</small>
        </div>
        <div className="rss-console-grid">
          <div className="rss-graph">
            <div className="rss-toolbar">
              <div className="rss-tabs">
                {(['power', 'tau'] as const).map((q) => (
                  <button
                    key={q}
                    aria-pressed={quantity === q}
                    onClick={() => change({ quantity: q })}
                  >
                    {q === 'power' ? '相对功率' : '正入射光学厚度'}
                  </button>
                ))}
              </div>
              <select
                aria-label="观测剖面放大范围"
                value={region.id}
                onChange={(e) => {
                  const next = regions.find((z) => z.id === e.target.value)!
                  change({
                    region: next,
                    radius:
                      radius >= next.lo && radius <= next.hi
                        ? radius
                        : (next.lo + next.hi) / 2,
                  })
                }}
              >
                {regions.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="rss-axis-title">
              {quantity === 'power'
                ? '接收功率 / 无遮挡基线 (%)'
                : '正入射光学厚度 τ'}
            </div>
            <div className="rss-plot-area">
              <div className="rss-yaxis">
                {marks.map((v) => (
                  <span
                    key={v}
                    style={{
                      top: ((185 - (v / yMax) * 175) / 197) * 100 + '%',
                    }}
                  >
                    {quantity === 'power' ? v * 100 : v}
                  </span>
                ))}
              </div>
              <svg
                aria-label="双频径向剖面，在图上点选半径，也可用下方滑杆精调"
                viewBox="0 0 880 197"
                preserveAspectRatio="none"
                role="img"
                onPointerDown={(e) => {
                  drag.current = true
                  e.currentTarget.setPointerCapture(e.pointerId)
                  selectRadius(e)
                }}
                onPointerMove={(e) => {
                  if (drag.current) selectRadius(e)
                }}
                onPointerUp={() => {
                  drag.current = false
                }}
                onPointerCancel={() => {
                  drag.current = false
                }}
              >
                {marks.map((v) => (
                  <path
                    key={v}
                    d={'M0 ' + (185 - (v / yMax) * 175) + 'H880'}
                    stroke="#47515b"
                    strokeWidth=".65"
                    strokeDasharray="3 7"
                  />
                ))}
                {lines.map((d, i) => (
                  <path
                    key={i}
                    d={d}
                    fill="none"
                    stroke={i % 2 ? '#73dcda' : '#ffad79'}
                    strokeWidth={i % 2 === (band === 'X' ? 0 : 1) ? 1.55 : 1.15}
                    opacity={
                      i >= 2 ? 0.58 : i === (band === 'X' ? 0 : 1) ? 1 : 0.74
                    }
                    strokeDasharray={i >= 2 ? '6 5' : undefined}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
                <path
                  d={'M' + ((radius - lo) / (hi - lo)) * 880 + ' 0V197'}
                  stroke="#fff5d8"
                  strokeWidth="1.4"
                />
                {cols.map((c, i) => (
                  <circle
                    key={c}
                    cx={((radius - lo) / (hi - lo)) * 880}
                    cy={185 - (row[c] / yMax) * 175}
                    r="3.5"
                    fill={i ? '#73dcda' : '#ffad79'}
                  />
                ))}
              </svg>
            </div>
            <div className="rss-xaxis">
              {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                <span key={t}>
                  {fmtKm(Math.round((lo + (hi - lo) * t) / 10) * 10)}
                </span>
              ))}
            </div>
            <label className="rss-cursor">
              <ScanLine size={16} />
              <span>读取半径</span>
              <input
                aria-label="环平面半径，单位千米"
                type="range"
                min={lo}
                max={hi}
                step="10"
                value={radius}
                onChange={(e) => change({ radius: Number(e.target.value) })}
              />
              <output>{fmtKm(radius)} km</output>
            </label>
            <small className="rss-chart-note">
              {quantity === 'power'
                ? '两条实线来自同一地面天线。透过窄缝时，归一化功率可略高于 100%。'
                : '两条虚线是相应波段在当地的热噪声门限。越过虚线的位置只能可靠辨认强衰减。'}
            </small>
          </div>
          <aside className="rss-readout">
            <small>环平面交点</small>
            <h2>
              {fmtKm(radius)} <em>km</em>
            </h2>
            <p>
              {localRegions.length
                ? localRegions.map((r) => r.title).join(' / ')
                : '主环外围'}
            </p>
            <div className="rss-readout-bands">
              {(['X', 'S'] as const).map((b, i) => (
                <button
                  key={b}
                  aria-pressed={band === b}
                  onClick={() => change({ band: b })}
                >
                  <span>
                    <i />
                    {b} 波段 · {i ? '13.04' : '3.56'} cm
                  </span>
                  <b>
                    {(row[3 + i] * 100).toFixed(row[3 + i] < 0.001 ? 5 : 2)}
                    <em>%</em>
                  </b>
                  <small>
                    τ {row[1 + i].toFixed(4)}　门限 {row[5 + i].toFixed(4)}
                  </small>
                  {row[1 + i] >= row[5 + i] && <strong>触及噪声门限</strong>}
                </button>
              ))}
            </div>
          </aside>
        </div>
        <div className="rss-strip">
          <span>全环索引 · X 波段</span>
          <div>
            <img
              src={assetUrl('/images/saturn-v25/rss-x-strip.webp')}
              alt="按无线电透射功率着色的全环带，暗处代表功率较低"
            />
            <i
              style={{
                left:
                  ((radius - data.minKm) / (data.maxKm - data.minKm)) * 100 +
                  '%',
              }}
            />
          </div>
        </div>
      </section>
      <section className="rss-explore">
        <div className="rss-marks">
          <h2>沿径向停靠</h2>
          <div>
            {metadata.landmarks.map((m) => (
              <button
                key={m.id}
                aria-pressed={m.radiusKm === radius}
                onClick={() =>
                  change({ radius: m.radiusKm, region: regions[0] })
                }
              >
                <strong>{m.area}</strong>
                <small>{fmtKm(m.radiusKm)} km</small>
              </button>
            ))}
          </div>
        </div>
        <div className="rss-comment">
          <small>{marker ? '该点观测记录' : '所选样本'}</small>
          <h3>{marker?.title || localRegions.at(-1)?.title || '环外参考区'}</h3>
          <p>
            {marker?.body ||
              '两路读数取自同一半径。可以切换光学厚度检查该位置是否触及探测门限，再放大邻近的环边。'}
          </p>
          {marker && (
            <dl>
              <div>
                <dt>穿过环面 UTC</dt>
                <dd>{marker.ringTimeUtc.slice(11, 23)}</dd>
              </div>
              <div>
                <dt>地球接收 UTC</dt>
                <dd>{marker.earthTimeUtc.slice(11, 23)}</dd>
              </div>
            </dl>
          )}
        </div>
      </section>
      <section className="cg-disclosure" ref={geometryBlock}>
        <h2>
          <button type="button" aria-expanded={state.geometry}
            onClick={() => change({ geometry: !state.geometry })}>
            <Orbit aria-hidden="true" size={23} />
            <span>追踪一束电波<small>从卡西尼号到堪培拉 · 重算穿环位置与天线指向</small></span>
            <em>{fmtKm(radius)} km</em>
            <ChevronDown size={21} aria-hidden="true"/>
          </button>
        </h2>
        {state.geometry && (
          <Suspense fallback={<p role="status">正在打开观测几何图…</p>}>
            <CassiniGeometry
              radius={radius} lo={lo} hi={hi} band={band} rows={data.rows}
              onRadius={(radius) => change({ radius })}
              onBand={(band) => change({ band })}
            />
          </Suspense>
        )}
      </section>
      <section className="rss-notebook">
        <div>
          <small>ISS / 观测几何</small>
          <h2>换到环的另一面</h2>
          <p>
            受光面靠反射显出环带，背阳面看到的是透射和散射的光。同一条 B
            环在两幅照片里呈现不同亮度。两幅照片的拍摄日期和角度均与这次无线电掩星不同。
          </p>
          <div className="rss-light-switch">
            {views.map((p, i) => (
              <button
                key={p.id}
                aria-pressed={i === image}
                onClick={() => setImage(i)}
              >
                {i ? '背阳面' : '受光面'}
              </button>
            ))}
          </div>
        </div>
        <figure>
          <img loading="lazy" src={assetUrl(photo.src)} alt={photo.alt} />
          <figcaption>
            <span>
              {photo.observationDate} · {photo.photojournalId}
            </span>
            <a href={photo.sourceUrl} target="_blank" rel="noreferrer">
              {photo.credit} <ArrowUpRight size={13} />
            </a>
          </figcaption>
        </figure>
      </section>
      <section className="rss-sources">
        <header>
          <small>RSS / 归档底本</small>
          <h2>把这段剖面带走</h2>
        </header>
        <div>
          <p>{metadata.geometry.radiusNote}</p>
          <p>
            原表每 2.5 km 列一行，有效径向分辨率约 10 km。网页按 10 km
            抽取两个波段重合的 {data.rows.length.toLocaleString('zh-CN')}{' '}
            个半径。图按像素保留局部极值，下载文件保留所选范围内的每个样点。
          </p>
          <button onClick={() => exportRows(span)}>
            <ArrowDownToLine size={16} /> 导出当前视野 ·{' '}
            {span.length.toLocaleString('zh-CN')} 行 CSV
          </button>
          <div className="rss-file-grid">
            {metadata.downloads.map((d) => (
              <a key={d.path} href={assetUrl(d.path)} download>
                {d.title}
                <small>{d.name}</small>
              </a>
            ))}
          </div>
          <div className="rss-source-links">
            {metadata.sources.map((s) => (
              <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
                {s.title}
                <ArrowUpRight size={12} />
              </a>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
export default function RingObservatory() {
  const { data, error, retry } = usePublicData(trace)
  return (
    <article className="rss-station">
      <header className="rss-page-head">
        <div>
          <small>CASSINI · RADIO SCIENCE SUBSYSTEM</small>
          <h1>穿过土星环的电波</h1>
        </div>
        <p>
          2005 年 5 月 3 日，堪培拉 70
          米天线接收卡西尼从土星环后发出的电波。沿着环半径移动读头，对照 X、S
          两个波段穿过同一条环带后的变化。
        </p>
      </header>
      {data ? (
        <SignalReader data={data} />
      ) : (
        <p role="status">
          {error ? (
            <button onClick={retry}>重新读取观测数据</button>
          ) : (
            '正在读取同半径对齐的无线电样本…'
          )}
        </p>
      )}
    </article>
  )
}
