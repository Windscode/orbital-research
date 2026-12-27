import { useId } from 'react'
import { Box } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { marks, viewBox } from './plate'
import {
  fmt,
  norm,
  probes,
  positions as sensors,
  vector,
  type Solution,
  type Trial,
} from './field'

const signs = ['X', 'Y', 'Z']
const positions = [
  [54, 42],
  [-60, 26],
  [-42, -38],
  [43, -40],
]

export default function ProbePlate({
  trial,
  result,
  select,
  pick,
}: {
  trial: Trial
  result: Solution
  select: (k: number) => void
  pick: (n: number | null) => void
}) {
  const id = useId()
  const { channel, mode } = trial
  const { pairs, rows } = result
  const current = trial.probe
  const linked = pairs.flatMap(([a, b], k) =>
    a === current || b === current ? ['CH ' + (k + 1)] : [],
  )
  const [i, j] = pairs[channel]
  const [x1, y1] = marks[j]
  const [x2, y2] = marks[i]
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI
  const baseline = rows[channel]
  const length = norm(baseline)
  const description =
    '从 ' +
    probes[j] +
    ' 指向 ' +
    probes[i] +
    '，三维间距 ' +
    fmt(length, 4) +
    ' 米。实线表示所选基线，虚线表示其余接入基线。'
  return (
    <figure className="rp-figure">
      <div className="rp-projection">
        <div className="rp-chart">
          <svg viewBox={viewBox} role="img" aria-label={description}>
            <defs>
              <pattern
                id={id + 'g'}
                width={760 / 13.6}
                height={760 / 13.6}
                x={380}
                y={270}
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M0 55.88V0H55.88"
                  fill="none"
                  stroke="#accfe2"
                  strokeOpacity=".18"
                  strokeWidth="1.35"
                />
              </pattern>
              <linearGradient id={id + 'l'} x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#0c1c27" />
                <stop offset="0.5" stopColor="#1d3a4b" />
                <stop offset="1" stopColor="#0d2131" />
              </linearGradient>
            </defs>
            <rect width="760" height="540" fill={'url(#' + id + 'l)'} />
            <rect width="760" height="540" fill={'url(#' + id + 'g)'} />
            <image
              href={assetUrl('/images/rpwi-v29/juice.webp')}
              x="0"
              y="0"
              width="760"
              height="540"
              opacity=".83"
            />
            {pairs.map(
              ([a, b], k) =>
                mode !== 3 &&
                k !== channel && (
                  <g key={k} strokeDasharray="9 8" fill="none">
                    <path
                      d={'M' + marks[a].join(' ') + ' L' + marks[b].join(' ')}
                      stroke="#061520"
                      strokeWidth="5"
                      opacity=".65"
                    />
                    <path
                      d={'M' + marks[a].join(' ') + ' L' + marks[b].join(' ')}
                      stroke="#b5e3ea"
                      strokeWidth="2.5"
                    />
                  </g>
                ),
            )}
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#071726"
              strokeWidth="7"
              opacity=".8"
            />
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#ffb574"
              strokeWidth="4"
            />
            <path
              d="M12 0 L-10 -10 L-5 0 L-10 10 Z"
              fill="#ffb574"
              stroke="#ffb574"
              strokeLinejoin="round"
              strokeWidth="2"
              transform={
                'translate(' +
                (x1 + x2) / 2 +
                ' ' +
                (y1 + y2) / 2 +
                ') rotate(' +
                angle +
                ')'
              }
            />
            {marks.map(([x, y], n) => {
              const inUse = pairs.some(([a, b]) => a === n || b === n)
              const active = i === n || j === n,
                color = active ? '#ffbe80' : inUse ? '#c0ecff' : '#a4b6c4'
              const [dx, dy] = positions[n]
              return (
                <g key={n} transform={'translate(' + x + ' ' + y + ')'}>
                  <line x2={dx} y2={dy} stroke={color} strokeWidth="1.5" />
                  <circle
                    r={active ? 14 : 11}
                    fill="#0b1d2b"
                    stroke={color}
                    strokeWidth={active ? 3 : 2}
                  />
                  <circle r="5" fill={color} />
                  {current === n && (
                    <circle
                      r="22"
                      stroke="#9ff5d5"
                      strokeWidth="3"
                      fill="none"
                    />
                  )}
                </g>
              )
            })}
          </svg>
          {marks.map(([x, y], n) => (
            <button
              key={n}
              className="rp-pick"
              style={{
                left: ((x + positions[n][0]) / 760) * 100 + '%',
                top: ((y + positions[n][1]) / 540) * 100 + '%',
              }}
              aria-pressed={current === n}
              data-end={i === n || j === n}
              aria-label={'查看 ' + probes[n] + ' 的位置和接线'}
              onClick={() => pick(current === n ? null : n)}
            >
              {probes[n]}
              {i === n ? '+' : j === n ? '−' : ''}
            </button>
          ))}
        </div>
        <a href="#/vehicles?model=juice&part=langmuir">
          <Box size={16} /> 三维构型
        </a>
      </div>
      <figcaption>
        <div>
          <span>
            CH {channel + 1}　{probes[i]} − {probes[j]}
          </span>
          <b>
            {fmt(length, 4)} <small>m</small>
          </b>
        </div>
        <dl>
          {baseline.map((v, k) => (
            <div key={k}>
              <dt>Δ{signs[k]}</dt>
              <dd>{fmt(v)}</dd>
            </div>
          ))}
        </dl>
      </figcaption>
      <p className="rp-probe-status" role="status">
        {current === null ? (
          '选 LP 标签看位置和接线，选通道看三维间距。箭头从负端指向正端。投影网格每格一米。'
        ) : (
          <>
            <b>{probes[current]}　</b>机体系坐标（{vector(sensors[current])}
            ）m。
            <br />
            {linked.length
              ? '接入 ' + linked.join('、') + '。'
              : '在模式 ' + mode + ' 中未接入差分测量。'}
          </>
        )}
      </p>
      <div className="rp-channels" role="group" aria-label="查看通道基线">
        {pairs.map(([a, b], k) => (
          <button
            key={k}
            onClick={() => select(k)}
            aria-pressed={channel === k}
            aria-label={
              '通道 ' +
              (k + 1) +
              '，' +
              probes[a] +
              ' 减 ' +
              probes[b] +
              '，' +
              fmt(result.measured[k], 4) +
              ' 毫伏'
            }
          >
            <span>CH {k + 1}</span>
            <span>
              {probes[a]} − {probes[b]}
            </span>
            <b>
              {fmt(result.measured[k], 4)} <small>mV</small>
            </b>
          </button>
        ))}
      </div>
    </figure>
  )
}
