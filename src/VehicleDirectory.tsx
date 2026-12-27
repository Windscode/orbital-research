import FleetExhibit from './FleetExhibit'
import { assetUrl } from './assetUrl'
import ReviewedVehicleGlyph, { reviewedGlyphIds } from './ReviewedVehicleGlyph'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Box,
  Camera,
  Check,
  GitCompareArrows,
  Search,
  X,
} from 'lucide-react'
import type { DirectoryVehicle as Vehicle } from './fleetDirectoryData'
import vehicles from 'virtual:orbital-directory'
import { cachedResource } from './cachedResource'
import { useOptionalResource } from './useOptionalResource'
import ArchiveSources from './ArchiveSources'
import type { ResearchMedia } from './media'
import { useMediaViewer } from './MediaContext'
import { matchesResearchTerms } from './researchSearch'
import './vehicle-directory.css'

export function VehicleGlyph({ vehicle }: { vehicle: Vehicle }) {
  if (reviewedGlyphIds.has(vehicle.id))
    return <ReviewedVehicleGlyph vehicle={vehicle} />
  const kind = vehicle.model?.kind || 'rocket'
  const color = vehicle.model?.color || '#b8cbc6'
  return (
    <svg
      className="atlas-glyph"
      viewBox="0 0 240 175"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M20 140H220M120 15V158"
        stroke="#34483e"
        strokeWidth=".5"
        strokeDasharray="3 5"
      />
      <g stroke={color} strokeWidth="1.1" fill={color} fillOpacity=".08">
        {kind === 'rocket' ? (
          <>
            <path d="M120 15L132 35V139H108V35Z" />
            <path d="M108 65H132M108 105H132M110 140L106 151H117L116 140M124 140L123 151H134L130 140" />
            {(vehicle.model?.boosters || 0) > 0 && (
              <>
                <path d="M96 65L101 77V139H91V77ZM144 65L149 77V139H139V77Z" />
              </>
            )}
            <path d="M111 38H129" stroke="#d3ef83" />
          </>
        ) : kind === 'sphere-satellite' ? (
          <>
            <circle cx="120" cy="68" r="31" />
            <ellipse cx="120" cy="68" rx="31" ry="11" />
            <path d="M94 84L58 150M105 98L90 157M139 92L178 145M148 78L207 128" />
          </>
        ) : kind === 'station' ? (
          <>
            <path d="M30 90H210" strokeWidth="3" />
            {[45, 75, 165, 195].map((x) => (
              <g key={x}>
                <path
                  d={`M${x - 10} 35H${x + 10}V145H${x - 10}Z`}
                  fill="#325772"
                />
                <path
                  d={`M${x - 10} 55H${x + 10}M${x - 10} 75H${x + 10}M${x - 10} 105H${x + 10}M${x - 10} 125H${x + 10}`}
                  strokeOpacity=".4"
                />
              </g>
            ))}
            <rect x="94" y="77" width="52" height="25" rx="8" />
            <rect x="110" y="50" width="20" height="75" rx="5" />
          </>
        ) : kind === 'shuttle' ? (
          <>
            <path d="M120 18Q132 30 130 62L189 132L130 121L127 147H111L109 121L51 132L110 62Q108 32 120 18Z" />
            <path d="M112 65H128V115H112ZM114 47H126" />
            <path d="M109 148H131" strokeWidth="3" />
          </>
        ) : kind === 'lander' || kind === 'rover' ? (
          <>
            <rect x="90" y="60" width="60" height="43" />
            <path d="M95 104L62 137H43M144 104L179 137H198M120 61V30H140" />
            <rect x="110" y="24" width="35" height="13" />
            {kind === 'rover' ? (
              <>
                {[65, 93, 147, 175].map((x) => (
                  <circle key={x} cx={x} cy="137" r="12" />
                ))}
              </>
            ) : (
              <path d="M85 113L65 137M155 113L178 137" />
            )}
            <path d="M87 65H50V91H87M153 65H190V91H153" fill="#325772" />
          </>
        ) : kind === 'telescope' ? (
          <>
            <path d="M95 40L145 40V130H95Z" />
            <ellipse cx="120" cy="40" rx="25" ry="10" />
            <path d="M95 75H45V102H95M145 75H195V102H145" fill="#325772" />
            <path d="M97 115H143M99 125H141" />
            {/jwst|webb/.test(vehicle.id) && (
              <path
                d="M75 150L35 115L120 95L205 115L165 150Z"
                stroke="#ddc07c"
              />
            )}
          </>
        ) : kind === 'capsule' || kind === 'apollo' ? (
          <>
            <path d="M120 28L146 71H94Z" />
            <path d="M97 75H143V121H97ZM109 124L102 143H138L131 124" />
            <path d="M114 46H126M94 73H146" />
            {vehicle.model?.solarPanels ? (
              <path d="M95 92H40V115H95M145 92H200V115H145" fill="#325772" />
            ) : null}
          </>
        ) : kind === 'cylinder-satellite' ? (
          <>
            <path d="M120 18L129 34V143H111V34Z" />
            <path d="M111 77L58 65M129 77L182 65M112 80L83 130M128 80L157 130M112 110H128" />
          </>
        ) : (
          <>
            <path d="M95 79L120 65L145 79V115L120 129L95 115Z" />
            <path d="M83 49Q120 89 157 49Q120 31 83 49Z" />
            <path d="M120 60V38M120 34V23M143 96L204 112M97 96L40 112" />
            {vehicle.model?.solarPanels ? (
              <path d="M83 80H35V110H83M157 80H205V110H157" fill="#325772" />
            ) : (
              <circle cx="199" cy="111" r="8" />
            )}
          </>
        )}
      </g>
      <text x="20" y="164" fill="#677f6b" fontFamily="monospace" fontSize="6">
        {kind.toUpperCase()} / SCHEMATIC
      </text>
    </svg>
  )
}

