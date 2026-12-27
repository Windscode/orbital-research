import {
  useMemo,
  useState,
  useEffect,
  useRef,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { rows, bins, used, clamped, label, timeBounds, type Product, type Row } from './archive'
import type { Comparison } from './solver'
import type { View } from './view'

export type Controls = {
  p: Product
  v: View
  row: Row
  result: Comparison
  change: (d: Partial<View>) => void
}
export const species = ['电子 e⁻', '氢负离子 H⁻', '氧负离子 O⁻', '偶然符合']
export const signed = (v: number) =>
  Math.abs(v) < 0.005 ? '0.00' : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2)
export const integer = (v: number) => v.toLocaleString('en-US')
const positions = [0, 8, 16, 24, 32, 40, 48, 56, 63]
const colors = ['#85bcdb', '#ffab6b', '#d0acea', '#b6c477']
const palette = [
  '#111f2c',
  '#1e3546',
  '#285366',
  '#306f78',
  '#418f8d',
  '#58ada3',
  '#85b9a7',
  '#b4c2a5',
  '#d9c699',
  '#f3c181',
  '#ffa461',
  '#f48544',
  '#fff2cb',
]
function intensity(x: number, maximum: number, linear: boolean) {
  if (x <= 0 || maximum <= 0) return 0
  return linear ? x / maximum : Math.log1p(x) / Math.log1p(maximum)
}
function cells(data: Row[], maximum: number, linear: boolean) {
  const groups = palette.map(() => '')
  for (const { e, counts } of data)
    counts.forEach((c, i) => {
      if (c === 0) return
      const k = Math.ceil(intensity(c, maximum, linear) * (palette.length - 1))
      groups[k] += 'M' + i + ' ' + e + 'h1v1h-1Z'
    })
  return groups.map((d, i) => (d ? <path key={i} fill={palette[i]} d={d} /> : null))
}
function Step({
  n,
  total,
  name,
  set,
  unit,
}: {
  n: number
  total: number
  name: string
  set: (n: number) => void
  unit: string
}) {
  return (
    <div className="ns-step">
      <button aria-label={'上一个' + name} disabled={n < 1} onClick={() => set(n - 1)}>
        <ChevronLeft />
      </button>
      <input
        type="range"
        min={0}
        max={total - 1}
        step={1}
        aria-label={name}
        value={n}
        aria-valuetext={unit}
        onChange={(e) => set(+e.target.value)}
      />
      <button aria-label={'下一个' + name} disabled={n + 1 >= total} onClick={() => set(n + 1)}>
        <ChevronRight />
      </button>
    </div>
  )
}
function arrows(ev: KeyboardEvent<SVGSVGElement>, v: View, change: Controls['change']) {
  const [x, y] =
    (
      { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<
        string,
        number[]
      >
    )[ev.key] ?? []
  if (x === undefined || ev.altKey || ev.metaKey || ev.ctrlKey) return
  ev.preventDefault()
  change({ e: clamped(v.e + y, rows), m: clamped(v.m + x, bins) })
}
function locate(ev: PointerEvent<SVGSVGElement>) {
  const svg = ev.currentTarget,
    box = svg.viewBox.baseVal,
    bounds = svg.getBoundingClientRect()
  return [
    ((ev.clientX - bounds.left) * box.width) / bounds.width,
    ((ev.clientY - bounds.top) * box.height) / bounds.height,
  ]
}
function pointer(ev: PointerEvent<SVGSVGElement>) {
  if (!ev.isPrimary || ev.button !== 0) return false
  if (ev.pointerType === 'mouse') ev.currentTarget.setPointerCapture(ev.pointerId)
  return true
}
export function Matrix({ p, v, row, change }: Controls) {
  const max = useMemo(() => Math.max(...p.data.flatMap((r) => r.counts)), [p])
  const paths = useMemo(() => cells(p.data, max, v.linear), [p, max, v.linear])
  const u = 4.3,
    x = 40,
    y = 17,
    w = bins * u,
    h = rows * u
  function select(ev: PointerEvent<SVGSVGElement>) {
    const [a, b] = locate(ev)
    if (a < x || b < y || a >= x + w || b >= y + h) return
    change({ e: Math.floor((b - y) / u), m: Math.floor((a - x) / u) })
  }
  const highlightX = x + u * (v.m + 0.5),
    highlightY = y + u * (v.e + 0.5)
  return (
    <div className="ns-matrix">
      <div className="ns-panel-head">
        <b>01　全部符合计数</b>
        <span>48 × 64</span>
      </div>
      <svg
        className="ns-graph ns-map"
        viewBox="0 0 329 246"
        tabIndex={0}
        role="group"
        aria-label="能量与质量道计数矩阵。上下键切换能量，左右键切换质量道"
        onPointerDown={(ev) => {
          if (pointer(ev)) select(ev)
        }}
        onPointerMove={(ev) => {
          if (ev.currentTarget.hasPointerCapture(ev.pointerId) && ev.pointerType === 'mouse')
            select(ev)
        }}
        onKeyDown={(ev) => arrows(ev, v, change)}
      >
        <text x="0" y="10">
          eV
        </text>
        <text x={x + w} textAnchor="end" y="10">
          质量道 M
        </text>
        <rect x={x} y={y} width={w} height={h} fill={palette[0]} />
        <g
          transform={'translate(' + x + ' ' + y + ') scale(' + u + ')'}
          shapeRendering="crispEdges"
        >
          {paths}
        </g>
        {[0, 7, 14, 21, 28, 35, 41, 47].map((i) => (
          <g key={i}>
            <path d={'M' + (x - 4) + ' ' + (y + u * (i + 0.5)) + 'h4'} stroke="#67787b" />
            <text x={x - 6} y={y + u * (i + 0.5) + 3.4} textAnchor="end">
              {p.data[i].energy}
            </text>
          </g>
        ))}
        {positions.map((m) => (
          <text key={m} x={x + u * (m + 0.5)} y={y + h + 14} textAnchor="middle">
            {m}
          </text>
        ))}
        <path
          d={'M' + x + ' ' + highlightY + 'h' + w + 'M' + highlightX + ' ' + y + 'v' + h}
          stroke="#d7ece3"
          strokeWidth=".9"
          opacity=".75"
          strokeDasharray="3 2"
        />
        <path d={'M' + (x + w + 1) + ' ' + highlightY + 'l8 -4v8Z'} fill="#ffb478" />
        <rect
          x={highlightX - u * 0.82}
          y={highlightY - u * 0.82}
          width={u * 1.64}
          height={u * 1.64}
          fill="none"
          stroke="#fff"
          strokeWidth="1.4"
        />
      </svg>
      <div className="ns-key">
        <span>0</span>
        <div style={{ background: 'linear-gradient(90deg,' + palette.join(',') + ')' }} />
        <span>{integer(max)} 次</span>
      </div>
      <div className="ns-axis">
        <label htmlFor="nils-energy">能量档</label>
        <select
          aria-label="按能量选档"
          id="nils-energy"
          value={v.e}
          onChange={(ev) => change({ e: +ev.target.value })}
        >
          {p.data.map((r) => (
            <option key={r.e} value={r.e}>
              E{label(r.e)}　{r.energy} eV
            </option>
          ))}
        </select>
      </div>
      <Step
        n={v.e}
        total={rows}
        name="能量档"
        unit={row.energy + ' eV'}
        set={(e) => change({ e })}
      />
      <p className="ns-micro">
        每行对应一档，按仪器顺序排列，档距不均。点选格子或用方向键移动十字线。
      </p>
    </div>
  )
}

function useChartLayout() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, set] = useState(472)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => set(Math.max(246, Math.round(el.clientWidth)))
    update()
    const r = new ResizeObserver(update)
    r.observe(el)
    return () => r.disconnect()
  }, [])
  return { width, ref }
}

