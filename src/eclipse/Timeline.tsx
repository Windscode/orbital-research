import { useId } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { start, end, arcMin, type Sky } from './geometry'
import { clamp, type expose, type trace } from './optics'
import { formatTime, bandIndex, pct, type View } from './view'
import { tones, type Change } from './SkyFigure'

export const eventNames = ['初亏', '食既', '生光', '复圆']
export const eventHints = [
  '地球开始遮住日面',
  '最后一点直射光消失',
  '第一缕直射光重现',
  '日面完全露出',
]
export function phaseName(s: Sky, times: number[]) {
  if (s.t < times[0]) return '初亏前'
  if (s.t < times[1]) return '偏食 · 进入'
  if (s.t < times[2]) return '全食'
  if (s.t < times[3]) return '偏食 · 离开'
  return '复圆后'
}
const x = (t: number) => (t - start) / (end - start)
const rel = (t: number) => 100 * x(t) + '%'
const xx = (t: number) => 1000 * x(t)
const yy = (r: number) => 8 + 80 * (1 - r)

export function Timeline({
  v,
  times,
  change,
  curve,
  result,
}: {
  v: View
  times: number[]
  change: Change
  curve: ReturnType<typeof trace>
  result: ReturnType<typeof expose>
}) {
  const id = useId().replaceAll(':', ''),
    a = bandIndex(v),
    active = v.t
  const c = tones[v.band],
    value = result.now.plain[a],
    match = times.findIndex((t) => Math.round(t) === active)
  const path = (j: number) =>
    'M' +
    curve
      .map(({ t, values }) => xx(t).toFixed(2) + ' ' + yy(values[j]).toFixed(3))
      .join('L')
  const line = path(a),
    left = Math.max(start, active - v.shutter / 2),
    right = Math.min(end, active + v.shutter / 2)
  const buttons = [-1, 1].map((delta) => (
    <button
      key={delta}
      aria-label={delta < 0 ? '后退一分钟' : '前进一分钟'}
      onClick={() => change({ t: clamp(active + 60 * delta, start, end) })}
      disabled={delta < 0 ? active === start : active === end}
    >
      {delta < 0 ? <ChevronLeft size={17} /> : <ChevronRight size={17} />}
    </button>
  ))
  return (
    <div className="le-trace">
      <header>
        <span>
          <i style={{ background: c }} />
          {a
            ? (a === 1 ? '445.5 nm' : '669.5 nm') + ' · 直射光'
            : '均匀日面'}{' '}
          <b>{pct(value)}</b>
        </span>
        <div>
          {buttons[0]}
          <span>{formatTime(active)} UTC</span>
          {buttons[1]}
        </div>
      </header>
      <div className="le-chart">
        <svg aria-hidden viewBox="0 0 1000 96" preserveAspectRatio="none">
          <defs>
            <linearGradient id={id + 'area'} x1="0" x2="0" y1="0" y2="1">
              <stop stopColor={c} stopOpacity=".32" />
              <stop offset="1" stopColor={c} stopOpacity=".015" />
            </linearGradient>
          </defs>
          <rect
            x={xx(times[1])}
            y="0"
            height="95"
            width={xx(times[2]) - xx(times[1])}
            fill="#02060b"
            opacity=".5"
          />
          <path d={line + 'L1000 88H0Z'} fill={'url(#' + id + 'area)'} />
          {v.mode === 'shutter' && (
            <rect
              x={xx(left)}
              y="0"
              height="95"
              width={Math.max(0.5, xx(right) - xx(left))}
              fill="#f0b88e"
              opacity=".3"
            />
          )}
          {[8, 48, 88].map((y) => (
            <path
              key={y}
              d={'M0 ' + y + 'H1000'}
              stroke="#2d4053"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {times.map((t) => (
            <path
              key={t}
              d={'M' + xx(t) + ' 0V96'}
              stroke="#6c8499"
              strokeDasharray="2 4"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <path
            d={line}
            fill="none"
            stroke={c}
            strokeWidth="1.8"
            vectorEffect="non-scaling-stroke"
          />
          {a !== 0 && (
            <path
              d={path(0)}
              stroke="#dbe2ea"
              strokeDasharray="4 4"
              strokeWidth="1.05"
              fill="none"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        <b style={{ left: rel((times[1] + times[2]) / 2) }}>全食</b>
        <i className="le-chart-needle" style={{ left: rel(active) }}>
          <i style={{ top: (100 * yy(value)) / 96 + '%', background: c }} />
        </i>
        <input
          type="range"
          aria-label="日食时刻，协调世界时"
          aria-valuetext={
            formatTime(active) +
            ' UTC，' +
            phaseName(result.sky, times) +
            '，直射光 ' +
            pct(value)
          }
          min={start}
          max={end}
          step={1}
          value={active}
          onChange={(e) => change({ t: e.currentTarget.valueAsNumber })}
        />
      </div>
      <div className="le-clock">
        {[5, 6, 7, 8, 9, 10].map((hour) => (
          <span key={hour} style={{ left: rel(hour * 3600) }}>
            {(hour + '').padStart(2, '0')}:00
          </span>
        ))}
      </div>
      <div className="le-contacts">
        {times.map((t, i) => (
          <button
            key={i}
            title={
              eventHints[i] +
              ' · ' +
              formatTime(t, 2) +
              ' UTC（跳到最近的整秒）'
            }
            onClick={() => change({ t: Math.round(t) })}
            aria-pressed={active === Math.round(t)}
          >
            <span>{eventNames[i]}</span>
            <b>{formatTime(t)}</b>
          </button>
        ))}
      </div>
      <p>
        {match >= 0 && (
          <strong>
            {eventNames[match]}在 {formatTime(times[match], 2)} UTC，当前为
            {eventNames[match]}
            {times[match] > active ? '前' : '后'}{' '}
            {Math.abs(times[match] - active) < 0.005
              ? '不足 0.01'
              : Math.abs(times[match] - active).toFixed(2)}{' '}
            秒。
          </strong>
        )}
        {a
          ? '虚线为几何投影，实线计入临边昏暗。'
          : '按投影面积读取，假定日面一样亮。'}
        曲线不含光阑。
        {v.mode === 'shutter'
          ? active - v.shutter / 2 < start || active + v.shutter / 2 > end
            ? '橙色仅标出曝光区间在图内的部分，积分仍覆盖全程。'
            : '橙色标出曝光区间。'
          : '可拖动或用方向键逐秒移动。'}
      </p>
    </div>
  )
}
