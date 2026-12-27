import { useEffect, useMemo, useRef } from 'react'
import { ArrowUp } from 'lucide-react'
import type { PolarBin } from './burst'
import { bandsAt } from './analysis'
import { percent } from './plot'
import { bandLabel, interval, short, windowLabel } from './settings'
import type { PolarContext } from './PulseChart'

const palette = [
  [57, 137, 180],
  [24, 25, 49],
  [85, 70, 163],
  [182, 93, 185],
  [248, 127, 112],
  [255, 233, 144],
]
const breaks = [-100, 0, 50, 200, 500, 1000]
export function energyColour(rate: number) {
  const k = Math.max(
    0,
    Math.min(palette.length - 2, breaks.filter((n) => n < rate).length - 1),
  )
  const mix = Math.max(
    0,
    Math.min(1, (rate - breaks[k]) / (breaks[k + 1] - breaks[k])),
  )
  return (
    'rgb(' +
    palette[k]
      .map((x, i) => Math.round(x + (palette[k + 1][i] - x) * mix))
      .join(',') +
    ')'
  )
}
function Strip({
  bins,
  start,
  stop,
}: {
  bins: PolarBin[]
  start: number
  stop: number
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current?.getContext('2d')
    if (!c) return
    c.canvas.width = (stop - start) * 4
    for (const b of bins) {
      if (b.hi <= start || b.lo >= stop) continue
      c.fillStyle = energyColour(b.netRate)
      c.fillRect((b.lo - start) * 4, 0, (b.hi - b.lo) * 4, 1)
    }
  }, [bins, start, stop])
  return <canvas ref={ref} height="1" aria-hidden="true" />
}
export function Spectrum({ data, s, result, adjust }: PolarContext) {
  const rows = useMemo(
    () => bandsAt(data, s),
    [data, s.step, s.live, s.background, s.before, s.after, s.signal],
  )
  const [start, stop] = interval(s)
  const f = (t: number) => percent((t - start) / (stop - start))
  const spectrum = result.spectrum
  const bin = s.band >= 0 ? spectrum[s.band] : null
  const edge = bandLabel(data.bands, s.band)
  return (
    <section className="po-chapter" id="po-bands">
      <header className="po-lead">
        <span>02　/　沉积能量</span>
        <h2>哪一段能量更亮？</h2>
        <p>
          光子和探测器发生相互作用后，电子在闪烁棒中留下能量。图中每一行按一次触发在各棒中沉积的总能量分组。选一行，光变曲线和下方的方位图也会切到这一能段。
        </p>
      </header>
      <div className="po-stripplate">
        <div className="po-striphead">
          <span>沉积能量 / keV</span>
          <span>光变　/　每秒净计数</span>
          <span>窗内平均 / s⁻¹</span>
        </div>
        <div className="po-strips" role="group" aria-label="按沉积能量筛选">
          {spectrum.map((b, i) => (
            <button
              key={i}
              aria-label={
                '选择 ' +
                b.lo +
                ' 至 ' +
                b.hi +
                ' keV，平均净计数率 ' +
                short(b.netRate, 2)
              }
              aria-pressed={s.band === i}
              onClick={() => adjust({ band: s.band === i ? -1 : i })}
            >
              <span>{bandLabel(data.bands, i)}</span>
              <div>
                <Strip bins={rows[i]} start={start} stop={stop} />
                <i style={{ left: f(s.signal[0]) }} />
                <i style={{ left: f(s.signal[1]) }} />
              </div>
              <span>{short(b.netRate, 2)}</span>
            </button>
          ))}
          <div className="po-stripaxis">
            <span>相对时间 / s</span>
            <div>
              {[
                start,
                ...[0, 10, 20, 30, 40, 50].filter(
                  (t) =>
                    t >= start + 0.083 * (stop - start) &&
                    t <= stop - 0.083 * (stop - start) &&
                    (stop - start < 90 || t % 50 === 0),
                ),
                stop,
              ].map((t) => (
                <span key={t} style={{ left: f(t) }}>
                  {t}
                </span>
              ))}
            </div>
            <span>{s.step} s 采样</span>
          </div>
        </div>
        <div className="po-stripkey">
          <span>净计数率 / s⁻¹</span>
          <div>
            <div
              style={{
                background:
                  'linear-gradient(90deg,' +
                  breaks.map(energyColour).join(',') +
                  ')',
              }}
            />
            <div>
              {breaks.map((n, i) => (
                <span key={i}>
                  {i === 0 ? '≤' : i === breaks.length - 1 ? '≥' : ''}
                  {n}
                </span>
              ))}
            </div>
          </div>
          <span>竖线围出 {windowLabel(s.signal)} s</span>
        </div>
      </div>
      <div className="po-band-foot">
        <p>
          <b>{edge} keV</b>　
          {bin
            ? '带宽 ' +
              (bin.hi - bin.lo) +
              ' keV，平均每 keV 净计数率为 ' +
              short(bin.netRate / (bin.hi - bin.lo), 4) +
              ' s⁻¹。'
            : '当前保留全部能段。'}
          各能段带宽不同，比较谱形时需按带宽归一化。
        </p>
        <div>
          <button onClick={() => adjust({ band: -1 })} disabled={s.band === -1}>
            全部能段
          </button>
          <button
            onClick={() =>
              document
                .getElementById('po-curve')
                ?.scrollIntoView({ block: 'start' })
            }
          >
            查看光变 <ArrowUp />
          </button>
        </div>
      </div>
    </section>
  )
}
