import { canUseNavigationKey } from '../navigationKeys'
import { useId, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { Rotate3D } from 'lucide-react'
import {
  along,
  deg,
  dot,
  reflector,
  normals,
  ridgeAzimuth,
  rimPoint,
  type XYZ,
} from './geometry'
import { idealAperture, materials, type Illumination, type Trace } from './ray'
import { selectPoint } from './settings'

type Pair = [number, number]
type Projection = (p: XYZ) => Pair
const { height: h, radius: r } = reflector
const seq = (count: number, fn: (index: number) => XYZ) =>
  Array.from({ length: count }, (_, i) => fn(i))
const round = (xy: Pair) => xy.map((n) => n.toFixed(2)).join(',')
const path = (points: XYZ[], project: Projection) =>
  'M' + points.map((p) => round(project(p))).join('L')
const front = (a: number): XYZ => [r * Math.cos(a), r * Math.sin(a), h]
const vertex: XYZ = [0, 0, 0]

function directionMark(a: Pair, b: Pair, color: string) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1]
  if (Math.hypot(dx, dy) < 28) return null
  const tx = (a[0] + b[0]) / 2,
    ty = (a[1] + b[1]) / 2
  return (
    <path
      transform={`translate(${tx} ${ty}) rotate(${Math.atan2(dy, dx) / deg})`}
      fill={color}
      d="M7,0L-5,-4L-3,0L-5,4Z"
    />
  )
}

// Place callout text clear of the projected ray. In a grazing view two
// reflections can be almost coincident in the projection.
function labels(points: Pair[], events: Trace['events']) {
  const placed: Pair[] = []
  return events.map((e, i) => {
    if (e.face === undefined) return null
    const [x, y] = points[i]
    let choice: Pair = [x, y],
      best = -Infinity
    for (const radius of [28, 42, 57])
      for (let n = 0; n < 16; n++) {
        const theta = (n * Math.PI) / 8
        const p: Pair = [
          x + radius * Math.cos(theta),
          y + radius * Math.sin(theta),
        ]
        if (p[0] < 20 || p[0] > 420 || p[1] < 18 || p[1] > 390) continue
        const distances = points.slice(1).map(([bx, by], j) => {
          const [ax, ay] = points[j],
            dx = bx - ax,
            dy = by - ay
          const t = Math.min(
            1,
            Math.max(
              0,
              ((p[0] - ax) * dx + (p[1] - ay) * dy) / (dx * dx + dy * dy || 1),
            ),
          )
          return Math.hypot(p[0] - ax - t * dx, p[1] - ay - t * dy)
        })
        const score =
          Math.min(
            ...distances,
            ...placed.map(([a, b]) => Math.hypot(p[0] - a, p[1] - b) - 12),
            32,
          ) -
          radius * 0.29 +
          (x > 220 ? 1 : -1) * Math.cos(theta)
        if (score > best) {
          choice = p
          best = score
        }
      }
    placed.push(choice)
    const [cx, cy] = choice
    const accent = e.total ? '#edfff9' : '#ffac7f'
    return (
      <g key={i} stroke={accent}>
        <path d={`M${x} ${y}L${cx} ${cy}`} opacity=".84" strokeWidth="1" />
        <circle cx={x} cy={y} r={4.6} fill="#061e26" strokeWidth="2.5" />
        <circle cx={cx} cy={cy} r={12} fill="#112b37" strokeOpacity=".78" />
        <text
          x={cx}
          y={cy + 5}
          fill={accent}
          textAnchor="middle"
          stroke="none"
          fontWeight="650"
          fontSize="15"
        >
          {'ABC'[e.face]}
        </text>
      </g>
    )
  })
}

