import { canUseNavigationKey } from '../navigationKeys'
import { useLayoutEffect, useMemo, useRef, type KeyboardEvent, type MouseEvent } from 'react'
import { size, type Archive, type Position } from './archive'
import { clamp, detector, linear, outline, pointing, project, rad } from './geometry'
import { type Fit } from './limb'
import type { Change, View } from './view'

export type Panel = { a: Archive; fit: Fit; v: View; change: Change }
export const fmt = (x: number, digits = 1) =>
  x.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
export const signed = (x: number, n = 1) =>
  Math.abs(x) < 0.5 / 10 ** n ? (0).toFixed(n) : (x < 0 ? '−' : '+') + Math.abs(x).toFixed(n)
const coordinate = (p: Position) => p.map((n) => n.toFixed(2)).join(',')

function raster(canvas: HTMLCanvasElement, a: Archive, stars: boolean) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const image = ctx.createImageData(size, size)
  const maximum = a.frame.max
  for (let i = 0; i < a.dn.length; i++) {
    const dn = a.dn[i]
    const s = Number.isFinite(dn) ? Math.max(0, dn) : 0
    const l = stars
      ? Math.min(1, Math.asinh(s / 5) / Math.asinh(160 / 5))
      : Math.min(1, s / maximum)
    // A monochrome representation of calibrated counts. No pixels are
    // interpolated or transformed in the source array used for measurements.
    const k = i * 4
    image.data[k] = 7 + (stars ? 243 : 242) * l
    image.data[k + 1] = 13 + 236 * l
    image.data[k + 2] = 21 + 228 * l
    image.data[k + 3] = 255
  }
  ctx.putImageData(image, 0, 0)
}
const marker = (p: Position, w: number, gap: number) => {
  const [x, y] = p
  return (
    'M' +
    (x - w) +
    ',' +
    y +
    'H' +
    (x - gap) +
    'M' +
    (x + w) +
    ',' +
    y +
    'H' +
    (x + gap) +
    'M' +
    x +
    ',' +
    (y - w) +
    'V' +
    (y - gap) +
    'M' +
    x +
    ',' +
    (y + w) +
    'V' +
    (y + gap)
  )
}

