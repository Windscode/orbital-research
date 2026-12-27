import { canUseNavigationKey } from '../navigationKeys'
import { lazy, memo, Suspense, useMemo, useState } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUpRight,
  Pause,
  Play,
  RotateCcw,
  Tag,
} from 'lucide-react'
import { angles, clockText, eclipse, interpolate, nearestTrace } from './roll'
import type { FlightRecord } from './roll'
import type { Sight } from './RollScene'
import { assetUrl } from '../assetUrl'
const RollScene = lazy(() => import('./RollScene'))

type Props = {
  f: FlightRecord
  ms: number
  setTime: (ms: number) => void
  playing: boolean
  toggle: () => void
  rewind: () => void
  rate: number
  setRate: (v: number) => void
}

const wingValue = (degrees: number) =>
  degrees.toFixed(Math.abs(degrees - 1) < 0.005 ? 4 : 2) + '°'
const read = (id: string) =>
  document.getElementById(id)?.scrollIntoView({ block: 'start' })
const Plot = memo(function Plot({ f }: { f: FlightRecord }) {
  const { times, full, duration } = f
  const width = 1100,
    x = (t: number) => (width * t) / duration
  const series = useMemo(() => {
    const p = { roll: '', px: '', mx: '' }
    for (let s = 0; s <= duration; s += 3000) {
      const a = angles(interpolate(f, s))
      for (const key of Object.keys(p) as Array<keyof typeof p>)
        p[key] +=
          (s ? 'L' : 'M') +
          x(s).toFixed(1) +
          ' ' +
          (83 - a[key] * 0.6).toFixed(2)
    }
    return p
  }, [f, duration])
  return (
    <>
      <svg viewBox="0 0 1100 92" preserveAspectRatio="none" aria-hidden="true">
        <rect
          width={x(full[1] - full[0])}
          height="92"
          x={x(full[0])}
          fill="#23374b"
        />
        <rect
          width={x(times.at(-1)! - times[0])}
          height="92"
          x={x(times[0])}
          fill="#824325"
          opacity=".56"
        />
        {[0, 60, 120].map((deg) => (
          <path
            key={deg}
            d={'M0 ' + (83 - deg * 0.6) + 'h1100'}
            stroke="#ffffff26"
            strokeDasharray={deg ? '2 5' : ''}
          />
        ))}
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d={'M' + i * 100 + ' 0v92'} stroke="#d0daed1f" />
        ))}
        <path d={series.mx} stroke="#fbc176" strokeDasharray="4 3" />
        <path d={series.px} stroke="#6dc5fd" />
        <path d={series.roll} stroke="#f9faff" strokeWidth="1.75" />
      </svg>
      <div className="vlr-axis-time">
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} style={{ left: (i / 11) * 100 + '%' }}>
            {clockText(f, i * 3e5).slice(0, 5)}
          </span>
        ))}
      </div>
    </>
  )
})

