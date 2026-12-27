import { canUseNavigationKey } from '../navigationKeys'
import { useEffect, useMemo, useRef, type KeyboardEvent } from 'react'
import { ArrowRight, RotateCcw } from 'lucide-react'
import { usePublicData } from '../usePublicData'
import { detectorData, picture, officials, fits, sis } from './data'
import { clamp } from './imaging'
import { pixelAt } from './framing'
import { DataWait, External, Export, Inspector } from './Common'
import { fmt, signed, count, type Bindings } from './session'
import {
  columnModel,
  evaluatePixel,
  compareColumn,
  columnCsv,
  flagNames,
  baseline,
  type ColumnModel,
  type Detector,
  type Tile,
} from './ccd'
import './ccd.css'

type Props = Bindings & { model: ColumnModel; tile?: Tile }
type Cell = ReturnType<typeof evaluatePixel>
const steps: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}
function arrows(e: KeyboardEvent<HTMLElement>, props: Bindings) {
  if (!canUseNavigationKey(e)) return
  const d = steps[e.key]
  if (!d) return
  e.preventDefault()
  const n = e.shiftKey ? 16 : 1
  props.change({
    x: clamp(props.v.x + n * d[0], 0, 1023),
    y: clamp(props.v.y + n * d[1], 0, 1023),
  })
}
function CcdImage(props: Props & { raw?: boolean }) {
  const { raw, v, model, change } = props
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const token = requestAnimationFrame(() => {
      const img = ctx.createImageData(1024, 1024),
        data = img.data
      for (let y = 2; y < 1024; y++) {
        for (let x = 0; x < 1024; x++) {
          const n = model.signal(x, y),
            k = 4 * (y * 1024 + x)
          const gray = Math.round(255 * Math.sqrt(clamp((n - 10) / 740, 0, 1)))
          data[k] = data[k + 1] = data[k + 2] = gray
          data[k + 3] = 255
        }
      }
      ctx.putImageData(img, 0, 0)
    })
    return () => cancelAnimationFrame(token)
  }, [model])
  const x = ((v.x + 0.5) / 1024) * 100 + '%',
    y = ((v.y + 0.5) / 1024) * 100 + '%'
  return (
    <figure>
      <div
        role="button"
        tabIndex={0}
        aria-label={
          (raw ? '原始读数' : '复算结果') + '，按方向键选择像素，Shift 加速'
        }
        className="lu-cell"
        onKeyDown={(e) => arrows(e, props)}
        onClick={(e) => {
          if (e.detail === 0) return
          const [x, y] = pixelAt(
            [0, 0, 1024],
            e.currentTarget.getBoundingClientRect(),
            e.clientX,
            e.clientY,
          )
          change({ x, y })
        }}
      >
        {raw ? (
          <img
            src={picture('raw')}
            alt="原始 CCD，第 3607 帧，亮目标所在列有贯穿上下的拖影"
            width={1024}
            height={1024}
          />
        ) : (
          <canvas
            ref={ref}
            width={1024}
            height={1024}
            aria-label="按当前参数复算的图像"
          />
        )}
        <span style={{ left: x }} />
        <i style={{ top: y }} />
        <b style={{ left: x, top: y }} />
      </div>
      <figcaption>
        {raw ? '原始 CCD' : '当前复算'}{' '}
        <span>{raw ? '120 – 1580' : '10 – 750'} DN</span>
      </figcaption>
    </figure>
  )
}
function Series({
  m,
  x,
  y,
  move,
}: {
  m: ColumnModel
  x: number
  y: number
  move: (y: number) => void
}) {
  const { a, b, lo, hi } = useMemo(() => {
    const rows = Array.from({ length: 1024 }, (_, y) => [
      m.d.quality[y * 1024 + x] ? NaN : m.sample(x, y),
      m.signal(x, y),
    ])
    const values = rows.flat().filter(Number.isFinite)
    const lo = Math.min(-20, Math.floor(Math.min(...values) / 50) * 50),
      hi = Math.max(50, Math.ceil(Math.max(...values) / 50) * 50)
    const path = (k: number) =>
      rows
        .map((p, i) =>
          Number.isFinite(p[k])
            ? (i && Number.isFinite(rows[i - 1][k]) ? 'L' : 'M') +
              ((i / 1023) * 600).toFixed(2) +
              ' ' +
              (132 - (126 * (p[k] - lo)) / (hi - lo)).toFixed(2)
            : '',
        )
        .join('')
    return { a: path(0), b: path(1), lo, hi }
  }, [m, x])
  const pos = (n: number) => 132 - (126 * (n - lo)) / (hi - lo)
  return (
    <div className="lu-profile">
      <header>
        <span>第 {x} 列 · DN</span>
        <span>扣除偏置后</span>
        <span>复算信号</span>
      </header>
      <div>
        <div>
          <span>{hi}</span>
          <span>{lo}</span>
        </div>
        <svg
          preserveAspectRatio="none"
          viewBox="0 0 600 140"
          role="img"
          aria-label="这一列从首行到末行的读数，点击图或使用下方滑块选行"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            move(
              clamp(
                Math.round(((e.clientX - r.left) / r.width) * 1023),
                0,
                1023,
              ),
            )
          }}
        >
          <path
            d={'M0 6H600M0 ' + pos(0) + 'H600M0 132H600'}
            stroke="#424c54"
          />
          <path
            d={a}
            fill="none"
            stroke="#ffb17c"
            strokeWidth="1.4"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={b}
            fill="none"
            stroke="#88e0d2"
            strokeWidth="1.4"
            vectorEffect="non-scaling-stroke"
          />
          <line
            x1={(y * 600) / 1023}
            x2={(y * 600) / 1023}
            y1="0"
            y2="140"
            stroke="white"
            strokeDasharray="4 2"
          />
        </svg>
      </div>
      <div className="lu-ends">
        <span>y = 0</span>
        <span>512</span>
        <span>1023</span>
      </div>
    </div>
  )
}
function ControlImage(props: Props) {
  const { model, v, change } = props
  return (
    <section className="lu-dark lu-ccd">
      <header className="lu-between">
        <span className="lu-kicker">#3607　/　16:54:09.460 UTC</span>
        <small>1 × 1　 2 ms</small>
      </header>
      <div className="lu-ccd-pair">
        <CcdImage {...props} raw />
        <CcdImage {...props} />
      </div>
      <Series m={model} x={v.x} y={v.y} move={(y) => change({ y })} />
      <div className="lu-xy">
        {(['x', 'y'] as const).map((k) => (
          <label key={k}>
            {k} <b>{v[k]}</b>
            <input
              type="range"
              min={0}
              max={1023}
              aria-label={k === 'x' ? '探测器列' : '探测器行'}
              value={v[k]}
              onChange={(e) => change({ [k]: +e.target.value })}
            />
          </label>
        ))}
      </div>
      <div className="lu-examples">
        {(
          [
            ['主星', 637, 613],
            ['黑空', 637, 135],
            ['负值', 637, 2],
            ['不足 1 DN', 637, 6],
            ['缺测行', 637, 0],
            ['坏点', 564, 514],
          ] as const
        ).map(([name, x, y]) => (
          <button
            key={name}
            aria-pressed={v.x === x && v.y === y}
            onClick={() => change({ x, y })}
          >
            {name}
          </button>
        ))}
      </div>
    </section>
  )
}
function PixelList({
  cell: p,
  m,
  error = false,
}: {
  cell: Cell
  m: ColumnModel
  error?: boolean
}) {
  const items = error
    ? [
        ['拖影校正前 P', fmt(p.measured, 5)],
        ['由 P 计算 σ', fmt(p.sis, 7)],
        ['复算信号 S', fmt(p.dn, 5)],
        ['经验式取值', fmt(p.input, 6)],
        ['经验式 σ', fmt(p.sigma, 7)],
        ['产品不确定度', fmt(p.error, 7)],
      ]
    : [
        ['原始计数', count(p.raw)],
        ['电平 ＋ 固定偏置', fmt(m.dark, 4) + ' ' + signed(p.bias, 4)],
        ['扣偏后 P', fmt(p.measured, 5)],
        ['列拖影', fmt(p.smear, 5)],
        ['转移修正系数', fmt(m.scale, 7)],
        ['平场因子', m.s.flat ? fmt(p.flat, 7) : '停用'],
        ['复算信号 S', fmt(p.dn, 6)],
        ['产品信号', fmt(p.official, 6)],
      ]
  if (p.flag)
    return (
      <div className="lu-flag">
        <h3>
          质量位 {p.flag} · {flagNames(p.flag)}
        </h3>
        <p>
          原始文件此处为 {p.raw}。
          {p.flag & 32
            ? '前两行含有遥测信息，不能把这些数字当成曝光。'
            : '标注缺陷的格点不参与信号和不确定度检验。'}
          本页保留坐标，结果留空。
        </p>
      </div>
    )
  const calc = error ? p.sigma : p.dn,
    ref = error ? p.error : p.official
  return (
    <>
      <dl className="lu-values">
        {items.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="lu-caption">
        {!Number.isFinite(ref)
          ? '等待 PDS 这一列的独立对照值。'
          : Math.fround(calc) === ref
            ? '与产品值转成相同的 32 位浮点精度后，两者相等。'
            : '按产品精度比较，复算值减产品值为 ' +
              signed(Math.fround(calc) - ref, 7) +
              ' DN。'}
      </p>
    </>
  )
}
function Controls({ model, v, change }: Props) {
  return (
    <div className="lu-alter">
      <label>
        转移时间{' '}
        <input
          aria-label="整帧转移时间占标称值的比例"
          type="range"
          min="0"
          max="100"
          value={v.transfer}
          onChange={(e) => change({ transfer: +e.target.value })}
        />
        <b>{v.transfer}%</b>
      </label>
      <div className="lu-between">
        <small>{fmt(model.dt * 1024, 4)} ms / 帧</small>
        <button className="lu-plain" onClick={() => change({ ...baseline })}>
          <RotateCcw />
          恢复复算值
        </button>
      </div>
      <div className="lu-checks">
        {(
          [
            ['flat', '平场校正'],
            ['fill', '第 3 行补列和'],
            ['twice', '重复加偏置'],
          ] as const
        ).map(([k, text]) => (
          <label key={k}>
            <input
              type="checkbox"
              checked={v[k]}
              onChange={() => change({ [k]: !v[k] })}
            />
            {text}
          </label>
        ))}
      </div>
    </div>
  )
}
function Readout(p: Props) {
  const { v, model, tile, change } = p
  const error = v.section === 'error'
  const cell = evaluatePixel(model, v.x, v.y, tile)
  const custom = v.transfer !== 100 || !v.flat || v.twice || !v.fill
  return (
    <Inspector>
      <span className="lu-kicker">
        x {v.x}　y {v.y}　/　DN
      </span>
      <h2>
        {error ? '误差公式里的信号取哪一个？' : '为什么黑空里也有一道亮带？'}
      </h2>
      <p>
        {error
          ? '把扣偏后、去拖影前的信号代入，和直接用校正后的信号代入，结果可以相差数倍。'
          : '曝光只有 2 ms，电荷转移却要近 12 ms。转移途中还在受光，亮目标会给整列留下额外信号。'}
      </p>
      <PixelList m={model} cell={cell} error={error} />
      {error ? (
        custom ? (
          <button className="lu-go" onClick={() => change({ ...baseline })}>
            沿用实验参数中，恢复基准算法 <RotateCcw />
          </button>
        ) : (
          <p className="lu-caption">
            选择左侧的负值或不足 1
            DN，观察经验式何时改变输入。所有计算保留双精度到最后一步。
          </p>
        )
      ) : (
        <Controls {...p} />
      )}
      <button
        className="lu-go"
        onClick={() => change({ section: error ? 'ccd' : 'error' })}
      >
        {error ? '回到去拖影实验' : '同一个像元的误差从哪来？'} <ArrowRight />
      </button>
    </Inspector>
  )
}
function Match({ v, tile, model }: Props) {
  const report = useMemo(
    () => tile && compareColumn(model, v.x, tile),
    [model, tile, v.x],
  )
  if (!report) return null
  const { n, negative, mismatches, uncertainty, rms, max } = report
  return (
    <section className="lu-match">
      <div>
        <h3>第 {v.x} 列</h3>
        <span>
          {n} 个有效点 · {negative} 个负值
        </span>
      </div>
      <div>
        <span>信号不同</span>
        <b>
          {count(mismatches)} / {count(n)}
        </b>
      </div>
      <div>
        <span>不确定度不同</span>
        <b>
          {count(uncertainty)} / {count(n)}
        </b>
      </div>
      <div>
        <span>舍入前 RMS / DN</span>
        <b>{rms.toExponential(3)}</b>
      </div>
      <div>
        <span>最大绝对差 / DN</span>
        <b>{max.toExponential(3)}</b>
      </div>
      <Export
        title="导出这一列"
        file={'3607-x' + v.x}
        get={() => columnCsv(model, report)}
      />
    </section>
  )
}
function Evidence({ model }: Props) {
  const c = model.d.c
  const n = c.tests.reduce((n, t) => n + t.signal.n, 0)
  return (
    <>
      <div className="lu-reading">
        <section>
          <h3>说明书与数据给出的线索</h3>
          <p>
            仪器说明 SIS 表 2-3 将信号描述为去偏置、未去拖影的 P。这里在 P ≥ 0
            的有效点上算一遍，比较产品不确定度。两种算法共用下面的式子，F
            为平场值。
          </p>
          <p className="lu-expression">
            σ(V) = √[ V / 21.1 + 0.9² + (0.005 V)² ] / F
          </p>
          <p>
            经验式选 V = S（S &gt; 0），其余取 1。S
            是已经去拖影并除平场的信号，代入时还未舍入。小于 1
            的正数保持原值。这个分支保证误差估计可算，原始信号和复算的负数都保留。
          </p>
          <External href={sis + '#page=16'}>SIS 表 2-3 · 误差数组</External>
        </section>
        <section>
          <h3>可以说到哪一步？</h3>
          <p>
            七组独立曝光累计 {count(n)}{' '}
            个有效像元，采用本页基准算法后，信号与不确定度都逐值复现了 CDP 2.3
            的 32 位产品。说明文字对应的 P 方案在所列非负样本中均未复现。
          </p>
          <p>
            这是从公开数据反推的一种可行算法。尚未核实处理软件内部走了哪些分支，也没有证明不确定度覆盖了拖影估计、偏置相关性与杂散光。用现有产品做科学测量仍要评估这些因素。
          </p>
          <External href={fits(model.d.t.sci)}>
            核对 #3607 的三个图像数组
          </External>
        </section>
      </div>
      <section className="lu-table">
        <header>
          <h2>七组曝光的独立核验</h2>
        </header>
        <p>
          下表固定采用基准参数。偏差按未舍入计算值减去归档值求均方根。饱和计数跳过首两行。实际曝光按头部
          EXPTIME 读取。
        </p>
        <div
          tabIndex={0}
          role="region"
          aria-label="使用公开原始数据与归档产品的交叉检验"
        >
          <table>
            <thead>
              <tr>
                <th>曝光号</th>
                <th>指令 → 实际 / ms</th>
                <th>饱和</th>
                <th>有效</th>
                <th>负值</th>
                <th>P 非负</th>
                <th>σ(P) RMS / DN</th>
                <th>经验式 RMS / DN</th>
                <th>经验式不符</th>
              </tr>
            </thead>
            <tbody>
              {c.tests.map((t) => (
                <tr key={t.id} data-pick={t.id === 3607}>
                  <td>
                    <External href={fits(t.sci)}>{t.id}</External>
                  </td>
                  <td>
                    {t.commandMs} → {t.exposureMs}
                  </td>
                  <td>{count(t.saturated)}</td>
                  <td>{count(t.signal.n)}</td>
                  <td>{count(t.negative)}</td>
                  <td>{count(t.sis.n)}</td>
                  <td>{fmt(t.sis.rms, 5)}</td>
                  <td>{t.error.rms.toExponential(3)}</td>
                  <td>{t.error.mismatches}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
function Process({ model: m, v }: Props) {
  const { d } = m
  return (
    <div className="lu-reading">
      <section>
        <h3>第一步，估计电子学偏置</h3>
        <p>
          原图有 1,028 列，前四列不参与成像。把它们的 4,096
          个读数合在一起，每轮移除偏离中位数超过三倍总体标准差的项，直到不再变化。
        </p>
        <ol className="lu-trace">
          {d.trace.map(([n, median, std, mean], i) => (
            <li key={i}>
              <b>{count(n)} 点</b> 中位 {median}　σ {fmt(std, 3)}　均值{' '}
              {fmt(mean, 4)}
            </li>
          ))}
        </ol>
        <p>
          最后均值加上 BIASOFF 的 3.2，得到 {fmt(d.level, 9)}{' '}
          DN，已包含这项偏移。每点额外减去固定偏置图，就得到
          P。选中“重复加偏置”可以检查误读头部会造成多少差异。
        </p>
        <div>
          <External href={fits(d.t.raw)}>原始 FITS</External>
          <External href={fits(d.t.raw).replace('.fit', '.xml')}>
            标签和数据布局
          </External>
        </div>
      </section>
      <section>
        <h3>第二步，还原电荷转移前的信号</h3>
        <p>
          取曝光时间 T、每行转移时间 δ 和平场因子
          F。按清扫与转移等时的情况，先求同列共享的拖影量 C，再逐点还原。
        </p>
        <p className="lu-expression">
          C = δ Σ P / (T + 1023 δ)
          <br />S = (P − C) × T / (T − δ) / F
        </p>
        <p>
          当前列总和 {fmt(m.sums[v.x], 3)} DN，δ 为 {fmt(m.dt * 1000, 4)}{' '}
          μs。前两行缺测，基准算法仅为补齐列和复制第 3
          行。关闭补齐将遥测区原数也带入，可检查对整列的影响。
        </p>
        <p>
          图上 x = {v.x} 对应原文件零起第 {v.x + 4} 列，FITS 一起编号为{' '}
          {v.x + 5}。图像各自作平方根拉伸，只用质量位为 0 的像元核对。结果单位为
          DN，尚未换算辐亮度。
        </p>
        <External href={sis + '#page=14'}>SIS §2.3.2.2.6 · 拖影校正</External>
      </section>
    </div>
  )
}
function Experiment(props: Bindings & { d: Detector }) {
  const { v, d } = props
  const { flat, fill, twice, transfer } = v
  const model = useMemo(
    () => columnModel(d, { flat, fill, twice, transfer }),
    [d, flat, fill, twice, transfer],
  )
  const index = Math.floor(v.x / 64)
  const s = usePublicData(officials[index])
  const tile = s.data?.number === index ? s.data : undefined
  const all = { ...props, model, tile }
  return (
    <>
      <div className="lu-hero">
        <ControlImage {...all} />
        <Readout {...all} />
      </div>
      <div className="lu-tip">
        <span>点任一图或列剖面选像元。方向键移动，Shift 加速。</span>
        <span>缺测或有缺陷的点不纳入比对。</span>
      </div>
      {tile ? (
        <Match {...all} />
      ) : (
        <div className="lu-pending">
          <DataWait {...s}>读取所选列的 PDS 对照值…</DataWait>
        </div>
      )}
      {v.section === 'error' ? <Evidence {...all} /> : <Process {...all} />}
    </>
  )
}
export default function CcdView(p: Bindings) {
  const s = usePublicData(detectorData)
  return s.data ? (
    <Experiment {...p} d={s.data} />
  ) : (
    <DataWait {...s}>读取完整 CCD、偏置、平场和质量位，约 4.2 MB…</DataWait>
  )
}
