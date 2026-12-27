import { useLayoutEffect, useRef } from 'react'
import { size, type Archive, type Position, type Star } from './archive'
import { fmt, signed, type Panel } from './Frame'
import { starErrors } from './geometry'
import { PointControl } from './Measurement'

function StarStamp({ a, s }: { a: Archive; s: Star & { at: Position } }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [i, j] = s.seed
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    const image = ctx.createImageData(25, 25)
    const maximum = a.dn[j * size + i]
    for (let y = 0; y < 25; y++)
      for (let x = 0; x < 25; x++) {
        const dn = a.dn[(j + y - 12) * size + i + x - 12]
        const light = Math.asinh(Math.max(0, dn) / 5) / Math.asinh(maximum / 5)
        const n = 4 * (25 * y + x)
        image.data[n] = 7 + 248 * light
        image.data[n + 1] = 13 + 242 * light
        image.data[n + 2] = 21 + 234 * light
        image.data[n + 3] = 255
      }
    ctx.putImageData(image, 0, 0)
  }, [a, i, j])
  const x = s.at[0] - i + 12.5,
    y = s.at[1] - j + 12.5
  return (
    <figure className="pl-stamp">
      <div>
        <canvas width={25} height={25} ref={ref} aria-hidden="true" />
        <svg
          viewBox="0 0 25 25"
          role="img"
          aria-label="星点周围 25 乘 25 个像元。橙圈标记亮度中心，青色十字标记预测星位。"
        >
          <g fill="none" strokeWidth=".23">
            <circle
              cx={s.observed[0] - i + 12.5}
              cy={s.observed[1] - j + 12.5}
              r="2.6"
              stroke="#ffc379"
            />
            <path
              transform={'translate(' + x + ' ' + y + ')'}
              d="M-1.4 0H1.4M0 -1.4V1.4"
              stroke="#070d15"
              strokeWidth=".58"
            />
            <path
              transform={'translate(' + x + ' ' + y + ')'}
              d="M-1.4 0H1.4M0 -1.4V1.4"
              stroke="#6bfaf4"
            />
          </g>
        </svg>
      </div>
      <figcaption>25 × 25 px</figcaption>
    </figure>
  )
}

export function StarField(props: Panel) {
  const { a, v, change } = props
  const { stars, rms } = starErrors(a.frame, v.sky)
  const star = stars[v.star]
  const span = { state: 13, sky: 0.5, extra: 5 }[v.sky]
  const unit = 68 / span
  const obs = star.observed
  return (
    <div className="pl-panel pl-stars">
      <div className="pl-overline">
        星位均方根误差 <span>9 颗背景星 · Gaia DR3</span>
      </div>
      <div className="pl-result" aria-live="polite">
        <strong>
          {fmt(rms!, 2)} <small>px</small>
        </strong>
        <span>
          {v.sky === 'state' ? '常规姿态核' : '星场校正核'}
          <small>{v.sky === 'sky' ? '不叠加恒星光行差' : '计入恒星光行差'}</small>
        </span>
      </div>
      <PointControl {...props} />
      <div className="pl-star-plot">
        <svg
          viewBox="0 0 176 183"
          role="img"
          aria-label={'各星实测位置减去投影的残差。纵轴向下，每轴范围正负 ' + span + ' 像素。'}
        >
          <g transform="translate(88 74)">
            <rect x="-68" y="-68" width="136" height="136" fill="#eaf0ef" stroke="#bbcacc" />
            <path d="M-68 0H68 M0 -68V68" stroke="#9daad0" />
            {stars.map((s, i) => (
              <g key={s.id} color={i === v.star ? '#b35215' : '#215f79'}>
                <line
                  x1="0"
                  y1="0"
                  x2={s.dx * unit}
                  y2={s.dy * unit}
                  stroke="currentColor"
                  strokeWidth={i === v.star ? 1.7 : 1}
                  strokeOpacity={i === v.star ? 1 : 0.36}
                />
                <circle
                  cx={s.dx * unit}
                  cy={s.dy * unit}
                  r={i === v.star ? 4.8 : 2.1}
                  fill="currentColor"
                />
              </g>
            ))}
            <circle
              cx={star.dx * unit}
              cy={star.dy * unit}
              r="7"
              fill="none"
              stroke="#b35215"
              strokeWidth="1.35"
            />
            <g fontFamily="var(--mono)" fontSize="12" fill="#435766">
              <text x="-68" y="84">
                −{span}
              </text>
              <text y="84" textAnchor="middle">
                0
              </text>
              <text x="68" y="84" textAnchor="end">
                +{span}
              </text>
            </g>
            <text x="0" y="102" fontSize="11.6" fill="#435766" textAnchor="middle">
              实测 − 预测 · px
            </text>
          </g>
        </svg>
        <StarStamp a={a} s={star} />
      </div>
      <div className="pl-star-index" role="group" aria-label="选择背景星">
        {stars.map((s, i) => (
          <button key={s.id} aria-pressed={i === v.star} onClick={() => change({ star: i })}>
            {i + 1}
          </button>
        ))}
      </div>
      <div className="pl-stats" aria-live="polite">
        <div>
          第 {v.star + 1} 颗 · G {fmt(star.mag, 2)}
          <span>偏差 {fmt(star.error, 2)} px</span>
        </div>
        <div>
          列差 {signed(star.dx, 2)} px<span>行差 {signed(star.dy, 2)} px</span>
        </div>
        <div>
          亮度中心
          <span>
            ({fmt(obs[0], 2)}, {fmt(obs[1], 2)})
          </span>
        </div>
        <p className="pl-star-id">Gaia DR3 · {star.id}</p>
      </div>
      <p className="pl-note">
        橙圈标出光点中心，青色十字标出预测星位。左右两图中行坐标都向下增加。切换指向时，左图调整刻度，右图始终显示相同的
        25 × 25 像元。
      </p>
    </div>
  )
}
