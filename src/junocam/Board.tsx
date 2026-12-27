import { canUseNavigationKey } from '../navigationKeys'
import { useEffect, useMemo, useRef, type KeyboardEvent } from 'react'
import { ChevronLeft, ChevronRight, LocateFixed } from 'lucide-react'
import {
  bands,
  clamp,
  colour,
  height,
  names,
  sample,
  width,
  type Band,
  type Data,
} from './archive'
import {
  bandField,
  coordinates,
  mosaic,
  norm,
  side,
  distance,
  ground,
  surface,
  type Mosaic,
} from './geometry'
import { ink, picture, put, stripe } from './paint'
import { defaults, type View } from './view'

export type Props = { a: Data; v: View; change: (p: Partial<View>) => void }
export const seq = (i: number) => String(i + 1).padStart(2, '0')
const num = (n: number) => n.toLocaleString('en-US')
const fmt = (n: number, s = 2) => n.toFixed(s)
const markAt = (m: Mosaic, v: View, b: Band) => m.pick[b][v.v * side + v.u]

function Disk({ a, v, change, m }: Props & { m: Mosaic }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const { i, b, raw, mark, u, v: y } = v
  const { out, selected } = useMemo(
    () => picture(a, m, { i, b, raw, mark }),
    [a, m, i, b, raw, mark],
  )
  useEffect(() => put(canvas.current, out), [out])
  function key(e: KeyboardEvent) {
    if (!canUseNavigationKey(e)) return
    const step = e.shiftKey ? 15 : 1
    let x = u,
      w = y
    if (e.key === 'ArrowLeft') x -= step
    else if (e.key === 'ArrowRight') x += step
    else if (e.key === 'ArrowUp') w -= step
    else if (e.key === 'ArrowDown') w += step
    else if (e.key === 'Home' || e.key === 'Enter') {
      x = defaults.u
      w = defaults.v
    } else return
    e.preventDefault()
    change({ u: clamp(x, 0, side - 1), v: clamp(w, 0, side - 1) })
  }
  return (
    <figure className="jc-disk">
      <header>
        <span>木卫三 · 球面配准</span>
        <button aria-pressed={v.mark} onClick={() => change({ mark: !v.mark })}>
          {v.mark ? '隐藏' : '标出'}第 {seq(v.i)} 次
        </button>
      </header>
      <div className="jc-target">
        <canvas
          width={side}
          height={side}
          ref={canvas}
          role="button"
          aria-label="点选球面位置，方向键移动，按住 Shift 快移，回车复位"
          tabIndex={0}
          onKeyDown={key}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            const coord = (x: number) => clamp(Math.floor(x * side), 0, side - 1)
            change({
              u: coord((e.clientX - r.left) / r.width),
              v: coord((e.clientY - r.top) / r.height),
            })
          }}
        />
        <svg viewBox={'0 0 ' + side + ' ' + side} aria-hidden="true">
          <circle cx="224" cy="224" r="207" fill="none" stroke="#97b9c8" opacity=".56" />
          <path d="M224 4v8 M224 436v8 M4 224h8 M436 224h8" stroke="#acc5ce" />
          <g className="jc-hatch-note" fill="#9bb1bd" textAnchor="middle" fontSize="14">
            <path d="M307 203h38" stroke="currentColor" />
            <text x="326" y="226">
              三色未齐
            </text>
            <text x="326" y="245" fontSize="10" letterSpacing="1.1">
              NO RGB
            </text>
          </g>
          <g transform={'translate(' + (u + 0.5) + ',' + (y + 0.5) + ')'} fill="none">
            <circle r="9" stroke="#06131e" strokeWidth="3" />
            <circle r="9" stroke="#fff2c1" strokeWidth="1.5" />
            <path d="M0 -15v9 M0 6v9 M-15 0h9 M6 0h9" stroke="#071b25" strokeWidth="3" />
            <path d="M0 -15v9 M0 6v9 M-15 0h9 M6 0h9" stroke="#ffefc4" strokeWidth="1.4" />
          </g>
        </svg>
      </div>
      <figcaption>
        <div className="jc-split">
          <span>
            {v.mark ? (selected ? '彩带标出本次取样' : '本次未扫到显示区') : '未显示取样带'}
          </span>
          <div className="jc-tones" aria-label="颜色来源">
            <button aria-pressed={!raw} onClick={() => change({ raw: false })}>
              RDR
            </button>
            <button aria-pressed={raw} onClick={() => change({ raw: true })}>
              EDR
            </button>
          </div>
        </div>
        <p>
          {raw ? '三路原始码共用 0–145 显示范围。' : '处理值按同一平方根曲线提亮。'}
          颜色仅供比较。细弧为参考晨昏线。
        </p>
      </figcaption>
    </figure>
  )
}
function StripView({ a, v, change, b, idx }: Props & { b: Band; idx: number }) {
  const el = useRef<HTMLCanvasElement>(null)
  useEffect(() => put(el.current, stripe(a, v.i, b)), [a, v.i, b])
  const point = sample(a, idx)
  const range = bandField(a, b)
  const label = colour[b] + '光，' + fmt(range[0]) + '° 到 ' + fmt(range[1]) + '°'
  return (
    <button
      className="jc-strip"
      aria-pressed={v.b === b}
      aria-label={'选取' + label + '的亮缘剖面'}
      onClick={() => change({ b })}
    >
      <span className="jc-band" style={{ borderColor: ink[b] }}>
        {names[b]}
      </span>
      <span className="jc-stripe-photo">
        <canvas
          ref={el}
          width={width}
          height={height}
          aria-label={'第 ' + seq(v.i) + ' 次读出，' + label}
        />
        {point?.i === v.i && (
          <i
            aria-hidden="true"
            style={{
              left: (((point.x - 25) / 4 + 0.5) / width) * 100 + '%',
              top: (((point.y - 3) / 4 + 0.5) / height) * 100 + '%',
            }}
          />
        )}
      </span>
    </button>
  )
}

