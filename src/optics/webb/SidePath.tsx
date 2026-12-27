import { type PathView, fromSky } from './path'
import { webbMirrors as m, type WebbTrace, type XYZ } from './index'
// Orthographic projection to the V1/V3 plane. Both axes use 64 px/m.
const x = (v: number) => 568 - 64 * v
const y = (v: number) => 237 - 64 * v
const plot = (p: XYZ) => x(p[2]) + ',' + y(p[1])
const beam = (r: WebbTrace) => {
  const first = fromSky(r)
  return first ? [first, ...r.path].map(plot).join(' ') : ''
}
function conic(
  mirror: typeof m.PM | typeof m.SM | typeof m.TM,
  min: number,
  max: number,
) {
  return Array.from({ length: 81 }, (_, i) => {
    const v = min + ((max - min) * i) / 80,
      d = (v - mirror.y) ** 2
    return plot([
      0,
      v,
      mirror.z +
        d /
          (mirror.radius +
            Math.sqrt(mirror.radius ** 2 - (1 + mirror.conic) * d)),
    ])
  }).join(' ')
}
export default function SidePath({ ray, rays, s }: PathView) {
  return (
    <svg
      viewBox="0 0 730 484"
      role="img"
      aria-label="光路侧投影，V1 向左，V3 向上。不显示 V2 方向的距离。"
      className="wb-side"
    >
      <g stroke="#8297a7" strokeWidth=".65" opacity=".32">
        {Array.from({ length: 11 }, (_, i) => (
          <path key={i} d={'M' + x(8 - i) + ' 19v418'} />
        ))}
        {Array.from({ length: 7 }, (_, i) => (
          <path key={i} d={'M42 ' + y(i - 3) + 'H710'} />
        ))}
      </g>
      <g fill="#a9c0cf" fontSize="14" textAnchor="middle">
        {[8, 7, 6, 5, 4, 3, 2, 1, 0, -1, -2].map((n) => (
          <text key={n} x={x(n)} y={458}>
            {n}
          </text>
        ))}
        {[-3, -2, -1, 0, 1, 2, 3].map((n) => (
          <text key={n} y={y(n) + 5} x={25}>
            {n}
          </text>
        ))}
        <text x="374" y="480">
          V1 / m
        </text>
        <text x="68" y="22">
          V3 / m
        </text>
      </g>
      <g fill="none" stroke="#f3bf6d" strokeWidth="5">
        <polyline points={conic(m.PM, -3.25, -0.665)} />
        <polyline points={conic(m.PM, 0.665, 3.25)} />
        <polyline points={conic(m.SM, -0.369, 0.369)} />
        <polyline points={conic(m.TM, -0.0355, 0.4815)} />
        <path d={'M' + x(m.FSM.z) + ' ' + y(m.FSM.y + 0.08625) + 'v11.04'} />
        <path
          d={'M' + x(-1.96) + ' 169v135'}
          stroke="#c6d3db"
          strokeDasharray="4 3"
          strokeWidth="1.5"
        />
      </g>
      <g fill="none">
        {s.beam &&
          rays.map((r, i) => (
            <polyline
              key={i}
              points={beam(r)}
              stroke="#e9b981"
              strokeWidth=".85"
              opacity=".25"
            />
          ))}
        <polyline points={beam(ray)} stroke="#57f5fc" strokeWidth="2.4" />
        {ray.missPoint && (
          <polyline
            points={[ray.path[ray.path.length - 1], ray.missPoint]
              .map(plot)
              .join(' ')}
            stroke="#ff8262"
            strokeWidth="2.3"
            strokeDasharray="6 4"
          />
        )}
      </g>
      {ray.path.map((p, i) => (
        <circle
          key={i}
          cx={x(p[2])}
          cy={y(p[1])}
          r="4.5"
          stroke="#111e29"
          fill="#c8ffff"
        />
      ))}
      <g fill="#f2f5f4" fontSize="16" textAnchor="middle">
        <text x="89" y="195">
          次镜
        </text>
        <text x="574" y="38">
          主镜
        </text>
        <text x="619" y="190">
          三镜
        </text>
        <text x="499" y="284">
          精跟踪镜
        </text>
        <text x="691" y="154">
          截面
        </text>
      </g>
    </svg>
  )
}