export default function FlightDeck({
  f,
  ms,
  setTime,
  playing,
  toggle,
  rewind,
  rate,
  setRate,
}: Props) {
  const [view, look] = useState<Sight>('oblique')
  const [labels, setLabels] = useState(true)
  const { duration, times } = f,
    last = times.at(-1)!
  const col = nearestTrace(times, ms)
  const state = interpolate(f, ms)
  const a = angles(state)
  const t = clockText(f, ms, true)
  const steps: [string, number][] = [
    ['翻滚前', 240000],
    ['翻滚中', 510000],
    ['开始观测', times[0]],
    ['两翼偏角 < 1°', times[1582]],
    ['结束观测', last],
    ['回正后', 2700000],
  ]
  const progress = (ms / duration) * 100 + '%'
  return (
    <section className="vlr-flight" aria-labelledby="vlr-one">
      <div className="vlr-width">
        <div className="vlr-brow">
          <a href="#/research">
            <ArrowLeft size={16} />
            研究索引
          </a>
          <span>
            2023.05.02<span> / </span>MRO · 7858301
          </span>
          <a href="#/vehicles?model=mro&part=sharad">
            检查模型 <ArrowUpRight size={16} />
          </a>
        </div>
        <div className="vlr-main">
          <div className="vlr-hook">
            <h1 id="vlr-one">
              翻滚 <em>120°</em>
            </h1>
            <p>
              天线藏在相机的背面。让火星勘测轨道器翻过身，雷达能听得更清楚吗？
            </p>
            <button type="button" onClick={() => read('vlr-radar')}>
              对照火星地表回波 <ArrowDown size={15} />
            </button>
          </div>
          <div className="vlr-stage">
            <Suspense
              fallback={
                <div className="vlr-still">
                  <img
                    alt="MRO 参考构型静态图"
                    src={assetUrl('/models/mro.webp')}
                  />
                </div>
              }
            >
              <RollScene attitude={state} view={view} labels={labels} />
            </Suspense>
            <div className="vlr-views" role="group" aria-label="观察方向">
              {(
                [
                  ['oblique', '斜视'],
                  ['ahead', '迎面'],
                  ['free', '自由旋转'],
                ] as const
              ).map(([id, name]) => (
                <button
                  key={id}
                  aria-pressed={id === view}
                  onClick={() => look(id)}
                >
                  {name}
                </button>
              ))}
              <button
                aria-label="显示三维标注"
                title="显示三维标注"
                aria-pressed={labels}
                disabled={view === 'free'}
                onClick={() => setLabels(!labels)}
              >
                <Tag size={14} />
              </button>
            </div>
            <span className="vlr-note">
              {view === 'free'
                ? '拖动旋转，滚轮或双指缩放'
                : view === 'ahead'
                  ? '沿速度切向迎面看 · +Z 为相机侧'
                  : '火心在下 · 轨道切向向右'}
              <span> · 示意照明</span>
            </span>
          </div>
          <dl className="vlr-numbers">
            <div>
              <dt>机身滚转角</dt>
              <dd>{Math.abs(a.roll) < 0.005 ? '0.00' : a.roll.toFixed(2)}°</dd>
            </div>
            <div>
              <dt>+X 翼偏角</dt>
              <dd>{wingValue(a.px)}</dd>
            </div>
            <div>
              <dt>−X 翼偏角</dt>
              <dd>{wingValue(a.mx)}</dd>
            </div>
          </dl>
        </div>
        <div className="vlr-drive">
          <div className="vlr-clock">
            <button
              className="vlr-play"
              onClick={toggle}
              aria-label={playing ? '暂停姿态回放' : '播放姿态回放'}
              title={playing ? '暂停' : '播放'}
            >
              {playing ? (
                <Pause size={19} fill="currentColor" />
              ) : ms === duration ? (
                <RotateCcw size={20} />
              ) : (
                <Play size={18} fill="currentColor" />
              )}
            </button>
            <button
              className="vlr-rewind"
              aria-label="从翻滚前开始播放"
              title="从翻滚前开始播放"
              onClick={rewind}
            >
              <RotateCcw size={17} />
            </button>
            <strong>
              {t} <small>UTC</small>
            </strong>
            <select
              aria-label="姿态回放速度"
              value={rate}
              onChange={(e) => setRate(+e.target.value)}
            >
              {[1, 10, 60, 120, 240].map((n) => (
                <option value={n} key={n}>
                  {n}×
                </option>
              ))}
            </select>
            <span className="vlr-trace-state">
              <span>{eclipse(f, ms)}</span>
              {col >= 0
                ? (times[col] === ms ? '第 ' : '最近 ') + (col + 1) + ' 迹'
                : ms < times[0]
                  ? '观测前'
                  : '观测后'}
            </span>
            <span className="vlr-key">
              <i />
              本影
              <i />
              SHARAD 观测
            </span>
          </div>
          <div
            className="vlr-time-view"
            title="点击或拖动改变时刻。方向键每次一秒，按住 Shift 每次一分钟。"
          >
            <Plot f={f} />
            <div className="vlr-hair" style={{ left: progress }} />
            <input
              aria-label="2023 年 5 月 2 日姿态时间轴"
              type="range"
              min={0}
              max={duration}
              step={1}
              value={ms}
              aria-valuetext={
                t +
                ' UTC，滚转角 ' +
                a.roll.toFixed(2) +
                ' 度，' +
                eclipse(f, ms)
              }
              onChange={(e) => setTime(+e.target.value)}
              onKeyDown={(e) => {
                if (!canUseNavigationKey(e)) return
                if (
                  !['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(
                    e.key,
                  )
                )
                  return
                e.preventDefault()
                setTime(
                  ms +
                    (['ArrowUp', 'ArrowRight'].includes(e.key) ? 1 : -1) *
                      (e.shiftKey ? 60000 : 1000),
                )
              }}
            />
          </div>
          <nav className="vlr-stops" aria-label="翻滚事件">
            {steps.map(([label, value]) => (
              <button
                key={label}
                aria-pressed={value === ms}
                onClick={() => setTime(value)}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
      </div>
    </section>
  )
}
