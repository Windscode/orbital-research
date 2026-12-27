import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { short } from './settings'
import { mostLikely, responseMap, comptonPath } from './analysis'
import type { PolarContext } from './PulseChart'
import { percent } from './plot'

const assembly = [
  [
    '闪烁棒',
    'EJ-248M 塑料将沉积能量转换成可见光。每根长 176 mm，主体截面 5.8 × 5.8 mm，两端各用 4 mm 收窄到 5 mm 见方。为便于观察，省略反射膜。',
    0.283,
  ],
  [
    '格栅',
    '前后两张带孔的格栅固定 64 根棒，让棒端对准光电倍增管的阴极单元。图中两端的格栅均已移开。',
    0.561,
  ],
  [
    '光学垫',
    '厚 0.7 mm 的透明耦合垫把棒端接到光电倍增管。光可以横向扩散到相邻通道，标定时需要处理串扰。',
    0.62,
  ],
  [
    '光电倍增管',
    '一只多阳极光电倍增管读取 8 × 8 个位置，把闪烁光转成电子并放大。这里省略了管内的倍增极。',
    0.735,
  ],
  [
    '前端电子学',
    '模块触发后读取各通道，中央触发系统组织事件。电子学读出期间存在死时间。板卡、连接和后盖取示意形状。',
    0.878,
  ],
] as const
export function ModuleParts() {
  const [active, pick] = useState(0)
  return (
    <div className="po-module">
      <div>
        <img
          src={assetUrl('/images/polar/module.webp')}
          loading="lazy"
          width="1600"
          height="602"
          alt="从左向右，前格栅、64 根收窄的棒、后格栅、耦合垫、倍增管、前端板卡与后盖"
        />
        <i style={{ left: percent(assembly[active][2]) }} />
      </div>
      <div>
        <h3>一个模块的读出链</h3>
        <div className="po-parts" role="group" aria-label="选择天极模块部件">
          {assembly.map(([name], i) => (
            <button key={i} aria-pressed={active === i} onClick={() => pick(i)}>
              {name}
            </button>
          ))}
        </div>
        <p>{assembly[active][1]}</p>
        <a
          href="https://arxiv.org/pdf/1709.07191#page=8"
          target="_blank"
          rel="noreferrer"
        >
          部件次序据 Produit 等，图 2
        </a>
      </div>
    </div>
  )
}

