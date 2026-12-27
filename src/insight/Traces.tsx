import { memo, useEffect, useId, useMemo, useRef, useState } from 'react'
import { clamp, rate, timeAt, utcAt } from './signal'
import type { Processed, Stats } from './signal'

type TraceProps = {
  data: Processed
  stats: Stats
  cursor: number
}
type Pick = { phase: string; minus: number; plus: number; time: number }

export const decimal = (n: number, d = 2) => {
  const value = n.toFixed(d)
  return (Number(value) === 0 ? Math.abs(n).toFixed(d) : value).replace(
    '-',
    '−',
  )
}
export const signed = (n: number, d = 0) => (n > 0 ? '+' : '') + decimal(n, d)
export const degrees = (n: number | null) =>
  n === null ? '未分辨' : decimal(n, 2) + '°'
export const share = (n: number | null) =>
  n === null ? '—' : decimal(n * 100, 1) + '%'
const axes = ['Z', 'N', 'E'],
  colors = ['#fbba82', '#9ce1d0', '#add5ff']
const name = ['向上', '向北', '向东']
const left = 33,
  top = 21,
  step = 82,
  bottom = top + step * 3
const coord = (n: number) => n.toFixed(2)

function scaleLimit(n: number) {
  if (n < 1e-8) return 1
  const p = 10 ** Math.floor(Math.log10(n))
  return ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((x) => x * p >= n) ?? 10) * p
}

function useChartWidth() {
  const ref = useRef<SVGSVGElement>(null)
  const [width, setWidth] = useState(640)
  useEffect(() => {
    const svg = ref.current
    if (!svg) return
    const update = () => setWidth(Math.max(218, Math.floor(svg.clientWidth)))
    const watch = new ResizeObserver(update)
    watch.observe(svg)
    update()
    return () => watch.disconnect()
  }, [])
  return { ref, width }
}

