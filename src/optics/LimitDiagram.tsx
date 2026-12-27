import { useMemo } from 'react'
import type { PointerEvent } from 'react'
import { idealLimit, materials, type Illumination } from './ray'
import { arnoldRows, report } from './settings'

const X = (angle: number) => 44 + (angle + 30) * 3.8
const Y = (angle: number) => 233 - angle * 2.28
export default function LimitDiagram({
  beam,
  update,
}: {
  beam: Illumination
  update: (p: Partial<Illumination>) => void
}) {
  const { index, wave } = materials[beam.medium]
  const active = idealLimit(beam.azimuth, index)
  const series = useMemo(
    () =>
      Array.from({ length: 601 }, (_, i) => {
        const azimuth = -30 + i / 5
        return (
          X(azimuth).toFixed(1) +
          ',' +
          Y(idealLimit(azimuth, index).angle).toFixed(3)
        )
      }).join('L'),
    [index],
  )
  function select(e: PointerEvent<SVGSVGElement>) {
    const matrix = e.currentTarget.getScreenCTM()
    if (!matrix) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      matrix.inverse(),
    )
    update({
      azimuth: Math.max(-30, Math.min(90, +((p.x - 44) / 3.8 - 30).toFixed(1))),
    })
  }
  const label =
    active.kind === 'tir'
      ? '出现非全反射'
      : active.kind === 'aperture'
        ? '有效口径消失'
        : '上半空间内没有截止'
  return (
    <section className="cc-proof">
      <article>
        <small>02　/　方位角扫描</small>
        <h3>转动棱镜，哪一道限制先出现？</h3>
        <p>
          固定光源方向，绕棱镜轴旋转
          120°，三条棱就回到等效位置。图中扫过一个周期。在每个方位，从正入射逐步倾斜，记录最先失去全反射或几何回射区消失时的外部入射角。
        </p>
        <p>
          以 532 nm 为例，方位 −30° 时，光线在一个背面上首先接近临界角。转到
          +30°，三个背面都能保持全反射，先消失的是入口和展开后出口的交集。
        </p>
        <a href={report + '#page=27'} target="_blank" rel="noreferrer">
          核对 Arnold 报告表 3 ↗
        </a>
      </article>
      <figure>
        <div>
          <b>
            {wave} · {beam.azimuth}° 方位
          </b>
          <span>
            {label}
            {active.kind === 'open' ? '' : '　' + active.angle.toFixed(3) + '°'}
          </span>
        </div>
        <svg
          viewBox="0 0 526 285"
          role="img"
          aria-label={
            '理想直角模型的截止角随方位变化。' +
            label +
            '。所选入射角为' +
            beam.incidence +
            '度。'
          }
          onPointerDown={(e) => {
            if (e.button === 0) {
              e.currentTarget.setPointerCapture(e.pointerId)
              select(e)
            }
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) select(e)
          }}
        >
          <path d={'M44 233L' + series + 'L500 233Z'} fill="#d7e7e7" />
          <g fontSize="17" fill="#495d6a">
            <text x={45} y="19">
              外部入射角 φ
            </text>
            {[0, 20, 40, 60, 80].map((i) => (
              <g key={i}>
                <path
                  d={`M44 ${Y(i)}H500`}
                  stroke="#8fa5b2"
                  strokeOpacity=".48"
                />
                <text textAnchor="end" x={36} y={Y(i) + 5}>
                  {i}°
                </text>
              </g>
            ))}
            {[-30, -10, 10, 30, 50, 70, 90].map((i) => (
              <text x={X(i)} textAnchor="middle" y="257" key={i}>
                {i}°
              </text>
            ))}
            <text x="272" y="281" textAnchor="middle">
              光源方位角 θ
            </text>
          </g>
          <path
            d={'M' + series}
            stroke="#23656a"
            strokeWidth="2.7"
            fill="none"
          />
          {beam.medium !== 'ir' &&
            arnoldRows.map((row) => (
              <circle
                key={row[0]}
                cx={X(row[0])}
                cy={Y(row[beam.medium === 'red' ? 2 : 1])}
                r="4.3"
                stroke="#16545a"
                strokeWidth="2"
                fill="#fff"
              />
            ))}
          <path
            d={`M44 ${Y(beam.incidence)}H${X(beam.azimuth)}M${X(beam.azimuth)} 25V233`}
            stroke="#ae4b20"
            strokeWidth="1.4"
            strokeDasharray="4 4"
          />
          <circle
            cx={X(beam.azimuth)}
            cy={Y(beam.incidence)}
            r="5.6"
            stroke="#fff"
            strokeWidth="1.8"
            fill="#d24f18"
          />
        </svg>
        <figcaption>
          点击或拖动图面更改方位角。橙点是当前光源，青线为理想直角模型。
          {beam.medium === 'ir'
            ? '锗的折射率高，90° 为图轴边界。原表只列两种可见光。'
            : '空心点取自报告，曲线独立计算。'}
        </figcaption>
      </figure>
    </section>
  )
}
