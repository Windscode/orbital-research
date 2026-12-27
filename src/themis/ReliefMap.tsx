import { canUseNavigationKey } from '../navigationKeys'
import { useRef, useState, useMemo, useEffect } from 'react'
import type { PointerEvent, KeyboardEvent } from 'react'
import { RotateCcw } from 'lucide-react'
import { colors, ramps } from './ThermalMap'
import {
  makeSurface,
  projectSurface,
  surfacePoint,
  drawSurface,
  type MapLayer,
} from './relief'
import type { Terrain } from './terrain'
import type { Settings, Point, Match, Catalog } from './brightness'

const layerNames = {
  relief: '等高线',
  coverage: '测高覆盖',
  a: 'A 亮温',
  b: 'B 亮温',
}
export function ReliefMap({
  terrain,
  catalog,
  match,
  point,
  select,
}: {
  terrain: Terrain
  catalog: Catalog
  match: Match
  point: Settings
  select: (p: Point) => void
}) {
  const [angle, turn] = useState(-33),
    [vertical, stretch] = useState(4),
    [layer, switchTo] = useState<MapLayer>('relief')
  const [occluded, hide] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const surface = useMemo(
    () => makeSurface(terrain, catalog),
    [terrain, catalog],
  )
  const width =
    typeof window !== 'undefined' && window.innerWidth < 670 ? 924 : 1440
  const q = useMemo(
    () => projectSurface(surface, angle, vertical, width),
    [surface, angle, vertical, width],
  )
  const { x, y } = point,
    at = y * catalog.width + x
  const m = layer === 'a' || layer === 'b' ? match[layer] : null
  const local = point.mode === 'local'
  const ramp = local
    ? layer === 'b' || point.pair.key === 'predawn'
      ? 'cold'
      : 'warm'
    : 'unified'
  const domain = m && local ? m.domain : match.joint
  const thermal = useMemo(
    () => (m ? colors(m.k, ramp, domain) : null),
    [domain, m, ramp],
  )
  const index = useRef<Uint16Array | null>(null)
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    const { hit, out } = drawSurface(surface, q, layer, thermal ?? undefined)
    index.current = hit
    ctx.putImageData(new ImageData(out, q.width, q.height), 0, 0)
  }, [surface, q, layer, thermal])
  useEffect(() => {
    const hit = index.current
    if (!hit) return
    const i = Math.round(q.x[at]),
      j = Math.round(q.y[at])
    // Include limb pixels whose rasterized centre lies outside the mapping.
    const nearest = surfacePoint(surface, hit[i + j * q.width])
    hide(Boolean(nearest && Math.hypot(nearest.x - x, nearest.y - y) > 2.5))
  }, [q, surface, at, x, y])
  function pick(e: PointerEvent<HTMLCanvasElement>) {
    const b = e.currentTarget.getBoundingClientRect()
    const u = Math.floor(((e.clientX - b.left) * q.width) / b.width),
      v = Math.floor(((e.clientY - b.top) * q.height) / b.height)
    if (!index.current || u < 0 || v < 0 || u >= q.width || v >= q.height)
      return
    const p = surfacePoint(surface, index.current[v * q.width + u])
    if (p && (p.x !== x || p.y !== y)) select(p)
  }
  function key(e: KeyboardEvent) {
    if (!canUseNavigationKey(e)) return
    const k = e.key
    if (
      !['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Home'].includes(k)
    )
      return
    e.preventDefault()
    const dx = +(k === 'ArrowRight') - +(k === 'ArrowLeft'),
      dy = +(k === 'ArrowDown') - +(k === 'ArrowUp')
    const step = e.shiftKey ? 10 : 1
    select(
      k === 'Home'
        ? { x: 120, y: 90 }
        : {
            x: Math.max(0, Math.min(240, x + dx * step)),
            y: Math.max(0, Math.min(180, y + dy * step)),
          },
    )
  }
  const bearing = (Math.atan2(q.si, q.sp * q.co) * 180) / Math.PI
  return (
    <figure className="mr-map">
      <div className="mr-modes" role="group" aria-label="地形表面图层">
        {(Object.keys(layerNames) as MapLayer[]).map((k) => (
          <button
            key={k}
            onClick={() => switchTo(k)}
            aria-pressed={k === layer}
          >
            {layerNames[k]}
          </button>
        ))}
      </div>
      <div className="mr-drawing">
        <canvas
          ref={canvas}
          tabIndex={0}
          role="img"
          aria-label={
            '火星台地的三维地形，' +
            layerNames[layer] +
            '。用方向键在热图东西南北移动测点，按住 Shift 移动十格，Home 回图心。'
          }
          width={q.width}
          height={q.height}
          onKeyDown={key}
          onPointerDown={(e) => {
            if (e.isPrimary && e.button === 0) {
              e.currentTarget.setPointerCapture(e.pointerId)
              pick(e)
            }
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) pick(e)
          }}
        />
        <span
          className="mr-needle"
          data-hidden={occluded}
          style={{
            left: (100 * q.x[at]) / q.width + '%',
            top: (100 * q.y[at]) / q.height + '%',
          }}
        />
        <span className="mr-north">
          N
          <svg viewBox="-16 -16 32 32" aria-hidden="true">
            <g
              transform={'rotate(' + bearing + ')'}
              stroke="white"
              strokeLinejoin="round"
            >
              <path fill="#fff" d="M-5 3 0-14 5 3 0 0Z" />
              <path fill="#112233" d="M-5 3 0 13 5 3 0 0Z" />
            </g>
          </svg>
        </span>
        <span
          className="mr-distance"
          style={{ width: (5000 * q.scale) / q.width + '%' }}
        >
          5 km
        </span>
      </div>
      <div className="mr-key">
        {m ? (
          <>
            <span>{domain[0]} K</span>
            <i
              style={{
                background:
                  'linear-gradient(to right,' + ramps[ramp].join(',') + ')',
              }}
            />
            <span>{domain[1]} K</span>
            <span>斜线为空值</span>
          </>
        ) : layer === 'relief' ? (
          <span>等高距 50 m　·　西北侧固定照明</span>
        ) : (
          <>
            <span>
              <b />
              最近格有回波
            </span>
            <span>
              <b />
              插值格
            </span>
          </>
        )}
        <output aria-live="polite">
          {m
            ? Number.isFinite(m.k[at])
              ? m.k[at].toFixed(2) + ' K'
              : '无数据'
            : layer === 'coverage'
              ? surface.observed[at] + ' 次'
              : surface.z[at].toFixed(1) + ' m'}
        </output>
      </div>
      <div className="mr-camera">
        <label>
          转角
          <input
            type="range"
            min={-180}
            max={180}
            step={1}
            value={angle}
            onChange={(e) => turn(e.currentTarget.valueAsNumber)}
            aria-label="地形转角"
            aria-valuetext={angle + ' 度'}
          />
          <span>{angle}°</span>
        </label>
        <label>
          垂直
          <select
            aria-label="垂直夸张倍数"
            value={vertical}
            onChange={(e) => stretch(+e.currentTarget.value)}
          >
            {[1, 2, 4, 6].map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
          </select>
        </label>
        <button
          onClick={() => {
            stretch(4)
            turn(-33)
            switchTo('relief')
          }}
          title="重置地形视角"
          aria-label="重置地形视角"
        >
          <RotateCcw size={15} />
        </button>
      </div>
      <figcaption>
        {occluded
          ? '虚圈表示测点被前方的坡面挡住。转动地形或减小垂直比例。'
          : '点选地形，或用方向键沿经纬线移动。标尺沿画面水平。'}{' '}
        {m
          ? local
            ? '按各景的独立色阶显示，跨景比较时请读温标。'
            : 'A 和 B 采用相同温标，未对亮温施加明暗。'
          : layer === 'coverage'
            ? '以最近的原生格统计激光测量次数。'
            : '光照用于辨认起伏，观测时刻的太阳位置另算。'}
      </figcaption>
    </figure>
  )
}
