import { canUseNavigationKey } from '../navigationKeys'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDownToLine,
  ArrowUpRight,
  Crosshair,
  LocateFixed,
  TriangleAlert,
} from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { save } from '../orbitLabUI'
import type { OsirisTimeline } from '../osirisPose'
import type { Session } from './session'
import { changeSection } from './session'
import {
  correlate,
  compare,
  loadPairs,
  limits,
  crop,
  scoreAt,
  getPeak,
  pairTable,
  scoreTable,
  distance,
  type Pairs,
  type Cell,
  type Patch,
  type Radius,
} from './registration'
import film from '../../research/bennu-contact-v24.json'
import './pairs.css'
type Props = {
  s: Session
  t: OsirisTimeline
  set: (v: Partial<Session>) => void
}
type Deck = ReturnType<typeof loadPairs>
const number = (v: number) => String(v).padStart(2, '0')
const sign = (v: number) => (v > 0 ? '+' + v : String(v))
const position = ({ x, y }: Cell) => sign(x) + '，' + sign(y)
const files = (name: string) => assetUrl('/data/osiris/' + name)
const bw = (v: number) => {
  const k = Math.min(1, Math.max(0, v / 0.065))
  const z = Math.round(
    (k <= 0.0031308 ? 12.92 * k : 1.055 * k ** (1 / 2.4) - 0.055) * 255,
  )
  return [z, z, z]
}
// Sample colours correspond to -1, 0 and +1; use the same scale for every pair.
const ramp = (n: number) => {
  const t = Math.min(1, Math.abs(n))
  const end = n >= 0 ? [255, 181, 91] : [105, 208, 243]
  return [14, 29, 45].map((v, i) => Math.round(v + (end[i] - v) * t))
}
function Plot({
  data,
  n,
  label,
  score = false,
}: {
  data: Float64Array | Float32Array
  n: number
  label: string
  score?: boolean
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const node = ref.current!,
      ctx = node.getContext('2d')
    if (!ctx) return
    const pixel = ctx.createImageData(n, n)
    for (let i = 0; i < n * n; i++) {
      const color = score ? ramp(data[i]) : bw(data[i])
      pixel.data.set(color, 4 * i)
      pixel.data[4 * i + 3] = 255
    }
    ctx.putImageData(pixel, 0, 0)
  }, [data, n, score])
  return <canvas ref={ref} height={n} width={n} role="img" aria-label={label} />
}
type Measurement = NonNullable<ReturnType<typeof correlate>>
function Match({
  p,
  s,
  set,
  res,
}: {
  p: Patch
  s: Session
  set: Props['set']
  res: Measurement
}) {
  const peak = getPeak(res.field, s.reach)
  const sample = s.probe ?? peak
  const { x, y } = sample
  const target = useMemo(() => crop(res.target, { x, y }), [res, x, y])
  const score = res.field[scoreAt(x, y)]
  const nx = Math.round(p.predicted[0]) + x,
    ny = Math.round(p.predicted[1]) + y
  const inRange = (i: number) => Math.max(-s.reach, Math.min(s.reach, i))
  const move = (x: number, y: number) =>
    set({ probe: { x: inRange(x), y: inRange(y) } })
  const point = (k: number) => ((k + 32.5) / 65) * 100 + '%'
  const arrows: Record<string, number[]> = {
    ArrowUp: [0, -1],
    ArrowLeft: [-1, 0],
    ArrowDown: [0, 1],
    ArrowRight: [1, 0],
  }
  const atLimit = Math.max(Math.abs(peak.x), Math.abs(peak.y)) === s.reach
  const cx = (100 * (32 - s.reach)) / 65 + '%'
  const show = (i: number) => i.toFixed(3)
  return (
    <div className="pair-zoom">
      <div className="pair-result">
        <div>
          <span>采样点 {number(s.patch)}　/　当前相关系数</span>
          <b>{show(score)}</b>
        </div>
        <div>
          <span>最高值</span>
          <b>{show(peak.score)}</b>
        </div>
        <div>
          <span>预测处</span>
          <b>{show(res.field[scoreAt(0, 0)])}</b>
        </div>
      </div>
      <div className="pair-tiles">
        <figure>
          <figcaption>第 {p.start} 帧模板</figcaption>
          <Plot
            n={33}
            label="按局部比例与方向重采样的模板"
            data={res.template}
          />
          <span>
            {p.u}, {p.v}
          </span>
        </figure>
        <figure>
          <figcaption>第 {p.stop} 帧候选</figcaption>
          <Plot n={33} label="目标帧中选定的 33 乘 33 样本窗口" data={target} />
          <span>
            {nx}, {ny}
          </span>
        </figure>
        <figure>
          <figcaption>相关系数图</figcaption>
          <button
            type="button"
            className="pair-heat"
            aria-label={
              '用方向键移动取样窗口，列行偏移 ' +
              position(sample) +
              '，相关系数 ' +
              show(score) +
              '。Home 回到预测位置，End 取最高值。'
            }
            onClick={(e) => {
              if (!e.detail) {
                set({ probe: null })
                return
              }
              const r = e.currentTarget.getBoundingClientRect()
              move(
                Math.floor(((e.clientX - r.left) * 65) / r.width) - 32,
                Math.floor(((e.clientY - r.top) * 65) / r.height) - 32,
              )
            }}
            onKeyDown={(e) => {
              if (!canUseNavigationKey(e)) return
              if (e.key === 'Home' || e.key === 'End') {
                e.preventDefault()
                set({ probe: e.key === 'Home' ? { x: 0, y: 0 } : null })
                return
              }
              const step = arrows[e.key]
              if (step) {
                e.preventDefault()
                move(x + step[0], y + step[1])
              }
            }}
          >
            <Plot
              n={65}
              score
              data={res.field}
              label="负值为蓝色，正值为橙色，搜索区域以外加暗"
            />
            <span style={{ inset: cx }} />
            <i style={{ left: point(x), top: point(y) }} />
          </button>
          <div className="pair-key">
            <span>−1</span>
            <i />
            <span>+1</span>
          </div>
        </figure>
      </div>
      <div className="pair-tools">
        <button
          onClick={() => set({ probe: { x: 0, y: 0 } })}
          aria-pressed={x === 0 && y === 0}
        >
          <Crosshair />
          预测处
        </button>
        <button onClick={() => set({ probe: null })} aria-pressed={!s.probe}>
          <LocateFixed />
          相关峰
        </button>
        <span>偏移 {position(sample)} px</span>
      </div>
      <p>
        点选系数图或用方向键移动。中心对应取整后的预测点，读数按右、下为正。所选中心距未取整的预测点{' '}
        <b>{distance(p, x, y).toFixed(2)} px</b>。
      </p>
      {atLimit && (
        <p className="pair-alert">
          <TriangleAlert />
          峰值落在搜索边缘，邻域以外可能还有更高值。
        </p>
      )}
      <button
        className="pair-export"
        onClick={() =>
          save(
            scoreTable(res.field, p),
            'samcam-' + p.start + '-' + p.stop + '-p' + s.patch + '-zncc.csv',
            'text/csv',
          )
        }
      >
        <ArrowDownToLine />
        下载本点 4,225 个系数
      </button>
    </div>
  )
}
function Summary({
  grid,
  reach,
  change,
}: {
  grid: Patch[]
  reach: Radius
  change: (id: 65 | 69) => void
}) {
  const data = useMemo(
    () =>
      [65, 69].map((start) =>
        compare(
          grid.filter((p) => p.start === start),
          reach,
        ),
      ),
    [reach, grid],
  )
  const rows = [
    ['有效窗口 / 全部', data.map((r) => r.count + ' / 32')],
    ['相关峰中位数', data.map((r) => r.median.toFixed(3))],
    ['相关峰 ≥ 0.90', data.map((r) => r.high + ' / ' + r.count)],
    ['峰在搜索边缘', data.map((r) => r.boundary + ' / ' + r.count)],
    ['峰距中位数', data.map((r) => r.medianDistance.toFixed(2) + ' px')],
  ] as const
  return (
    <table className="pair-table">
      <caption>固定格网 · 搜索半宽 {reach} px</caption>
      <thead>
        <tr>
          <th scope="col">像对</th>
          <th scope="col">
            <button onClick={() => change(65)}>65 → 69</button>
          </th>
          <th scope="col">
            <button onClick={() => change(69)}>69 → 70</button>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, values]) => (
          <tr key={label}>
            <th scope="row">{label}</th>
            {values.map((v, i) => (
              <td key={i}>{v}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
function Plate({ s, t, set, deck }: Props & { deck: Deck }) {
  const { meta, windows } = deck
  const [first, last] = s.pair === 65 ? [4, 5] : [5, 6]
  const pair = (pair: 65 | 69) => set({ pair, probe: null })
  const grid = meta.grid.slice(first === 4 ? 0 : 32, first === 4 ? 32 : 64)
  const p = grid[s.patch - 1]
  const measure = useMemo(() => {
    try {
      return { result: correlate(windows, p), error: false }
    } catch {
      return { result: null, error: true }
    }
  }, [p, windows])
  const result = measure.result,
    [u, v] = p.predicted
  const best = result ? getPeak(result.field, s.reach) : null
  const focus = best ? (s.probe ?? best) : null
  const pick = (i: number) => set({ patch: i + 1, probe: null })
  const left = (x: number) => (100 * (x + 0.5)) / 1024 + '%',
    top = (y: number) => (100 * (y + 0.5)) / 400 + '%'
  return (
    <>
      <div className="bn-film bn-pairs">
        <div className="pair-bar">
          <div role="group" aria-label="选择像对">
            <button aria-pressed={s.pair === 65} onClick={() => pair(65)}>
              接触前 <span>65 → 69</span>
            </button>
            <button aria-pressed={s.pair === 69} onClick={() => pair(69)}>
              跨越接触 <span>69 → 70</span>
            </button>
          </div>
          <div role="group" aria-label="匹配搜索半宽">
            <span>搜索半宽 / px</span>
            {limits.map((r) => (
              <button
                key={r}
                aria-pressed={r === s.reach}
                onClick={() => set({ reach: r, probe: null })}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
        <div className="pair-body">
          <div className="pair-photo">
            <header>
              <span>第 {p.start} 帧 · 选择采样点</span>
              <time dateTime={t.frames[first].geometryUtc}>
                {t.frames[first].geometryUtc.slice(11, -1)}
              </time>
            </header>
            <div
              className="pair-strip"
              role="group"
              aria-label="32 个地表采样点"
            >
              <img
                src={assetUrl(film.frames[first].src)}
                alt={'第 ' + p.start + ' 帧上方 400 行，每行 1024 列'}
              />
              {grid.map((q, i) => (
                <button
                  key={i}
                  className={q.offset < 0 ? 'is-out' : ''}
                  style={{ left: left(q.u), top: top(q.v) }}
                  onClick={() => pick(i)}
                  aria-label={
                    '采样点 ' +
                    (i + 1) +
                    '，列 ' +
                    q.u +
                    ' 行 ' +
                    q.v +
                    (q.offset < 0 ? '，投影越界' : '')
                  }
                  aria-pressed={s.patch === i + 1}
                >
                  {number(i + 1)}
                </button>
              ))}
            </div>
            <header>
              <span>第 {p.stop} 帧 · 预测位置</span>
              <time dateTime={t.frames[last].geometryUtc}>
                {t.frames[last].geometryUtc.slice(11, -1)}
              </time>
            </header>
            <div className="pair-strip">
              <img
                src={assetUrl(film.frames[last].src)}
                alt={'第 ' + p.stop + ' 帧上方 400 行，标记几何预测与所选窗口'}
              />
              {focus ? (
                <>
                  <i
                    style={{
                      left: left(u),
                      top: top(v),
                      width: (100 * (s.reach * 2 + 1)) / 1024 + '%',
                    }}
                  />
                  <b
                    style={{
                      left: left(Math.round(u) + focus.x),
                      top: top(Math.round(v) + focus.y),
                    }}
                  />
                </>
              ) : (
                <span>投影在画幅左侧以外</span>
              )}
            </div>
            <div className="pair-legend">
              <span>
                预测 ({u.toFixed(1)}, {v.toFixed(1)})
              </span>
              <span>UTC · 几何历元</span>
            </div>
          </div>
          {result ? (
            <Match p={p} s={s} set={set} res={result} />
          ) : (
            <div className="pair-unavailable">
              {measure.error ? (
                <p role="alert">像元与复算基准不符，请刷新后重试。</p>
              ) : (
                <>
                  <span>
                    采样点 {number(s.patch)}　/　({p.u}, {p.v})
                  </span>
                  <h2>预测点越过了左边界</h2>
                  <p>
                    同一地形点投到第 {p.stop} 帧时，列坐标为 {u.toFixed(1)}
                    。这组样本没有候选窗口，保留记录并从汇总中排除。
                  </p>
                  <button
                    onClick={() => pick(Math.floor((s.patch - 1) / 8) * 8 + 2)}
                  >
                    选本行最左侧的有效点 <ArrowUpRight />
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="bn-lab">
        <section>
          <div className="bn-chapter">01　/　前后两次对照</div>
          <h2>能在下一张照片里找到它吗？</h2>
          <p>
            选第 22 点，切换两组像对。第 65 帧到第 69 帧间隔 4.868 秒。第 69
            帧到第 70 帧只有 1.219
            秒，期间经历了轨道解拼接和采样接触。两组都用相同的采样格网与算法。
          </p>
          <Summary
            grid={meta.grid}
            reach={s.reach}
            change={(id) => {
              pair(id)
              window.scrollTo({ top: 0, behavior: 'instant' })
            }}
          />
          <p>
            把搜索半宽从 4 调到
            32。候选越多，最高相关值只能上升或持平。即使两片纹理毫无关系，仍然会出现一个最高值。
          </p>
          <p className="bn-credit">
            每组在首帧上方取相同的 8 × 4 个位置。第二组有 8
            点投出画幅，两组的有效点和地表范围都有差别。0.90
            只用来比较计数，不表示匹配可靠的统计界限。
          </p>
          <div className="bn-downloads">
            <button
              onClick={() =>
                save(pairTable(meta), 'samcam-pair-checks.csv', 'text/csv')
              }
            >
              <ArrowDownToLine />
              全部峰值与越界记录
            </button>
          </div>
        </section>
        <section>
          <div className="bn-chapter">02　/　预测、取样与交叉检验</div>
          <h2>把姿态解和照片分开检验</h2>
          <p>
            先按焦距和像元间距投向夜莺地形，再把固定的交点投回后一帧。蓝框围出预测点周围的搜索范围，橙框标出当前候选的
            33 × 33 像素。两幅总览只显示顶部 400 行。
          </p>
          <p>
            在首帧沿行、列各取前后 16
            像素估计局部尺度与方向，用逆变换和双线性插值把原始 I/F
            取成模板。后一帧以取整后的预测点为中心，逐个整数偏移计算去均值归一化互相关（ZNCC）。显示用的亮度拉伸不参与计算。
          </p>
          <p>
            数值越接近
            1，明暗分布越像。机体位置与相机模型的误差、凸起遮挡、扬尘和真实地表变化都能影响结果，单凭相关峰不能测定石粒速度或反推轨道修正。
          </p>
          <p className="bn-credit">
            实拍由 NASA / Goddard / University of Arizona
            提供。本站用原始形状核和 FFT
            生成汇总表。浏览器对当前点直接求和，逐一核对五组结果。
          </p>
          <div className="bn-downloads">
            <button onClick={() => set(changeSection(t, s, 'photo'))}>
              在三维地形查看此点 <ArrowUpRight />
            </button>
            <a href={assetUrl('/repro/osiris_pairs.py')} download>
              <ArrowDownToLine />
              配准脚本
            </a>
            <a href={files('pairs.f32')} download>
              原始窗口
            </a>
            <a href={files('pairs.json')} download>
              坐标与索引
            </a>
          </div>
        </section>
      </div>
    </>
  )
}
export default function PairsPanel(props: Props) {
  const [deck, show] = useState<Deck>()
  const [bad, fail] = useState(false)
  const [tryId, retry] = useState(0)
  useEffect(() => {
    const ac = new AbortController()
    fail(false)
    Promise.all(
      ['pairs.json', 'pairs.f32'].map(async (file) => {
        const r = await fetch(files(file), { signal: ac.signal })
        if (!r.ok) throw Error(file)
        return r
      }),
    )
      .then(async ([m, w]) =>
        loadPairs((await m.json()) as Pairs, await w.arrayBuffer()),
      )
      .then((v) => {
        if (!ac.signal.aborted) show(v)
      })
      .catch(() => {
        if (!ac.signal.aborted) fail(true)
      })
    return () => ac.abort()
  }, [tryId])
  if (!deck)
    return (
      <p role="status">
        {bad ? (
          <>
            读取失败。<button onClick={() => retry((x) => x + 1)}>重试</button>
          </>
        ) : (
          '正在读取 56 组原始影像窗口…'
        )}
      </p>
    )
  return <Plate deck={deck} {...props} />
}
