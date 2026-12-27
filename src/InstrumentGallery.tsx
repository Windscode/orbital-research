import { canUseNavigationKey } from './navigationKeys'
import { useEffect, useRef, useState } from 'react'
import { BookOpen, ChevronDown, Focus, Image as Picture, X } from 'lucide-react'
import { items, names, mesh, plateAddress } from './instrumentPlates'
import { assetUrl } from './assetUrl'
import SoftwareMeshBench from './SoftwareMeshBench'
import { directoryThumbnail, type ToolCard } from './directoryData'

const getPlate = () => new URLSearchParams(location.hash.split('?')[1]).get('plate') || ''
export default function InstrumentGallery({
  resources,
  onRead,
}: {
  resources: ToolCard[]
  onRead: (r: ToolCard) => void
}) {
  const [choice, setChoice] = useState(getPlate)
  const i = Math.max(
      0,
      items.findIndex((p) => p.id === choice),
    ),
    active = items[i]
  const [open, setOpen] = useState(() => items.some((p) => p.id === getPlate()))
  const [lens, setLens] = useState(false),
    [point, setPoint] = useState({ x: 0.5, y: 0.5 })
  const imageRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const restore = () => {
      const id = getPlate()
      setChoice(id)
      setOpen(items.some((p) => p.id === id))
      if (!id) setLens(false)
    }
    addEventListener('hashchange', restore)
    return () => removeEventListener('hashchange', restore)
  }, [])
  useEffect(() => {
    setLens(false)
    setPoint({ x: 0.5, y: 0.5 })
  }, [active.id])
  function choose(id: string) {
    location.hash = plateAddress(id)
    setChoice(id)
    setOpen(!!id)
    setLens(false)
  }
  const src = assetUrl('/' + active.image)
  const preview = assetUrl(directoryThumbnail('/' + active.image))
  return (
    <section className={'tool-gallery' + (open ? ' gallery-open' : '')} aria-label="工程输出图集">
      <header className="tool-gallery-header">
        <h2>
          <Picture size={17} /> 输出图集
        </h2>
        <span>{String(i + 1).padStart(2, '0')} / 04</span>
      </header>
      {!open && (
        <button
          className="gallery-mobile-cover"
          onClick={() => choose(active.id)}
          aria-label={'打开大图：' + active.title}
        >
          <img src={preview} alt="" width="180" height="112" />
          <span>
            <small>{names[i]} / 工程图版</small>
            <strong>{active.title}</strong>
            <b>查看大图与出处</b>
          </span>
        </button>
      )}
      <div className="gallery-film" aria-label="选择工程输出">
        {items.map((p, j) => (
          <button
            key={p.id}
            type="button"
            aria-label={'查看' + names[j] + '输出图版'}
            aria-pressed={j === i}
            onClick={() => choose(p.id)}
          >
            <img src={assetUrl(directoryThumbnail('/' + p.image))} width="180" height="96" alt="" />
            <span>{names[j]}</span>
          </button>
        ))}
      </div>
      <div className="tool-gallery-body">
        <div className="tool-plate-bar">
          <span>
            {names[i]}
            <b>/</b>
            {active.title}
          </span>
          {active !== mesh && (
            <button
              type="button"
              aria-label="图版局部放大"
              aria-pressed={lens}
              onClick={() => {
                setLens(!lens)
                imageRef.current?.focus({ preventScroll: true })
              }}
            >
              <Focus size={15} />
              <span>放大镜</span>
            </button>
          )}
          <button className="tool-plate-close" aria-label="收起输出图版" onClick={() => choose('')}>
            <X size={16} />
          </button>
        </div>
        {active.id === mesh.id ? (
          <SoftwareMeshBench
            openTool={() => {
              const r = resources.find((t) => t.id === 'gmsh')
              if (r) onRead(r)
            }}
          />
        ) : (
          <button
            ref={imageRef}
            type="button"
            className={'tool-plate-image' + (lens ? ' lens-on' : '')}
            aria-label={active.title + '，点击开关放大镜，方向键移动放大区域'}
            aria-pressed={lens}
            onClick={() => setLens((v) => !v)}
            onPointerMove={(e) => {
              if (!lens) return
              const rect = e.currentTarget.getBoundingClientRect()
              setPoint({
                x: (e.clientX - rect.left) / rect.width,
                y: (e.clientY - rect.top) / rect.height,
              })
            }}
            onKeyDown={(e) => {
              if (!canUseNavigationKey(e)) return
              const delta: Record<string, [number, number]> = {
                ArrowLeft: [-0.045, 0],
                ArrowRight: [0.045, 0],
                ArrowUp: [0, -0.045],
                ArrowDown: [0, 0.045],
              }
              const step = delta[e.key]
              if (!step) return
              e.preventDefault()
              setLens(true)
              setPoint((p) => ({
                x: Math.min(1, Math.max(0, p.x + step[0])),
                y: Math.min(1, Math.max(0, p.y + step[1])),
              }))
            }}
          >
            <picture>
              {!open && <source media="(max-width: 760px)" srcSet={preview} />}
              <img src={src} alt={active.caption} width="1440" height="900" loading={open ? 'eager' : 'lazy'} />
            </picture>
            {lens && (
              <>
                <span
                  className="tool-optic"
                  style={{
                    clipPath: 'circle(66px at ' + point.x * 100 + '% ' + point.y * 100 + '%)',
                  }}
                  aria-hidden="true"
                >
                  <img
                    src={src}
                    alt=""
                    style={{ transformOrigin: point.x * 100 + '% ' + point.y * 100 + '%' }}
                  />
                </span>
                <i
                  className="tool-optic-rim"
                  style={{ left: point.x * 100 + '%', top: point.y * 100 + '%' }}
                />
              </>
            )}
          </button>
        )}
        {active.id !== mesh.id && (
          <div className="tool-plate-note" key={active.id}>
            <p>{active.caption}</p>
            <div className="tool-plate-actions">
              {active.resourceIds.map((id) => {
                const r = resources.find((it) => it.id === id)
                return r ? (
                  <button key={id} onClick={() => onRead(r)}>
                    <BookOpen size={14} />
                    {r.title}
                  </button>
                ) : null
              })}
            </div>
            <details>
              <summary>
                制图方法与出处 <ChevronDown size={13} />
              </summary>
              <p>{active.method}</p>
              <p>{active.units}</p>
              <p>{active.credit}</p>
              {active.sources.map((s) => (
                <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
                  {s.label}
                </a>
              ))}
            </details>
          </div>
        )}
      </div>
    </section>
  )
}