export function OpticalDrawing({
  beam,
  ray,
}: {
  beam: Illumination
  ray: Trace
}) {
  const id = useId().replaceAll(':', '')
  const [view, turn] = useState(-26)
  const v = view * deg,
    b = 24 * deg
  const right: XYZ = [Math.cos(v), -Math.sin(v), 0]
  const up: XYZ = [
    Math.sin(v) * Math.sin(b),
    Math.cos(v) * Math.sin(b),
    Math.cos(b),
  ]
  const sight: XYZ = [
    -Math.sin(v) * Math.cos(b),
    -Math.cos(v) * Math.cos(b),
    Math.sin(b),
  ]
  const project: Projection = (p) => [
    220 + 8.03 * dot(right, p),
    344 - 8.03 * dot(up, p),
  ]
  const planes = normals(beam.nominal ? materials[beam.medium].offset : 0)
  const top = seq(120, (i) => front(i * 3 * deg))
  const order = [0, 1, 2].sort(
    (a, b) => dot(planes[b], sight) - dot(planes[a], sight),
  )
  const faces = order.map((i) => {
    const rim = seq(41, (j) =>
      rimPoint(ridgeAzimuth(i + 1) + deg * 3 * j, planes),
    )
    const upper = seq(41, (j) =>
      front(ridgeAzimuth(i + 1) + deg * 3 * j),
    ).reverse()
    return { i, rim, upper }
  })
  const entry = ray.events[0].point
  const end = ray.events[ray.events.length - 1].point
  const points = ray.events.map((e) => project(e.point))
  const color = { green: '#9effbe', red: '#ff937c', ir: '#f8b2ff' }[beam.medium]
  const segments = [
    along(entry, 15, ray.towardSource),
    ...ray.events.map((e) => e.point),
    ...(ray.outgoing ? [along(end, 15, ray.outgoing)] : []),
  ]
  const full = path(segments, project)
  const fill = (key: string) => 'url(#' + id + key + ')'
  return (
    <div className="cc-drawing">
      <svg
        viewBox="0 0 440 402"
        role="img"
        aria-label={
          '角反射器正交投影，光线依次到达 ' + (ray.cycle || '棱或侧壁')
        }
      >
        <defs>
          <linearGradient id={id + 'cap'} x1="0" y1="0" x2=".35" y2="1">
            <stop stopColor="#d5edf2" stopOpacity=".38" />
            <stop offset=".35" stopColor="#64a6c5" stopOpacity=".16" />
            <stop offset=".93" stopColor="#b6e5ee" stopOpacity=".27" />
            <stop offset="1" stopColor="#edffff" stopOpacity=".46" />
          </linearGradient>
          <linearGradient id={id + 'edge'}>
            <stop stopColor="#ddf4ff" stopOpacity=".43" />
            <stop offset=".11" stopColor="#176080" stopOpacity=".14" />
            <stop offset=".72" stopColor="#8dbdcb" stopOpacity=".09" />
            <stop offset=".87" stopColor="#badaea" stopOpacity=".40" />
            <stop offset=".98" stopColor="#6294a5" stopOpacity=".22" />
          </linearGradient>
          {['#609eb7', '#245c74', '#90bbc9'].map((c, i) => (
            <linearGradient
              key={i}
              id={id + 'p' + i}
              x1={i === 1 ? '1' : '0'}
              x2={i === 1 ? '0' : '1'}
              y1="0"
              y2=".6"
            >
              <stop stopColor={c} stopOpacity=".8" />
              <stop offset=".74" stopColor={c} stopOpacity=".29" />
              <stop offset="1" stopColor="#c6effe" stopOpacity=".4" />
            </linearGradient>
          ))}
          <filter id={id + 'glow'} x="-40%" y="-60%" width="180%" height="220%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
          <linearGradient id={id + 'fade'} x1="0" y1="0" x2="0" y2=".14">
            <stop stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#fff" />
          </linearGradient>
          <mask
            id={id + 'ray'}
            maskUnits="userSpaceOnUse"
            x="0"
            y="0"
            width="440"
            height="402"
          >
            <rect width="440" height="402" fill={fill('fade')} />
          </mask>
        </defs>
        <g fill="none" stroke="#acd7e6" strokeOpacity=".48">
          <path d={path([vertex, [0, 0, 42]], project)} strokeDasharray="4 5" />
          {faces.map(({ i, rim }) => (
            <path
              key={i}
              d={path([vertex, ...rim], project) + 'Z'}
              fill={fill('p' + i)}
              strokeOpacity=".94"
              strokeWidth="1.25"
            />
          ))}
          {faces.map(({ i, rim, upper }) => (
            <path
              key={i}
              d={path([...rim, ...upper], project) + 'Z'}
              fill={fill('edge')}
            />
          ))}
          <path
            d={path(top, project) + 'Z'}
            stroke="#dbf5ff"
            strokeOpacity=".94"
            strokeWidth="1.55"
            fill={fill('cap')}
          />
          {[0, 1, 2].map((i) => (
            <path
              key={i}
              d={path([vertex, rimPoint(ridgeAzimuth(i), planes)], project)}
              stroke="#e7faff"
              strokeOpacity=".83"
            />
          ))}
        </g>
        <g mask={fill('ray')} fill="none" strokeLinejoin="round">
          <path d={full} stroke="#071b27" strokeWidth="6" opacity=".6" />
          <path
            d={full}
            stroke={color}
            strokeWidth="7"
            opacity=".42"
            filter={fill('glow')}
          />
          <path d={full} stroke={color} strokeWidth="2.7" />
          {segments.slice(1).map((p, i) => (
            <g key={i}>
              {directionMark(project(segments[i]), project(p), color)}
            </g>
          ))}
          <circle
            cx={points[0][0]}
            cy={points[0][1]}
            r={4}
            fill={color}
            stroke="#fff"
          />
          <circle
            cx={points.at(-1)![0]}
            cy={points.at(-1)![1]}
            r={5}
            stroke={ray.complete ? 'white' : '#ff9962'}
            strokeWidth="2"
          />
        </g>
        {labels(points, ray.events)}
      </svg>
      <label className="cc-turn">
        <Rotate3D aria-hidden size={17} />
        <span>转动视角</span>
        <input
          type="range"
          aria-label="转动观察视角"
          min={-180}
          max={180}
          step={1}
          value={view}
          onChange={(e) => turn(e.target.valueAsNumber)}
        />
      </label>
    </div>
  )
}