/** All three channels use the same ordinate calibration. Never rescale component by component. */
export function Traces({
  data,
  stats,
  cursor,
  pick,
  choose,
}: TraceProps & { pick: Pick; choose: (index: number) => void }) {
  const { ref, width } = useChartWidth()
  const right = width - 9,
    w = right - left,
    mid = (axis: number) => top + step * (axis + 0.5)
  const grid = useMemo(() => {
    const length = scaleLimit(Math.max(stats.peakZ, stats.peakH))
    const dx = w / (stats.seconds * rate),
      dy = (step / 2 - 6) / length
    const paths = data.zne.map((values, axis) => {
      let d = ''
      for (let i = stats.lo; i < stats.hi; i++) {
        d +=
          (d ? 'L' : 'M') +
          coord(left + (timeAt(i) - stats.start) * rate * dx) +
          ' ' +
          coord(mid(axis) - dy * values[i])
      }
      return d
    })
    return { length, dy, paths }
  }, [data, stats, w])
  const X = (t: number) => left + ((t - stats.start) / stats.seconds) * w
  const px = X(pick.time),
    x = X(timeAt(cursor)),
    end = stats.start + stats.seconds
  const bandA = clamp(X(pick.time - pick.minus), left, right),
    bandB = clamp(X(pick.time + pick.plus), left, right)
  const tick = stats.seconds / (width < 460 ? 3 : width < 650 ? 5 : 7)
  const spacing = [1, 2, 3, 5, 10, 15, 20].find((t) => t >= tick) ?? 20
  const ticks: number[] = []
  for (
    let t = Math.ceil((stats.start - pick.time) / spacing) * spacing;
    t <= end - pick.time + 1e-5;
    t += spacing
  )
    ticks.push(t)
  function point(event: React.PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const k = (((event.clientX - rect.left) / rect.width) * width - left) / w
    choose(
      clamp(
        Math.round((stats.start + k * stats.seconds) * rate) - 1,
        stats.lo,
        stats.hi - 1,
      ),
    )
  }
  return (
    <div className="is-wave">
      <div className="is-label">
        <span>三分量地速 · nm/s</span>
        <b>±{Number(grid.length.toPrecision(3))}</b>
      </div>
      <svg
        ref={ref}
        viewBox={'0 0 ' + width + ' ' + (bottom + 30)}
        className="is-traces"
        role="img"
        aria-label={
          pick.phase +
          ' 波附近的地表速度。三分量同一量程，横轴为相对目录拾取的秒数。按图取样，也可用下方滑块。'
        }
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          point(e)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) point(e)
        }}
      >
        {bandB > bandA && (
          <rect
            x={bandA}
            y={top}
            width={bandB - bandA}
            height={bottom - top}
            fill="#ffbc79"
            opacity=".10"
          />
        )}
        {ticks.map((t) => {
          const tx = X(t + pick.time)
          return (
            <g key={t}>
              <line
                x1={tx}
                x2={tx}
                y1={top}
                y2={bottom}
                stroke="#2c4551"
                strokeDasharray="2 4"
              />
              <text
                x={tx}
                y={bottom + 20}
                textAnchor={
                  tx > right - 15 ? 'end' : tx < left + 10 ? 'start' : 'middle'
                }
              >
                {signed(t)}
              </text>
            </g>
          )
        })}
        <text x="1" y={bottom + 20}>
          Δs
        </text>
        {axes.map((a, j) => (
          <g key={a}>
            <text
              x={2}
              y={mid(j) + 4}
              className="is-ax"
              style={{ fill: colors[j] }}
            >
              {a}
            </text>
            <path
              d={'M' + left + ' ' + (mid(j) - 35) + 'h6m-6 70h6'}
              stroke="#839ba4"
            />
            <path
              d={'M' + left + ' ' + mid(j) + 'H' + right}
              stroke="#55707a"
            />
            <path
              d={'M' + left + ' ' + (top + step * j) + 'H' + right}
              stroke="#2b424d"
            />
            <path
              d={grid.paths[j]}
              fill="none"
              stroke={colors[j]}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </g>
        ))}
        <path d={'M' + left + ' ' + bottom + 'H' + right} stroke="#2b424d" />
        {px >= left && px <= right && (
          <g>
            <line
              x1={px}
              x2={px}
              y1={top - 4}
              y2={bottom}
              stroke="#f6b97c"
              strokeDasharray="4 3"
            />
            <text x={px} y={12} className="is-zero" textAnchor="middle">
              {pick.phase}
            </text>
          </g>
        )}
        <line
          x1={x}
          x2={x}
          y1={top - 3}
          y2={bottom + 1}
          stroke="#fff"
          strokeWidth="1"
          opacity=".85"
        />
        {axes.map((a, j) => (
          <circle
            key={a}
            cx={x}
            cy={mid(j) - data.zne[j][cursor] * grid.dy}
            r="4"
            fill={colors[j]}
            stroke="#0d2632"
            strokeWidth="1.5"
          />
        ))}
      </svg>
      <label className="is-scrub">
        <span className="is-label">
          <b>{utcAt(cursor)} UTC</b>
          <span>
            {pick.phase} {signed(timeAt(cursor) - pick.time, 3)} s
          </span>
        </span>
        <input
          type="range"
          min={stats.lo}
          max={stats.hi - 1}
          value={cursor}
          aria-label="波形同步读数"
          aria-valuetext={
            utcAt(cursor) +
            ' UTC，' +
            name.map((n, j) => n + decimal(data.zne[j][cursor], 3)).join('，') +
            ' 纳米每秒'
          }
          onChange={(e) => choose(+e.target.value)}
        />
      </label>
      <div className="is-nums">
        {axes.map((key, i) => (
          <span key={key}>
            <b style={{ color: colors[i] }}>{key}</b>
            <small>{name[i]}</small>
            {decimal(data.zne[i][cursor], 3)}
          </span>
        ))}
      </div>
    </div>
  )
}
function trajectory(data: Processed, stats: Stats) {
  const [, n, e] = data.zne
  const limit = scaleLimit(stats.peakH),
    k = 116 / limit
  const x = (i: number) => 150 + k * e[i],
    y = (i: number) => 150 - k * n[i]
  // Consecutive polylines encode elapsed time even where the path folds back.
  const paths = Array.from({ length: 32 }, (_, a) => {
    const cut = (b: number) =>
      stats.lo + Math.floor(((stats.samples - 1) * b) / 32)
    let d = ''
    for (let i = cut(a); i <= cut(a + 1); i++)
      d += (d ? 'L' : 'M') + coord(x(i)) + ' ' + coord(y(i))
    return d
  })
  const axis =
    stats.angle === null
      ? undefined
      : (() => {
          const angle = (stats.angle * Math.PI) / 180,
            dx = 300 * Math.sin(angle),
            dy = -300 * Math.cos(angle)
          const cx = 150 + stats.east * k,
            cy = 150 - stats.north * k
          return (
            'M' +
            (cx - dx) +
            ' ' +
            (cy - dy) +
            'L' +
            (cx + dx) +
            ' ' +
            (cy + dy)
          )
        })()
  return { x, y, limit, paths, axis }
}
const Path = memo(function Path({
  geometry,
  id,
}: {
  geometry: ReturnType<typeof trajectory>
  id: string
}) {
  const { paths, axis } = geometry
  return (
    <>
      <defs>
        <clipPath id={id}>
          <circle cx="150" cy="150" r="116" />
        </clipPath>
      </defs>
      {[0.25, 0.5, 0.75, 1].map((r) => (
        <circle
          key={r}
          cx="150"
          cy="150"
          r={116 * r}
          fill="none"
          stroke={r === 1 ? '#607d86' : '#36515c'}
          strokeDasharray={r === 1 ? '' : '2 3'}
        />
      ))}
      {Array.from({ length: 36 }, (_, i) => (
        <path
          key={i}
          d={'M150 34v' + (i % 3 === 0 ? 7 : 3)}
          transform={'rotate(' + i * 10 + ' 150 150)'}
          stroke="#68828c"
        />
      ))}
      <path d="M34 150H266M150 34V266" stroke="#415e69" />
      <text x="150" y="21" textAnchor="middle">
        N
      </text>
      <text x="150" y="288" textAnchor="middle">
        S
      </text>
      <text x="12" y="155">
        W
      </text>
      <text x="288" y="155" textAnchor="end">
        E
      </text>
      {paths.map((d, a) => (
        <path
          key={a}
          d={d}
          fill="none"
          stroke={
            'rgb(' +
            Math.round(94 + (139 * a) / 31) +
            ' ' +
            Math.round(175 + (70 * a) / 31) +
            ' ' +
            Math.round(188 + (33 * a) / 31) +
            ')'
          }
          strokeLinejoin="round"
          strokeLinecap="round"
          strokeWidth="1.55"
        />
      ))}
      {axis && (
        <path
          d={axis}
          clipPath={'url(#' + id + ')'}
          stroke="#fbaf6a"
          strokeWidth="1.9"
          strokeDasharray="5 4"
        />
      )}
    </>
  )
})

