import { ArrowLeft, ArrowRight } from 'lucide-react'
import { arc, wedge, chartStep } from './plot'
import { bandLabel, short, windowLabel } from './settings'
import type { PolarContext } from './PulseChart'

export function Azimuth({ s, adjust, data, result }: PolarContext) {
  const { angles, missing, summary } = result
  const selected = angles[s.sector]
  const values = angles.map((a) => a.net)
  const max = Math.max(0, ...values),
    min = Math.min(0, ...values)
  const step = Math.max(1, Math.ceil((max - min) / 40) * 10)
  const low = Math.floor(min / step),
    high = Math.max(low + 1, Math.ceil(max / step))
  const radius = (v: number) => 13 + (100 * (v / step - low)) / (high - low)
  const ticks = Array.from(
    { length: high - low + 1 },
    (_, i) => (low + i) * step,
  )
  const change = (delta: number) =>
    adjust({ sector: (s.sector + 24 + delta) % 24 })
  const valid = summary.on - missing.on
  return (
    <section className="po-chapter" id="po-angles">
      <header className="po-lead">
        <span>04　/　散射方位</span>
        <h2>能量之外，还有方向</h2>
        <p>
          先找沉积能量最大的闪烁棒，再在与它不相邻的棒中找出能量最高的一根。两根棒在探测器平面上的连线给出散射方位
          φ。只触发一根、只有相邻棒触发，或读数超量程时，都可能缺少这个角度。
        </p>
      </header>
      <div className="po-azimuth">
        <div className="po-rose">
          <div className="po-rosetitle">
            <span>仪器平面　/　φ</span>
            <span>每扇区 15°</span>
          </div>
          <svg
            viewBox="-145 -138 290 276"
            role="slider"
            aria-label="选择仪器散射方位角扇区"
            tabIndex={0}
            aria-valuemin={0}
            aria-valuemax={345}
            aria-valuenow={selected.lo}
            aria-valuetext={
              selected.lo +
              ' 至 ' +
              selected.hi +
              ' 度，净计数 ' +
              short(selected.net)
            }
            onKeyDown={(e) => {
              if (e.ctrlKey || e.metaKey || e.altKey) return
              const sector = chartStep(s.sector, e.key, 1, [0, 23])
              if (sector !== null) {
                e.preventDefault()
                adjust({ sector })
              }
            }}
          >
            <circle r="113" fill="#222039" />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
              const [x, y] = arc(128, a),
                [x0, y0] = arc(113, a)
              return (
                <g key={a}>
                  <line x2={x0} y2={y0} stroke="#8483ac" opacity=".33" />
                  <text x={x} y={y} textAnchor="middle" dy="3.5">
                    {a}°
                  </text>
                </g>
              )
            })}
            {angles.map((v, i) => (
              <path
                d={wedge(v.lo + 0.6, v.hi - 0.6, radius(0), radius(v.net))}
                key={i}
                fill={
                  i === s.sector ? '#ffb56c' : v.net < 0 ? '#65b4d8' : '#b4a5ff'
                }
              />
            ))}
            {ticks.map((t) => (
              <circle
                r={radius(t)}
                key={t}
                fill="none"
                stroke={t === 0 ? '#f7f3ff' : '#dad2ff'}
                strokeWidth={t === 0 ? 1 : 0.6}
                opacity={t === 0 ? 0.9 : 0.37}
              />
            ))}
            <path
              d={wedge(selected.lo, selected.hi, 8, 115)}
              fill="#ffac5a18"
              stroke="#ffb56c"
              strokeWidth=".75"
            />
            {angles.map((b, i) => (
              <path
                key={i}
                className="po-sector"
                fill="transparent"
                d={wedge(b.lo, b.hi, 2, 117)}
                onClick={() => adjust({ sector: i })}
              >
                <title>
                  {b.lo}°–{b.hi}°，净计数 {short(b.net)}
                </title>
              </path>
            ))}
          </svg>
          <p>
            白圈为零，沿半径每格 {short(step, 0)} 次。
            {min < 0 ? '蓝色向内表示负净值。' : ''}
          </p>
        </div>
        <div className="po-angle-copy">
          <p>
            {windowLabel(s.signal)} s　/　{bandLabel(data.bands, s.band)} keV
          </p>
          <h3>多少次触发能确定方位？</h3>
          <div className="po-share">
            <b>
              {summary.on ? short((100 * valid) / summary.on) + '%' : '无触发'}
            </b>
            <span>
              有方位 {short(valid, 0)} 次<br />
              无方位 {short(missing.on, 0)} 次
            </span>
          </div>
          <div className="po-sector-pick">
            <button onClick={() => change(-1)} aria-label="上一扇区">
              <ArrowLeft />
            </button>
            <span>
              {selected.lo}°–{selected.hi}°
            </span>
            <button onClick={() => change(1)} aria-label="下一扇区">
              <ArrowRight />
            </button>
          </div>
          <dl>
            <div>
              <dt>本扇区触发</dt>
              <dd>{short(selected.on, 0)}</dd>
            </div>
            <div>
              <dt>预计本底</dt>
              <dd>{short(selected.expected)}</dd>
            </div>
            <div>
              <dt>净计数</dt>
              <dd>
                {short(selected.net)} ± {short(selected.sigma)}
              </dd>
            </div>
          </dl>
          <p>
            0° 沿仪器 x 轴，与飞行方向垂直。全表中的 {data.audit.wrapped} 条
            360° 记录并入首扇区，标成 −1 的记录保留在无方位组。
          </p>
        </div>
      </div>
      <div className="po-compare-note">
        <p>
          <b>能从花瓣形状读出偏振度吗？</b>　本次入射方向偏离仪器轴线
          67.2°。即使入射光没有偏振，仪器几何和倾斜照射也会改变方位分布。这里只复核仪器坐标中的净计数。能量响应无法替代完整的偏振响应，后者还要结合入射谱、姿态和系统误差建模。
        </p>
      </div>
    </section>
  )
}
