import { useMemo, useRef, useState, type PointerEvent } from 'react'
import { ChevronDown, Crosshair, ArrowLeft, ArrowRight } from 'lucide-react'
import {
  bandLabel,
  clock,
  initial,
  extent,
  moveLimit,
  names,
  pulses,
  peakOf,
  regions,
  steps,
  short,
  windowLabel,
  withPulse,
  type Adjust,
  type Control,
  type Region,
} from './settings'
import { analyzePolar, type PolarData, type PolarWindow } from './burst'
import type { Integrated } from './analysis'
import { chartDomain, chartStep, percent } from './plot'

export type PolarContext = {
  data: PolarData
  s: Control
  result: Integrated
  adjust: Adjust
}
function Chart({ data, s, result, adjust }: PolarContext) {
  const { curve, peak } = result
  const plot = useMemo(
    () => chartDomain(curve, s),
    [curve, s.net, s.full, s.signal],
  )
  const {
    start,
    stop,
    x,
    y,
    rate,
    yTicks,
    xTicks,
    area,
    path,
    background,
    at,
    bins,
  } = plot
  const sel = at(s.t)
  const xNow = x((Math.max(start, sel.lo) + Math.min(stop, sel.hi)) * 0.5)
  const grab = useRef<number | null>(null)
  const focus = (evt: PointerEvent<HTMLDivElement>) => {
    const { left, width } = evt.currentTarget.getBoundingClientRect()
    const target = at(start + ((stop - start) * (evt.clientX - left)) / width)
    adjust({ t: Math.max(start, target.lo) })
  }
  const advance = (key: string) => {
    const time = chartStep(sel.lo, key, s.step, [
      start,
      bins[bins.length - 1].lo,
    ])
    if (time !== null) {
      adjust({ t: Math.min(time, stop - 0.25) })
      return true
    }
    return false
  }
  return (
    <>
      <div className="po-legend">
        <span>
          <i />
          {s.net ? '净计数率' : '总计数率'}　s⁻¹
        </span>
        {!s.net && (
          <span>
            <i />
            估计本底
          </span>
        )}
        <span>
          <i />
          信号窗
        </span>
      </div>
      <div className="po-plot">
        {yTicks.map((n) => (
          <span
            className={'po-ytick' + (n === 0 ? ' is-origin' : '')}
            style={{ top: percent(y(n)) }}
            key={n}
          >
            <span>{n}</span>
          </span>
        ))}
        {xTicks.map((n) => (
          <span className="po-xtick" style={{ left: percent(x(n)) }} key={n}>
            <span>{n}</span>
          </span>
        ))}
        {regions.map((key) => {
          const a = x(Math.max(start, s[key][0])),
            b = x(Math.min(stop, s[key][1]))
          return b > a ? (
            <span
              key={key}
              className={'po-window is-' + key}
              style={{ left: percent(a), width: percent(b - a) }}
            />
          ) : null
        })}
        <svg
          viewBox="0 0 1000 260"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="polar-fill" x2="0" y2="1">
              <stop stopColor="#bdaaff" stopOpacity=".49" />
              <stop offset="1" stopColor="#847ae5" stopOpacity=".065" />
            </linearGradient>
          </defs>
          <path d={area} fill="url(#polar-fill)" />
          <path
            d={path}
            fill="none"
            stroke="#c2b8ff"
            strokeWidth="1.6"
            vectorEffect="non-scaling-stroke"
          />
          {!s.net && (
            <path
              d={background}
              stroke="#f8ba62"
              strokeWidth="1.6"
              strokeDasharray="5 3"
              fill="none"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        <span className="po-time" style={{ left: percent(xNow) }}>
          <i style={{ top: percent(y(rate(sel))) }} />
          <b
            style={{
              left: percent(xNow > 0.74 ? 0 : 1),
              transform:
                'translateX(' +
                (xNow > 0.74 ? '-100%' : xNow < 0.2 ? '0' : '-50%') +
                ')',
            }}
          >
            {sel.lo} s
          </b>
        </span>
        <div
          className="po-hit"
          role="slider"
          tabIndex={0}
          aria-label="查看光变曲线的时间箱"
          aria-valuemin={bins[0].lo}
          aria-valuemax={bins[bins.length - 1].lo}
          aria-valuenow={sel.lo}
          aria-valuetext={
            windowLabel([sel.lo, sel.hi]) +
            ' 秒，净计数率每秒 ' +
            short(sel.netRate)
          }
          onPointerDown={(e) => {
            if (e.isPrimary && e.button === 0) {
              e.currentTarget.setPointerCapture(e.pointerId)
              grab.current = e.pointerId
              focus(e)
            }
          }}
          onPointerMove={(e) => {
            if (grab.current === e.pointerId) focus(e)
          }}
          onLostPointerCapture={() => {
            grab.current = null
          }}
          onKeyDown={(e) => {
            if (!e.altKey && !e.metaKey && !e.ctrlKey && advance(e.key))
              e.preventDefault()
          }}
        />
      </div>
      <div className="po-under">
        <div className="po-cursor">
          <button
            aria-label="上一个时间箱"
            disabled={sel === bins[0]}
            onClick={() => advance('ArrowLeft')}
          >
            <ArrowLeft />
          </button>
          <span>{windowLabel([sel.lo, sel.hi])} s</span>
          <button
            aria-label="下一个时间箱"
            disabled={sel === bins[bins.length - 1]}
            onClick={() => advance('ArrowRight')}
          >
            <ArrowRight />
          </button>
        </div>
        <span>横轴　距触发时刻 / s</span>
      </div>
      <div className="po-bin">
        <span>
          <small>起点 UTC</small>
          {clock(data.unix, sel.lo)}
        </span>
        <span>
          <small>触发</small>
          {short(sel.on, 0)}
        </span>
        <span>
          <small>预计本底</small>
          {short(sel.expected)}
        </span>
        <span>
          <small>净计数率 / s⁻¹</small>
          {short(sel.netRate)} ± {short(sel.sigmaRate)}
        </span>
        <button disabled={!peak} onClick={() => peak && adjust({ t: peak.lo })}>
          <Crosshair />
          窗内峰值
        </button>
      </div>
      {!peak && (
        <p className="po-notice">
          信号窗里没有完整的显示箱，请缩短分箱时长或扩大信号窗。
        </p>
      )}
      {bins.some((b) => b.expected < 0) && (
        <p className="po-notice">
          窗外的线性外推出现负本底。请扩大本底窗，或换用两侧合并估计。
        </p>
      )}
    </>
  )
}

function BoxInput({
  s,
  k,
  edge,
  adjust,
}: {
  s: Control
  k: Region
  edge: 0 | 1
  adjust: Adjust
}) {
  const value = s[k][edge]
  const [draft, edit] = useState<string | null>(null)
  const { min, max } = extent(s, k, edge)
  const commit = () => {
    if (draft && Number.isFinite(Number(draft)))
      adjust(moveLimit(s, k, edge, Number(draft)))
    edit(null)
  }
  return (
    <input
      type="number"
      aria-label={names[k] + (edge ? '窗终点' : '窗起点') + '（秒）'}
      min={min}
      max={max}
      step=".25"
      value={draft ?? value}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => edit(e.currentTarget.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') {
          e.preventDefault()
          edit(null)
        }
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault()
          edit(null)
          adjust(
            moveLimit(s, k, edge, value + (e.key === 'ArrowUp' ? 0.25 : -0.25)),
          )
        }
      }}
      onBlur={commit}
    />
  )
}
function WindowStrip({ s, adjust }: { s: Control; adjust: Adjust }) {
  const drag = useRef<{
    id: number
    key: Region
    edge: 0 | 1
    dx: number
  } | null>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const x = (n: number) => percent((n + 100) / 245)
  const windows = regions.map((k) => s[k])
  return (
    <div className="po-limits">
      <div className="po-limit-axis" ref={wrap}>
        {[-100, -50, 0, 50, 100, 145].map((n) => (
          <span className="po-stop" key={n} style={{ left: x(n) }}>
            {n}
          </span>
        ))}
        {regions.map((k, i) => {
          const [lo, hi] = windows[i]
          return (
            <div
              key={k}
              className={
                'po-segment is-' +
                k +
                ((s.background === 'before' && k === 'after') ||
                (s.background === 'after' && k === 'before')
                  ? ' unused'
                  : '')
              }
              style={{ left: x(lo), width: percent((hi - lo) / 245) }}
            >
              {([0, 1] as const).map((edge) => {
                const { min, max } = extent(s, k, edge)
                const value = s[k][edge]
                return (
                  <span
                    tabIndex={0}
                    role="slider"
                    key={edge}
                    aria-label={
                      '拖动' + names[k] + (edge ? '窗终点' : '窗起点')
                    }
                    aria-valuemin={min}
                    aria-valuemax={max}
                    aria-valuenow={value}
                    aria-valuetext={value + ' 秒'}
                    className={'po-grip ' + (edge ? 'is-end' : 'is-start')}
                    onPointerDown={(e) => {
                      if (!e.isPrimary || e.button !== 0) return
                      const rect = e.currentTarget.getBoundingClientRect()
                      drag.current = {
                        key: k,
                        edge,
                        id: e.pointerId,
                        dx: e.clientX - rect.left - rect.width / 2,
                      }
                      e.currentTarget.setPointerCapture(e.pointerId)
                    }}
                    onPointerMove={(e) => {
                      const d = drag.current
                      if (!d || d.id !== e.pointerId || !wrap.current) return
                      const { left, width } =
                        wrap.current.getBoundingClientRect()
                      adjust(
                        moveLimit(
                          s,
                          d.key,
                          d.edge,
                          ((e.clientX - d.dx - left) * 245) / width - 100,
                        ),
                      )
                    }}
                    onLostPointerCapture={() => {
                      drag.current = null
                    }}
                    onKeyDown={(e) => {
                      if (e.ctrlKey || e.metaKey || e.altKey) return
                      const v = chartStep(value, e.key, 0.25, [min, max])
                      if (v !== null) {
                        e.preventDefault()
                        adjust(moveLimit(s, k, edge, v))
                      }
                    }}
                  />
                )
              })}
            </div>
          )
        })}
      </div>
      <div className="po-limit-inputs">
        {regions.map((k) => (
          <div key={k} className={'is-' + k}>
            <span>{names[k]}</span>
            <BoxInput s={s} k={k} edge={0} adjust={adjust} />
            <i>至</i>
            <BoxInput s={s} k={k} edge={1} adjust={adjust} />
            <small>s</small>
          </div>
        ))}
      </div>
    </div>
  )
}