export function Horizontal({ data, stats, cursor }: TraceProps) {
  const id = useId(),
    geometry = useMemo(() => trajectory(data, stats), [data, stats])
  return (
    <div className="is-ellipse">
      <div className="is-label">
        <span>水平速度轨迹</span>
        <b>半径 {Number(geometry.limit.toPrecision(3))} nm/s</b>
      </div>
      <svg
        viewBox="0 0 300 300"
        role="img"
        aria-label={
          '北向上，东向右。中心为静止，橙色虚线沿水平主轴，方位 ' +
          degrees(stats.angle) +
          '。圆点与波形同步。'
        }
      >
        <Path geometry={geometry} id={id} />
        <circle
          cx={geometry.x(cursor)}
          cy={geometry.y(cursor)}
          r="5"
          fill="#fff"
          stroke="#0e2732"
          strokeWidth="2"
        />
      </svg>
      <div className="is-legend">
        <span>
          早<i />晚
        </span>
        <span>
          <i />
          主轴
        </span>
        <span>
          <i />
          当前
        </span>
      </div>
      <div className="is-pair">
        <span>
          主轴方位<strong>{degrees(stats.angle)}</strong>
        </span>
        <span>
          方差占比<strong>{share(stats.dominance)}</strong>
        </span>
      </div>
    </div>
  )
}
