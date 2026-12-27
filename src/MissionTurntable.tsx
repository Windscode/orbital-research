import { canUseNavigationKey } from './navigationKeys'
import { useEffect, useRef, useState } from 'react'
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Rotate3d,
  ZoomIn,
} from 'lucide-react'
import { assetUrl } from './assetUrl'
import { objectAddress } from './agencyData'
import { turntables } from './missionPoses'

function Projection({
  id,
  label,
  angle,
  rotate,
  zoom,
  paired,
}: {
  id: string
  label: string
  angle: number
  rotate: (i: number) => void
  zoom: boolean
  paired: boolean
}) {
  const plate = assetUrl('/images/model-turns-v25/' + id + '.webp')
  const [ready, setReady] = useState(''),
    drag = useRef<{ start: number; angle: number } | null>(null)
  useEffect(() => {
    let valid = true
    const im = new Image()
    im.onload = () => {
      if (valid) setReady(plate)
    }
    im.src = plate
    return () => {
      valid = false
    }
  }, [plate])
  return (
    <div className="projection-frame">
      {paired && <strong className="projection-label">{label}</strong>}
      <div
        role="slider"
        aria-label={paired ? '旋转' + label : '旋转构型图版'}
        aria-valuemin={0}
        aria-valuemax={345}
        aria-valuenow={angle * 15}
        aria-valuetext={angle * 15 + ' 度'}
        tabIndex={0}
        className={'turn-film' + (zoom ? ' turn-enlarge' : '')}
        style={{
          backgroundImage: ready === plate ? 'url(' + plate + ')' : undefined,
          backgroundPosition:
            ((angle % 6) * 100) / 5 +
            '% ' +
            (Math.floor(angle / 6) * 100) / 3 +
            '%',
        }}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          drag.current = { start: e.clientX, angle }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (drag.current)
            rotate(
              drag.current.angle +
                Math.round(
                  (e.clientX - drag.current.start) /
                    (e.currentTarget.clientWidth / 24),
                ),
            )
        }}
        onLostPointerCapture={() => {
          drag.current = null
        }}
        onKeyDown={(e) => {
          if (!canUseNavigationKey(e)) return
          if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
            e.preventDefault()
            rotate(
              e.key === 'Home'
                ? 0
                : e.key === 'End'
                  ? 23
                  : angle + (e.key === 'ArrowRight' ? 1 : -1),
            )
          }
        }}
      >
        {ready !== plate && (
          <img
            src={assetUrl('/images/model-turns-v25/' + id + '-face.webp')}
            alt=""
          />
        )}
      </div>
    </div>
  )
}
export default function MissionTurntable() {
  const [hash, setHash] = useState(location.hash),
    [angle, setAngle] = useState(0),
    [zoom, setZoom] = useState(false)
  useEffect(() => {
    const sync = () => setHash(location.hash)
    addEventListener('hashchange', sync)
    return () => removeEventListener('hashchange', sync)
  }, [])
  const params = new URLSearchParams(hash.split('?')[1])
  const group =
    turntables.find((t) =>
      t.states.some(([id]) => id === params.get('pose')),
    ) || turntables[0]
  const state =
    group.states.find(([id]) => id === params.get('pose')) || group.states[0]
  const alternate = group.states.find(
    ([id]) => id !== state[0] && id === params.get('comparePose'),
  )
  const rotate = (i: number) => setAngle(((i % 24) + 24) % 24)
  function pose(id: string, other?: string) {
    const p = new URLSearchParams(location.hash.split('?')[1])
    p.set('exhibit', 'index')
    p.set('pose', id)
    p.delete('model')
    p.delete('part')
    if (other && id !== other) p.set('comparePose', other)
    else p.delete('comparePose')
    location.hash = '/vehicles?' + p
  }
  return (
    <section className="turn-exhibit" aria-label="飞行器构型转台">
      <div className="turn-side">
        <small>SPACECRAFT / CONFIGURATIONS</small>
        <h2>飞行构型转台</h2>
        <div className="turn-series" aria-label="选择转台任务">
          {turntables.map((g) => (
            <button
              key={g.id}
              onClick={() => pose(g.states[0][0])}
              aria-pressed={g.id === group.id}
            >
              {g.title}
            </button>
          ))}
        </div>
        <p>{group.story}</p>
        <div className="turn-reading">
          <a href={group.source} target="_blank" rel="noreferrer">
            任务记录 ↗
          </a>
          {group.id === 'cassini' && (
            <a href="#/vehicles?model=huygens&part=front-shield">
              拆看惠更斯防热罩
            </a>
          )}
          {group.id === 'insight' && (
            <a href="#/vehicles?model=insight">拆看着陆器部件</a>
          )}
        </div>
      </div>
      <div className={'turn-well' + (alternate ? ' turn-paired' : '')}>
        <div className="turn-name">
          <span>{group.tag}</span>
          <strong>{alternate ? '构型对照' : state[1]}</strong>
        </div>
        <div className="projection-views">
          <Projection
            id={state[0]}
            label={state[1]}
            angle={angle}
            rotate={rotate}
            zoom={zoom}
            paired={!!alternate}
          />
          {alternate && (
            <Projection
              id={alternate[0]}
              label={alternate[1]}
              angle={angle}
              rotate={rotate}
              zoom={zoom}
              paired
            />
          )}
        </div>
        <div className="projection-controls">
          <button aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
            <ZoomIn size={14} />
            <span>放大</span>
          </button>
          <button
            aria-pressed={!!alternate}
            onClick={() =>
              pose(
                state[0],
                alternate
                  ? undefined
                  : group.states.find(([id]) => id !== state[0])![0],
              )
            }
          >
            <Columns2 size={14} />
            <span>并排对照</span>
          </button>
        </div>
        <div className="turn-foot">
          <div>
            <button
              aria-label="向左旋转十五度"
              onClick={() => rotate(angle - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <span>
              <Rotate3d size={15} />
              {String(angle * 15).padStart(3, '0')}°
            </span>
            <button
              aria-label="向右旋转十五度"
              onClick={() => rotate(angle + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <small>
            {alternate ? '同步角度 · 各构型单独适配画幅' : '水平拖动旋转'}
          </small>
        </div>
      </div>
      <div className="turn-state-strip" aria-label="选择任务构型">
        {group.states.map(([id, label]) => (
          <button
            key={id}
            onClick={() =>
              pose(
                id,
                alternate
                  ? id === alternate[0]
                    ? state[0]
                    : alternate[0]
                  : undefined,
              )
            }
            aria-pressed={id === state[0]}
          >
            <img
              src={assetUrl('/images/model-turns-v25/' + id + '-face.webp')}
              alt=""
            />
            <span>{label}</span>
          </button>
        ))}
        <a href={objectAddress(state[0])}>
          <Box size={16} /> 打开原模
        </a>
      </div>
    </section>
  )
}