const equalWindow = (a: PolarWindow, b: PolarWindow) =>
  a[0] === b[0] && a[1] === b[1]
function SignalPresets({ data, s, adjust }: PolarContext) {
  return (
    <div className="po-presets" role="group" aria-label="切换信号时间窗">
      {pulses.map(([caption, w]) => (
        <button
          key={caption}
          aria-pressed={equalWindow(s.signal, w)}
          onClick={() => {
            const next = withPulse(s, w)
            const peak = peakOf(analyzePolar(data, { ...s, ...next }).curve, w)
            adjust({ ...next, t: peak?.lo ?? w[0] })
          }}
        >
          <b>{caption}</b>
          <span>
            {w[0]}–{w[1]} s
          </span>
        </button>
      ))}
    </div>
  )
}
export function PulseChart(props: PolarContext) {
  const { data, s, adjust, result } = props
  const { summary: v } = result
  const [edges, open] = useState(false)
  return (
    <section
      className="po-readout"
      aria-labelledby="po-read-title"
      id="po-curve"
    >
      <div className="po-subhead">
        <h2 id="po-read-title">天极的光变曲线</h2>
        <div className="po-options">
          <label>
            分箱
            <select
              aria-label="光变分箱时长"
              value={s.step}
              onChange={(e) => adjust({ step: +e.target.value })}
            >
              {steps.map((dt) => (
                <option key={dt} value={dt}>
                  {dt} s
                </option>
              ))}
            </select>
          </label>
          <label>
            能段
            <select
              aria-label="沉积能量范围"
              value={s.band}
              onChange={(e) => adjust({ band: +e.target.value })}
            >
              {data.bands.map((_, i) => (
                <option key={i} value={i - 1}>
                  {bandLabel(data.bands, i - 1)} keV{i ? '' : ' · 全部'}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <SignalPresets {...props} />
      <div className="po-instrument">
        <div className="po-graph">
          <div className="po-controls">
            <div className="po-tabs" role="group" aria-label="计数率显示方式">
              <button
                aria-pressed={!s.net}
                onClick={() => adjust({ net: false })}
              >
                含本底
              </button>
              <button
                aria-pressed={s.net}
                onClick={() => adjust({ net: true })}
              >
                扣除本底
              </button>
            </div>
            <button
              className="po-text"
              aria-pressed={s.full}
              onClick={() => adjust({ full: !s.full })}
            >
              {s.full ? '放大活动段' : '看全部 245 s'}
            </button>
          </div>
          <Chart {...props} />
        </div>
        <aside>
          <p>信号窗　{windowLabel(s.signal)} s</p>
          <div className="po-number">
            <b>{short(v.netRate, 2)}</b>
            <span>± {short(v.sigmaRate, 2)} s⁻¹</span>
          </div>
          <p>平均净计数率 · 1σ</p>
          <dl>
            <div>
              <dt>触发次数</dt>
              <dd>{short(v.on, 0)}</dd>
            </div>
            <div>
              <dt>预计本底</dt>
              <dd>{short(v.expected, 2)}</dd>
            </div>
            <div>
              <dt>净计数</dt>
              <dd>{short(v.net, 2)}</dd>
            </div>
            <div>
              <dt>{s.live ? '有效曝光' : '经过时间'}</dt>
              <dd>{short(v.exposure, 4)} s</dd>
            </div>
          </dl>
          <label>
            <input
              type="checkbox"
              checked={s.live}
              onChange={(e) => adjust({ live: e.target.checked })}
            />
            校正死时间
          </label>
          <p>
            {s.live ? '关闭' : '开启'}后为 {short(result.changed.netRate, 2)}{' '}
            s⁻¹
          </p>
        </aside>
      </div>
      <button
        className="po-disclose"
        aria-expanded={edges}
        onClick={() => open(!edges)}
      >
        <b>调整本底和信号的时间窗</b>
        <span>最小步长 0.25 s</span>
        <ChevronDown />
      </button>
      {edges && (
        <div className="po-editor">
          <p>
            拖动端点或输入秒数，包含起点，排除终点。选用上方预设时，若与本底相交，对应本底窗会恢复默认值。
          </p>
          <WindowStrip s={s} adjust={adjust} />
          <button
            className="po-text"
            onClick={() =>
              adjust({
                before: initial.before,
                after: initial.after,
                signal: initial.signal,
                t: initial.t,
              })
            }
          >
            恢复三个默认窗口
          </button>
        </div>
      )}
      <p className="po-caption">
        前两段时间窗来自目录论文图
        11。第三段及合并窗口由本站选取。计数率取当前曝光时长作分母，峰值仅比较窗内完整的显示箱。
      </p>
    </section>
  )
}