const eras = ['全部年代', '1957–1979', '1980–1999', '2000–2019', '2020 至今']
const defaults = {
  family: '全部',
  era: eras[0],
  region: '全部地区',
  q: '',
  media: 'models',
}
type Filters = typeof defaults
function readFilters() {
  const p = new URLSearchParams(location.hash.split('?')[1])
  return {
    family: p.get('family') || defaults.family,
    era: p.get('era') || defaults.era,
    region: p.get('region') || defaults.region,
    q: p.get('q') || '',
    media: p.get('media') === 'photos' ? 'photos' : 'models',
  }
}
const termsIndex = cachedResource(
  async () => (await import('virtual:orbital-fleet-terms')).default,
)
const photoIndex = cachedResource(
  async () => (await import('./media')).mediaItems,
)
function fitsEra(year: number, era: string) {
  switch (era) {
    case eras[0]:
      return true
    case eras[1]:
      return year >= 1957 && year < 1980
    case eras[2]:
      return year >= 1980 && year < 2000
    case eras[3]:
      return year >= 2000 && year < 2020
    case eras[4]:
      return year >= 2020
    default:
      return false
  }
}
export default function VehicleDirectory({
  onRead,
  onModel,
  saved,
  toggle,
}: {
  onRead: (v: { id: string }) => void
  onModel: (v: { id: string }) => void
  saved: string[]
  toggle: (id: string) => void
}) {
  const [filters, setFilters] = useState(readFilters),
    [limit, setLimit] = useState(16)
  const [comparison, setComparison] = useState<string[]>([]),
    [compareOpen, setCompareOpen] = useState(false)
  const { family, era, region, q, media } = filters,
    photos = media === 'photos'
  const comparisonRef = useRef<HTMLElement>(null),
    openPhoto = useMediaViewer()
  useEffect(() => {
    const sync = () => {
      if (location.hash.split('?')[0] === '#/vehicles')
        setFilters(readFilters())
    }
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  useEffect(() => setLimit(16), [family, era, region, q, media])
  useEffect(() => {
    if (compareOpen)
      comparisonRef.current?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
        block: 'start',
      })
  }, [compareOpen])
  const terms = useOptionalResource(termsIndex, Boolean(q.trim()))
  const plates = useOptionalResource(photoIndex, photos)
  const pending = terms.loading || plates.loading
  const failed = terms.failed || plates.failed
  const fleet = useMemo(
    () =>
      vehicles
        .slice()
        .sort(
          (a, b) =>
            (a.year || 0) - (b.year || 0) || a.name.localeCompare(b.name),
        )
        .map((v) => ({
          v,
          images: (plates.data || []).filter(
            (m) => m.kind === '实拍影像' && m.vehicleIds?.includes(v.id),
          ),
        })),
    [plates.data],
  )
  const families = [
      defaults.family,
      ...new Set(vehicles.map((v) => v.family || '运载火箭')),
    ],
    countries = [
      defaults.region,
      ...new Set(vehicles.flatMap((v) => (v.country ? [v.country] : []))),
    ]
  const filtered = fleet.filter(
    ({ v, images }) =>
      (!photos || images.length > 0) &&
      (family === defaults.family || v.family === family) &&
      (region === defaults.region || v.country === region) &&
      fitsEra(v.year || 0, era) &&
      (!q.trim() ||
        Boolean(terms.data && matchesResearchTerms(terms.data[v.id], q))),
  )
  const comparing = vehicles.filter((v) => comparison.includes(v.id))
  function set(values: Partial<Filters>, replace = false) {
    const next = { ...filters, ...values },
      p = new URLSearchParams(location.hash.split('?')[1])
    setFilters(next)
    setLimit(16)
    for (const k of Object.keys(defaults) as (keyof Filters)[]) {
      if (next[k] === defaults[k]) p.delete(k)
      else p.set(k, next[k])
    }
    p.set('exhibit', 'single')
    const href = '#/vehicles' + (p.size ? '?' + p : '')
    if (href !== location.hash) {
      if (replace) history.replaceState(history.state, '', href)
      else location.hash = href
    }
  }
  function compare(id: string) {
    setComparison((prev) =>
      prev.includes(id)
        ? prev.filter((p) => p !== id)
        : prev.length < 3
          ? [...prev, id]
          : prev,
    )
  }
  function openArt(v: Vehicle, images: ResearchMedia[]) {
    if (photos && images.length) openPhoto(images[0], images)
    else if (v.model) onModel(v)
    else onRead(v)
  }
  return (
    <>
      <FleetExhibit
        vehicles={filtered.map((entry) => entry.v)}
        total={vehicles.length}
        pending={pending}
        failed={failed}
        region={region}
        onModel={onModel}
        onRead={onRead}
      />

      <div className="atlas-filters">
        <div className="filter-chips">
          {families.map((f) => (
            <button
              key={f}
              className={family === f ? 'selected' : ''}
              aria-pressed={family === f}
              onClick={() => set({ family: f })}
            >
              {f}
            </button>
          ))}
        </div>
        <div className="atlas-controls">
          <label className="mobile-facet fleet-family">
            <select
              aria-label="飞行器任务类型"
              value={family}
              onChange={(e) => set({ family: e.target.value })}
            >
              {families.map((f) => (
                <option key={f} value={f}>
                  {f === '全部' ? '全部类型' : f}
                </option>
              ))}
            </select>
          </label>
          <label>
            <select
              aria-label="飞行器年代筛选"
              value={era}
              onChange={(e) => set({ era: e.target.value })}
            >
              {eras.map((e) => (
                <option key={e}>{e}</option>
              ))}
            </select>
          </label>
          <select
            aria-label="飞行器地区筛选"
            value={region}
            onChange={(e) => set({ region: e.target.value })}
          >
            {countries.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <label className="inline-search">
            <Search size={15} />
            <input
              aria-label="搜索飞行器"
              value={q}
              onChange={(e) => set({ q: e.target.value }, true)}
              placeholder="型号、仪器、任务或机构…"
            />
          </label>
        </div>
      </div>
      <div className="atlas-v8-display">
        <span role="status">
          {failed ? (
            <>
              资料暂时无法加载。
              <button
                type="button"
                onClick={() => {
                  if (terms.failed) terms.retry()
                  if (plates.failed) plates.retry()
                }}
              >
                重新读取
              </button>
            </>
          ) : pending ? (
            plates.loading ? (
              '正在读取任务照片…'
            ) : (
              '正在查找仪器与型号…'
            )
          ) : (
            <>
              {filtered.length} 个匹配型号 ·{' '}
              {photos
                ? '选择照片可放大并核对署名'
                : '选择构型图可旋转、剖切或拆看部件'}
            </>
          )}
        </span>
        <div>
          <button
            className={!photos ? 'active' : ''}
            aria-pressed={!photos}
            onClick={() => set({ media: 'models' })}
          >
            <Box size={13} />
            构型模型
          </button>
          <button
            className={photos ? 'active' : ''}
            aria-pressed={photos}
            onClick={() => set({ media: 'photos' })}
          >
            <Camera size={13} />
            实拍影像
          </button>
        </div>
      </div>
      <div className="atlas-grid">
        {filtered.slice(0, limit).map(({ v, images }) => (
          <article key={v.id} className="atlas-card">
            <div className="atlas-card-top">
              <span className="mono">
                {v.year} / {v.country}
              </span>
              <button
                className={
                  'icon-button ' + (saved.includes(v.id) ? 'is-saved' : '')
                }
                aria-label={
                  (saved.includes(v.id) ? '取消收藏' : '收藏') + v.name
                }
                aria-pressed={saved.includes(v.id)}
                onClick={() => toggle(v.id)}
              >
                <Bookmark
                  size={15}
                  fill={saved.includes(v.id) ? 'currentColor' : 'none'}
                />
              </button>
            </div>
            <button
              className="atlas-art-button"
              onClick={() => openArt(v, images)}
              aria-label={
                photos
                  ? '放大实拍照片：' + images[0].title
                  : '查看' + v.name + (v.model ? '三维结构' : '档案')
              }
            >
              {photos ? (
                <img
                  className="atlas-real-image"
                  src={images[0].src}
                  alt={images[0].alt}
                  loading="lazy"
                  decoding="async"
                  style={{ objectFit: 'contain' }}
                />
              ) : v.model ? (
                <img
                  className="atlas-model-preview fleet-portrait"
                  width={900}
                  height={675}
                  src={assetUrl('/images/fleet-v26/' + v.id + '.webp')}
                  alt={v.name + '的三维构型渲染'}
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <VehicleGlyph vehicle={v} />
              )}
              <span>
                {photos ? <Camera size={12} /> : <Box size={12} />}{' '}
                {photos
                  ? '查看照片 · ' + images.length + ' 张'
                  : v.model
                    ? '探索 3D 结构'
                    : '阅读档案'}{' '}
                <ArrowUpRight size={12} />
              </span>
            </button>
            {photos && (
              <div className="atlas-photo-credit">
                {images[0].title} · {images[0].credit}
              </div>
            )}
            <div className="atlas-card-body">
              <div className="eyebrow">{v.family}</div>
              <button className="title-button" onClick={() => onRead(v)}>
                <h3>{v.name}</h3>
              </button>
              <p>{v.mission || v.summary}</p>
              {v.model?.review && (
                <div className="atlas-config-label">
                  {v.model.review.configuration}
                </div>
              )}
              <div className="atlas-card-actions">
                <button className="text-link" onClick={() => onRead(v)}>
                  参数与资料
                  <ArrowUpRight size={14} />
                </button>
                {photos && v.model && (
                  <button className="text-link" onClick={() => onModel(v)}>
                    三维结构 <Box size={13} />
                  </button>
                )}
                <button
                  className={
                    comparison.includes(v.id) ? 'compare active' : 'compare'
                  }
                  onClick={() => compare(v.id)}
                  disabled={
                    !comparison.includes(v.id) && comparison.length >= 3
                  }
                  aria-pressed={comparison.includes(v.id)}
                >
                  {comparison.includes(v.id) ? (
                    <Check size={13} />
                  ) : (
                    <GitCompareArrows size={13} />
                  )}
                  对比
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
      {!pending && !failed && filtered.length === 0 && (
        <div className="empty-state">
          <Search size={26} />
          <p>没有找到同时满足这些条件的{photos ? '实拍型号' : '飞行器'}。</p>
          <button className="button secondary" onClick={() => set(defaults)}>
            清空条件，显示全部型号
          </button>
        </div>
      )}
      {filtered.length > limit && (
        <div className="load-more">
          <button
            className="button secondary"
            onClick={() => setLimit(limit + 16)}
          >
            继续展开档案{' '}
            <span>
              {Math.min(16, filtered.length - limit)} /{' '}
              {filtered.length - limit}
            </span>
            <ArrowRight size={16} />
          </button>
        </div>
      )}
      {comparison.length > 0 && (
        <div className="comparison-dock">
          <GitCompareArrows size={17} />
          <span>{comparing.map((v) => v.name).join(' / ')}</span>
          <button
            className="button primary"
            onClick={() => {
              if (compareOpen)
                comparisonRef.current?.scrollIntoView({ block: 'start' })
              else setCompareOpen(true)
            }}
          >
            对比 {comparison.length} 个型号
          </button>
          <button
            className="icon-button"
            aria-label="清空飞行器对比"
            onClick={() => {
              setComparison([])
              setCompareOpen(false)
            }}
          >
            <X size={17} />
          </button>
        </div>
      )}
      {compareOpen && comparison.length > 0 && (
        <section ref={comparisonRef} className="atlas-comparison">
          <div>
            <h3>飞行器档案对比</h3>
            <button
              className="icon-button"
              aria-label="关闭飞行器对比"
              onClick={() => setCompareOpen(false)}
            >
              <X size={18} />
            </button>
          </div>
          <div className="comparison-scroll">
            <table aria-label="按任务和构型逐项比较">
              <thead>
                <tr>
                  <th scope="col">比较项</th>
                  {comparing.map((v) => (
                    <th key={v.id} scope="col">
                      {v.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  {
                    label: '年代 / 地区',
                    value: (v: Vehicle) => `${v.year} / ${v.country}`,
                  },
                  { label: '任务类型', value: (v: Vehicle) => v.type },
                  {
                    label: '任务与研究价值',
                    value: (v: Vehicle) => v.mission || v.summary,
                  },
                  {
                    label: '公开尺寸（保留口径）',
                    value: (v: Vehicle) =>
                      v.dimensions
                        .map((d) => d.label + '　' + d.value)
                        .join('\n'),
                  },
                  {
                    label: '所选构型',
                    value: (v: Vehicle) =>
                      v.model?.review?.configuration || '以档案说明为准',
                  },
                  {
                    label: '结构特征',
                    value: (v: Vehicle) =>
                      v.model?.review?.features
                        .map((f) => f.title)
                        .join('\n') || '查阅系统组成',
                  },
                  {
                    label: '建模边界',
                    value: (v: Vehicle) =>
                      v.model?.disclaimer || v.limitations[0],
                  },
                ].map((r) => (
                  <tr key={r.label}>
                    <th scope="row">{r.label}</th>
                    {comparing.map((v) => (
                      <td key={v.id}>
                        <strong
                          aria-hidden="true"
                          className="comparison-identity"
                        >
                          {v.name}
                        </strong>
                        {r.value(v)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            尺寸取决于表中选用的任务与构型。各型号档案附有参数出处和适用条件。
          </p>
        </section>
      )}
      <nav className="fleet-readings" aria-label="专题型号">
        <a href="#/research?view=apollo11">
          鹰号 · 下降记录 <ArrowUpRight size={15} />
        </a>
        <a href="#/vehicles?read=vehicle%2Frosetta">
          罗塞塔 · 寻找菲莱 <ArrowUpRight size={15} />
        </a>
        <a href="#/vehicles?read=vehicle%2Fhubble">
          哈勃 · 在轨维修 <ArrowUpRight size={15} />
        </a>
        <a href="#/research?view=mission">
          Europa Clipper · 仪器配置 <ArrowUpRight size={15} />
        </a>
      </nav>
      <ArchiveSources />
      <details className="fleet-notes">
        <summary>档案照片与三维构型的依据</summary>
        <p>
          照片注明拍摄对象、机构与出处。模型根据所选飞行构型的公开尺寸、照片和系统资料制作，剖切视图中的内部部件表达功能关系。每个型号的资料页列出可查实的参数、作者估计和无法确定的位置或质量分布。
        </p>
      </details>
    </>
  )
}
