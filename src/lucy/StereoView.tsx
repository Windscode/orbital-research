import { useEffect, useMemo, useRef } from 'react'
import { ArrowRight, Check, RotateCcw } from 'lucide-react'
import { usePublicData } from '../usePublicData'
import { maskData, pdf } from './data'
import { add, dot, norm, scale, sub, unit, type XY, type V3 } from './imaging'
import {
  directions,
  triangulate,
  orthogonal,
  fitCsv,
  type FitInput,
  type Crop,
  type Solution,
} from './stereo'
import { fmt, signed, count, timeLabel, type Bindings } from './session'
import { DataWait, Export, Metric, External, Inspector } from './Common'
import './stereo.css'

type Row = Solution['rows'][number]
function Patch({
  crop,
  row,
  secondary = false,
  threshold,
}: {
  crop: Crop
  row: Row
  secondary?: boolean
  threshold: number
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [x, y, w, h] = crop.rect
  const chosen = secondary ? row.secondary : row.primary
  const [u, v] = secondary ? row.target : chosen.center
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const img = ctx.createImageData(w, h),
      d = img.data
    for (let i = 0; i < crop.dn.length; i++) {
      const s = crop.dn[i],
        k = 4 * i,
        ok = s >= threshold
      const l = Math.sqrt(Math.max(0, s / row.frame.high))
      d[k] = ok ? 45 + 155 * l : 74 * l
      d[k + 1] = ok ? 125 + 120 * l : 67 * l
      d[k + 2] = ok ? 125 + 100 * l : 66 * l
      d[k + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
  }, [crop, row.frame.high, threshold, w, h])
  const factor = Math.max(w, h) / 230
  const move = ([u, v]: XY) =>
    'translate(' +
    (u - x + 0.5) +
    ' ' +
    (v - y + 0.5) +
    ') scale(' +
    factor +
    ')'
  return (
    <figure>
      <div className="lu-mask" style={{ aspectRatio: w / h }}>
        <canvas
          ref={ref}
          width={w}
          height={h}
          aria-label={
            (secondary ? '卫星' : '主星') +
            '的光照区，' +
            chosen.n +
            ' 个入选像元'
          }
        />
        <svg viewBox={'0 0 ' + w + ' ' + h} aria-hidden="true">
          <g
            transform={move([u, v])}
            stroke="#092a32"
            fill="none"
            strokeWidth="5"
          >
            <path d="M-13 0H-2M2 0H13M0 -13V-2M0 2V13" />
            <path
              d="M-13 0H-2M2 0H13M0 -13V-2M0 2V13"
              stroke="white"
              strokeWidth="2"
            />
          </g>
          {secondary && (
            <g transform={move(row.predicted)}>
              <circle r="5.4" fill="none" stroke="#411f1a" strokeWidth="4" />
              <circle r="5.4" fill="none" stroke="#ff9150" strokeWidth="2.2" />
            </g>
          )}
        </svg>
      </div>
      <figcaption>
        <b>{secondary ? 'Selam' : 'Dinkinesh'}</b>
        <span>
          {w} × {h} px
        </span>
      </figcaption>
      <small>
        {fmt(u)}, {fmt(v)} <em>{count(chosen.n)} 点</em>
      </small>
    </figure>
  )
}
function SightLines({ sol, pick }: { sol: Solution; pick: number }) {
  const a = sol.rows[5].v,
    b = sol.rows.at(-1)!.v
  const xAxis = b,
    yAxis = unit(orthogonal(b, a))
  const project = (p: V3): XY => [dot(p, xAxis), -dot(p, yAxis)]
  const used = sol.rows.filter((r) => r.used)
  const half = Math.max(
    10,
    5 * Math.ceil((Math.max(...used.map((r) => r.residualM)) * 1.25) / 5),
  )
  const factor = 94 / half
  return (
    <div className="lu-rays">
      <svg
        viewBox="0 0 420 230"
        role="img"
        aria-label="将卫星视线投影至两条参考视线张成的平面，原点为当前最小二乘解"
      >
        <defs>
          <clipPath id="lu-bounds">
            <rect x="5" y="4" width="410" height="222" />
          </clipPath>
        </defs>
        <g clipPath="url(#lu-bounds)">
          <path
            d="M210 4V226M5 115H415"
            stroke="#aebfbd"
            strokeDasharray="3 4"
          />
          <circle
            cx="210"
            cy="115"
            r={94}
            fill="none"
            stroke="#cdd6d3"
            strokeDasharray="5 3"
          />
          {used.map((r) => {
            const [x, y] = project(
              scale(
                orthogonal(r.v, add(r.origin, sol.coordinates)),
                -1000 * factor,
              ),
            )
            const [u, v] = project(r.v)
            return (
              <g key={r.id}>
                <line
                  x1={210 + x - 460 * u}
                  y1={115 + y - 460 * v}
                  x2={210 + x + 460 * u}
                  y2={115 + y + 460 * v}
                  stroke={
                    r.id === pick
                      ? '#c35425'
                      : r.frame.time < 0
                        ? '#1e7673'
                        : '#3e577e'
                  }
                  strokeWidth={r.id === pick ? 2.5 : 1.3}
                  opacity={r.id === pick ? 1 : 0.79}
                />
                <circle
                  cx={210 + x}
                  cy={115 + y}
                  r={r.id === pick ? 4 : 2}
                  fill={r.id === pick ? '#c35425' : '#173741'}
                />
              </g>
            )
          })}
          <circle
            cx="210"
            cy="115"
            r="5.5"
            fill="white"
            stroke="#22343d"
            strokeWidth="2"
          />
        </g>
        <path
          d="M18 201v7h94v-7"
          fill="none"
          stroke="#34464e"
          strokeWidth="1.5"
        />
        <text x="65" y="195" fontSize="13" textAnchor="middle" fill="#34464e">
          {half} m
        </text>
      </svg>
    </div>
  )
}
function Solver({ g, v, change, areas }: Bindings & { areas: FitInput[] }) {
  const { threshold, flux, ids, dx, dy } = v
  const all = areas.map((a) => a.frame.id)
  const recipes = [
    all,
    all.slice(0, 6),
    all.slice(6),
    [3604, 3607],
    [3607, 3694],
  ]
  const rays = useMemo(
    () => directions(g, areas, threshold, flux),
    [g, areas, threshold, flux],
  )
  const sol = triangulate(rays, ids, dx, dy)
  const base = dx || dy ? triangulate(rays, ids) : sol
  const displacement = norm(sub(sol.coordinates, base.coordinates)) * 1000
  const perturbation =
    norm(sub(triangulate(rays, ids, 0, 1).coordinates, base.coordinates)) * 1000
  const row = sol.rows.find((r) => r.id === v.pick)!
  const other = sol.rows.filter((r) => !r.used)
  const check = other.length
    ? Math.sqrt(other.reduce((s, r) => s + r.residualM ** 2, 0) / other.length)
    : NaN
  const selected = areas.find((a) => a.frame.id === v.pick)!
  function toggle(r: Row) {
    const ids = all.filter((n) => (n === r.id ? !r.used : v.ids.includes(n)))
    if (ids.length >= 2) change({ ids, pick: r.id })
  }
  return (
    <>
      <div className="lu-hero">
        <section className="lu-dark lu-stereo">
          <header className="lu-between">
            <div>
              <span className="lu-kicker">L’LORRI　/　#{v.pick}</span>
              <h2>从亮面选出两个中心</h2>
            </div>
            <button
              onClick={() =>
                change({
                  section: 'flyby',
                  frame: v.pick,
                  crop: 'focus',
                  points: [],
                })
              }
            >
              看整帧 <ArrowRight />
            </button>
          </header>
          <div className="lu-mask-grid">
            <Patch row={row} crop={selected.primary} threshold={threshold} />
            <Patch
              row={row}
              crop={selected.secondary}
              threshold={threshold}
              secondary
            />
          </div>
          <p>青色像元达到分割阈值。白十字为输入，橙圈为预测。两图各自放大。</p>
          <div className="lu-picker">
            {all.map((n) => (
              <button
                key={n}
                aria-pressed={v.pick === n}
                onClick={() => change({ pick: n })}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="lu-limit">
            <label>
              阈值{' '}
              <input
                type="range"
                min="30"
                max="160"
                aria-label="分割阈值"
                value={threshold}
                onChange={(e) => change({ threshold: +e.target.value })}
              />
              <b>{threshold} DN</b>
            </label>
            <div className="lu-segment">
              <button
                aria-pressed={!flux}
                onClick={() => change({ flux: false })}
              >
                等面积
              </button>
              <button
                aria-pressed={flux}
                onClick={() => change({ flux: true })}
              >
                按亮度
              </button>
            </div>
          </div>
        </section>
        <Inspector>
          <span className="lu-kicker">J2000　/　{ids.length} 帧共同估计</span>
          <h2>两颗小行星相距多远？</h2>
          <strong className="lu-big">
            {fmt(sol.length, 4)} <small>km</small>
          </strong>
          <p>
            由亮面中心估计。论文根据形状中心给出 <b>3.11 ± 0.05 km</b>
            ，两者定义不同。
          </p>
          <div className="lu-switch">
            {recipes.map((set, i) => (
              <button
                key={i}
                aria-pressed={ids.join() === set.join()}
                onClick={() =>
                  change({
                    ids: set,
                    pick: i === 0 ? 3607 : set.at(-1)!,
                    dx: 0,
                    dy: 0,
                  })
                }
              >
                {
                  ['全部九帧', '接近六帧', '飞离三帧', '相邻两帧', '跨越两帧'][
                    i
                  ]
                }
              </button>
            ))}
          </div>
          <dl className="lu-metrics">
            <Metric name="拟合 RMS" value={fmt(sol.rmsM)} unit="m" />
            <Metric name="条件数" value={fmt(sol.condition, 1)} />
            <Metric
              name="留出 RMS"
              value={fmt(check)}
              unit={other.length ? 'm' : ''}
            />
          </dl>
          <p className="lu-caption">
            沿探测器 y 轴移动 #{sol.last} 的卫星中心 1 px，估计的三维位置会移动{' '}
            <b>{fmt(perturbation, 1)} m</b>。试试只用飞离三帧。
          </p>
          <button
            className="lu-go"
            onClick={() =>
              change({ dx: 0, dy: dy === 1 ? 0 : 1, pick: sol.last })
            }
          >
            {dy === 1 ? '撤销移动' : '向下移动一个像素'} <ArrowRight />
          </button>
        </Inspector>
      </div>
      <section className="lu-diagnostic">
        <div>
          <div className="lu-between">
            <h2>视线在哪里相交？</h2>
            <button
              className="lu-plain"
              onClick={() =>
                change({
                  ids: all,
                  pick: 3607,
                  threshold: 50,
                  flux: false,
                  dx: 0,
                  dy: 0,
                })
              }
            >
              <RotateCcw />
              恢复初值
            </button>
          </div>
          <SightLines sol={sol} pick={v.pick} />
          <p className="lu-caption">
            白圈是解，实点是各视线上离解最近的点。图沿 #3607 与 #3694
            两条视线张成的平面投影。青线为接近，蓝线为飞离。
            {row.used ? '橙线标出当前帧。' : '当前帧未参加拟合。'}
          </p>
        </div>
        <div>
          <h2>小残差能换来可靠的深度吗？</h2>
          <p>
            视线接近平行时，沿视线移动很远，离各条直线的距离也可能变化不大。条件数越大，这种方向差异越明显。试着改变最晚入选帧{' '}
            <b>#{sol.last}</b> 的中心，再看留出帧的残差。
          </p>
          <div className="lu-steps">
            {(['dx', 'dy'] as const).map((k) => (
              <div key={k}>
                <span>{k === 'dx' ? '水平' : '垂直'}</span>
                {[-1, 0, 1].map((n) => (
                  <button
                    key={n}
                    aria-label={(k === 'dx' ? '水平' : '垂直') + n + ' 像素'}
                    aria-pressed={v[k] === n}
                    onClick={() => change({ [k]: n, pick: sol.last })}
                  >
                    {signed(n, 0)}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <p className="lu-result">
            位移 <b>{fmt(displacement, 2)} m</b>　间距变化{' '}
            <b>{signed((sol.length - base.length) * 1000, 2)} m</b>
          </p>
          <p className="lu-caption">
            相对当前选帧、阈值和权重下的无扰动解。位置向量的变化与向量长度的变化可以相差很大。
          </p>
        </div>
      </section>
      <section className="lu-table">
        <header className="lu-between">
          <h2>逐帧检验</h2>
          <Export file="selam" get={() => fitCsv(sol, v)} />
        </header>
        <p>
          勾选至少两帧参与拟合，其余留作检验。选中编号可查看上方像元。每一行的残差都是三维点到观测视线的最短距离。
        </p>
        <div tabIndex={0} role="region" aria-label="逐帧拟合及留出检验">
          <table>
            <thead>
              <tr>
                <th>入选</th>
                <th>帧号</th>
                <th>UTC</th>
                <th>距离 / km</th>
                <th>相位角</th>
                <th>横向间距 / km</th>
                <th>预测减输入 / px</th>
                <th>残差 / m</th>
              </tr>
            </thead>
            <tbody>
              {sol.rows.map((r) => (
                <tr key={r.id} data-pick={r.id === v.pick}>
                  <td>
                    <button
                      aria-label={'将 ' + r.id + ' 用于拟合'}
                      aria-pressed={r.used}
                      disabled={r.used && ids.length === 2}
                      onClick={() => toggle(r)}
                    >
                      {r.used ? <Check /> : '—'}
                    </button>
                  </td>
                  <td>
                    <button
                      aria-pressed={r.id === v.pick}
                      aria-label={'检查 ' + r.id + ' 的中心'}
                      onClick={() => change({ pick: r.id })}
                    >
                      {r.id}
                    </button>
                  </td>
                  <td>{timeLabel(r.frame)}</td>
                  <td>{fmt(r.frame.rangeKm, 2)}</td>
                  <td>{fmt(r.frame.phase, 1)}°</td>
                  <td>{fmt(r.transverseKm, 3)}</td>
                  <td>{r.delta.map((z) => signed(z, 2)).join(' , ')}</td>
                  <td>{fmt(r.residualM, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div className="lu-reading">
        <section>
          <h3>如何从两个亮斑得到一个向量</h3>
          <p>
            在九幅轮廓分离且没有切边的曝光中，先框出主星与卫星。只用质量位为零的完整精度读数。入选像元每点权重取
            1 或该点 DN。每个中心通过 FITS 的 TAN-SIP 变换给出一条单位视线。
          </p>
          <p>
            记主星、卫星方向为 u、v，主星距离为
            R。以主星为局部原点，假设卫星相对位置 z 在十分钟内固定。求使各帧 ‖(I
            − vvᵀ)(Ru + z)‖² 之和最小的
            z。条件数取叠放后的投影矩阵最大与最小奇异值之比。
          </p>
          <p className="lu-vector">
            J2000　({sol.coordinates.map((n) => fmt(n, 4)).join(', ')}) km
          </p>
        </section>
        <section>
          <h3>还差哪几步才能测轨道？</h3>
          <p>
            相位角、地形和遮挡改变亮面中心，共同的指向偏移也未完全消除。按 52.67
            小时的周期估计，首末帧间卫星可绕过约 1.17°，对应约 63 m
            弧长。固定位置只适合做交会练习。
          </p>
          <p>
            表中横向间距等于夹角乘以主星距离，短于真实间距也很常见。要估计轨道还需拟合轮廓、旋转和各帧的时刻，评估标定误差。
          </p>
          <External href={pdf + '#page=3'}>论文中的形状中心间距</External>
        </section>
      </div>
    </>
  )
}
export default function StereoView(p: Bindings) {
  const s = usePublicData(maskData)
  return s.data ? (
    <Solver {...p} areas={s.data} />
  ) : (
    <DataWait {...s}>读取九次曝光的 18 个分析窗口…</DataWait>
  )
}
