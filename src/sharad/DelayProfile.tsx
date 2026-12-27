import { useEffect, useState } from 'react'
import type { RadarTrace, RadarStudy, RadarProfile } from './radar'
import { inflateProfiles, profilePath, readProfile } from './radar'
import { clamp } from './roll'
import { file, pick, signed } from './traceFormat'

// A small LRU avoids re-inflating while tracing along the same ridge.
// Delay a request while scrubbing rather than download all image blocks.
const cache = new Map<string, Uint8Array>()
function useProfile(study: RadarStudy, index: number, active: boolean) {
  const [status, set] = useState<{ trace?: RadarProfile; failed?: number }>({})
  const [retry, again] = useState(0)
  useEffect(() => {
    if (!active) return
    const url = file(profilePath(study, index))
    const ac = new AbortController()
    const publish = (buf: Uint8Array) => {
      if (ac.signal.aborted) return
      const trace = readProfile(study, buf, index)
      cache.delete(url)
      cache.set(url, buf)
      if (cache.size > 4) cache.delete(cache.keys().next().value!)
      set({ trace })
    }
    const known = cache.get(url)
    if (known) {
      publish(known)
      return
    }
    const timer = window.setTimeout(() => {
      fetch(url, { signal: ac.signal })
        .then((r) => {
          if (!r.ok) throw new Error(String(r.status))
          return r.arrayBuffer()
        })
        .then(inflateProfiles)
        .then(publish)
        .catch(() => {
          if (!ac.signal.aborted) set({ failed: index })
        })
    }, 180)
    return () => {
      ac.abort()
      clearTimeout(timer)
    }
  }, [active, index, study, retry])
  return {
    p: status.trace?.index === index ? status.trace : undefined,
    failed: status.failed === index,
    reload: () => {
      set({})
      again((n) => n + 1)
    },
  }
}
type Props = {
  item: RadarTrace
  study: RadarStudy
  active: boolean
  selected: number
  inspect: (line: number) => void
}
export default function DelayProfile({
  item,
  study,
  active,
  selected,
  inspect,
}: Props) {
  const { p, failed, reload } = useProfile(study, item.index, active)
  const [near, zoom] = useState(true)
  const low = near ? item.nadirLine - 50 : study.profiles.firstLine
  const high = near ? item.nadirLine + 50 : study.profiles.lastLine
  const line = clamp(selected, low, high)
  const x = (i: number) => ((i - low) * 1000) / (high - low)
  const y = (db: number) => 196 - (db + 12) * 3
  const k = line - (p?.firstLine || 0)
  const time = (i: number) => signed((i - study.datumLine) * study.stepUs, 4)
  const move = (i: number) => inspect(clamp(i, low, high))
  const draw = (sim: boolean) => {
    if (!p) return ''
    const pts = []
    for (let i = low; i <= high; i++) {
      const j = i - p.firstLine
      const top = sim ? 196 - p.clutter[j] * 189 : y(p.db[j])
      pts.push(x(i).toFixed(2) + ' ' + top.toFixed(2))
    }
    return 'M' + pts.join('L')
  }
  return (
    <section className="vlr-scope">
      <div className="vlr-profile-title">
        <h3>第 {item.index + 1} 迹的延迟剖面</h3>
        <div className="vlr-buttons">
          <button
            aria-pressed={near}
            onClick={() => {
              zoom(true)
              inspect(item.peakLine)
            }}
          >
            地表附近
          </button>
          <button
            aria-pressed={!near}
            onClick={() => {
              zoom(false)
              inspect(item.peakLine)
            }}
          >
            全图范围
          </button>
        </div>
      </div>
      {p && active ? (
        <div className="vlr-probe">
          <div className="vlr-profile-vals">
            <span className="vlr-db">实测 {p.db[k].toFixed(2)} dB</span>
            <span className="vlr-sim">
              模拟亮度 {(100 * p.clutter[k]).toFixed(1)}%
            </span>
            <span>
              第 {line} 行 · {time(line)} μs
            </span>
          </div>
          <div className="vlr-probe-chart">
            <div className="vlr-probe-db">
              <span>48</span>
              <span>24</span>
              <span>0</span>
            </div>
            <div className="vlr-probe-pct">
              <span>100%</span>
              <span>50%</span>
              <span>0%</span>
            </div>
            <div className="vlr-probe-field">
              <svg
                viewBox="0 0 1000 200"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {[0, 24, 48].map((v) => (
                  <path
                    key={v}
                    stroke="#becccf"
                    d={'M0 ' + y(v) + 'h1000'}
                    strokeDasharray="2 4"
                  />
                ))}
                <rect
                  x={x(item.nadirLine - 3.5)}
                  width={x(item.nadirLine + 3.5) - x(item.nadirLine - 3.5)}
                  y="6"
                  height="190"
                  fill="#d95d2718"
                />
                <path
                  d={draw(true)}
                  fill="none"
                  stroke="#386caa"
                  strokeWidth="1.25"
                />
                <path
                  d={draw(false)}
                  fill="none"
                  stroke="#9b3513"
                  strokeWidth={near ? 1.55 : 1}
                />
                <path d={'M' + x(line) + ' 0V200'} stroke="#162834" />
              </svg>
              <input
                type="range"
                aria-label="延迟剖面读数行"
                aria-valuetext={
                  '第 ' +
                  line +
                  ' 行，' +
                  p.db[k].toFixed(2) +
                  ' 分贝，模拟亮度 ' +
                  (100 * p.clutter[k]).toFixed(1) +
                  '%'
                }
                value={line}
                min={low}
                max={high}
                onChange={(e) => move(+e.target.value)}
                onPointerMove={(e) => {
                  if (e.pointerType === 'mouse' && e.buttons === 0)
                    move(
                      low +
                        pick(
                          e.currentTarget.getBoundingClientRect(),
                          e.clientX,
                          high - low + 1,
                        ),
                    )
                }}
              />
            </div>
            <div className="vlr-probe-ticks">
              <span>{low}</span>
              <span>{((high + low) / 2) | 0} 行</span>
              <span>{high}</span>
            </div>
          </div>
          <div className="vlr-pin">
            <button onClick={() => move(item.peakLine)}>
              窗内峰 {item.peakLine}
            </button>
            <button onClick={() => move(item.nadirLine)}>
              天底 {item.nadirLine}
            </button>
            <button
              onClick={() => {
                if (item.firstLine < low || item.firstLine > high) zoom(false)
                inspect(item.firstLine)
              }}
            >
              首返 {item.firstLine}
            </button>
            <button
              onClick={() => {
                zoom(false)
                inspect(item.noiseLine)
              }}
            >
              噪声 {item.noiseLine}
            </button>
          </div>
        </div>
      ) : (
        <div className="vlr-wait" role="status">
          {!active ? (
            '暂停回放后读取剖面'
          ) : failed ? (
            <button onClick={reload}>剖面读取失败，重试</button>
          ) : (
            '正在读取本迹剖面…'
          )}
        </div>
      )}
      <p>
        左轴为相对本景平均噪声的功率，显示步长 0.25
        dB。右轴为模拟图的相对亮度。请比较回波出现的时间，两条曲线没有共用的功率单位。时间以
        MOLA 等位面为零。
      </p>
    </section>
  )
}
