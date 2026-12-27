import { useMemo } from 'react'
import {
  short,
  windowLabel,
  backgrounds,
  withPulse,
  type Control,
} from './settings'
import { reference, type Integrated } from './analysis'
import type { PolarContext } from './PulseChart'
import { percent } from './plot'

function Crossings({ s, result }: { s: Control; result: Integrated }) {
  const { duration: d, summary: v } = result
  const noisy = v.sigma === 0 || v.net < 3 * v.sigma
  if (!d)
    return (
      <p className="po-null">
        累计净信号没有形成有效的 5% 和 95% 两个上穿点。请扩大选窗或更换能段。
      </p>
    )
  const rel = (t: number) =>
    percent((t - s.signal[0]) / (s.signal[1] - s.signal[0]))
  return (
    <>
      <div className="po-duration-number">
        <strong>{short(d.duration, 3)}</strong> s
      </div>
      <div className="po-baseline" aria-hidden="true">
        <i
          style={{
            left: rel(d.t05),
            right: rel(s.signal[1] - d.t95 + s.signal[0]),
          }}
        />
      </div>
      <dl className="po-cross">
        <div>
          <dt>5% 处</dt>
          <dd>{short(d.t05, 3)} s</dd>
        </div>
        <div>
          <dt>95% 处</dt>
          <dd>{short(d.t95, 3)} s</dd>
        </div>
      </dl>
      {noisy && (
        <p className="po-warn">
          净计数低于约 3 倍计数误差。基线波动就可能移动上穿点，请谨慎解读。
        </p>
      )}
    </>
  )
}
export function Timing({ data, s, result, adjust }: PolarContext) {
  const ref = useMemo(() => reference(data), [data])
  const { before, after, weights } = result
  const option = backgrounds.find(([k]) => k === s.background)![1]
  return (
    <section className="po-chapter" id="po-timing">
      <header className="po-lead">
        <span>01　/　时间</span>
        <h2>最后一段有多重要？</h2>
        <p>
          先截取前 25 秒，再把右端推到 50
          秒。用全能段、线性本底和死时间校正计算，窗内累计净信号从 5% 走到 95%
          的时间由 {short(ref.short.duration, 2)} 秒变为{' '}
          {short(ref.long.duration, 2)} 秒。较弱的第三段把终点向后推了近 19 秒。
        </p>
      </header>
      <div className="po-dual">
        <div className="po-crossing">
          <h3>窗内 5%–95% 跨度</h3>
          <p>
            {windowLabel(s.signal)} s　/　{option}　/　
            {s.live ? '已校正死时间' : '未校正死时间'}
          </p>
          <Crossings s={s} result={result} />
          <div className="po-choices">
            <span>信号窗</span>
            {([25, 50] as const).map((n) => (
              <button
                key={n}
                aria-pressed={s.signal[0] === 0 && s.signal[1] === n}
                onClick={() => adjust(withPulse(s, [0, n]))}
              >
                0–{n} s
              </button>
            ))}
          </div>
        </div>
        <div className="po-alternatives">
          <h3>改变本底估计</h3>
          <p>
            把触发前后较平静的区间当作本底。选一行，比较同一能段和时间窗在不同估计下的结果。
          </p>
          <div role="group" aria-label="切换本底估计方法">
            <div className="po-matrix-head">
              <span>估计方法</span>
              <span>净计数率 / s⁻¹</span>
              <span>跨度 / s</span>
            </div>
            {result.alternatives.map((row) => (
              <button
                key={row.method}
                onClick={() => adjust({ background: row.method })}
                aria-pressed={s.background === row.method}
              >
                <span>{row.label}</span>
                <span>
                  {short(row.rate)} <small>± {short(row.sigma)}</small>
                </span>
                <span>
                  {row.duration ? short(row.duration.duration, 3) : '无解'}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="po-compare-note">
        <p>
          <b>目录 T₉₀　38.76 ± 0.26 s</b>
          {'　'}
          <a href={data.paper} target="_blank" rel="noreferrer">
            Kole 等（2020）§4.2
          </a>{' '}
          采用 POLAR 数据。这里固定时间窗，以 0.25 s
          为步长，累计净计数率乘箱宽，保留负值，在首次向上跨过阈值的箱内线性插值。这里的跨度不沿用论文的误差。
        </p>
      </div>
      <details className="po-detail">
        <summary>核算本底、曝光和计数误差</summary>
        <div>
          <p>
            前本底窗 {windowLabel(s.before)} s 内有 {short(before.on, 0)}{' '}
            次触发，曝光 {short(before.exposure, 5)} s。后本底窗{' '}
            {windowLabel(s.after)} s 内有 {short(after.on, 0)} 次，曝光{' '}
            {short(after.exposure, 5)}{' '}
            s。按窗口中心时刻线性插值时，两个中心都按活时间加权。合并估计把两边计数相加，再除以总曝光。
          </p>
          <p>
            当前预计本底为 aN₁ + bN₂，a = {short(weights.before, 6)}，b ={' '}
            {short(weights.after, 6)}
            。假定三个互不相交的窗口内计数独立且服从泊松分布，净计数方差近似为 N
            + a²N₁ + b²N₂。N
            为信号窗总触发。光变点若落在本底窗内，另计共用样本的协方差。
          </p>
          <p>
            前端电子学忙于读出时，新的触发可能被漏计。每个 0.25 s 基础箱用
            10–750 keV 全能段触发的 <code>dead_ratio</code> 均值 d 估算曝光 0.25
            × (1 − d)
            s。所有能段和方位共享这组曝光。误差条只反映计数涨落，未包含本底形状、曝光估计和响应标定的不确定度。
          </p>
        </div>
      </details>
    </section>
  )
}