export function Entrance({
  beam,
  ray,
  update,
}: {
  beam: Illumination
  ray: Trace
  update: (value: Partial<Illumination>) => void
}) {
  const id = useId().replaceAll(':', '')
  const a = beam.azimuth * deg,
    z = idealAperture(beam.incidence, materials[beam.medium].index)
  const k = 81 / r
  const point = (p: XYZ) => [102 + p[0] * k, 102 - p[1] * k]
  const end = point(ray.events.at(-1)!.point)
  function seek(e: PointerEvent<SVGSVGElement>) {
    const matrix = e.currentTarget.getScreenCTM()
    if (!matrix) return
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      matrix.inverse(),
    )
    update(selectPoint((p.x - 102) / k, (102 - p.y) / k))
  }
  function move(e: KeyboardEvent<SVGSVGElement>) {
    if (!canUseNavigationKey(e)) return
    const step = e.shiftKey ? 0.1 : 0.5
    const dir: Record<string, Pair> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
      Home: [-beam.x, -beam.y],
    }
    const delta = dir[e.key]
    if (delta) {
      e.preventDefault()
      update(selectPoint(beam.x + delta[0], beam.y + delta[1]))
    }
  }
  const x = 102 + k * beam.x,
    y = 102 - k * beam.y
  return (
    <div className="cc-inlet">
      <b>入射面</b>
      <svg
        viewBox="0 0 204 204"
        role="group"
        aria-label="移动入射点。方向键每次半毫米，加 Shift 为十分之一毫米，Home 回到中心。"
        onKeyDown={move}
        tabIndex={0}
        onPointerDown={(e) => {
          if (e.button === 0) {
            e.currentTarget.setPointerCapture(e.pointerId)
            seek(e)
          }
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(e)
        }}
      >
        <defs>
          <clipPath id={id}>
            <circle cx="102" cy="102" r="81" />
          </clipPath>
        </defs>
        <circle
          cx="102"
          cy="102"
          r="81"
          stroke="#afc4cb"
          fill="#0c1d2a"
          strokeWidth="1.2"
        />
        <g clipPath={'url(#' + id + ')'}>
          <circle
            cx={102 + 2 * z.shift * k * Math.cos(a)}
            cy={102 - 2 * z.shift * k * Math.sin(a)}
            r="81"
            fill="#276252"
            stroke="#86d7b7"
          />
          <path
            d="M20 102H184 M102 20V184"
            stroke="#a1c5d7"
            strokeDasharray="3 5"
            strokeOpacity=".5"
          />
          {[0, 1, 2].map((i) => (
            <line
              key={i}
              x1="102"
              y1="102"
              x2={102 + 81 * Math.cos(ridgeAzimuth(i))}
              y2={102 - 81 * Math.sin(ridgeAzimuth(i))}
              stroke="#c7ecf0"
              opacity=".48"
            />
          ))}
          {ray.outgoing && (
            <>
              <line
                x1={x}
                x2={end[0]}
                y1={y}
                y2={end[1]}
                stroke="#fff"
                strokeDasharray="2 5"
              />
              <circle
                cx={end[0]}
                cy={end[1]}
                r="4.5"
                stroke="#fff"
                strokeWidth="2"
                fill="#132634"
              />
            </>
          )}
        </g>
        <path
          d={`M102 102L${102 + 83 * Math.cos(a)} ${102 - 83 * Math.sin(a)}`}
          stroke="#ffb789"
          strokeWidth="1.6"
        />
        <circle
          cx={102 + 83 * Math.cos(a)}
          cy={102 - 83 * Math.sin(a)}
          r="3"
          fill="#ffb789"
        />
        <circle cx={x} cy={y} r="12" stroke="#ffcca8" fill="none" />
        <circle
          cx={x}
          cy={y}
          r="6"
          stroke="#fff6ed"
          strokeWidth="1.6"
          fill="#ff8044"
        />
        <g fill="#c8d9e2" fontSize="14">
          <text x="102" textAnchor="middle" y="14">
            y
          </text>
          <text x="192" y="106">
            x
          </text>
        </g>
      </svg>
      <output>
        x {beam.x.toFixed(2)}　y {beam.y.toFixed(2)} mm
      </output>
      <p>拖动橙点或用方向键。绿色为理想回射区，白圈为出口。</p>
    </div>
  )
}
