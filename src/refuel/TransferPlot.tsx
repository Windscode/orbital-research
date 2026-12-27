import { useMemo } from 'react'
import { ArrowRight, ArrowLeft } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import {
  calculate,
  eventMass,
  lengths,
  transferSeries,
  type Settings,
} from './transfer'

export const rounded = (v: number, n = 0) =>
  (Number(v.toFixed(n)) || 0).toLocaleString('zh-CN', {
    maximumFractionDigits: n,
  })
export const signed = (v: number, n = 0) =>
  (+v.toFixed(n) > 0 ? '+' : '') + rounded(v, n)
const px = (x: number) => 50 + (x * 100) / 24 + '%'
const width = (m: number) => (100 * m) / 24 + '%'

export function Assembly({ s }: { s: Settings }) {
  const r = calculate(s)
  const floating = s.frame === 'free'
  const delta = r.shift * 100
  const docks = [
    {
      id: 'tianzhou',
      x: -lengths.ship / 2,
      name: '天舟一号',
      label: '供方',
      mass: r.donor,
    },
    {
      id: 'tiangong-2',
      x: lengths.target / 2,
      name: '天宫二号',
      label: '受方',
      mass: r.receiver,
    },
  ]
  const motion = floating ? -delta : delta
  return (
    <div className="fuel-art">
      <div className="fuel-actors">
        {docks.map((c) => (
          <div key={c.id}>
            <small>
              {c.label}　/　{c.id === 'tianzhou' ? 'TZ-1' : 'TG-2'}
            </small>
            <b>{c.name}</b>
            <span>{rounded(c.mass)} kg</span>
          </div>
        ))}
      </div>
      <div
        className="fuel-illustration"
        role="img"
        aria-label={
          '向右为正，' +
          (floating
            ? '自由漂浮参考系中组合体质心固定，对接环位移'
            : '以对接环为原点，组合体质心位移') +
          signed(motion, 2) +
          ' 厘米'
        }
      >
        <div
          className="fuel-pair"
          style={{ transform: 'translateX(' + width(r.dockX) + ')' }}
        >
          {docks.map((c) => (
            <img
              key={c.id}
              alt=""
              src={assetUrl('/images/docking/' + c.id + '.webp')}
              style={{ left: px(c.x), width: width(12) }}
            />
          ))}
          <span className="fuel-mid" />
          <span className="fuel-join">对接面</span>
          <div
            className="fuel-stream"
            style={{ left: px(-s.out), width: width(r.span) }}
          >
            <span />
            <i />
            <strong />
            <ArrowRight size={14} />
          </div>
        </div>
        <span className="fuel-center" style={{ left: px(r.centerX) }}>
          <i />
          <b>质心</b>
        </span>
        <div className="fuel-ticks">
          {[-10, -5, 0, 5, 10].map((i) => (
            <i key={i} style={{ left: px(i) }}>
              {signed(i)}
            </i>
          ))}
          <b>m</b>
        </div>
      </div>
      <div className="fuel-offset">
        <div>
          <span>{floating ? '对接面' : '组合体质心'}位移</span>
          <strong>
            {signed(motion, 2)} <small>cm</small>
          </strong>
        </div>
        <div className="fuel-zoom">
          <span>
            {s.moved === 0 ? (
              '补加前的位置'
            ) : floating ? (
              <>
                <ArrowLeft size={13} /> 朝天舟一号
              </>
            ) : (
              <>
                朝天宫二号 <ArrowRight size={13} />
              </>
            )}
          </span>
          <div>
            <b
              style={{
                left: Math.min(50, 50 + motion / 0.64) + '%',
                width: Math.abs(motion) / 0.64 + '%',
              }}
            />
            <i style={{ left: 50 + motion / 0.64 + '%' }} />
          </div>
          <small>
            <span>−32 cm</span>
            <span>0</span>
            <span>+32 cm</span>
          </small>
        </div>
      </div>
    </div>
  )
}

type CurveProps = { s: Settings; seek: (q: number) => void }
const grid = [0, 1, 2, 3, 4]
export function InertiaCurve({ s, seek }: CurveProps) {
  const { donor, receiver, out, into } = s
  const data = useMemo(
    () =>
      transferSeries({ donor, receiver, out, into, moved: 0, frame: 'dock' }),
    [donor, receiver, out, into],
  )
  const r = data[s.moved]
  const min = Math.min(...data.map((p) => p.deltaI)),
    max = Math.max(...data.map((p) => p.deltaI))
  const scale = 1.15 * (max - min) || 1
  const lo = min - 0.075 * (max - min)
  const y = (v: number) => 100 - ((v - lo) * 100) / scale
  const x = (v: number) => (v * 100) / eventMass
  const middle = r.peak > 0 && r.peak < eventMass
  const root = 2 * r.peak
  return (
    <div className="fuel-graph">
      <header>
        <span>绕质心横轴的转动惯量变化</span>
        <b>{signed(r.deltaI, 2)} kg·m²</b>
      </header>
      <div className="fuel-curve">
        <svg
          viewBox="0 0 100 100"
          aria-hidden="true"
          preserveAspectRatio="none"
        >
          {grid.map((i) => (
            <path
              key={i}
              d={'M0 ' + i * 25 + 'H100'}
              stroke="currentColor"
              opacity=".18"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <path
            d={'M0 ' + y(0) + 'H100'}
            stroke="currentColor"
            strokeDasharray="4 3"
            vectorEffect="non-scaling-stroke"
          />
          <polyline
            points={data.map((p) => x(p.q) + ',' + y(p.deltaI)).join(' ')}
            fill="none"
            stroke="var(--fuel-line)"
            strokeWidth="2.4"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {[0, 2, 4].map((t) => (
          <span className="fuel-axis-y" key={t} style={{ top: t * 25 + '%' }}>
            {rounded((1 - t * 0.25) * scale + lo, 1)}
          </span>
        ))}
        {[0, 50, 100, 150, 200, 250].map((q) => (
          <span key={q} className="fuel-axis-x" style={{ left: x(q) + '%' }}>
            {q}
          </span>
        ))}
        <div className="fuel-seek" style={{ left: x(s.moved) + '%' }}>
          <i style={{ top: y(r.deltaI) + '%' }} />
        </div>
        <input
          type="range"
          aria-label="沿惯量曲线查看已转移质量"
          aria-valuetext={
            s.moved + ' kg，惯量变化 ' + signed(r.deltaI, 2) + ' kg·m²'
          }
          min={0}
          max={eventMass}
          value={s.moved}
          onChange={(e) => seek(e.currentTarget.valueAsNumber)}
        />
      </div>
      <span>转移量 / kg</span>
      <p>
        {middle ? (
          <>
            当质心经过两箱中点时，变化量达到最大值，对应{' '}
            <button onClick={() => seek(Math.round(r.peak))}>
              约 {rounded(r.peak, 1)} kg
            </button>
            。
            {root <= eventMass && (
              <>
                转移到{' '}
                <button onClick={() => seek(Math.round(root))}>
                  {rounded(root, 1)} kg
                </button>{' '}
                时，转动惯量又回到初始值。
              </>
            )}
          </>
        ) : r.peak <= 0 ? (
          '质心从两箱中点或其右侧出发，向右移动。每一小份转移都会使绕质心横轴的转动惯量减小。'
        ) : (
          '质心尚未越过两箱中点。切换到“惯量转折点”，再观察曲线斜率。'
        )}
      </p>
    </div>
  )
}