function Readout({ a, v, change, m }: Props & { m: Mosaic }) {
  const list = a.times.poses[v.mode],
    p = list[v.i],
    r = bandField(a, v.b)
  const dt = list[1].dt - list[0].dt
  const shifted = p.dt - a.times.interval * v.i
  const stats = [
    ['读出时刻 · UTC', p.utc.slice(11)],
    ['相对标签', '+' + fmt(shifted * 1000) + ' ms'],
    ['机身角速度模', fmt(p.rpm, 5) + ' rpm'],
    ['间隔内约转过', fmt(6 * p.rpm * dt, 3) + '°'],
    ['距球心', fmt(norm(p.centre), 1) + ' km'],
    ['球心光行时', fmt(1000 * p.light, 3) + ' ms'],
  ]
  return (
    <section className="jc-readout">
      <div className="jc-split">
        <h2>
          第 <strong>{seq(v.i)}</strong> / 28 次读出
        </h2>
        <div className="jc-steppers">
          <button
            aria-label="上一次读出"
            disabled={v.i === 0}
            onClick={() => change({ i: v.i - 1 })}
          >
            <ChevronLeft />
          </button>
          <button
            aria-label="下一次读出"
            disabled={v.i === 27}
            onClick={() => change({ i: v.i + 1 })}
          >
            <ChevronRight />
          </button>
        </div>
      </div>
      <input
        type="range"
        aria-label="读出序号"
        min={1}
        max={28}
        value={v.i + 1}
        onChange={(e) => change({ i: Number(e.target.value) - 1 })}
      />
      <div className="jc-endpoints">
        <span>01 · 首次</span>
        <span>28 · 末次</span>
      </div>
      <div className="jc-strips">
        {bands.map((b) => (
          <StripView key={b} {...{ a, v, change, b }} idx={markAt(m, v, b)} />
        ))}
      </div>
      <p>
        同一时刻的三条原始记录，每条 1,608 × 128 个感光样本，横纵各隔 4 个取 1 个。{colour[v.b]}
        带在主点列的纵向视角从 {fmt(r[0])}° 到 {fmt(r[1])}°。
      </p>
      <dl className="jc-stats">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
function Trace({ a, v, m, change }: Props & { m: Mosaic }) {
  const p = coordinates(m.ref, v.u, v.v)
  const target = surface(m.ref, v.u, v.v)
  const hits = bands.map((b) => sample(a, markAt(m, v, b)))
  const loc = p
    ? fmt(Math.abs(p.lat)) +
      '°' +
      (p.lat < 0 ? 'S' : 'N') +
      '　' +
      fmt(Math.abs(p.lon)) +
      '°' +
      (p.lon < 0 ? 'W' : 'E')
    : '球面以外'
  const times = hits.flatMap((hit) => (hit ? [a.times.poses[v.mode][hit.i].dt] : []))
  const all = times.length === 3
  const gaps = hits.map((hit, b) => {
    const q = hit ? ground(a, a.times.poses[v.mode][hit.i], hit.b, hit.x, hit.y) : null
    return (
      names[b] +
      ' ' +
      (!hit ? '无覆盖' : q && target ? distance(q, target).toFixed(2) + ' km' : '未相交')
    )
  })
  return (
    <section className="jc-trace">
      <header>
        <small>01 / 同一地表点</small>
        <h2>
          {all
            ? '三次取样跨度 ' + fmt(Math.max(...times) - Math.min(...times), 3) + ' s'
            : times.length
              ? '只有 ' + times.length + ' 个通道覆盖'
              : '此处没有取样'}
        </h2>
        <div className="jc-location" aria-live="polite">
          {loc}
        </div>
        <p>
          点图或用方向键移动十字。选择读数可回到对应的原始条带。列和行从 0
          起，均为该色带内部坐标。
        </p>
        <button
          className="jc-reset"
          onClick={() => change({ u: defaults.u, v: defaults.v, i: defaults.i, b: defaults.b })}
        >
          <LocateFixed /> 回到示例点
        </button>
      </header>
      <div className="jc-readings">
        <div className="jc-measure">
          <span>色带</span>
          <span>读出</span>
          <span>列 / 行</span>
          <span>EDR</span>
          <span>展开</span>
          <span>RDR</span>
        </div>
        {hits.map((hit, b) =>
          hit ? (
            <button
              key={b}
              className="jc-measure"
              aria-label={
                colour[b] +
                '带，第 ' +
                (hit.i + 1) +
                ' 次，列 ' +
                hit.x +
                ' 行 ' +
                hit.y +
                '，原始码 ' +
                hit.code +
                '，展开 ' +
                hit.raw +
                '，处理值 ' +
                hit.rdr
              }
              aria-pressed={v.i === hit.i && v.b === b}
              onClick={() => change({ i: hit.i, b: hit.b, mark: true })}
            >
              <b>{names[b]}</b>
              <span>{seq(hit.i)}</span>
              <span>
                {hit.x} / {hit.y}
              </span>
              <span>{hit.code}</span>
              <span>{hit.raw}</span>
              <span>{num(hit.rdr)}</span>
            </button>
          ) : (
            <div key={b} className="jc-measure">
              <b>{names[b]}</b>
              <span>—</span>
              <span>未覆盖</span>
            </div>
          ),
        )}
        <p>
          参考视角固定在仪器核改正后的第 09
          次。重叠区优先取接近条带中线的一次，再取最近的抽样格点。
        </p>
        {times.length > 0 && (
          <p>按球心光时估计，格点落地位置到十字的直线距离为 {gaps.join('，')}。</p>
        )}
      </div>
    </section>
  )
}
export function Board(p: Props) {
  const m = useMemo(() => mosaic(p.a, p.v.mode), [p.a, p.v.mode])
  return (
    <>
      <div className="jc-board">
        <Disk {...p} m={m} />
        <Readout {...p} m={m} />
      </div>
      <Trace {...p} m={m} />
    </>
  )
}