export function Profiles({ p, v, row, result, change }: Controls) {
  const { width, ref } = useChartLayout()
  const fit = v.noH ? result.reduced : result.full
  const max = Math.max(
    ...row.counts.slice(0, used),
    ...result.full.mean,
    ...result.reduced.mean,
  )
  const logMax = Math.ceil(Math.log2(1 + max)),
    tall = width > 430
  const top = 18,
    left = tall ? 44 : 35,
    right = width - 10,
    w = right - left,
    base = tall ? 213 : 182
  const rest = base + 64,
    dx = w / used,
    x = (m: number) => left + (m + 0.5) * dx
  const ymax = v.linear ? Math.ceil(max / 4) * 4 : 2 ** logMax - 1
  const y = (val: number) => base - intensity(val, ymax, v.linear) * (base - top)
  const residual = fit.mean.map((n, i) => row.counts[i] - n)
  const limit = Math.max(
    1,
    ...[result.full, result.reduced].flatMap((a) =>
      a.mean.map((n, i) => Math.abs(row.counts[i] - n)),
    ),
  )
  function curve(values: number[]) {
    return values
      .map((n, i) => (i ? 'L' : 'M') + x(i).toFixed(2) + ' ' + y(n).toFixed(2))
      .join('')
  }
  const lev = v.linear
    ? Array.from({ length: 5 }, (_, j) => (j * ymax) / 4)
    : Array.from({ length: logMax + 1 }, (_, j) => j)
        .filter(
          (j) =>
            j === logMax ||
            j === 0 ||
            (j % Math.ceil(logMax / 4) === 0 && logMax - j >= Math.ceil(logMax / 5)),
        )
        .map((j) => 2 ** j - 1)
  const select = (ev: PointerEvent<SVGSVGElement>) => {
    const [u] = locate(ev)
    if (u >= left && u < right) change({ m: Math.floor((u - left) / dx) })
  }
  const ticks = tall ? [0, 8, 16, 24, 32, 40, 48, 56, 62] : [0, 10, 20, 30, 40, 50, 62]
  const timing = timeBounds(p.a.timeMultiplier[v.e], v.m)
  const last = v.m === used
  return (
    <div className="ns-profile" ref={ref}>
      <div className="ns-panel-head">
        <b>02　{row.energy} eV 质量谱</b>
        <span>{integer(row.retained)} 次入拟合</span>
      </div>
      <div className="ns-legends">
        <span className="ns-dot">观测</span>
        <span className="ns-total">合计</span>
        {species.map((t, j) => (
          <span key={j} className={j === 1 && v.noH ? 'ns-off' : ''}>
            <i style={{ borderColor: colors[j] }} />
            {t}
          </span>
        ))}
      </div>
      <svg
        className="ns-graph ns-lines"
        viewBox={'0 0 ' + width + ' ' + (rest + 62)}
        tabIndex={0}
        role="group"
        aria-label="本档观测与拟合计数曲线。下方是观测减拟合。上下键选能量，左右键选质量道"
        onPointerDown={(ev) => {
          if (pointer(ev)) select(ev)
        }}
        onPointerMove={(ev) => {
          if (ev.currentTarget.hasPointerCapture(ev.pointerId) && ev.pointerType === 'mouse')
            select(ev)
        }}
        onKeyDown={(ev) => arrows(ev, v, change)}
      >
        {lev.map((n, i) => (
          <g key={i}>
            <path d={'M' + left + ' ' + y(n) + 'H' + right} stroke="#324654" strokeWidth="1" />
            <text textAnchor="end" x={left - 7} y={y(n) + 3}>
              {integer(n)}
            </text>
          </g>
        ))}
        <text x={right} y={top + 16} textAnchor="end">
          {v.linear ? '线性' : 'log(1 + 计数)'}
        </text>
        {!last && (
          <rect
            x={x(v.m) - Math.max(5, dx) * 0.5}
            width={Math.max(5, dx)}
            y={top - 2}
            height={rest - top + 36}
            fill="#a6cec8"
            opacity=".17"
          />
        )}
        {row.basis.map(
          (basis, j) =>
            fit.theta[j] > 0.00001 && (
              <path
                key={j}
                stroke={colors[j]}
                fill="none"
                strokeWidth={j === 1 ? 2 : 1.4}
                strokeDasharray={['6 3', '', '3 3', '8 2 2 2'][j]}
                d={curve(Array.from(basis, (b) => b * fit.theta[j]))}
              />
            ),
        )}
        <path
          d={curve(fit.mean)}
          fill="none"
          stroke="#f3f2e7"
          strokeWidth={tall ? 1.65 : 1.3}
        />
        {fit.mean.map(
          (n, m) =>
            row.counts[m] > 0 && (
              <circle
                key={m}
                cx={x(m)}
                cy={y(row.counts[m])}
                r={v.m === m ? 4.35 : tall ? 3.1 : 2.1}
                fill="#0b1824"
                stroke={m === v.m ? '#feb982' : '#f1f3f0'}
                strokeWidth="1.5"
              />
            ),
        )}
        {!last && <circle cx={x(v.m)} cy={y(fit.mean[v.m])} r={3.05} fill="#fff" />}
        <text x={left - 6} y={rest - 22} textAnchor="end">
          余差
        </text>
        <text x={left - 6} y={rest + 3} textAnchor="end">
          0
        </text>
        <path d={'M' + left + ' ' + rest + 'H' + right} stroke="#8c9fa7" strokeWidth=".8" />
        {residual.map((v, i) => (
          <path
            key={i}
            d={'M' + x(i) + ' ' + rest + 'v' + (-v * 33) / limit}
            stroke={v >= 0 ? '#efb27f' : '#86b8c4'}
            strokeWidth={Math.max(1, dx * 0.69)}
          />
        ))}
        {ticks.map((m) => (
          <text key={m} textAnchor="middle" x={x(m)} y={rest + 52}>
            {m}
          </text>
        ))}
        <text x="0" y={rest + 52}>
          M
        </text>
      </svg>
      <div className="ns-axis ns-reading" aria-live="polite" aria-atomic="true">
        <b>M{label(v.m)}</b>
        <span>观测 {integer(row.counts[v.m])}</span>
        {last ? (
          <span>溢出道，未参与拟合</span>
        ) : (
          <>
            <span>拟合 {fit.mean[v.m].toFixed(2)}</span>
            <span>余差 {signed(residual[v.m])}</span>
          </>
        )}
      </div>
      <Step
        n={v.m}
        total={bins}
        name="质量道"
        unit={'M' + label(v.m)}
        set={(m) => change({ m })}
      />
      <p className="ns-micro">
        {last
          ? 'M63 合并所有本应落在第 63 道及更高道的事件。'
          : '圆点只画非零观测。余差为观测减拟合，零计数道也参与计算。'}{' '}
        当前道对应约 {timing.from.toFixed(2)}–{timing.until.toFixed(2)} ns。
      </p>
    </div>
  )
}

