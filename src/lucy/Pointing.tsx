import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { Pause, Play, RotateCcw, ArrowRight } from 'lucide-react'
import { usePublicData } from '../usePublicData'
import { trackData } from './data'
import { Export, DataWait, Inspector, Metric } from './Common'
import { clamp, type Geometry } from './imaging'
import {
  getView,
  locks,
  label,
  ifov,
  trackCsv,
  type Lock,
  type Sample,
  type Flight,
} from './tracking'
import { fmt, signed, count, timeLabel, type Bindings } from './session'
import './pointing.css'

const LucyScene = lazy(() => import('./LucyScene'))
const color = { actual: '#24766f', platform: '#ca6926', body: '#576597' }
function Detector({ s, lock }: { s: Sample; lock: Lock }) {
  const v = getView(s, lock)
  const [x, y] = v.image ?? [0, 0]
  const n = Math.max(1, Math.abs(x) / 478, Math.abs(y) / 478)
  const cx = 72 + (64 * x) / n / 512,
    cy = 72 + (64 * y) / n / 512
  return (
    <div className="lu-reticle">
      <svg
        viewBox="0 0 144 144"
        role="img"
        aria-label={
          '主星几何方向' +
          (v.inside ? '在视场内' : v.image ? '在视场外' : '位于相机后方')
        }
      >
        <rect
          x="8"
          y="8"
          width="128"
          height="128"
          stroke="#52696f"
          fill="#182b36"
        />
        <path
          d="M8 72H136M72 8V136M40 8V136M104 8V136M8 40H136M8 104H136"
          stroke="#50606a"
          strokeWidth=".7"
          strokeDasharray="2 4"
        />
        <path
          d="M59 72H68M76 72H85M72 59V68M72 76V85"
          stroke="#88e0d2"
          strokeWidth="1.7"
        />
        {v.image ? (
          v.inside ? (
            <circle cx={72 + x / 8} cy={72 + y / 8} r="4.5" fill="#ffae75" />
          ) : (
            <path
              d="M6 0L-5 5V-5Z"
              fill="#ffae75"
              transform={
                'translate(' +
                cx +
                ' ' +
                cy +
                ') rotate(' +
                (Math.atan2(y, x) * 180) / Math.PI +
                ')'
              }
            />
          )
        ) : (
          <path
            d="M24 24L120 120M120 24L24 120"
            stroke="#ffae75"
            strokeWidth="2"
          />
        )}
      </svg>
      <div>
        <small>{label[lock]}</small>
        <strong>{fmt(v.distance, v.distance > 1 ? 2 : 4)}°</strong>
        <p>
          {v.inside
            ? '主星方向在视场内'
            : v.image
              ? '越出名义视场'
              : '主星在相机背后'}
        </p>
        <small>
          {v.inside
            ? '偏移 (' + signed(x, 0) + ', ' + signed(y, 0) + ') px'
            : v.image
              ? '箭头指向目标方位'
              : '无法投到焦平面'}
        </small>
      </div>
    </div>
  )
}
const xAt = (f: Flight, t: number) => (900 * (t - f.start)) / (f.stop - f.start)
const yAt = (angle: number) =>
  185 - 44 * Math.log10(Math.max(0.01, angle) / 0.01)