const steps = [0, 0.001, 0.005, 0.02, 0.1, 0.3, 1]
const palette = [
  [20, 20, 42],
  [47, 52, 106],
  [79, 77, 165],
  [150, 98, 204],
  [221, 107, 148],
  [255, 166, 94],
  [255, 244, 168],
]
function tone(p: number | null) {
  if (p === null) return '#080b12'
  const k = Math.min(5, Math.max(0, steps.filter((n) => n < p).length - 1))
  const a = (p - steps[k]) / (steps[k + 1] - steps[k])
  return (
    'rgb(' +
    palette[k]
      .map((x, i) => Math.round(x + (palette[k + 1][i] - x) * a))
      .join(',') +
    ')'
  )
}
type Props = Pick<PolarContext, 'data' | 's' | 'adjust'>
function Matrix({ data, s, adjust }: Props) {
  const rows = useMemo(() => responseMap(data), [data])
  const selected = rows[s.incident / 5 - 1]
  const peak = mostLikely(selected)
  const k = s.channel < 0 ? peak : s.channel
  const channel = k === null ? null : selected.bins[k]
  const ref = useRef<HTMLCanvasElement>(null)
  const pointer = useRef<number | null>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    rows.forEach((row, j) =>
      row.bins.forEach((b, i) => {
        ctx.fillStyle = tone(b.probability)
        ctx.fillRect(j, 29 - i, 1, 1)
      }),
    )
  }, [rows])
  function hit(e: PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const incident =
      5 *
      Math.min(
        150,
        1 + Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * 150)),
      )
    const channel =
      29 -
      Math.min(
        29,
        Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * 30)),
      )
    adjust({ incident, channel })
  }
  function next(delta: number) {
    adjust({ channel: Math.max(0, Math.min(29, (k ?? 0) + delta)) })
  }
  const modal = peak === null ? null : selected.bins[peak]
  const ceiling = modal?.probability ?? 1
  return (
    <div className="po-response">
      <div className="po-matrix">
        <div className="po-matrix-title">
          <h3>能量响应</h3>
          <span>重建能量 / keV ↑</span>
        </div>
        <div
          className="po-field"
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return
            pointer.current = e.pointerId
            e.currentTarget.setPointerCapture(e.pointerId)
            hit(e)
          }}
          onPointerMove={(e) => {
            if (pointer.current === e.pointerId) hit(e)
          }}
          onLostPointerCapture={() => {
            pointer.current = null
          }}
          role="img"
          aria-label="150 个入射能量道，每一列为已探测条件下的重建能量分布，可用下方两个滑块读数"
        >
          <canvas ref={ref} width="150" height="30" />
          {[2.5, 252.5, 502.5, 752.5].map((n) => (
            <span
              key={n}
              className="po-m-y"
              style={{ bottom: percent((n - 2.5) / 750) }}
            >
              {n}
            </span>
          ))}
          {[5, 150, 300, 450, 600, 750].map((n) => (
            <span
              key={n}
              className="po-m-x"
              style={{ left: percent((n - 2.5) / 750) }}
            >
              {n}
            </span>
          ))}
          <i
            className="po-m-column"
            style={{ left: percent((s.incident - 2.5) / 750) }}
          />
          {k !== null && (
            <i className="po-m-row" style={{ bottom: percent(k / 30) }} />
          )}
        </div>
        <div className="po-mapkey">
          <span>条件概率</span>
          <div>
            <div
              style={{
                background:
                  'linear-gradient(90deg,' + steps.map(tone).join(',') + ')',
              }}
            />
            <div>
              {steps.map((n) => (
                <span key={n}>{n * 100}</span>
              ))}
            </div>
          </div>
          <span>%</span>
        </div>
        <label>
          入射道中心 <b>{s.incident} keV</b>
          <input
            type="range"
            aria-label="入射能量道中心"
            min="5"
            max="750"
            step="5"
            value={s.incident}
            aria-valuetext={s.incident + ' keV'}
            onChange={(e) => adjust({ incident: +e.target.value, channel: -1 })}
          />
        </label>
      </div>
      <div className="po-rmf">
        <div>
          <span>入射道的有效面积</span>
          <strong>
            {short(selected.area, 3)} <small>cm²</small>
          </strong>
        </div>
        <div className="po-slice">
          {selected.bins.map((b, i) => (
            <i
              key={i}
              className={k === i ? 'picked' : ''}
              style={{ height: percent((b.probability ?? 0) / ceiling) }}
            />
          ))}
        </div>
        <div className="po-slice-edge">
          <span>2.5</span>重建能量 / keV<span>752.5</span>
        </div>
        <div className="po-picker">
          <button
            aria-label="上一重建能量组"
            disabled={k === null || k === 0}
            onClick={() => next(-1)}
          >
            <ChevronLeft />
          </button>
          <div>
            {channel
              ? '[' + channel.lo + ', ' + channel.hi + ') keV'
              : '无有效面积'}
          </div>
          <button
            aria-label="下一重建能量组"
            disabled={k === null || k === 29}
            onClick={() => next(1)}
          >
            <ChevronRight />
          </button>
        </div>
        <input
          type="range"
          aria-label="重建能量组"
          min="0"
          max="29"
          value={k ?? 0}
          disabled={peak === null}
          aria-valuetext={
            channel ? channel.lo + ' 至 ' + channel.hi + ' keV' : '未定义'
          }
          onChange={(e) => adjust({ channel: +e.target.value })}
        />
        <dl>
          <div>
            <dt>面积贡献</dt>
            <dd>{short(channel?.area ?? 0, 3)} cm²</dd>
          </div>
          <div>
            <dt>已探测条件下的概率</dt>
            <dd>
              {channel?.probability != null
                ? short(channel.probability * 100, 2) + '%'
                : '未定义'}
            </dd>
          </div>
        </dl>
        {modal ? (
          <button className="po-text" onClick={() => adjust({ channel: -1 })}>
            定位概率最高组　{modal.lo}–{modal.hi} keV
          </button>
        ) : (
          <p>5 和 10 keV 两个入射道的有效面积为零，不能作条件归一化。</p>
        )}
      </div>
    </div>
  )
}