export function Totals({ p, v, row, result, change }: Controls) {
  const fit = v.noH ? result.reduced : result.full
  return (
    <section className="ns-ledger">
      <div className="ns-sub">
        <div>
          <small>SPECTRUM　/　E{label(v.e)}</small>
          <h2>这一档怎样分配？</h2>
        </div>
        <div className="ns-buttons">
          <button aria-pressed={!v.noH} onClick={() => change({ noH: false })}>
            四分量
          </button>
          <button
            aria-label="移除 H⁻ 再拟合（计数分配表）"
            aria-pressed={v.noH}
            onClick={() => change({ noH: true })}
          >
            移除 H⁻ 再拟合
          </button>
        </div>
      </div>
      <p>
        这一行有 {integer(row.total)} 次符合。M63 汇集 {integer(row.counts[63])} 次，余下{' '}
        {integer(row.retained)} 次由
        {v.noH ? '三个分量重新分配，其中 H⁻ 被固定为零。' : '四个分量共同解释。'}
        每列给出拟合均值，因此可以有小数。
      </p>
      <table>
        <thead>
          <tr>
            <th>响应来源</th>
            <th>全行 M00–62</th>
            <th>仅 M{label(v.m)}</th>
          </tr>
        </thead>
        <tbody>
          {species.map((name, k) => (
            <tr key={k}>
              <th scope="row">
                <i style={{ background: colors[k] }} />
                {name}
              </th>
              <td>
                <span
                  className="ns-share"
                  style={{
                    width: (100 * fit.theta[k]) / row.retained + '%',
                    background: colors[k],
                  }}
                />
                <b>{v.noH && k === 1 ? '固定 0' : fit.theta[k].toFixed(2)}</b>
              </td>
              <td>{v.m === used ? '—' : (row.basis[k][v.m] * fit.theta[k]).toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="ns-cue">
        {v.m === used ? (
          'M63 保留在原始矩阵中。拟合前，每个响应都按其在 M00–M62 的总量重新归一化。'
        ) : (
          <>
            M{label(v.m)} 占整行原始计数的{' '}
            <b>{((100 * row.counts[v.m]) / row.total).toFixed(2)}%</b>
            。把这一道的拟合均值按来源展开，就能看到为什么这个比例无法直接代表任何一种粒子的丰度。
          </>
        )}
      </p>
      <details>
        <summary>查看这一行全部 64 道</summary>
        <p>
          原文件含表头的第 {v.e + 2} 行。文件中的 {row.energy} eV 是显示值，响应表使用{' '}
          {p.a.energyEV[v.e]} eV。选择质量道可同步上图。
        </p>
        <div className="ns-raw">
          {row.counts.map((n, m) => (
            <button aria-pressed={v.m === m} key={m} onClick={() => change({ m })}>
              <span>M{label(m)}</span>
              {integer(n)}
            </button>
          ))}
        </div>
      </details>
    </section>
  )
}
