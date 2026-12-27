import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import {
  angleText,
  bearing,
  closest,
  limit,
  signed,
  timeText,
  type Interval,
  type Reading,
  type Row,
} from './observations'

const point = (angle: number, r: number): [number, number] => {
  const t = (angle * Math.PI) / 180
  return [r * Math.sin(t), -r * Math.cos(t)]
}
const polar = (angle: number, r: number) =>
  point(angle, r)
    .map((v) => v.toFixed(3))
    .join(' ')

function Arrow({ theta, r, className }: { theta: number; r: number; className: string }) {
  return (
    <g transform={'rotate(' + theta + ')'} className={className}>
      <path d={'M 0 -4 V ' + (-r + 10)} strokeWidth="3" stroke="currentColor" />
      <path
        d={'M 0 ' + -r + ' l 5 13 -5 -2 -5 2 Z'}
        fill="currentColor"
        stroke="currentColor"
        strokeLinejoin="round"
      />
    </g>
  )
}

export function Compass({ reading: r }: { reading: Reading }) {
  const a = r.tw.angle,
    b = r.mv.angle,
    e = a === null ? null : bearing(a - 90)
  const arc =
    e !== null && r.mse !== null && b !== null
      ? 'M ' + polar(e, 57) + ' A 57 57 0 ' + (r.mse > 180 ? '1' : '0') + ' 1 ' + polar(b, 57)
      : null
  const ept = e === null ? null : point(e, 101)
  return (
    <div className="mm-compass">
      <svg
        viewBox="-145 -144 290 288"
        role="img"
        aria-label={
          '固定 MSO 平面的方向。天问一号 ' +
          angleText(a) +
          '，MAVEN ' +
          angleText(b) +
          '，以电场方向为零点的 MAVEN 方位 ' +
          angleText(r.mse)
        }
      >
        <circle r="110" fill="#0c2736" stroke="#46606c" />
        <circle r="88" fill="none" stroke="#42606a" strokeDasharray="1 4" />
        <circle r="57" fill="none" stroke="#284552" />
        <path d="M -110 0 H 110 M 0 -110 V 110" stroke="#3c5663" strokeWidth=".9" />
        <g stroke="#7b9aa6">
          {Array.from({ length: 72 }, (_, k) => (
            <path
              key={k}
              transform={'rotate(' + k * 5 + ')'}
              d={k % 6 === 0 ? 'M 0 -98 v -11' : 'M 0 -105 v -4'}
              strokeWidth={k % 6 === 0 ? 1.5 : 0.75}
            />
          ))}
        </g>
        <g
          className="mm-directions"
          fontSize="13.5"
          textAnchor="middle"
          fill="#c2d7dc"
          fontWeight="600"
        >
          <text x="0" y="-122">
            +Z
          </text>
          <text x="0" y="132">
            −Z
          </text>
          <text x="129" y="5">
            +Y
          </text>
          <text x="-129" y="5">
            −Y
          </text>
        </g>
        {arc && (
          <>
            <path d={arc + ' L 0 0 Z'} fill="#97d6d0" opacity=".105" />
            <path d={arc} fill="none" stroke="#e7f0f1" strokeWidth="1.6" />
          </>
        )}
        {ept && (
          <g>
            <path
              d={'M 0 0 L ' + ept.join(' ')}
              stroke="#d8e8ec"
              strokeWidth="1.3"
              strokeDasharray="4 3"
            />
            <circle cx={ept[0]} cy={ept[1]} r="10.3" fill="#d9e8eb" />
            <text
              x={ept[0]}
              y={ept[1] + 4.5}
              fill="#102b37"
              fontSize="13.5"
              fontWeight="700"
              textAnchor="middle"
            >
              E
            </text>
          </g>
        )}
        {a !== null && <Arrow theta={a} r={97} className="mm-tw" />}
        {b !== null && <Arrow theta={b} r={79} className="mm-mv" />}
        <circle r="4.5" fill="#f0f6f6" stroke="#0f2536" strokeWidth="1.8" />
      </svg>
      <div className="mm-angle">
        <span>MAVEN · MSE 方位</span>
        <strong>{angleText(r.mse, 2)}</strong>
      </div>
      <p>
        {a === null
          ? '上游磁场缺测，无法确定电场方向 E。'
          : '箭头只画方向。白弧从电场方向 E 顺时针量到 MAVEN。'}
      </p>
    </div>
  )
}

type PlotProps = {
  rows: Row[]
  readings: Reading[]
  index: number
  fall: Interval | null
  select: (i: number) => void
}
const low = -350000,
  high = 445000
const y1 = (n: number) => 35 + (312 - n) * 1.02
const y2 = (n: number) => 214 + (85 - n) * 0.96
function path(
  points: Array<[number, number | null]>,
  x: (n: number) => number,
  y: (n: number) => number,
) {
  let previous = false
  let result = ''
  for (const [t, v] of points) {
    if (v === null) {
      previous = false
      continue
    }
    result += (previous ? 'L' : 'M') + x(t).toFixed(2) + ' ' + y(v).toFixed(2)
    previous = true
  }
  return result
}
function Dot({
  time,
  value,
  x,
  y,
  kind,
}: {
  time: number
  value: number | null
  x: (n: number) => number
  y: (n: number) => number
  kind: string
}) {
  return value === null ? null : (
    <circle
      className={kind}
      cx={x(time)}
      cy={y(value)}
      r={4}
      fill="currentColor"
      stroke="#102534"
      strokeWidth="1.3"
    />
  )
}

