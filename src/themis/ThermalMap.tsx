import { useEffect, useRef } from 'react'
import type { Catalog, Point, Field } from './brightness'
import { hour } from './brightness'

export const ramps = {
  warm: [
    '#180e2e',
    '#47265a',
    '#86305d',
    '#c74950',
    '#ee7544',
    '#fcbd6a',
    '#fff9ce',
  ],
  cold: [
    '#090e20',
    '#22254e',
    '#354c8d',
    '#1e80b0',
    '#37b5c3',
    '#92e1d7',
    '#f1ffe6',
  ],
  unified: [
    '#090e22',
    '#323471',
    '#656297',
    '#9e79a0',
    '#d99083',
    '#fac074',
    '#fff7cd',
  ],
  changed: [
    '#173b61',
    '#267aaa',
    '#77c0ca',
    '#f5ead2',
    '#ed9962',
    '#ce4634',
    '#7a1738',
  ],
}
type Ramp = keyof typeof ramps
const palettes = Object.fromEntries(
  Object.entries(ramps).map(([name, colors]) => [
    name,
    colors.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))),
  ]),
)
export function colors(
  values: Float64Array,
  ramp: Ramp,
  [min, max]: [number, number],
) {
  const data = new Uint8ClampedArray(values.length * 4)
  const stops = palettes[ramp]
  for (let i = 0; i < values.length; i++) {
    const v = values[i]
    if (!Number.isFinite(v)) continue
    const t =
      Math.max(0, Math.min(1, (v - min) / (max - min))) * (stops.length - 1)
    const j = Math.min(stops.length - 2, Math.floor(t))
    for (let channel = 0; channel < 3; channel++) {
      const a = stops[j][channel],
        b = stops[j + 1][channel]
      data[4 * i + channel] = a + (b - a) * (t - j)
    }
    data[4 * i + 3] = 255
  }
  return data
}
export function paint(
  ctx: CanvasRenderingContext2D,
  c: Catalog,
  values: Float64Array,
  ramp: Ramp,
  domain: [number, number],
) {
  ctx.putImageData(
    new ImageData(colors(values, ramp, domain), c.width, c.height),
    0,
    0,
  )
}
export type View = {
  x: number
  y: number
  width: number
  height: number
  zoom: number
}
export const frame = (p: Point, zoom = 1): View => {
  const width = Math.round(240 / zoom) + 1,
    height = Math.round(180 / zoom) + 1
  return {
    zoom,
    width,
    height,
    x: Math.min(241 - width, Math.max(0, p.x - (width - 1) / 2)),
    y: Math.min(181 - height, Math.max(0, p.y - (height - 1) / 2)),
  }
}
export function ThermalMap({
  catalog,
  field,
  slot,
  values,
  ramp,
  domain,
  view,
  point,
  select,
  side,
}: {
  catalog: Catalog
  field: Field
  slot: 'A' | 'B' | 'Δ'
  values: Float64Array
  ramp: Ramp
  domain: [number, number]
  view: View
  point: Point
  select: (p: Point) => void
  side: number
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const s = field.info
  const difference = slot === 'Δ'
  const description = difference
    ? 'A 减 B 的亮温差'
    : slot +
      ' · ' +
      s.observed.slice(0, 10) +
      ' 景中心地方太阳时 ' +
      hour(s.solar)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (ctx) paint(ctx, catalog, values, ramp, domain)
  }, [catalog, values, ramp, domain])
  function pointer(e: React.PointerEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const ix = Math.floor(((e.clientX - r.left) / r.width) * view.width)
    const iy = Math.floor(((e.clientY - r.top) / r.height) * view.height)
    select({
      x: view.x + Math.max(0, Math.min(view.width - 1, ix)),
      y: view.y + Math.max(0, Math.min(view.height - 1, iy)),
    })
  }
  const span = view.zoom === 1 ? 5 : view.zoom === 2 ? 2 : 1
  const u = ((point.x - view.x + 0.5) / view.width) * 100,
    v = ((point.y - view.y + 0.5) / view.height) * 100
  return (
    <figure className={'tm-figure tm-' + ramp}>
      <figcaption>
        <b>
          {difference
            ? 'A − B'
            : slot + '　' + s.observed.slice(0, 10).replaceAll('-', '.')}
        </b>
        <span>
          {difference ? (
            '相同网格 · 亮温差'
          ) : (
            <>
              景中心 <strong>{hour(s.solar)}</strong>
            </>
          )}
        </span>
      </figcaption>
      <div
        className="tm-raster"
        role="img"
        aria-label={description + '。点选或用下方坐标滑块移动十字线。'}
        onPointerDown={(e) => {
          if (e.button === 0) {
            e.currentTarget.setPointerCapture(e.pointerId)
            pointer(e)
          }
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) pointer(e)
        }}
      >
        <canvas
          ref={ref}
          width={catalog.width}
          height={catalog.height}
          style={{
            width: (catalog.width / view.width) * 100 + '%',
            height: (catalog.height / view.height) * 100 + '%',
            left: (-view.x / view.width) * 100 + '%',
            top: (-view.y / view.height) * 100 + '%',
          }}
        />
        <i className="tm-line-x" style={{ top: v + '%' }} />
        <i className="tm-line-y" style={{ left: u + '%' }} />
        <i
          className="tm-cross"
          style={{
            top: v + '%',
            left: u + '%',
            width: (side / view.width) * 100 + '%',
            height: (side / view.height) * 100 + '%',
          }}
        />
        <span className="tm-north" aria-hidden="true">
          ↑ N
        </span>
        <span
          className="tm-scale"
          style={{ width: (span * 1000) / view.width + '%' }}
        >
          {span} km
        </span>
      </div>
      <div className="tm-colorbar">
        <span>{domain[0]} K</span>
        <i
          style={{
            backgroundImage:
              'linear-gradient(to right,' + ramps[ramp].join(',') + ')',
          }}
        />
        <span>{domain[1]} K</span>
      </div>
    </figure>
  )
}
