import { useEffect, useMemo, useRef, useState } from 'react'
import { Expand } from 'lucide-react'
import {
  type Attitude,
  disrColor,
  solutionTitles,
  tiltMark,
} from './disrProjection'
import { type Bindings, km, percent } from './disrView'
import { Target } from './DisrPhoto'
import {
  aspect,
  fitLevel,
  mapLevels,
  paintFootprint,
  sampler,
  tile,
  within,
  type Magnification,
  type Tile,
} from './disrFootprint'

function SurveyGrid({ g }: { g: Tile }) {
  const unit = (g.scale / g.width) * 720
  const ox = (-g.x0 / g.width) * 720,
    oy = (-g.y0 / g.width) * 720
  const [nx, ny] = g.north
  return (
    <>
      <svg viewBox="0 0 720 400" className="di-grid" aria-hidden="true">
        <defs>
          <pattern
            id="disr-grid"
            x={ox % unit}
            y={oy % unit}
            width={unit}
            height={unit}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={'M0 ' + unit + 'V0H' + unit}
              fill="none"
              stroke="#2d3a42"
              strokeWidth="1.5"
            />
            <path d="M0 7V0H7" fill="none" stroke="#5e7378" strokeWidth="2" />
          </pattern>
        </defs>
        <rect width="720" height="400" fill="url(#disr-grid)" />
        {g.zoom !== 'sample' && (
          <g stroke="#99afb3" strokeWidth="1.1" fill="none">
            <path d={'M' + ox + ' 200h720'} strokeDasharray="3 5" />
            <circle cx={ox} cy={oy} r="7" />
            <path d={'M' + (ox - 12) + ' 200h24M' + ox + ' 188v24'} />
          </g>
        )}
      </svg>
      <span aria-hidden="true" className="di-north">
        <svg viewBox="0 0 42 42">
          <g
            transform={
              'rotate(' +
              (90 + (Math.atan2(ny, nx) * 180) / Math.PI) +
              ' 21 21)'
            }
          >
            <path fill="currentColor" d="M21 2L15 27L21 23Z" />
            <path fill="#8f9ea2" d="M21 2L27 27L21 23Z" />
            <path d="M21 25V37" stroke="currentColor" />
          </g>
        </svg>
        <b>N</b>
      </span>
      <span
        aria-hidden="true"
        className="di-km"
        style={{ width: percent(g.scale / g.width) }}
      >
        {g.scale >= 1 ? g.scale + ' km' : Math.round(g.scale * 1000) + ' m'}
      </span>
    </>
  )
}
export function DisrMap({
  t,
  v,
  change,
  p,
  hit,
}: { p: Attitude; hit: ReturnType<typeof tiltMark>['hit'] } & Bindings) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const point = hit?.point ?? null
  const center = v.zoom === 'sample' && point ? point : null
  const g = useMemo(
    () => tile(p, v.zoom, center),
    [p, v.zoom, center?.east, center?.north],
  )
  const sample = useMemo(() => sampler(t, g, v.band), [t, g, v.band])
  const [miss, setMiss] = useState(false)
  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const ctx = el.getContext('2d')
    if (!ctx) return
    const id = requestAnimationFrame(() => {
      const { rgba, w, h } = paintFootprint(t, g, v.band, v.stretch)
      ctx.putImageData(new ImageData(rgba, w, h), 0, 0)
    })
    return () => cancelAnimationFrame(id)
  }, [g, t, v.band, v.stretch])
  useEffect(() => {
    setMiss(false)
  }, [v, t])
  const pos = point && g.screen(point),
    outside = pos && !within(pos)
  const step = (zoom: Magnification) => change({ zoom })
  const choose = (u: number, v: number) => {
    const q = sample(u, v)
    if (q) change({ band: q.band, x: q.x, y: q.y })
    else setMiss(true)
  }
  return (
    <section className="di-map">
      <header className="di-bar">
        <h2>地面投影</h2>
        <nav aria-label="投影范围">
          {(Object.keys(mapLevels) as Magnification[]).map((z) => (
            <button
              key={z}
              aria-pressed={g.zoom === z}
              disabled={z === 'sample' && !point}
              onClick={() => step(z)}
            >
              {mapLevels[z]}
            </button>
          ))}
        </nav>
      </header>
      <div className="di-map-meta">
        <span>
          {solutionTitles[p.solution]} · {p.height.toFixed(3)} km
        </span>
        <span>向右 {p.az.toFixed(3)}°</span>
      </div>
      <button
        className="di-map-btn"
        aria-label="土卫六地面投影。点击影像反查原像元，回车定位当前点"
        onClick={(e) => {
          if (!e.detail) {
            if (point) step(outside ? fitLevel(p, point, g.zoom) : 'sample')
            return
          }
          const r = e.currentTarget.getBoundingClientRect()
          choose((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height)
        }}
      >
        <SurveyGrid g={g} />
        <canvas ref={canvas} width="720" height={Math.round(720 / aspect)} />
        {pos && !outside && <Target {...pos} />}
      </button>
      <div className="di-map-label" aria-live="polite">
        {miss ? (
          <span>这里没有影像覆盖。请在灰阶区域内取点。</span>
        ) : !hit ? (
          <span>首末行含坏像素，保留读数，暂停投影。</span>
        ) : !point ? (
          <span>视线越过地平线，不与球面相交。</span>
        ) : outside ? (
          <button onClick={() => step(fitLevel(p, point, g.zoom))}>
            <Expand />
            所选点在范围外，显示落点
          </button>
        ) : (
          <>
            <span>
              向{point.east < 0 ? '西' : '东'} {km(Math.abs(point.east))}
            </span>
            <span>
              向{point.north < 0 ? '南' : '北'} {km(Math.abs(point.north))}
            </span>
          </>
        )}
      </div>
      <p className="di-hint">
        {g.zoom === 'sample'
          ? '方格沿原像元边界，放大到当前落点。'
          : '左侧十字为星下点，点灰阶区域反查原图。'}
        重叠处优先 <b style={{ color: disrColor[v.band] }}>{v.band}</b>。
      </p>
    </section>
  )
}
