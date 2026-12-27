import { useId, useLayoutEffect, useRef, useState } from 'react'
import {
  ellipse,
  arcMin,
  cos,
  sin,
  tan,
  atan,
  hypot,
  sqrt,
  type Sky,
} from './geometry'
import { offset, overlap, stops } from './optics'
import { type View, pct } from './view'

export const tones = { uniform: '#f6dba5', blue: '#90cef9', red: '#ff9468' }
export type Change = (delta: Partial<View>) => void
function useSize() {
  const stage = useRef<HTMLDivElement>(null)
  const [size, measure] = useState({ width: 600, height: 408 })
  useLayoutEffect(() => {
    const parent = stage.current!
    const set = () =>
      measure({
        width: parent.clientWidth || 600,
        height: parent.clientHeight || 408,
      })
    set()
    const ro = new ResizeObserver(set)
    ro.observe(parent)
    return () => ro.disconnect()
  }, [])
  return { stage, ...size }
}
export function SkyFigure({
  sky,
  v,
  change,
  fraction,
}: {
  sky: Sky
  v: View
  change: Change
  fraction: number
}) {
  const { stage, width: w, height: h } = useSize()
  const earth = ellipse(sky.f),
    close = v.zoom === 'sun',
    mask = v.mode === 'stop'
  const moonScale = Math.min(w - 36, h - 70)
  // Fit both bodies in overview and keep the solar disk fixed in the close-up.
  const ex = Math.max(earth.rx, earth.ry)
  const left = Math.min(-1, earth.x - ex),
    right = Math.max(1, earth.x + ex),
    top = Math.max(1, earth.y + ex),
    bottom = Math.min(-1, earth.y - ex)
  const size = close
    ? moonScale * 0.438
    : Math.min((w - 38) / (right - left), (h - 66) / (top - bottom))
  const x = w / 2 - (close ? 0 : ((right + left) * size) / 2),
    y = h / 2 + (close ? 0 : ((top + bottom) * size) / 2)
  const gx = x + earth.x * size,
    gy = y - earth.y * size,
    rx = size * earth.rx,
    ry = size * earth.ry
  const angle = (-earth.phi * 180) / Math.PI
  const transform = 'rotate(' + angle + ' ' + gx + ' ' + gy + ')'
  const id = useId().replaceAll(':', ''),
    url = (key: string) => 'url(#' + id + key + ')'
  const a = v.band === 'blue' ? 0.648 : v.band === 'red' ? 0.396 : 0
  const edge = tones[v.band],
    color = { blue: '#d6ecff', red: '#ffcb95', uniform: '#ffe1a9' }[v.band]
  const scale = close ? 10 : 30
  const axisX = x + (tan(v.x * arcMin) / sky.k) * size,
    axisY = y - (tan(v.y * arcMin) / sky.k) * size
  const offsetNorm = offset(v.x, v.y)
  const through = overlap(v.length * tan(offsetNorm))
  const inside = axisX > 10 && axisX < w - 10 && axisY > 28 && axisY < h - 25
  const title =
    sky.phase === 'umbra'
      ? '日面完全被挡住'
      : sky.phase === 'clear'
        ? '日面无遮挡'
        : '部分日面露出'
  const elevation = '太阳中心高度 ' + sky.sun.alt.toFixed(2) + '°'
  const maskTitle = '入口中心光线几何通光 ' + pct(through)
  const shape = { cx: gx, cy: gy, rx, ry, transform }
  // Brightness in this drawing is an illustrative display transform.
  // The numerical integration uses undistorted specific intensities.
  return (
    <div className="le-sky" ref={stage}>
      <svg
        viewBox={'0 0 ' + w + ' ' + h}
        width={w}
        height={h}
        role="img"
        aria-label={
          (v.mode === 'shutter' ? '曝光中点，' : '') +
          title +
          '，可见投影 ' +
          pct(fraction) +
          '。' +
          (v.station === 'lander' ? elevation : '从月心看') +
          '。' +
          (mask ? maskTitle : '')
        }
      >
        <defs>
          <radialGradient id={id + 'earth'} fx="42%" fy="18%">
            <stop offset="0" stopColor="#162434" />
            <stop offset=".92" stopColor="#050b15" />
            <stop offset="1" stopColor="#0a1421" />
          </radialGradient>
          <radialGradient id={id + 'disk'}>
            {Array.from({ length: 37 }, (_, i) => {
              const r = 1 - (1 - i / 36) ** 2
              const mu = sqrt(Math.max(0, (1 - r * r) / (1 + (sky.k * r) ** 2)))
              return (
                <stop
                  key={i}
                  offset={r}
                  stopColor={color}
                  stopOpacity={mu ** (a * 0.55)}
                />
              )
            })}
          </radialGradient>
          <pattern
            id={id + 'grid'}
            patternUnits="userSpaceOnUse"
            width="30"
            height="30"
            x={x}
            y={y}
          >
            <path
              d="M 0 6 V -6 M -6 0 H 6"
              fill="none"
              stroke="#9cbcd7"
              strokeWidth=".55"
              opacity=".21"
            />
          </pattern>
        </defs>
        <rect width={w} height={h} fill={url('grid')} />
        <circle cx={x} cy={y} r={size} fill={url('disk')} />
        <ellipse
          {...shape}
          fill={url('earth')}
          stroke="#51667b"
          strokeWidth="1.25"
        />
        <circle
          cx={x}
          cy={y}
          r={size}
          fill="none"
          stroke={edge}
          strokeOpacity=".85"
          strokeDasharray="3 4"
        />
        <path
          d={`M${x - 6},${y}h12 M${x},${y - 6}v12`}
          fill="none"
          stroke="#8daac3"
          strokeWidth=".9"
        />
        <g stroke="#91a9be" strokeWidth="1" fill="none">
          <path
            d={`M17 ${h - 20}v-5m0 2.5h${(tan(scale * arcMin) * size) / sky.k}m0 2.5v-5`}
          />
          <path d={`M${w - 21} ${h - 18}v-24m-4 5l4-5 4 5`} />
        </g>
        <text
          x={23 + (tan(scale * arcMin) * size) / sky.k}
          y={h - 18}
          fill="#c5d7e8"
        >
          {scale}′
        </text>
        <text x={w - 31} y={h - 19} textAnchor="end" fill="#c5d7e8">
          {v.station === 'lander' ? '天顶' : '站址径向'}
        </text>
        {mask && (
          <>
            {stops(v.length).map((r, i) => (
              <circle
                key={i}
                cx={axisX}
                cy={axisY}
                r={(tan(r) * size) / sky.k}
                fill="none"
                stroke={i ? '#e8936a' : '#56c8ab'}
                strokeWidth={1.35}
                strokeDasharray={i ? '5 4' : undefined}
              />
            ))}
            {inside && (
              <g fill="none" stroke="#319b82" strokeWidth="1.8">
                <path
                  d={`M${axisX - 13} ${axisY}h26 M${axisX} ${axisY - 13}v26`}
                />
                <circle cx={axisX} cy={axisY} r="7" />
              </g>
            )}
          </>
        )}
      </svg>
      <div className="le-sky-nav">
        <span>
          {mask
            ? inside
              ? '光轴 · 绿色十字'
              : '光轴在画外'
            : v.mode === 'shutter'
              ? '曝光中点'
              : '日地视线'}
        </span>
        <div role="group" aria-label="天区视野">
          {(['sun', 'pair'] as const).map((z) => (
            <button
              key={z}
              aria-pressed={v.zoom === z}
              onClick={() => change({ zoom: z })}
            >
              {z === 'sun' ? '日面' : '全景'}
            </button>
          ))}
        </div>
      </div>
      {sky.phase === 'umbra' && (
        <span className="le-eclipsed">
          {v.mode === 'shutter' ? '中点无直射光' : '直射光为零'}
        </span>
      )}
    </div>
  )
}
