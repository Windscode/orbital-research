import { canUseNavigationKey } from '../navigationKeys'
import { useMemo, useRef, useLayoutEffect, type KeyboardEvent, type PointerEvent } from 'react'
import { ChevronLeft, ChevronRight, ChevronUp, ChevronDown } from 'lucide-react'
import { type Radar, start, stop, stepNs } from './archive'
import { type View, clamp } from './view'
import { type Stack, findTrace, palette, sampleAt, depthAt } from './signal'

export type Controls = { p: Radar; v: View; change: (q: Partial<View>) => void }
export type Experiment = Controls & { wave: Stack }
export const label = {
  code: '代码拐点',
  paper: '论文拐点',
  full: '不过滤',
  diff: '代码 − 论文',
} as const
export const sign = (x: number, d = 2) => x.toFixed(d).replace(/^-/, '−')
export const plus = (x: number, d = 2) => (x > 0 ? '+' : '') + sign(x, d)
const rows = stop - start

function draw(canvas: HTMLCanvasElement, p: Radar, colors: Float64Array) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const w = canvas.width
  const image = ctx.createImageData(w, rows)
  const out = image.data
  // The 88 (or 74) actual traces are much fewer than the raster columns.
  // Compute each display color only once, irrespective of the screen width.
  const pixels = new Uint8ClampedArray(3 * colors.length)
  const positive = [135, 226, 232],
    negative = [250, 166, 105],
    dark = [7, 24, 36]
  const lightStripe = [86, 100, 111],
    shade = [38, 55, 65]
  colors.forEach((value, j) => {
    const u = Math.abs(value) ** 0.82
    const high = value > 0 ? positive : negative
    for (let i = 0; i < 3; i++) pixels[j * 3 + i] = dark[i] + (high[i] - dark[i]) * u
  })
  for (let x = 0; x < w; x++) {
    const k = findTrace(p, (x + 0.5) / w, true)
    for (let y = 0; y < rows; y++) {
      const index = 4 * (y * w + x)
      if (k < 0) out.set((x + y) % 11 < 4 ? lightStripe : shade, index)
      else {
        const j = 3 * (k * rows + y)
        out[index] = pixels[j]
        out[index + 1] = pixels[j + 1]
        out[index + 2] = pixels[j + 2]
      }
      out[index + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
}

function Trail({ p, v }: { p: Radar; v: View }) {
  const records = p.line.records,
    x = records.map((r) => r.xyz[0]),
    y = records.map((r) => r.xyz[1])
  const minX = Math.min(...x),
    maxX = Math.max(...x),
    minY = Math.min(...y),
    maxY = Math.max(...y)
  const f = Math.min(128 / (maxX - minX), 58 / (maxY - minY))
  const xp = (i: number) => 76 + (x[i] - (minX + maxX) / 2) * f
  const yp = (i: number) => 37 - (y[i] - (minY + maxY) / 2) * f
  return (
    <svg
      className="rp-trajectory"
      viewBox="0 0 152 74"
      role="img"
      aria-label="站心 XY 等比例投影，描出所选道在测线中的位置"
    >
      <path
        d={records.map((_, i) => (i ? 'L' : 'M') + xp(i) + ' ' + yp(i)).join(' ')}
        fill="none"
        stroke="#617c80"
      />
      {records.map((r, i) => (
        <circle key={r.record} cx={xp(i)} cy={yp(i)} r={i === 0 ? 3 : 1.1} fill="#236568" />
      ))}
      <circle
        cx={xp(v.index)}
        cy={yp(v.index)}
        r="5"
        fill="#bd522a"
        stroke="#f8f7f2"
        strokeWidth="1.7"
      />
    </svg>
  )
}

export function Radargram({ p, v, wave, change }: Experiment) {
  const raster = useRef<HTMLCanvasElement>(null)
  const row = p.line.records[v.index]
  const values = wave[v.band]
  const { signed } = useMemo(() => palette(wave, v.band, v.fixed), [wave, v.band, v.fixed])
  const y = (v.sample - start + 0.5) / rows,
    x = row.distance / p.range
  const marker = sampleAt(signed, v.index, v.sample)
  const profile = useMemo(
    () =>
      Array.from(
        { length: rows },
        (_, j) =>
          (j ? 'L' : 'M') + (50 + 49 * signed[v.index * rows + j]).toFixed(2) + ' ' + (j + 0.5),
      ).join(' '),
    [signed, v.index],
  )
  useLayoutEffect(() => {
    if (raster.current) draw(raster.current, p, signed)
  }, [p, signed])
  const { t, depth } = depthAt(v.sample, v.epsilon, v.delay)
  const m = sampleAt(values, v.index, v.sample) * 1e6
  const readout =
    '原记录 ' +
    row.record +
    '，沿程 ' +
    row.distance.toFixed(3) +
    ' 米，走时 ' +
    t.toFixed(1) +
    ' 纳秒，归一幅值 ' +
    sign(m) +
    ' 乘十的负六次方'
  function choose(e: PointerEvent<HTMLCanvasElement>) {
    const b = e.currentTarget.getBoundingClientRect()
    const frac = (e.clientX - b.x) / b.width
    const sample = clamp(
      Math.floor(((e.clientY - b.y) * rows) / b.height) + start,
      start,
      stop - 1,
    )
    const index = findTrace(p, frac)
    if (index !== v.index || sample !== v.sample) change({ index, sample })
  }
  function move(dx: number, dy: number) {
    change({
      index: clamp(v.index + dx, 0, p.n - 1),
      sample: clamp(v.sample + dy, start, stop - 1),
    })
  }
  function keys(e: KeyboardEvent) {
    if (!canUseNavigationKey(e)) return
    const n = e.shiftKey ? 10 : 1
    if (e.key === 'ArrowLeft') move(-n, 0)
    else if (e.key === 'ArrowRight') move(n, 0)
    else if (e.key === 'ArrowDown') move(0, n)
    else if (e.key === 'ArrowUp') move(0, -n)
    else return
    e.preventDefault()
  }
  return (
    <>
      <div className="rp-tools">
        <div className="rp-band" role="group" aria-label="滤波方案">
          {(['paper', 'code', 'diff', 'full'] as const).map((b) => (
            <button key={b} onClick={() => change({ band: b })} aria-pressed={v.band === b}>
              {label[b]}
            </button>
          ))}
        </div>
        <div className="rp-band" role="group" aria-label="显示增益">
          <button aria-pressed={!v.fixed} onClick={() => change({ fixed: false })}>
            逐时均衡
          </button>
          <button aria-pressed={v.fixed} onClick={() => change({ fixed: true })}>
            固定增益
          </button>
        </div>
      </div>
      <figure className="rp-scope">
        <div className="rp-stage">
          <div className="rp-radar-tag">
            走时
            <br />
            ns
          </div>
          <div className="rp-scale">
            {[0, 0.25, 0.5, 0.75, 1].map((f) => (
              <span key={f} style={{ left: f * 100 + '%' }}>
                {(p.range * f).toFixed(f === 0 ? 0 : 1)}
                {f === 1 ? ' m' : ''}
              </span>
            ))}
          </div>
          <div className="rp-scan-name">单道</div>
          <div className="rp-time">
            {[0, 200, 400, 600, 800, 1000, 1200].map((t) => (
              <span key={t} style={{ top: t / 12 + '%' }}>
                {sign(t - v.delay * stepNs, v.delay % 2 === 0 ? 0 : 1)}
              </span>
            ))}
          </div>
          <div className="rp-display">
            <canvas
              ref={raster}
              width="1200"
              height={rows}
              role="img"
              tabIndex={0}
              aria-label={'低频回波剖面。' + readout + '。左右键换道，上下键改采样。'}
              onKeyDown={keys}
              onPointerDown={(e) => {
                if (e.button === 0) {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  choose(e)
                }
              }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) choose(e)
              }}
            ></canvas>
            <div aria-hidden="true" className="rp-grid" />
            <span className="rp-bar" style={{ top: y * 100 + '%' }} />
            <span className="rp-cursor" style={{ left: x * 100 + '%' }} />
            <b className="rp-bull" style={{ top: y * 100 + '%', left: x * 100 + '%' }} />
          </div>
          <div className="rp-line">
            <svg
              viewBox={'0 0 100 ' + rows}
              preserveAspectRatio="none"
              aria-label={'单道有符号幅值。' + readout}
              role="img"
            >
              <path d={'M50 0V' + rows} stroke="#567077" strokeDasharray="1 2" />
              <path
                d={profile}
                vectorEffect="non-scaling-stroke"
                stroke="#a1e1e3"
                fill="none"
                strokeWidth="1.2"
              />
            </svg>
            <span className="rp-bar" style={{ top: y * 100 + '%' }} />
            <b
              className="rp-bull"
              style={{ top: y * 100 + '%', left: 50 + 49 * marker + '%' }}
            />
          </div>
        </div>
        <div className="rp-legend">
          <span>
            <i className="rp-chip rp-neg" /> 负
          </span>
          <i className="rp-ramp" />
          <span>
            正 <i className="rp-chip rp-pos" />
          </span>
          <span>斜纹处跳过自检</span>
        </div>
      </figure>
      <div className="rp-measure" aria-live="polite" aria-atomic="true">
        <div>
          <span>原记录 {row.record} · 沿程</span>
          <strong>
            {row.distance.toFixed(3)} <i>m</i>
          </strong>
        </div>
        <div>
          <span>双程走时</span>
          <strong>
            {sign(t, 1)} <i>ns</i>
          </strong>
        </div>
        <div>
          <span>{v.band === 'diff' ? '幅值差' : '归一幅值'}</span>
          <strong>
            {sign(m)} <i>×10⁻⁶</i>
          </strong>
        </div>
        <div>
          <span>等效深度</span>
          <strong>
            {depth !== null ? (
              <>
                {depth.toFixed(2)} <i>m</i>
              </>
            ) : (
              '时零前后'
            )}
          </strong>
        </div>
      </div>
      <div className="rp-steppers">
        <div>
          <div className="rp-kicker">
            <label htmlFor="rp-trace">
              有效道 {v.index + 1} / {p.n}
            </label>
            <span>原记录 {row.record}</span>
          </div>
          <div className="rp-range">
            <button aria-label="上一道" disabled={v.index === 0} onClick={() => move(-1, 0)}>
              <ChevronLeft />
            </button>
            <input
              type="range"
              id="rp-trace"
              min={1}
              max={p.n}
              value={v.index + 1}
              aria-valuetext={'第 ' + (v.index + 1) + ' 道，原记录 ' + row.record}
              onChange={(e) => change({ index: +e.target.value - 1 })}
            />
            <button
              aria-label="下一道"
              disabled={v.index === p.n - 1}
              onClick={() => move(1, 0)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
        <div>
          <div className="rp-kicker">
            <label htmlFor="rp-time">样点索引 {v.sample}</label>
            <span>间隔 2.5 ns</span>
          </div>
          <div className="rp-range">
            <button
              aria-label="提前一个样点"
              disabled={v.sample === start}
              onClick={() => move(0, -1)}
            >
              <ChevronUp />
            </button>
            <input
              type="range"
              id="rp-time"
              min={start}
              max={stop - 1}
              value={v.sample}
              aria-valuetext={sign(t, 1) + ' 纳秒'}
              onChange={(e) => change({ sample: +e.target.value })}
            />
            <button
              aria-label="推后一个样点"
              disabled={v.sample === stop - 1}
              onClick={() => move(0, 1)}
            >
              <ChevronDown />
            </button>
          </div>
        </div>
      </div>
      <p className="rp-caption">
        点选剖面，或用方向键逐道、逐点移动。横坐标按同一条记录的三维站心坐标累计。
        {v.fixed
          ? '全图共用一档增益，早期强波会掩盖后段。'
          : '每一行按邻近 11 个时样的均方根拉伸，深部噪声也会被放大。'}
        {v.band === 'diff' ? '差值另定色标。' : ''}上方幅值保留增益前的读数。
      </p>
      <div className="rp-trail">
        <Trail p={p} v={v} />
        <div>
          <span>站心 XY 平面 · 当前点</span>
          <b>
            (
            {row.xyz
              .slice(0, 2)
              .map((x) => sign(x, 3))
              .join(', ')}
            ) m
          </b>
        </div>
        <div>
          <span>采集时间 · UTC</span>
          <b>
            {row.utc.slice(0, 10)} {row.utc.slice(11, -1)}
          </b>
        </div>
        <div>
          <span>有效道间距</span>
          <b>
            {v.index
              ? (row.distance - p.line.records[v.index - 1].distance).toFixed(3) + ' m'
              : '测线起点'}
          </b>
        </div>
      </div>
    </>
  )
}
