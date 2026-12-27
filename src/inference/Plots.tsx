import { useState } from 'react'
import {
  heaterStop,
  initialK,
  temperatures,
  minPower,
  maxPower,
  minStep,
  maxStep,
  type Observation,
  type Fit,
  type Result,
  type Row,
  type Settings,
} from './thermal'

const left = 51,
  right = 428,
  top = 27,
  bottom = 202
const px = (v: number) => Number(v.toFixed(2))
const point = (x: number, y: number) => px(x) + ',' + px(y)
const axisY = (low: number, high: number) => (v: number) =>
  bottom - ((bottom - top) * (v - low)) / (high - low)
const aInk = '#ba4a18',
  bInk = '#176885'
const yTicks = (min: number, max: number, step: number) =>
  Array.from(
    { length: Math.round((max - min) / step) + 1 },
    (_, i) => min + i * step,
  )

export function Thermogram({
  fit,
  rows,
  state,
  data,
}: {
  fit: Fit | null
  rows: Row[]
  state: Settings
  data: Observation[]
}) {
  const x = (t: number) => left + (t * (right - left)) / 36
  const series = fit
    ? Array.from({ length: 145 }, (_, i) =>
        temperatures(i / 4, fit.g, fit.power),
      )
    : []
  const ymax = Math.max(
    325,
    Math.ceil((Math.max(initialK, ...series.map((d) => d.A)) + 0.25) / 5) * 5,
  )
  const y = axisY(300, ymax)
  const wrong = state.clock === 'received'
  const dual = state.channels === 'AB'
  const sensors = dual ? (['A', 'B'] as const) : (['A'] as const)
  return (
    <figure className="ti-thermogram">
      <figcaption>
        <strong>测温记录</strong>
        <span>温度 / K</span>
      </figcaption>
      <svg
        viewBox="0 0 444 234"
        role="img"
        aria-label={
          '0 到 36 秒的温度。横轴采用' +
          (wrong ? '收齐' : '采样') +
          '时刻，共选中 ' +
          data.length +
          ' 个温度值。'
        }
      >
        <rect
          x={left}
          y={top}
          width={x(heaterStop) - left}
          height={bottom - top}
          fill="#fbecda"
        />
        {yTicks(300, ymax, 5).map((v) => (
          <g key={v}>
            <path d={'M' + point(left, y(v)) + 'H' + right} stroke="#cbd4d9" />
            <text x={left - 9} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {yTicks(0, 36, 6).map((v) => (
          <g key={v}>
            <path
              d={'M' + point(x(v), top) + 'V' + bottom}
              stroke={v === heaterStop ? '#b67740' : '#dce2e4'}
              strokeDasharray={v === heaterStop ? '4 3' : '2 4'}
            />
            <text x={x(v)} y={222} textAnchor="middle">
              {v}
            </text>
          </g>
        ))}
        <text x={left} y={16} fill="#8f420d">
          加热
        </text>
        <text x={x(heaterStop) + 9} y={16}>
          停止加热
        </text>
        <text x={right} y={16} textAnchor="end">
          t / s
        </text>
        {sensors.map((sensor) => {
          const color = sensor === 'A' ? aInk : bInk
          return (
            <g key={sensor}>
              {series.length > 0 && (
                <polyline
                  points={series
                    .map((d, i) => point(x(i / 4), y(d[sensor])))
                    .join(' ')}
                  stroke={color}
                  fill="none"
                  strokeWidth={2.4}
                  strokeDasharray={sensor === 'A' ? undefined : '7 3'}
                />
              )}
              {rows.map((r) => {
                if (!r.values || r.received === null) return null
                const active = data.some((d) => d.packet === r.id)
                const temp = r.values[sensor],
                  level = y(temp),
                  at = x(wrong ? r.received : r.sample)
                return (
                  <g key={r.id}>
                    {wrong && active && (
                      <>
                        <path
                          d={'M' + point(x(r.sample), level) + 'H' + px(at)}
                          stroke={color}
                          strokeDasharray="2 3"
                          strokeWidth="1.5"
                        />
                        <circle
                          cx={x(r.sample)}
                          cy={level}
                          r="3.1"
                          stroke={color}
                          fill="white"
                        />
                      </>
                    )}
                    <circle
                      cx={at}
                      cy={level}
                      r={active ? 5.2 : 3.5}
                      strokeWidth="1.8"
                      fill={active ? color : 'white'}
                      stroke={active ? 'white' : '#97a4ad'}
                    >
                      <title>
                        {'第 ' +
                          r.id +
                          ' 包 · ' +
                          sensor +
                          ' ' +
                          temp.toFixed(1) +
                          ' K · ' +
                          r[state.clock] +
                          ' s'}
                      </title>
                    </circle>
                  </g>
                )
              })}
            </g>
          )
        })}
      </svg>
      <p>
        <span className="ti-key ti-a">A 加热端</span>
        {dual && <span className="ti-key ti-b">B 接收热量</span>}
        <span>{wrong ? '点线标出时刻错位' : '空心为未选记录'}</span>
      </p>
    </figure>
  )
}

export function SolutionPlot({
  result,
  fit,
  probe,
}: {
  result: Result
  fit: Fit
  probe: (g: number | null) => void
}) {
  const x = (g: number) =>
    left + ((g - minStep / 100) * (right - left)) / ((maxStep - minStep) / 100)
  const y = axisY(minPower, maxPower)
  const [tip, setTip] = useState(false)
  const floor = Number.isFinite(fit.error) ? fit.error : 0
  const step = fit.g.toFixed(2)
  const cursor = x(fit.g)
  return (
    <figure className="ti-solutions">
      <figcaption>
        <strong>哪些参数符合读数</strong>
        <span>发热功率 / W</span>
      </figcaption>
      <div className="ti-map">
        <svg
          viewBox="0 0 444 234"
          role="img"
          aria-label={
            result.bands.length +
            ' 段可行热导，共 ' +
            result.count +
            ' 个网格点。虚线为每个热导下使最大绝对温差最小的功率。'
          }
        >
          {yTicks(minPower, maxPower, 20).map((v) => (
            <g key={v}>
              <path
                d={'M' + point(left, y(v)) + 'H' + right}
                stroke="#476070"
                strokeWidth=".8"
              />
              <text x={left - 9} y={y(v) + 4} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          {[0.1, 2, 4, 6, 8].map((g) => (
            <g key={g}>
              <path
                d={'M' + point(x(g), top) + 'V' + bottom}
                stroke="#4b6472"
                strokeDasharray="2 5"
              />
              <text x={x(g)} y="222" textAnchor="middle">
                {g}
              </text>
            </g>
          ))}
          <text x={right} y={16} textAnchor="end">
            G / (W/K)
          </text>
          {result.bands.map(({ part, gMin, gMax }) => {
            const path = part
              .map((f) => point(x(f.g), y(f.high)))
              .concat([...part].reverse().map((f) => point(x(f.g), y(f.low))))
            return (
              <g key={gMin}>
                <rect
                  x={x(gMin)}
                  y={top}
                  width={Math.max(1, x(gMax) - x(gMin))}
                  height={bottom - top}
                  fill="#79d7ca"
                  fillOpacity=".1"
                />
                <path
                  d={'M' + path.join('L') + 'Z'}
                  fill="#8ee9d9"
                  stroke="#8ee9d9"
                  strokeWidth={1.7}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              </g>
            )
          })}
          <polyline
            points={result.fits.map((f) => point(x(f.g), y(f.power))).join(' ')}
            fill="none"
            stroke="#f1eee7"
            strokeWidth="1.4"
            strokeDasharray="4 4"
          />
          <path
            d={'M' + point(cursor, top) + 'V' + bottom}
            stroke="#ffad79"
            strokeWidth="1.5"
          />
          <circle
            cx={cursor}
            cy={y(fit.power)}
            r="5.2"
            fill="#fd8745"
            stroke="#fff"
            strokeWidth="2"
          />
          {tip && (
            <g
              transform={
                'translate(' +
                Math.min(325, Math.max(left, cursor - 50)) +
                ' 2)'
              }
            >
              <rect width="99" height="22" rx="3" fill="#153144" />
              <text x="49" y="16" textAnchor="middle">
                G = {step}
              </text>
            </g>
          )}
        </svg>
        <input
          type="range"
          aria-label="在参数图上试选热导"
          aria-valuetext={
            step + ' 瓦每开尔文，最大偏差 ' + floor.toFixed(4) + ' 开尔文'
          }
          min={minStep}
          max={maxStep}
          value={Math.round(fit.g * 100)}
          onChange={(e) => probe(e.currentTarget.valueAsNumber / 100)}
          onFocus={() => setTip(true)}
          onBlur={() => setTip(false)}
        />
      </div>
      <p>
        <span className="ti-key ti-range">可行功率</span>
        <span className="ti-key ti-best">各档最小偏差解</span>
        <span>横拖试选热导</span>
      </p>
    </figure>
  )
}
