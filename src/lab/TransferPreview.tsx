import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowUpRight, Pause, Play, RotateCcw } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { number } from '../orbitLabUI'
import {
  choices,
  flightClock,
  goalHash,
  origin,
  previewPlan,
  readGoal,
  readProgress,
  transferHash,
} from './maneuver'

const start = () => readGoal(location.hash)
function Diagram({
  figure,
  phase,
}: {
  figure: ReturnType<typeof previewPlan>
  phase: number
}) {
  const { departure, target, path, initial, final, radius, position } = figure
  const [x, y] = position(phase).point
  const a = radius / 0.48
  const [cx, cy] = origin
  return (
    <svg
      className="lp-space"
      viewBox="0 0 764 496"
      role="img"
      aria-label={
        '从 400 公里圆轨道升到 ' +
        figure.plan.input.target +
        ' 公里圆轨道，橙色弧线为转移路径，白点表示航天器'
      }
    >
      <path className="lp-distant" d={target.back} />
      <path className="lp-near" d={departure.back} />
      <image
        x={cx - a / 2}
        y={cy - a / 2}
        width={a}
        height={a}
        href={assetUrl('/images/lab/transfer-earth.webp')}
      />
      <path className="lp-distant" d={target.front} />
      <path className="lp-near" d={departure.front} />
      <path className="lp-arc" d={path} />
      {[initial, final].map(([x, y], i) => (
        <g key={i} className="lp-burn">
          <path d={'M' + x + ' ' + y + 'l-18 ' + (i ? -37 : 37) + 'h-22'} />
          <circle cx={x} cy={y} r={6.4} />
          <text x={x - 46} y={y + (i ? -29 : 45)} textAnchor="end">
            {i ? '02' : '01'}
          </text>
        </g>
      ))}
      <circle cx={x} cy={y} r="17" className="lp-pulse" />
      <circle cx={x} cy={y} r="7.5" className="lp-point" />
    </svg>
  )
}