export function Frame({ a, fit, v, change }: Panel) {
  const ref = useRef<HTMLCanvasElement>(null)
  const sky = v.tool === 'stars',
    edge = v.tool === 'limb'
  useLayoutEffect(() => {
    if (ref.current) raster(ref.current, a, sky)
  }, [a, sky])
  const frame = a.frame,
    camera = a.camera
  const heading = useMemo(() => outline(a, v.sky), [a, v.sky])
  const near = v.frame === '75p'
  const crop = near ? { x: 31, y: 103, n: 816 } : { x: 225, y: 327, n: 252 }
  const outside =
    v.x < crop.x || v.x >= crop.x + crop.n || v.y < crop.y || v.y >= crop.y + crop.n
  const full = sky || v.full || (v.tool === 'pixel' && outside)
  const b = full ? { x: 0, y: 0, n: size } : crop
  const xy = (p: Position): Position => [
    ((p[0] + 0.5 - b.x) * 500) / b.n,
    ((p[1] + 0.5 - b.y) * 500) / b.n,
  ]
  const centre = xy(detector(camera, ...fit.centre))
  const predicted = xy(project(camera, pointing(frame, v.sky)))
  const line = fit.lines[v.angle + 80]
  const aim = xy(edge ? detector(camera, ...line.point) : [v.x, v.y])
  const bright = useMemo(
    () => fit.lines.map((l) => detector(camera, ...l.point)),
    [camera, fit],
  )
  const path = heading.map((p) => coordinate(xy(p))).join(' ')
  const guide = useMemo(
    () =>
      Array.from({ length: 196 }, (_, n) => {
        const t = (2 * Math.PI * n) / 196
        return detector(
          camera,
          fit.centre[0] + fit.radius * Math.cos(t),
          fit.centre[1] + fit.radius * Math.sin(t),
        )
      }),
    [camera, fit],
  )
  const px = (x: number) => clamp(Math.floor(x), 0, size - 1)
  const select = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = b.x + ((e.clientX - r.left) / r.width) * b.n - 0.5,
      y = b.y + ((e.clientY - r.top) / r.height) * b.n - 0.5
    if (sky) {
      const distances = frame.stars.map((s) => Math.hypot(x - s.observed[0], y - s.observed[1]))
      const hit =
        e.target instanceof Element
          ? e.target.closest('[data-pl-star]')?.getAttribute('data-pl-star')
          : null
      change({ star: hit == null ? distances.indexOf(Math.min(...distances)) : Number(hit) })
    } else if (edge) {
      const t = linear(camera, x, y)
      const bearing = Math.atan2(t[1] - fit.centre[1], t[0] - fit.centre[0]) - frame.solarAngle
      change({
        angle: clamp(
          Math.round(Math.atan2(Math.sin(bearing), Math.cos(bearing)) / rad),
          -80,
          80,
        ),
      })
    } else change({ x: px(x + 0.5), y: px(y + 0.5) })
  }
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!canUseNavigationKey(e)) return
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
    e.preventDefault()
    const step = (e.shiftKey ? 10 : 1) * (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1)
    if (sky) change({ star: clamp(v.star + Math.sign(step), 0, frame.stars.length - 1) })
    else if (edge) change({ angle: clamp(v.angle + step, -80, 80) })
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') change({ x: px(v.x + step) })
    else change({ y: px(v.y + step) })
  }
  const hint = sky ? '点选编号查看星位差' : edge ? '点选亮缘切换剖面' : '点选像元测量视距'
  const label = sky
    ? '星场 ' + (v.star + 1)
    : edge
      ? '亮缘剖面角 ' + v.angle + ' 度'
      : '选定像元 ' + v.x + '、' + v.y
  const span = full ? 200 : near ? 100 : 40
  return (
    <section className="pl-photo" aria-label="LORRI 数字影像">
      <header>
        <span>
          <b>{frame.frame === '72p' ? '72p  ⁄  01' : '75p'}</b>　LORRI · 1 × 1
        </span>
        {sky ? (
          <small>星场拉伸</small>
        ) : (
          <button
            onClick={() =>
              change({
                full: !full,
                ...(full && outside
                  ? { x: Math.round(fit.centre[0]), y: Math.round(fit.centre[1]) }
                  : {}),
              })
            }
          >
            {full ? '放大盘面' : '查看全幅'}
          </button>
        )}
      </header>
      <div
        className="pl-field"
        role="group"
        aria-label={label + '。' + hint + '，方向键微调。'}
        tabIndex={0}
        onClick={select}
        onKeyDown={key}
      >
        <canvas
          ref={ref}
          width={size}
          height={size}
          aria-hidden="true"
          style={{
            width: (size / b.n) * 100 + '%',
            height: (size / b.n) * 100 + '%',
            left: (-b.x / b.n) * 100 + '%',
            top: (-b.y / b.n) * 100 + '%',
            imageRendering: b.n < 500 ? 'pixelated' : 'auto',
          }}
        />
        <svg viewBox="0 0 500 500" aria-hidden="true">
          <defs>
            <pattern id="pl-perf" width="25" height="25" patternUnits="userSpaceOnUse">
              <path d="M.6 0V5M0 .6H5" stroke="#738591" strokeWidth="1" />
            </pattern>
          </defs>
          <path d="M0 0H500V5H5V500H0Z" fill="url(#pl-perf)" />
          {sky ? (
            <g>
              {frame.stars.map((s, i) => {
                const [x, y] = xy(s.observed),
                  [u, w] = xy(s.predicted[v.sky])
                const dy = y < 28 || i === 5 ? 26 : -17,
                  dx = x > 460 || i === 5 ? -20 : 18,
                  active = v.star === i
                return (
                  <g
                    key={s.id}
                    data-pl-star={i}
                    transform={'translate(' + x + ' ' + y + ')'}
                    opacity={active ? 1 : 0.78}
                  >
                    <circle
                      r={active ? 13 : 7}
                      stroke={active ? '#ffc579' : '#99c3df'}
                      strokeWidth={active ? 2 : 1}
                      fill="none"
                    />
                    <line
                      x1="0"
                      y1="0"
                      x2={u - x}
                      y2={w - y}
                      stroke="#ffab5d"
                      strokeWidth="1.35"
                    />
                    <path d={marker([u - x, w - y], 4, 1)} stroke="#60ded7" strokeWidth="1" />
                    <circle
                      cx={dx}
                      cy={dy}
                      r="11"
                      fill={active ? '#ffbd71' : '#193444'}
                      stroke="#b9c9d2"
                    />
                    <text
                      x={dx}
                      y={dy + 5}
                      textAnchor="middle"
                      fontFamily="var(--mono)"
                      fontSize="14"
                      fill={active ? '#272115' : 'white'}
                    >
                      {i + 1}
                    </text>
                  </g>
                )
              })}
            </g>
          ) : (
            <>
              <polygon points={path} className="pl-pred" />
              <path d={marker(predicted, 8, 2)} stroke="#61e4e3" strokeWidth="1.6" />
              {edge ? (
                <g>
                  <polygon
                    points={guide.map((p) => coordinate(xy(p))).join(' ')}
                    className="pl-measured"
                  />
                  {bright.map((q, i) => {
                    const p = xy(q)
                    return (
                      <circle
                        key={i}
                        cx={p[0]}
                        cy={p[1]}
                        r={fit.lines[i].used ? 1.36 : 1.85}
                        fill={fit.lines[i].used ? '#ffc379' : '#ef846e'}
                      />
                    )
                  })}
                  <line
                    x1={centre[0]}
                    y1={centre[1]}
                    x2={aim[0]}
                    y2={aim[1]}
                    stroke="#ffbe72"
                    strokeWidth="1.2"
                  />
                  <circle
                    cx={centre[0]}
                    cy={centre[1]}
                    r="3.1"
                    fill="#ffbe72"
                    stroke="#563826"
                  />
                  <circle
                    cx={aim[0]}
                    cy={aim[1]}
                    r="7.8"
                    stroke="#0b151d"
                    fill="none"
                    strokeWidth="3"
                  />
                  <circle
                    cx={aim[0]}
                    cy={aim[1]}
                    r="7.8"
                    stroke="white"
                    fill="none"
                    strokeWidth="1.4"
                  />
                </g>
              ) : (
                <g>
                  <path d={marker(aim, 22, 4)} stroke="#0a1117" strokeWidth="3.5" />
                  <path d={marker(aim, 22, 4)} stroke="#ffbc73" strokeWidth="1.9" />
                  <rect
                    x={aim[0] - 3}
                    y={aim[1] - 3}
                    width="6"
                    height="6"
                    fill="none"
                    stroke="#fff"
                    strokeWidth="1"
                  />
                </g>
              )}
            </>
          )}
          <g transform="translate(21 478)" fill="#b6c7d2">
            <path
              d={'M0 -3V2H' + (500 * span) / b.n + 'V-3'}
              stroke="#b6c7d2"
              fill="none"
              strokeWidth="1.5"
            />
            <text x="0" y="-10" fontSize="13" fontFamily="var(--mono)">
              {span} px
            </text>
          </g>
          <text
            x="480"
            y="480"
            textAnchor="end"
            fill="#b6c7d2"
            fontSize="14"
            fontFamily="var(--mono)"
          >
            {b.n} × {b.n}
          </text>
        </svg>
      </div>
      <footer>
        <span>{hint}</span>
        {sky ? (
          <span>相邻编号可用方向键选择</span>
        ) : (
          <span>
            <i className="pl-dot pl-ice" />
            球面预测　
            <i className="pl-dot" />
            {edge ? '亮缘实测' : '像元位置'}
          </span>
        )}
      </footer>
    </section>
  )
}
