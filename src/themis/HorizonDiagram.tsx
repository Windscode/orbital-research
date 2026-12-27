import { canUseNavigationKey } from '../navigationKeys'
import { useState } from 'react'
import type { Terrain, Site, Illumination } from './terrain'
import { section, horizonCsv } from './sightLine'
import { Download } from 'lucide-react'

export const deg = (v: number, p = 2) => v.toFixed(p) + '°'
export const sign = (v: number) => (v > 0 ? '+' : '') + deg(v, 3)

export function HorizonDiagram({
  t,
  site,
  sun,
  id,
  control,
}: {
  t: Terrain
  site: Site
  sun: Illumination
  id: string
  control?: { horizon128: number; blocker128Km: number }
}) {
  const [zoom, change] = useState(true)
  const z = section(t, site, sun, zoom)
  const { percent: y } = z
  const { altitude, horizon, semiDiameter, blockerKm, margin, localHorizon } =
    sun
  const start = y(altitude + semiDiameter),
    band = ((2 * semiDiameter) / (z.top - z.bottom)) * 100
  const [cursor, move] = useState<number | null>(null)
  const idx = cursor ?? z.points.findIndex((q) => q.km === blockerKm)
  const current = z.points[idx]
  const select = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const distance = ((e.clientX - box.left) * 100) / box.width
    let k = 0
    for (let i = 1; i < z.points.length; i++)
      if (
        Math.abs(z.points[i].km - distance) <
        Math.abs(z.points[k].km - distance)
      )
        k = i
    move(k)
  }
  function download() {
    const csv = horizonCsv(site, t, id, sun)
    const url = URL.createObjectURL(
      new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    )
    const a = document.createElement('a')
    a.href = url
    a.download =
      id +
      '-horizon-' +
      site.lat.toFixed(5) +
      'N-' +
      site.lon.toFixed(5) +
      'E.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1200)
  }
  return (
    <div className="mr-line-group">
      <section className="mr-section" aria-label="太阳方位的地形视角">
        <header>
          <h4>朝太阳方向看</h4>
          <div>
            {z.near && (
              <button onClick={() => change(!zoom)} aria-pressed={zoom}>
                {zoom ? '完整纵轴' : '放大地平线'}
              </button>
            )}
            <button onClick={download}>
              <Download size={14} />
              沿线 CSV
            </button>
          </div>
        </header>
        <div className="mr-tokens">
          <span>地形仰角</span>
          <span>太阳中心与上下缘</span>
          <span>12 km 处分辨率改变</span>
        </div>
        <div
          className="mr-chart"
          role="slider"
          tabIndex={0}
          aria-label="沿太阳方位逐点读取地形仰角。Home 从起点读，回车回到最高点"
          aria-valuemin={1}
          aria-valuemax={z.points.length}
          aria-valuenow={idx + 1}
          aria-valuetext={
            current.km.toFixed(1) + ' 公里，仰角 ' + deg(current.angle, 3)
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
          onKeyDown={(e) => {
            if (!canUseNavigationKey(e)) return
            const keys: Record<string, number | null> = {
              ArrowDown: idx - 1,
              ArrowLeft: idx - 1,
              ArrowUp: idx + 1,
              ArrowRight: idx + 1,
              Home: 0,
              End: z.points.length - 1,
              Enter: null,
            }
            if (!Object.hasOwn(keys, e.key)) return
            e.preventDefault()
            const k = keys[e.key]
            move(
              k === null ? null : Math.max(0, Math.min(z.points.length - 1, k)),
            )
          }}
        >
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {z.ticks.map((n) => (
              <path
                key={n}
                d={'M0 ' + y(n) + 'H100'}
                stroke={n === 0 ? '#98a8ae' : '#d1dbdf'}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <path d={z.d + 'V100 H.2 Z'} fill="#bdd9db" opacity=".75" />
            <path
              d={z.d}
              stroke="#095d67"
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
              strokeWidth="1.8"
              fill="none"
            />
            <path
              d="M12 0V100"
              stroke="#536675"
              strokeDasharray="3 3"
              vectorEffect="non-scaling-stroke"
            />
            <rect
              width="100"
              y={start}
              height={band}
              fill="#ef8321"
              opacity=".26"
            />
            <path
              d={'M0 ' + y(altitude) + 'H100'}
              stroke="#be4c11"
              vectorEffect="non-scaling-stroke"
              strokeWidth="1.6"
            />
            <path
              d={'M' + current.km + ' 0V100'}
              stroke="#0b232f"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <i
            className="mr-peak"
            style={{ left: blockerKm + '%', top: y(horizon) + '%' }}
          />
          {current.angle >= z.bottom && (
            <i
              className="mr-now"
              style={{ left: current.km + '%', top: y(current.angle) + '%' }}
            />
          )}
          {z.ticks.map((n) => (
            <span key={n} style={{ top: y(n) + '%' }}>
              {n}°
            </span>
          ))}
          {[0, 20, 40, 60, 80, 100].map((d) => (
            <b key={d} style={{ left: d + '%' }}>
              {d === 100 ? '100 km' : d}
            </b>
          ))}
        </div>
        <div className="mr-cursor">
          <span>
            {cursor === null ? '最高点' : '取样点'}　{current.km.toFixed(1)}{' '}
            km　·　{deg(current.angle, 3)}
          </span>
          <button onClick={() => move(null)} disabled={cursor === null}>
            回到最高点
          </button>
        </div>
        <p>
          横轴是沿火星表面量出的弧长。点图或按方向键读数。
          {z.cut ? '纵轴已放大，较低的地形在图外。' : ''}
        </p>
      </section>
      <article className="mr-comparison">
        <h4>远山对地平线的影响</h4>
        <table>
          <thead>
            <tr>
              <th scope="col">搜索范围</th>
              <th scope="col">地平线</th>
              <th scope="col">太阳余角</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">至 12 km</th>
              <td>{deg(localHorizon, 3)}</td>
              <td>{sign(altitude - localHorizon)}</td>
            </tr>
            <tr>
              <th scope="row">至 100 km</th>
              <td>{deg(horizon, 3)}</td>
              <td>{sign(margin)}</td>
            </tr>
            {control && (
              <tr>
                <th scope="row">全程细网格</th>
                <td>{deg(control.horizon128, 3)}</td>
                <td>{sign(altitude - control.horizon128)}</td>
              </tr>
            )}
          </tbody>
        </table>
        <p>
          太阳余角等于太阳中心高度减去沿途最高仰角。
          {blockerKm > 12
            ? '计入远处地形后，地平线升高 ' +
              deg(horizon - localHorizon, 3) +
              '。'
            : '最高点落在近区，延长剖面没有改变地平线。'}
          {control
            ? '同一路径全程改用每度 128 格复算，最高点在 ' +
              control.blocker128Km.toFixed(2) +
              ' km。'
            : ''}
        </p>
        <div className="mr-times">
          {[
            ['扫描开始', sun.startMargin],
            ['整景中时', margin],
            ['扫描结束', sun.stopMargin],
          ].map(([label, v]) => (
            <div key={label}>
              <span>{label}</span>
              <b>{sign(Number(v))}</b>
            </div>
          ))}
        </div>
        <p>
          {sun.startMargin * sun.stopMargin <= 0
            ? '整景起止时刻的余角跨过了零。'
            : '三次取样各用该时刻的太阳方位。'}
          太阳视半径为 {deg(semiDiameter, 3)}。
          {Math.abs(margin) <= semiDiameter
            ? '整景中时，太阳中心所在的竖直线上，地平线落在日面上下缘之间。'
            : ''}
          未给出此行的精确曝光时刻，仅凭中心余角无法确定实际受光量。
        </p>
      </article>
    </div>
  )
}
