import { useMemo } from 'react'
import { ArrowDownToLine, Pause, Play } from 'lucide-react'
import { ScenePanel } from './ContactPlate'
import {
  utc,
  poseTable,
  bounds,
  findFrame,
  type Session,
  type Interval,
} from './session'
import { segments, extent, type Timed } from './trajectory'
import { save } from '../orbitLabUI'
import type { OsirisTimeline, OsirisPose } from '../osirisPose'
import type { Site } from './site'

type Panel = {
  site: Site
  t: OsirisTimeline
  p: OsirisPose
  s: Session
  set: (next: Partial<Session>) => void
  playing: boolean
  play: (v: boolean) => void
}
const windows: [Interval, string][] = [
  ['all', '4 小时'],
  ['site', '采样区'],
  ['close', '两帧之间'],
]
const cues: [number, string][] = [
  [0, '起始姿态'],
  [4760000, '内轴已转'],
  [5100000, '收成 Y 形'],
  [6588858, '第 69 帧'],
  [7120000, '双翼复位中'],
  [14400000, '次日零时'],
]
function Curve({
  t,
  series,
  s,
  kind,
  measure,
  set,
}: {
  t: OsirisTimeline
  series: ReturnType<typeof segments>
  s: Session
  kind: 'h' | 'v' | 'py'
  measure: number
  set: Panel['set']
}) {
  const { a, b, join } = series
  const { lo, hi, paths, px, py } = useMemo(() => {
    const rows = kind === 'py' ? [...series.py, ...series.ny] : series[kind]
    const [min, hi] = extent(rows, kind === 'py' ? 0.2 : 0.012)
    const lo = kind === 'h' ? Math.max(0, min) : min
    const px = (v: number) => (480 * (v - a)) / (b - a)
    const py = (v: number) => (80 * (hi - v)) / (hi - lo)
    const trace = (v: Timed[][]) =>
      v
        .map(
          (part) =>
            'M' +
            part
              .map((p) => px(p.time).toFixed(2) + ',' + py(p.value).toFixed(3))
              .join('L'),
        )
        .join('')
    return {
      lo,
      hi,
      px,
      py,
      paths:
        kind === 'py' ? [trace(series.py), trace(series.ny)] : [trace(rows)],
    }
  }, [a, b, series, kind])
  const title =
    kind === 'h'
      ? '质心径向高度'
      : kind === 'v'
        ? '径向速度'
        : '太阳翼外轴 · +Y / −Y'
  const x = px(s.t)
  const d = hi - lo > 80 ? 0 : hi - lo > 3 ? 1 : 2
  return (
    <div className="bn-curve">
      <div>
        <span>{title}</span>
        <strong>
          {measure.toFixed(kind === 'h' ? 3 : 2)}{' '}
          {kind === 'h' ? 'm' : kind === 'v' ? 'cm/s' : '°'}
        </strong>
      </div>
      <label>
        <svg viewBox="0 0 480 80" preserveAspectRatio="none" aria-hidden>
          {[0, 120, 240, 360, 480].map((v) => (
            <path key={v} d={'M' + v + ' 0v80'} stroke="#304050" />
          ))}
          {lo < 0 && hi > 0 && (
            <path
              d={'M0 ' + py(0) + 'h480'}
              stroke="#718594"
              strokeDasharray="3 4"
            />
          )}
          {paths.map((path, i) => (
            <path
              key={i}
              d={path}
              stroke={i ? '#efc17c' : '#95dce3'}
              fill="none"
              strokeWidth={i ? 1.2 : 1.7}
              vectorEffect="non-scaling-stroke"
              strokeDasharray={i ? '5 5' : ''}
            />
          ))}
          <path
            d={'M' + px(join) + ' 0v80'}
            stroke="#ee925b"
            strokeDasharray="3 4"
            strokeOpacity=".74"
          />
          <path
            d={'M' + x + ' 0v80'}
            stroke="#f7f9fb"
            strokeWidth="1.3"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <i style={{ left: x / 4.8 + '%', top: 1.25 * py(measure) + '%' }} />
        <input
          type="range"
          min={a}
          max={b}
          step={1}
          aria-label={'在' + title + '曲线上选择时刻'}
          aria-valuetext={utc(t.startMs + s.t) + ' UTC'}
          value={s.t}
          onChange={(e) => set({ t: Number(e.target.value) })}
        />
      </label>
      <span className="bn-ticks">
        <span>{hi.toFixed(d)}</span>
        <span>{lo.toFixed(d)}</span>
      </span>
    </div>
  )
}