export function FieldPlot({ rows, readings, index, fall, select }: PlotProps) {
  const host = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(668)
  useEffect(() => {
    const el = host.current
    if (!el) return
    const update = () => setWidth(Math.max(220, Math.round(el.getBoundingClientRect().width)))
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const left = width < 360 ? 36 : 44,
    right = width < 360 ? 10 : 17
  const len = width - left - right
  const x = useMemo(() => (v: number) => left + (len * (v - low)) / (high - low), [left, len])
  const upper = useMemo(
    () => ({
      tw: path(
        rows.map((r) => [r.tw.time, r.tw.angle]),
        x,
        y1,
      ),
      mv: path(
        rows.map((r) => [r.mv.time, r.mv.angle]),
        x,
        y1,
      ),
    }),
    [rows, x],
  )
  const lower = useMemo(
    () =>
      path(
        readings.map((r) => [r.time, r.residual]),
        x,
        y2,
      ),
    [readings, x],
  )
  const ticks = width < 435 ? [-300, 0, 165, 365] : [-300, -150, 0, 165, 300, 400]
  const r = readings[index]
  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const v = ((e.clientX - box.left) * width) / box.width
    const t = low + ((v - left) / len) * (high - low)
    select(closest(rows, t))
  }
  return (
    <div ref={host} className="mm-plot">
      <svg
        width="100%"
        height={354}
        viewBox={'0 0 ' + width + ' 354'}
        role="img"
        aria-label={
          '上图显示两星按各自 UTC 记录的 MSO 方位。下图显示 MAVEN 相对参照的差。已选择 ' +
          timeText(r.time) +
          ' UTC。可使用下方时间滑块选择。'
        }
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          pick(e)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) pick(e)
        }}
      >
        <g fontSize={13} fill="#c6d7de">
          <text x={0} y={16} fontWeight={600}>
            方位 · MSO
          </text>
          <text x={0} y={193} fontWeight={600}>
            观测减参照 · MSE
          </text>
          <text x={width - 2} y={193} textAnchor="end" className="mm-res" fill="currentColor">
            {r.residual === null ? '缺测' : signed(r.residual, 2) + '°'}
          </text>
        </g>
        <rect
          x={x(0)}
          y={31}
          width={x(limit) - x(0)}
          height={129}
          fill="#55918d"
          opacity=".2"
        />
        <rect
          x={x(0)}
          y={212}
          width={x(limit) - x(0)}
          height={107}
          fill="#55918d"
          opacity=".2"
        />
        {ticks.map((t) => (
          <g key={t}>
            <path
              stroke={t === 0 || t === 165 ? '#6e9195' : '#294352'}
              strokeDasharray={t === 0 || t === 165 ? '4 3' : '2 5'}
              d={'M ' + x(t * 1000) + ' 31 v129 m0 52 v107'}
            />
            <text
              x={x(t * 1000)}
              y={340}
              fill={t === 0 || t === 165 ? '#b4e4dc' : '#acbfca'}
              fontSize="12.5"
              textAnchor="middle"
            >
              {signed(t, 0)}
            </text>
          </g>
        ))}
        {[
          [300, 250, 200],
          [80, 40, 0],
        ].map((values, k) =>
          values.map((v) => {
            const y = (k ? y2 : y1)(v)
            return (
              <g key={k + '-' + v}>
                <text x={left - 6} y={y + 4.2} textAnchor="end" fontSize={12.5} fill="#aec5d0">
                  {v}°
                </text>
                <path
                  d={'M ' + left + ' ' + y + ' h ' + len}
                  stroke={v === 0 ? '#879eac' : '#2d4653'}
                />
              </g>
            )
          }),
        )}
        <g strokeLinecap="round" strokeLinejoin="round" stroke="currentColor" fill="none">
          <path d={upper.tw} className="mm-tw" strokeWidth="1.4" />
          <path d={upper.mv} className="mm-mv" strokeWidth="1.4" />
          <path d={lower} className="mm-res" strokeWidth="1.4" />
        </g>
        {fall && (
          <path
            d={'M ' + x(fall.t1) + ' ' + y2(0) + ' m 0 -5 l5 5 -5 5 -5 -5Z'}
            fill="#0e2637"
            stroke="#fcf4cd"
            strokeWidth="1.6"
          />
        )}
        <path stroke="#dcebed" opacity=".9" d={'M ' + x(r.time) + ' 31 v129 m0 52 v107'} />
        <Dot time={r.tw.time} value={r.tw.angle} x={x} y={y1} kind="mm-tw" />
        <Dot time={r.time} value={r.mv.angle} x={x} y={y1} kind="mm-mv" />
        <Dot time={r.time} value={r.residual} x={x} y={y2} kind="mm-res" />
      </svg>
      <div className="mm-caption">
        <span>
          <i />0 至 165 秒
        </span>
        <span>相对 23:07:45 UTC 的秒数</span>
        {fall && (
          <span>
            <b>◇</b>回落过零
          </span>
        )}
      </div>
    </div>
  )
}
