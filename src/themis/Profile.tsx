import { useMemo } from 'react'
import { measure, type Catalog, type Match, type Point } from './brightness'

export function Profile({
  catalog: c,
  match: m,
  point: p,
  select,
  side,
}: {
  catalog: Catalog
  match: Match
  point: Point
  select: (p: Point) => void
  side: number
}) {
  const { samples, low, high, path, holes } = useMemo(() => {
    const samples = Array.from(
      { length: c.width },
      (_, x) => measure(c, m, { x, y: p.y }, side).delta,
    )
    const valid = samples.filter(Number.isFinite)
    const low = valid.length ? Math.floor(Math.min(...valid) / 4) * 4 : 0
    const high = valid.length
      ? Math.max(low + 4, Math.ceil(Math.max(...valid) / 4) * 4)
      : 4
    let d = '',
      pen = false
    const holes: number[] = []
    samples.forEach((v, x) => {
      if (!Number.isFinite(v)) {
        pen = false
        holes.push(x)
        return
      }
      d +=
        (pen ? 'L' : 'M') +
        x +
        ' ' +
        ((100 * (high - v)) / (high - low)).toFixed(3)
      pen = true
    })
    return { samples, low, high, path: d, holes }
  }, [c, m, side, p.y])
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    select({
      x: Math.max(
        0,
        Math.min(240, Math.round((240 * (e.clientX - box.left)) / box.width)),
      ),
      y: p.y,
    })
  }
  const now = samples[p.x]
  return (
    <section className="tm-profile">
      <header>
        <h3>沿东西方向的亮温差</h3>
        <span>
          A − B　{side === 1 ? '单点' : side + ' × ' + side + ' 滑动均值'}　/ K
        </span>
      </header>
      <div
        className="tm-chart"
        role="img"
        aria-label={
          '东西剖面，' +
          (Number.isFinite(now)
            ? '当前位置亮温差 ' + now.toFixed(2) + ' K'
            : '当前位置没有共同有效样本') +
          '。用横向坐标滑块可逐点查看。'
        }
        onPointerDown={(e) => {
          if (e.button === 0) {
            e.currentTarget.setPointerCapture(e.pointerId)
            move(e)
          }
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e)
        }}
      >
        <svg
          viewBox="0 0 240 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {holes.map((x) => (
            <rect
              key={x}
              x={x - 0.51}
              width="1.02"
              y="0"
              height="100"
              fill="#e8eced"
            />
          ))}
          {[0, 25, 50, 75, 100].map((y) => (
            <path
              key={y}
              d={'M0 ' + y + 'H240'}
              stroke="#c8d0d5"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {low < 0 && high > 0 && (
            <path
              d={'M0 ' + (100 * high) / (high - low) + 'H240'}
              stroke="#42525d"
              strokeDasharray="4 3"
              vectorEffect="non-scaling-stroke"
            />
          )}
          <path
            d={path}
            stroke="#ac411a"
            strokeWidth="1.7"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            fill="none"
          />
          <path
            d={'M' + p.x + ' 0V100'}
            stroke="#112133"
            strokeWidth="1.3"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {[0, 1, 2, 3, 4].map((n) => (
          <span key={n} style={{ top: n * 25 + '%' }}>
            {high - ((high - low) * n) / 4}
          </span>
        ))}
        {[-12, -6, 0, 6, 12].map((k) => (
          <b key={k} style={{ left: ((k + 12) / 24) * 100 + '%' }}>
            {k > 0 ? '+' : ''}
            {k}
          </b>
        ))}
        {Number.isFinite(now) && (
          <i
            style={{
              left: (p.x / 240) * 100 + '%',
              top: ((high - now) / (high - low)) * 100 + '%',
            }}
          />
        )}
      </div>
      <p>
        距图心子午线的标称东西距离 / km　<span>灰区缺少配对观测</span>
      </p>
    </section>
  )
}