function Compton({ s, adjust }: Pick<Props, 's' | 'adjust'>) {
  const { ray, electron, recoil, scattered, edge } = comptonPath(
    s.incident,
    s.theta,
  )
  const tip = (v: number[], r: number) => ({ x2: v[0] * r, y2: v[1] * r })
  return (
    <div className="po-compton">
      <figure>
        <svg
          viewBox="-157 -106 277 200"
          role="img"
          aria-label={
            '散射角 ' +
            s.theta +
            ' 度的单次康普顿散射，反冲电子动能 ' +
            short(recoil, 2) +
            ' keV'
          }
        >
          <defs>
            {['#bcb2ff', '#fdb567'].map((color, i) => (
              <marker
                key={i}
                id={'po-tip' + i}
                markerWidth="5"
                markerHeight="5"
                orient="auto"
                refX="4"
                refY="2.5"
              >
                <path fill={color} d="M0 0L5 2.5L0 5Z" />
              </marker>
            ))}
          </defs>
          <circle r="80" fill="none" stroke="#514764" strokeDasharray="2 4" />
          <g fill="none" strokeWidth="2.3" strokeLinecap="round">
            <path d="M-148 0H-7" stroke="#bcb2ff" markerEnd="url(#po-tip0)" />
            <path d="M7 0H92" stroke="#514764" strokeDasharray="2 5" />
            <line
              x1="0"
              y1="0"
              {...tip(ray, 90)}
              stroke="#bcb2ff"
              markerEnd="url(#po-tip0)"
            />
            {electron && (
              <line
                x1="0"
                y1="0"
                {...tip(electron, 72)}
                stroke="#fdb567"
                markerEnd="url(#po-tip1)"
              />
            )}
            <path
              d={'M30 0A30 30 0 0 0 ' + 30 * ray[0] + ' ' + 30 * ray[1]}
              stroke="#e5def7"
              strokeWidth="1.3"
            />
          </g>
          <circle r="4" fill="#fff" />
          <text x="-145" y="-12">
            γ　{s.incident} keV
          </text>
          <text x="-145" y="-82">
            θ = {s.theta}°
          </text>
        </svg>
        <figcaption>单次散射 · 箭头只表示方向</figcaption>
      </figure>
      <div>
        <h3>一次相互作用能留下多少能量？</h3>
        <p>
          设入射光子在一根棒中与静止自由电子发生一次康普顿散射。如果反冲电子就地停下、光子逃逸，就只留下电子的动能。拖动上方入射能量或下方散射角，比较两者的能量分配。
        </p>
        <label>
          光子偏转角 θ <b>{s.theta}°</b>
          <input
            min="0"
            max="180"
            type="range"
            value={s.theta}
            aria-label="康普顿散射角"
            aria-valuetext={s.theta + ' 度'}
            onChange={(e) => adjust({ theta: +e.target.value })}
          />
        </label>
        <dl>
          <div>
            <dt>散射光子</dt>
            <dd>{short(scattered, 2)} keV</dd>
          </div>
          <div>
            <dt>反冲电子</dt>
            <dd>{short(recoil, 2)} keV</dd>
          </div>
        </dl>
        <p>
          当 θ 达到 180°，反冲电子动能达到 {short(edge, 2)}{' '}
          keV。实际响应还包括多次相互作用、能量阈值和测量展宽。θ
          与探测器平面的散射方位 φ 含义不同。
        </p>
        <button
          className="po-text"
          onClick={() => adjust({ incident: 200, theta: 90, channel: -1 })}
        >
          回到 200 keV、90°
        </button>
      </div>
    </div>
  )
}

export function Response(props: Props) {
  return (
    <section className="po-chapter" id="po-response">
      <header className="po-lead">
        <span>03　/　仪器响应</span>
        <h2>200 keV 进来，读到多少？</h2>
        <p>
          沿响应图的一列看下去。假设进入的是 200 keV
          附近的光子，已被探测的事件中，约 41% 重建在 52.5 至 77.5
          keV。这张图来自此次爆发的能量响应文件，独立于上方的时间窗。
        </p>
      </header>
      <ModuleParts />
      <Matrix {...props} />
      <p className="po-caption">
        横轴由 150 个相隔 5 keV
        的入射道组成，纵轴每五个重建道合成一组。点选矩阵，或用滑块逐道核对。颜色为给定入射道且已被探测时的条件概率，柱形按该列最高概率缩放。
      </p>
      <Compton {...props} />
      <details className="po-detail">
        <summary>从有效面积到条件概率</summary>
        <div>
          <p>
            对一个入射能量道，将 ROOT 文件中 <code>rsp</code>{' '}
            的各重建道面积相加得到有效面积 A，每组面积除以 A
            得到条件概率。这里把文件的入射轴转到屏幕横向，使用文件所列 2.5–752.5
            keV
            边界。颜色按图例各节点分段插值。响应依赖源方向和仪器状态，这些数值不能直接反推出射线源能谱。
          </p>
          <p>
            对静止自由电子，散射光子能量 E′ = E / [1 + E (1 − cos θ) /
            (mₑc²)]。反冲电子动能为 E − E′。计算采用{' '}
            <a
              href="https://physics.nist.gov/cgi-bin/cuu/Value?mec2mev"
              target="_blank"
              rel="noreferrer"
            >
              CODATA 2022
            </a>{' '}
            的电子静能 510.99895069 keV。可对照{' '}
            <a
              href="https://courses.physics.illinois.edu/npre441/sp2020/lctr%20notes/lecture_chapter4_2020_interaction_photons.pdf#page=13"
              target="_blank"
              rel="noreferrer"
            >
              伊利诺伊大学的散射运动学讲义
            </a>
            。
          </p>
        </div>
      </details>
    </section>
  )
}