export default function FlightPanel({
  t,
  p,
  s,
  site,
  set,
  playing,
  play,
}: Panel) {
  const series = useMemo(() => segments(t, s.span), [t, s.span])
  const [a, b] = bounds(t, s.span)
  const time = (t: number, span = s.span) => set({ t, span })
  const focus = (span: Interval) => {
    const [l, r] = bounds(t, span)
    time(
      s.t < l || s.t > r ? (span === 'close' ? t.joinMs - t.startMs : l) : s.t,
      span,
    )
  }
  const tie = t.joinMs - t.startMs
  const frame = t.frames[findFrame(t, s.t)]
  return (
    <>
      <div className="bn-film bn-flight">
        <div className="bn-flight-bar">
          <div role="group" aria-label="时间范围">
            {windows.map(([v, label]) => (
              <button
                key={v}
                aria-pressed={s.span === v}
                onClick={() => focus(v)}
              >
                {label}
              </button>
            ))}
          </div>
          <button onClick={() => play(!playing)}>
            {playing ? <Pause /> : <Play />}
            {playing ? '暂停' : '播放'} ·{' '}
            {s.span === 'all' ? '600×' : s.span === 'site' ? '15×' : '0.25×'}
          </button>
          <time dateTime={new Date(p.utcMs).toISOString()}>
            {utc(p.utcMs)} UTC
          </time>
        </div>
        <div className="bn-flight-upper">
          <ScenePanel {...{ site, s, p, set }} />
          <div className="bn-flight-data">
            <Curve
              {...{ t, s, set, series }}
              kind="h"
              measure={p.radialHeightM}
            />
            <Curve
              {...{ t, s, set, series }}
              kind="v"
              measure={p.radialRateMps * 100}
            />
            <Curve {...{ t, s, set, series }} kind="py" measure={p.py[1]} />
            <div className="bn-scroll">
              <span>{utc(t.startMs + a)}</span>
              <span>
                {t.startMs + b === t.endMs ? '次日 ' : ''}
                {utc(t.startMs + b)}
              </span>
              <input
                type="range"
                min={a}
                max={b}
                step={1}
                value={s.t}
                aria-label="飞行时间"
                aria-valuetext={utc(p.utcMs)}
                onChange={(e) => time(Number(e.target.value))}
              />
            </div>
          </div>
        </div>
        <div className="bn-moments">
          {cues.map(([x, name]) => (
            <button
              key={x}
              onClick={() => time(x, 'all')}
              aria-pressed={x === s.t}
            >
              <span>{utc(t.startMs + x).slice(0, 8)}</span>
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="bn-lab">
        <section>
          <div className="bn-chapter">01　/　两翼的四个转角</div>
          <h2>太阳翼如何避开地表？</h2>
          <p>
            从 21:15 走到 21:25，两翼内轴回到约 0°，外轴接近
            135°。展开的翼面收成 Y
            形，远离采样区。等机体撤离，转轴才逐步回转。图中虚线为 −Y
            翼，两条曲线常常重合。
          </p>
          <dl className="bn-readings">
            {(['py', 'ny'] as const).flatMap((side, i) =>
              ['内轴', '外轴'].map((axis, j) => (
                <div key={side + j}>
                  <dt>
                    {i ? '−Y' : '+Y'} {axis}
                  </dt>
                  <dd>{p[side][j].toFixed(3)}°</dd>
                </div>
              )),
            )}
            <div>
              <dt>地表网格</dt>
              <dd>{p.mesh === 'local' ? '局部 5 cm' : '全局 88 cm'}</dd>
            </div>
            <div>
              <dt>历元</dt>
              <dd>{p.interpolated ? '节点间插值' : '保留节点'}</dd>
            </div>
          </dl>
          <p className="bn-credit">
            坐标为随贝努旋转的 IAU_BENNU，图中 +Y 和 −Y
            是航天器机体系的两侧。径向高度使用局部网格，超出覆盖时用全局网格。高程切换处断线。
          </p>
          <div className="bn-downloads">
            <button
              onClick={() =>
                save(poseTable(t), 'orx-od294-nodes.csv', 'text/csv')
              }
            >
              <ArrowDownToLine />
              全部 {t.samples.length.toLocaleString('en-US')} 个节点
            </button>
            <button onClick={() => save(p, 'orx-' + s.t + 'ms.json')}>
              <ArrowDownToLine />
              当前姿态 JSON
            </button>
          </div>
        </section>
        <section>
          <div className="bn-chapter">02　/　OD294 轨道拼接</div>
          <h2>约 33 厘米的跳变从哪来？</h2>
          <p>
            两段轨道解在 {t.joinUtc.slice(11, -1)} UTC
            交替。把两段解都求到这一瞬间，质心坐标相差{' '}
            <b>{(t.joinOffsetM * 100).toFixed(2)} cm</b>，径向差为{' '}
            {(t.joinRadialOffsetM * 100).toFixed(2)}{' '}
            cm。橙色虚线在此断开曲线，跨段做差会把解算差异误读成运动。
          </p>
          <div className="bn-shortcuts">
            <button onClick={() => time(tie - 1, 'close')}>
              切换前 49.420 s
            </button>
            <button onClick={() => time(tie, 'close')}>切换后 49.421 s</button>
          </div>
          <dl className="bn-readings">
            <div>
              <dt>轨道段</dt>
              <dd>{s.t < tie ? '下降解' : '后撤解'}</dd>
            </div>
            <div>
              <dt>质心至贝努中心</dt>
              <dd>{p.centerDistanceM.toFixed(4)} m</dd>
            </div>
            {p.positionM.map((n, i) => (
              <div key={i}>
                <dt>{'XYZ'[i]} / m</dt>
                <dd>{n.toFixed(4)}</dd>
              </div>
            ))}
            <div>
              <dt>速度大小</dt>
              <dd>{p.speedMps.toFixed(5)} m/s</dd>
            </div>
          </dl>
          <p className="bn-credit">
            两键落在切换边界前后的整数毫秒，包含真实的一毫秒时间差。返回实拍会选最近一帧，目前是第{' '}
            {frame.sourceIndex} 帧。采样臂处于固定姿态，不模拟其接触变形。
          </p>
        </section>
      </div>
    </>
  )
}
