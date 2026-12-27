import { canUseNavigationKey } from '../navigationKeys'
import { useEffect, useMemo, useRef, type CSSProperties } from 'react'
import { Download } from 'lucide-react'
import {
  disrBands,
  disrDirection,
  disrPixel,
  disrSaturation,
  type DisrBand,
  type DisrFrame,
} from './disr'
import {
  angleColumn,
  attitude,
  disrColor,
  disrNames,
  project,
  sameDirection,
  tone,
  type Attitude,
  type Stretch,
} from './disrProjection'
import {
  bounded,
  initialPixel,
  percent,
  type Bindings,
  type PixelPick,
} from './disrView'
import { saveCsv } from '../sharad/traceFormat'

const arrows: Record<string, [number, number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}
export const tint = (b: DisrBand) =>
  ({ '--detector': disrColor[b] }) as CSSProperties
export function Target({
  u,
  v,
  echo = false,
}: {
  u: number
  v: number
  echo?: boolean
}) {
  return (
    <span
      aria-hidden="true"
      className={'di-target' + (echo ? ' di-echo' : '')}
      style={{ left: percent(u), top: percent(v) }}
    />
  )
}
function horizon(f: DisrFrame, p: Attitude) {
  // The tangent row varies with horizontal position, roll and pitch.
  return Array.from({ length: 33 }, (_, i) => {
    let lo = 0,
      hi = 1
    for (let j = 0; j < 15; j++) {
      const m = (lo + hi) / 2
      if (project(p, disrDirection(f, i / 32, m).axis).point) hi = m
      else lo = m
    }
    return (i ? 'L' : 'M') + i * 4 + ' ' + (1 + (hi + lo) * 127).toFixed(3)
  }).join(' ')
}
function Raw({
  f,
  p,
  stretch,
  active,
  match,
  select,
}: {
  f: DisrFrame
  p: Attitude
  stretch: Stretch
  active: PixelPick | null
  match?: PixelPick
  select: (pixel: PixelPick) => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const im = ctx.createImageData(f.width, f.height)
    for (let i = 0; i < f.dn.length; i++) {
      const z = tone(f, f.dn[i], stretch)
      im.data.set([z, z, z, 255], i * 4)
    }
    ctx.putImageData(im, 0, 0)
  }, [f, stretch])
  const b = f.band
  const spot = active ?? match
  const choose = (x: number, y: number) =>
    select({ band: b, x: bounded(x, f.width), y: bounded(y, f.height) })
  const line = useMemo(() => (b === 'SLI' ? horizon(f, p) : ''), [f, b, p])
  return (
    <section className="di-raw" data-active={!!active} style={tint(b)}>
      <button
        className="di-frame-name"
        aria-pressed={!!active}
        onClick={() => select(spot ?? initialPixel[b])}
      >
        <b>{b}</b>
        <span>{disrNames[b]}</span>
        <small>#{f.number}</small>
      </button>
      <button
        className="di-photo"
        aria-label={
          b +
          ' ' +
          disrNames[b] +
          '照片，点击取样，方向键移动一格，Shift 加速，Home 回到中心'
        }
        onKeyDown={(e) => {
          if (!canUseNavigationKey(e)) return
          if (e.key === 'Home') {
            e.preventDefault()
            choose(f.width / 2 - 1, 127)
            return
          }
          const d = arrows[e.key]
          if (!d) return
          e.preventDefault()
          const { x, y } = spot ?? initialPixel[b],
            step = e.shiftKey ? 10 : 1
          choose(x + step * d[0], y + step * d[1])
        }}
        onClick={(e) => {
          if (!e.detail) {
            select(spot ?? initialPixel[b])
            return
          }
          const box = e.currentTarget.getBoundingClientRect()
          choose(
            ((e.clientX - box.left) * f.width) / box.width,
            ((e.clientY - box.top) * f.height) / box.height,
          )
        }}
      >
        <canvas ref={ref} width={f.width} height={f.height} />
        {line && (
          <svg
            viewBox="0 0 128 256"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d={line}
              stroke={disrColor.SLI}
              strokeDasharray="3 2"
              fill="none"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}
        {spot && (
          <Target
            u={(spot.x + 0.5) / f.width}
            v={(spot.y + 0.5) / f.height}
            echo={!active}
          />
        )}
      </button>
      <div className="di-raw-label">
        {spot ? (
          <button onClick={() => select(spot)}>
            <b>
              {!active ? '○ ' : ''}
              {spot.x}, {spot.y}
            </b>
            <span>{f.dn[spot.y * f.width + spot.x]} DN</span>
          </button>
        ) : (
          <span>{f.width} × 256</span>
        )}
      </div>
    </section>
  )
}
export function DisrPhotos({ t, v, change, p }: { p: Attitude } & Bindings) {
  const f = t.frames[v.band]
  const matches = sameDirection(t, f, v.x, v.y)
  return (
    <section className="di-photos">
      <header className="di-bar">
        <h2>同步曝光</h2>
        <nav aria-label="影像灰阶">
          <button
            aria-pressed={v.stretch === 'percentile'}
            onClick={() => change({ stretch: 'percentile' })}
          >
            逐幅拉伸
          </button>
          <button
            aria-pressed={v.stretch === 'shared'}
            onClick={() => change({ stretch: 'shared' })}
          >
            统一灰阶
          </button>
        </nav>
      </header>
      <div className="di-photo-set">
        {disrBands.map((b) => (
          <Raw
            key={b}
            p={p}
            f={t.frames[b]}
            stretch={v.stretch}
            active={b === v.band ? { x: v.x, y: v.y, band: b } : null}
            match={matches.find((s) => s.band === b)}
            select={({ band, x, y }) => change({ band, x, y })}
          />
        ))}
      </div>
      <p className="di-hint">
        点照片取样。
        <i /> 虚线标出球面地平线，<b>○</b> 标出另一镜头的同向像元。
      </p>
    </section>
  )
}
export function Column({ t, v, change }: Bindings) {
  const { x, y, band } = v,
    f = t.frames[band]
  const pixel = disrPixel(f, x, y)
  const p = attitude(t, v.pose)
  const plot = useMemo(() => {
    const points = Array.from({ length: 256 }, (_, i) => f.dn[i * f.width + x])
    const max = Math.max(...points),
      min = Math.min(...points)
    const pos = (i: number) =>
      53 - ((points[i] - min) / Math.max(1, max - min)) * 46
    const path = points
      .map((_, i) => (i ? 'L' : 'M') + i * 2 + ' ' + pos(i).toFixed(2))
      .join(' ')
    return { max, min, pos, path }
  }, [f, x])
  const lo = v.stretch === 'shared' ? 0 : f.p01,
    hi = v.stretch === 'shared' ? disrSaturation : f.p99
  return (
    <section className="di-profile">
      <header>
        <h3>
          {band} 第 {x} 列的读数
        </h3>
        <button
          onClick={() =>
            saveCsv(
              angleColumn(t, p, x, band),
              'DISR-' + f.number + '-' + v.pose + '-x' + x,
            )
          }
        >
          <Download />
          导出 256 行
        </button>
      </header>
      <button
        className="di-trace"
        aria-label="沿当前列选择行，横坐标从 0 到 255"
        onClick={(e) => {
          if (!e.detail) {
            change({ y: 127 })
            return
          }
          const rect = e.currentTarget.getBoundingClientRect()
          change({
            y: bounded(((e.clientX - rect.left) * 255) / rect.width + 0.5, 256),
          })
        }}
      >
        <svg viewBox="0 0 510 60" preserveAspectRatio="none" aria-hidden="true">
          {[7, 30, 53].map((py) => (
            <path
              key={py}
              d={'M0 ' + py + 'h510'}
              stroke="#364149"
              strokeDasharray="3 4"
            />
          ))}
          <path
            d={plot.path}
            fill="none"
            stroke={disrColor[band]}
            strokeWidth="1.4"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={'M' + 2 * y + ' 0v60'}
            stroke="white"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <i style={{ left: percent(y / 255), top: percent(plot.pos(y) / 60) }} />
      </button>
      <div className="di-trace-note">
        <span>行 0</span>
        <span>
          {plot.min} – {plot.max} DN
        </span>
        <span>行 255</span>
      </div>
      <div className="di-sliders">
        {(['x', 'y'] as const).map((k) => (
          <label key={k}>
            {k === 'x' ? '列 x' : '行 y'}
            <input
              type="range"
              min="0"
              max={k === 'x' ? f.width - 1 : 255}
              value={v[k]}
              aria-label={k === 'x' ? '场景列 x' : '场景行 y'}
              onChange={(e) => change({ [k]: Number(e.target.value) })}
            />
            <output>{v[k]}</output>
          </label>
        ))}
      </div>
      <div className="di-provenance">
        <p>
          归档表第 <b>{pixel.rawRow}</b> 行，像素列 <b>{pixel.rawColumn}</b>
          ，对应 DATA COLUMN {pixel.rawColumn - 1}。
        </p>
        <p>
          {v.stretch === 'shared' ? '统一量程' : '本帧 1% 至 99% 分位'} {lo} –{' '}
          {hi} DN。
          {pixel.dn < lo || pixel.dn > hi
            ? '所选点在显示范围外，读数仍保留。'
            : '灰阶调整只改变显示。'}
        </p>
      </div>
    </section>
  )
}