export default function TransferPreview() {
  const [goal, setGoal] = useState(start)
  const [phase, setPhase] = useState(() => readProgress(location.hash))
  const [playing, play] = useState(false)
  const progress = useRef(phase)
  const figure = useMemo(() => previewPlan(goal), [goal])
  const { plan, position } = figure
  const place = position(phase)
  const go = (v: number) => {
    progress.current = v
    setPhase(v)
  }
  const seek = (v: number) => {
    play(false)
    go(v)
  }
  useEffect(() => {
    const sync = () => {
      setGoal(start())
      go(readProgress(location.hash))
      play(false)
    }
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])
  useEffect(() => {
    if (!playing) return
    const t0 = performance.now(),
      begin = progress.current
    let id = 0
    function tick(t: number) {
      const q = Math.min(100, begin + Math.max(0, t - t0) / 160)
      go(+q.toFixed(2))
      if (q >= 100) play(false)
      else id = requestAnimationFrame(tick)
    }
    const onHide = () => {
      if (document.hidden) play(false)
    }
    document.addEventListener('visibilitychange', onHide)
    id = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(id)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [playing])
  useEffect(() => {
    if (playing) return
    const hash = location.hash
    const id = window.setTimeout(() => {
      if (location.hash !== hash || hash.split('?')[0] !== '#/lab') return
      const href = goalHash(
        goal,
        new URLSearchParams(hash.split('?')[1]),
        phase,
      )
      if (hash !== href) history.replaceState(history.state, '', href)
    }, 100)
    return () => window.clearTimeout(id)
  }, [playing, goal, phase])
  const choose = (v: number) => {
    play(false)
    setGoal(v)
  }
  return (
    <section className="lp-transfer" aria-labelledby="lp-preview">
      <div className="lp-controls">
        <div className="lp-suptitle">霍曼转移　/　两次脉冲</div>
        <h2 id="lp-preview">从 400 公里出发</h2>
        <p>
          沿飞行方向加速，把远地点抬到目标高度。到达远地点后，再加速一次，把近地点也抬起来。
        </p>
        <div className="lp-goal">
          <label htmlFor="lp-altitude">目标圆轨道高度</label>
          <output htmlFor="lp-altitude">
            {number(goal, 0)} <span>km</span>
          </output>
          <input
            id="lp-altitude"
            type="range"
            min={800}
            max={35786}
            step={1}
            value={goal}
            aria-valuetext={goal + ' 公里'}
            onChange={(e) => choose(Number(e.target.value))}
          />
          <div role="group" aria-label="目标高度预设，单位为公里">
            {choices.map((h) => (
              <button
                key={h}
                aria-pressed={goal === h}
                onClick={() => choose(h)}
              >
                {number(h, 0)}
              </button>
            ))}
          </div>
        </div>
        <div className="lp-cost">
          {[plan.first, plan.second].map((v, i) => (
            <button
              key={i}
              onClick={() => seek(i * 100)}
              aria-label={
                '移到第' +
                (i + 1) +
                '次脉冲，速度增量 ' +
                number(v.deltaV * 1000, 1) +
                ' 米每秒'
              }
            >
              <span>
                <b>0{i + 1}</b>
                {i ? '远地点' : '近地点'} Δv
              </span>
              <strong>
                {number(v.deltaV * 1000, 1)} <small>m/s</small>
              </strong>
            </button>
          ))}
        </div>
        <a
          className="lp-open"
          href={transferHash({
            task: plan.input,
            angle: null,
            phase,
          })}
        >
          带入三维实验 <ArrowUpRight />
        </a>
      </div>
      <div className="lp-visual">
        <div className="lp-keys" aria-hidden="true">
          <span>起始轨道</span>
          <span>转移弧</span>
          <span>目标轨道</span>
        </div>
        <Diagram figure={figure} phase={phase} />
        <div className="lp-live">
          <span>
            当前高度 <b>{number(place.altitude, 0)}</b> km
          </span>
          <span>
            弧上速度 <b>{number(place.speed, 3)}</b> km/s
          </span>
        </div>
        <div className="lp-play">
          <button
            aria-label={playing ? '暂停转移' : '播放转移'}
            title={playing ? '暂停' : '用 16 秒重放一次转移'}
            onClick={() => {
              if (phase === 100) go(0)
              play(!playing)
            }}
          >
            {playing ? <Pause /> : phase === 100 ? <RotateCcw /> : <Play />}
          </button>
          <span>{flightClock(place.elapsed)}</span>
          <input
            type="range"
            min="0"
            max="100"
            step="0.01"
            value={phase}
            aria-label="滑行进度"
            aria-valuetext={
              flightClock(place.elapsed) +
              '，高度 ' +
              number(place.altitude, 0) +
              ' 公里'
            }
            onChange={(e) => seek(Number(e.target.value))}
          />
          <span>{flightClock(plan.guides.coastTime)}</span>
        </div>
      </div>
      <details>
        <summary>计算假设与球面图源</summary>
        <p>
          起点和终点都是地心圆轨道，二者共面。速度变化按瞬时脉冲计算，中间沿二体椭圆滑行半周。白点显示的是第一次加速后至第二次加速前的状态。高度取地心距减
          6,378.137 km，地球引力参数取 398,600.4418
          km³/s²。播放只压缩时间。前后两段轨道用正交投影绘出，地表纹理固定，不表示星下点。
        </p>
        <p>
          地表为{' '}
          <a
            href="https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/"
            target="_blank"
            rel="noreferrer"
          >
            NASA Earth Observatory / Reto Stöckli，Blue Marble 2004 年 7 月
          </a>
          ，云层取自{' '}
          <a
            href="https://science.nasa.gov/svs/high-resolution-layers-from-monsoons-wet-dry-repeat-3/"
            target="_blank"
            rel="noreferrer"
          >
            NASA SVS 4439 / NOAA CPC，2014-06-02 00:00 UTC
          </a>
          。本站将两者投影到球体并设置光照，云层透明度和临边大气为示意。
        </p>
      </details>
    </section>
  )
}
