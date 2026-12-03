import { useState } from 'react'
import sample from '../research/bearing-preview-v25.json'
import { ArrowUpRight } from 'lucide-react'
const x = (v: number) => 6 + (v / 23) * 274,
  y = (v: number) => 84 - (v / 130) * 76
const line = sample.samples
  .map(
    (p, i) => (i ? 'L' : 'M') + x(p[1]).toFixed(2) + ' ' + y(p[2]).toFixed(2),
  )
  .join(' ')
export default function BearingPreview() {
  const [i, setI] = useState(2),
    v = sample.loads[i]
  return (
    <section className="bearing-preview">
      <div>
        <small>试验实测　/　背侧位移计</small>
        <select
          aria-label="选择钢板试验载荷"
          value={i}
          onChange={(e) => setI(Number(e.target.value))}
        >
          {sample.loads.map((a, n) => (
            <option key={a.kN} value={n}>
              {a.kN} kN
            </option>
          ))}
        </select>
      </div>
      <svg
        viewBox="0 0 286 92"
        role="img"
        aria-label={'钢板的载荷位移曲线，' + v.kN + ' 千牛处的峰前和峰后交点'}
        preserveAspectRatio="none"
      >
        <path d="M6 8V84H280" fill="none" stroke="#697d88" />
        <path
          d={line}
          fill="none"
          stroke="#8ed6cd"
          strokeWidth="1.7"
          vectorEffect="non-scaling-stroke"
        />
        <path
          d={'M6 ' + y(v.kN) + 'H280'}
          stroke="#f8b17d"
          strokeDasharray="4 4"
        />
        {[v.pre, v.post].map((o) => (
          <circle
            key={o.lo}
            cx={x(o.x)}
            cy={y(v.kN)}
            r="3"
            fill="#ffc491"
            stroke="#263541"
            strokeWidth="1"
          />
        ))}
      </svg>
      <div className="bearing-evidence">
        {[v.pre, v.post].map((o, n) => {
          return (
            <a
              key={o.lo}
              href={
                '#/project?section=bearing-test&load=' +
                v.kN +
                '&branch=' +
                (n ? 'post_peak' : 'pre_peak')
              }
            >
              <span>{n ? '峰后' : '峰前'}首个交点</span>
              <b>
                {o.x.toFixed(3)} mm <ArrowUpRight size={12} />
              </b>
            </a>
          )
        })}
      </div>
    </section>
  )
}