function ErrorChart({
  g,
  flight,
  s,
  seek,
  lock,
}: {
  g: Geometry
  flight: Flight
  s: Sample
  seek: (t: number) => void
  lock: Lock
}) {
  const paths = useMemo(() => {
    const paths = { actual: '', platform: '', body: '' }
    for (let i = 0; i < g.track.sampleCount; i++) {
      const t = flight.time(i),
        v = flight.sample(t)
      for (const k of locks)
        paths[k] +=
          (i ? 'L' : 'M') +
          xAt(flight, t).toFixed(2) +
          ' ' +
          yAt(getView(v, k).distance).toFixed(2)
    }
    return paths
  }, [flight, g])
  const x = xAt(flight, s.t)
  return (
    <>
      <div className="lu-chart-wrap">
        <div>
          {[0.01, 0.1, 1, 10, 100].map((n) => (
            <span key={n} style={{ top: (yAt(n) / 195) * 100 + '%' }}>
              {n}°
            </span>
          ))}
        </div>
        <div>
          <svg
            viewBox="0 0 900 195"
            preserveAspectRatio="none"
            role="img"
            aria-label="三种姿态下光轴与主星几何方向的夹角，纵轴为对数轴。点击选择飞行时刻。"
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              seek(
                flight.start +
                  ((e.clientX - r.left) / r.width) *
                    (flight.stop - flight.start),
              )
            }}
          >
            {[0.01, 0.1, 1, 10, 100].map((n) => (
              <line
                key={n}
                x1={0}
                x2={900}
                y1={yAt(n)}
                y2={yAt(n)}
                stroke="#cdd5d3"
              />
            ))}
            {[-200, -100, 0, 100, 200, 300, 400].map((t) => (
              <line
                key={t}
                x1={xAt(flight, t)}
                x2={xAt(flight, t)}
                y1={0}
                y2={195}
                stroke="#cdd5d3"
                strokeDasharray={t === 0 ? '' : '4 5'}
              />
            ))}
            {locks.map((k) => (
              <path
                key={k}
                d={paths[k]}
                fill="none"
                stroke={color[k]}
                strokeWidth={k === lock ? 2.4 : 1.6}
                strokeDasharray={k === 'body' ? '6 4' : ''}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <line
              x1={x}
              x2={x}
              y1={0}
              y2={195}
              stroke="#2c3944"
              strokeWidth="1.4"
            />
          </svg>
          {[-200, -100, 0, 100, 200, 300, 400].map((t) => (
            <span key={t} style={{ left: xAt(flight, t) / 9 + '%' }}>
              {t === 0 ? '最近' : signed(t, 0)}
            </span>
          ))}
        </div>
      </div>
      <div className="lu-tip">
        <span>
          相对最近点时刻（秒） · 夹角采用对数刻度，最小刻度下的值贴底显示。
        </span>
        <span>点曲线任一处定位</span>
      </div>
    </>
  )
}
function Player({ g, v, change, flight }: Bindings & { flight: Flight }) {
  const [running, play] = useState(false),
    [instant, set] = useState(v.t),
    [reset, bump] = useState(0)
  const [speed, rate] = useState(16)
  const time = running ? instant : v.t
  const s = useMemo(() => flight.sample(time), [time, flight])
  const nearest = g.frames.reduce((a, b) =>
    Math.abs(a.time - s.t) < Math.abs(b.time - s.t) ? a : b,
  )
  const hits = useMemo(
    () =>
      locks.map(
        (k) =>
          g.frames.filter((f) => getView(flight.sample(f.time), k).inside)
            .length,
      ),
    [flight, g],
  )
  function seek(t: number) {
    const target = clamp(t, flight.start, flight.stop)
    play(false)
    set(target)
    change({ t: target })
  }
  useEffect(() => {
    if (!running) return
    const start = performance.now(),
      t0 = instant
    let frame = 0,
      last = 0
    const tick = (now: number) => {
      const t = t0 + (speed * (now - start)) / 1000
      if (t >= flight.stop) {
        seek(flight.stop)
        return
      }
      if (now - last >= 32) {
        last = now
        set(t)
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [running, speed, flight])
  const choose = (key: Lock) => change({ lock: key, t: time })
  const close = v.close
  return (
    <>
      <div className="lu-hero">
        <section className="lu-dark lu-flight">
          <header className="lu-bar">
            <div className="lu-segment">
              <button
                aria-pressed={!close}
                onClick={() => change({ close: false, t: time })}
              >
                整机
              </button>
              <button
                aria-pressed={close}
                onClick={() => change({ close: true, t: time })}
              >
                仪器平台
              </button>
            </div>
            <button className="lu-overlay" onClick={() => bump((n) => n + 1)}>
              <RotateCcw />
              复位视角
            </button>
          </header>
          <div className="lu-world">
            <Suspense
              fallback={
                <div className="lu-loading" role="status">
                  装配三维视图…
                </div>
              }
            >
              <LucyScene
                g={g}
                s={s}
                flight={flight}
                lock={v.lock}
                close={close}
                reset={reset}
              />
            </Suspense>
            <span>
              <b>{signed(s.t, 2)} s</b>
              {fmt(s.range, 2)} km
            </span>
            <small>拖动旋转 · 滚轮缩放</small>
          </div>
          <div className="lu-flight-key">
            <b>光轴</b>
            <b>主星方向</b>
            <span>圆点对应曝光</span>
          </div>
          <div className="lu-player">
            <button
              aria-label={running ? '暂停追踪' : '重放飞掠'}
              onClick={() => {
                if (running) seek(instant)
                else {
                  set(time >= flight.stop ? flight.start : time)
                  play(true)
                }
              }}
            >
              {running ? <Pause /> : <Play />}
            </button>
            <input
              type="range"
              min={flight.start}
              max={flight.stop}
              step="0.01"
              aria-label="飞掠时间"
              aria-valuetext={signed(time, 2) + ' 秒'}
              value={time}
              onChange={(e) => seek(+e.target.value)}
            />
            <select
              value={speed}
              aria-label="追踪播放速率"
              onChange={(e) => rate(+e.target.value)}
            >
              {[1, 4, 16, 32].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
          </div>
          <div className="lu-flight-marks">
            {(
              [
                ['起始', flight.start],
                ['参考帧', flight.anchor.time],
                ['最近点', 0],
                ['飞离', flight.stop],
              ] as const
            ).map(([name, t]) => (
              <button
                key={name}
                aria-pressed={Math.abs(t - s.t) < 0.005}
                onClick={() => seek(t)}
              >
                {name}
                <small>{signed(t)} s</small>
              </button>
            ))}
          </div>
        </section>
        <Inspector>
          <span className="lu-kicker">L’LORRI　/　IPP</span>
          <h2>平台微调有多重要？</h2>
          <p>
            以 #3607
            曝光为准，固定仪器平台相对机身的姿态，或让机身在惯性空间里停住。另一段运动仍按记录重放。
          </p>
          <div className="lu-segment lu-trials">
            {locks.map((k) => (
              <button
                key={k}
                aria-pressed={v.lock === k}
                onClick={() => choose(k)}
              >
                {label[k]}
              </button>
            ))}
          </div>
          <Detector s={s} lock={v.lock} />
          <p className="lu-caption">
            视场约 {fmt((ifov * 1024 * 180) / Math.PI, 3)}° 见方。24
            次曝光中，这种组合有 <b>{hits[locks.indexOf(v.lock)]} 次</b>
            让主星几何方向落入框内。
          </p>
          <dl className="lu-metrics">
            <Metric name="机身转角" value={fmt(s.swing[0], 1) + '°'} />
            <Metric name="平台转角" value={fmt(s.swing[1], 2) + '°'} />
            <Metric name="最近的帧" value={nearest.id} />
          </dl>
          <p className="lu-caption">
            转角来自真实飞行记录，均相对参考帧。机身以惯性系为准，平台以机身为准。
          </p>
          <button
            className="lu-go"
            onClick={() =>
              change({
                section: 'flyby',
                frame: nearest.id,
                axes: true,
                points: [],
                crop: 'wide',
                t: time,
              })
            }
          >
            看 {timeLabel(nearest)} 的实拍 <ArrowRight />
          </button>
        </Inspector>
      </div>
      <div className="lu-tip">
        <span>
          三维图按角度绘制，橙圈标方向，不代表实际距离。太阳翼为固定示意。
        </span>
        {running && <span>暂停后更新分享时刻</span>}
      </div>
      <section className="lu-chart-section">
        <header className="lu-between">
          <h2>光轴离目标有多远？</h2>
          <Export file="pointing" get={() => trackCsv(flight, g)} />
        </header>
        <div className="lu-chart-key">
          {locks.map((k, i) => (
            <button
              style={{ color: color[k] }}
              key={k}
              aria-pressed={v.lock === k}
              onClick={() => choose(k)}
            >
              {label[k]} <b>{fmt(getView(s, k).distance, 3)}°</b>{' '}
              <span>{hits[i]} / 24</span>
            </button>
          ))}
        </div>
        <ErrorChart g={g} flight={flight} s={s} seek={seek} lock={v.lock} />
      </section>
      <div className="lu-reading">
        <section>
          <h3>两段转动怎样合起来？</h3>
          <p>
            把相机的 −Z 轴依次变换到仪器指向平台 IPP、探测器机身和 J2000
            坐标系，再与此刻露西号指向主星的几何方向比较。按{' '}
            {fmt(ifov * 1e6, 4)} μrad
            的中心角采样估计像面位置。方形视场要逐轴检查，单看夹角不能判定角落是否可见。
          </p>
          <p>
            冻结实验保留原来的轨道，不重算控制律、追踪反馈或故障响应。这里没有加入光时、恒星光行差和精确畸变，相机指向也还没用星场校准。
          </p>
          <a href="#/vehicles?model=lucy&part=pointing-platform">
            观察平台和相机安装关系 <ArrowRight />
          </a>
        </section>
        <section>
          <h3>最近点与取样精度</h3>
          <p>
            按公开的 v2 重建轨道求相对位置与速度正交的时刻。
            {g.closest.utc.slice(11, -1)} UTC 相距 {fmt(g.closest.km, 3)}{' '}
            km，相对速度 {fmt(g.closest.speed, 4)} km/s。论文给出的 430.629 ±
            0.045 km 包含这个结果。
          </p>
          <p>
            纳入 {count(g.track.ckRecords[1])} 个机身姿态时刻、
            {count(g.track.ckRecords[0])} 个平台时刻、24 次曝光中点和最近点。共{' '}
            {count(g.track.sampleCount)} 个节点。位置用三次 Hermite
            插值，转动用四元数球面插值。逐段中点与 SPICE 比较，最大差约{' '}
            {fmt(g.track.maxMm, 3)} mm 和 {fmt(g.track.maxPixels, 6)}{' '}
            像素。这衡量插值误差，不代表飞行定轨精度。
          </p>
        </section>
      </div>
    </>
  )
}
export default function Pointing(p: Bindings) {
  const s = usePublicData(trackData)
  return s.data ? (
    <Player flight={s.data} {...p} />
  ) : (
    <DataWait {...s}>读取机身、平台与飞掠轨道…</DataWait>
  )
}
