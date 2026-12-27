import { useRef, useSyncExternalStore } from 'react'
import type { KeyboardEvent } from 'react'
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import missionLinks from '../research/mission-media-links.json'
import { assetUrl } from './assetUrl'
import { useMediaViewer } from './MediaContext'
import type { ResearchMedia } from './media'
import { earthFrames, type ArchiveLinks } from './missionArchive/archive'
import { exposure, publication } from './missionArchive/dates'
import GuidedFrame from './missionArchive/GuidedFrame'
import { guideKey } from './missionArchive/guide'

type Props = ArchiveLinks & {
  items: ResearchMedia[]
  index: number
  select: (id: string) => void
}

const variants = [
  earthFrames,
  [['lro-ghost-region', '危海 · 4.16 km'], ['lro-ghost-site', '着陆区 · 1.04 km']],
  [['odyssey-final-triptych', '俯看火星'], ['odyssey-arsia-limb', '侧看云层']],
  [['moonfall-field-test', '野外试验'], ['moonfall-mockup', '全尺寸模型']],
  [['ladee-thermal-vacuum', '热真空试验'], ['ladee-fairing', '整流罩安装']],
  [['europe-bepi-mercury', '飞掠水星'], ['europe-bepi-mtm', '转移舱自拍']],
] as const

function Treatments({ items, index, select }: Omit<Props, keyof ArchiveLinks>) {
  const current = items[index]
  const group = variants.find(series => series.some(([id]) => current.id === id))
  const available = group?.filter(([id]) => items.some(m => m.id === id))
  if (!available || available.length < 2) return null
  return <div className="plate-variants" role="group" aria-label={group === earthFrames ? '切换同帧处理方式' : '切换同一任务影像'}>
    {available.map(([id, label]) => <button key={id} type="button" aria-pressed={id === current.id}
      onClick={() => select(id)}>{label}</button>)}
  </div>
}

const mediaQuery = '(max-width: 620px)'
function observeSize(notify: () => void) {
  const small = window.matchMedia(mediaQuery)
  small.addEventListener('change', notify)
  return () => small.removeEventListener('change', notify)
}

function FrameStrip({ items, index, select }: Omit<Props, keyof ArchiveLinks>) {
  const strip = useRef<HTMLDivElement>(null)
  const small = useSyncExternalStore(observeSize, () => window.matchMedia(mediaQuery).matches, () => false)
  const size = small ? 4 : 7
  const start = Math.min(Math.floor(index / size) * size, Math.max(0, items.length - size))
  const group = items.slice(start, start + size)
  const jump = (next: number) => {
    const target = (next + items.length) % items.length
    select(items[target].id)
  }
  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
    const target = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: items.length - 1 }[event.key]
    if (target === undefined) return
    event.preventDefault()
    const moveFocus = strip.current?.contains(event.target as Node)
    jump(target)
    if (moveFocus) requestAnimationFrame(() => strip.current?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true }))
  }
  return <div className="plate-strip" onKeyDown={navigate} role="group" aria-label="浏览检索结果，方向键换图，Home 和 End 跳至首尾">
    <button disabled={items.length === 1} aria-label="上一幅影像" onClick={() => jump(index - 1)}><ChevronLeft size={21}/></button>
    <div ref={strip}>
      {group.map((item, i) => <button key={item.id} aria-label={'选看第 ' + (start + i + 1) + ' 幅，' + item.title}
        tabIndex={start + i === index ? 0 : -1} aria-pressed={start + i === index}
        onClick={() => select(item.id)}>
        <img src={item.thumbnail ? assetUrl(item.thumbnail) : item.src} alt="" decoding="async" />
      </button>)}
    </div>
    <button disabled={items.length === 1} aria-label="下一幅影像" onClick={() => jump(index + 1)}><ChevronRight size={21}/></button>
    <span>{String(index + 1).padStart(2, '0')} <i>/</i> {items.length}</span>
  </div>
}

function Related({ item, onLesson, onVehicle }: { item: ResearchMedia } & ArchiveLinks) {
  const vehicle = item.vehicleIds?.[0]
  const lesson = item.lessonIds?.[0]
  const studies = item.missionIds?.map(id => missionLinks[id as keyof typeof missionLinks])
    .filter(link => link && link.href !== item.studyHref)
  const duplicate = vehicle && item.studyHref === '#/vehicles?read=vehicle%2F' + vehicle
  return <div className="plate-links">
    {item.studyHref && !duplicate && <a href={item.studyHref}>{item.studyLabel || '阅读研究档案'}<ArrowRight size={15}/></a>}
    {studies?.map(link => <a key={link.href} href={link.href}>{link.title}<ArrowRight size={15}/></a>)}
    {vehicle && <button onClick={() => onVehicle(vehicle)}>相关型号<ArrowRight size={15}/></button>}
    {lesson && <button onClick={() => onLesson(lesson)}>阅读原理<ArrowRight size={15}/></button>}
  </div>
}

function Evidence({ item }: { item: ResearchMedia }) {
  const record = item.record || item.photojournalId
  return <details className="plate-evidence">
    <summary>图像记录与使用条件<Plus size={16}/></summary>
    {item.sourceTitle && <p lang="en">{item.sourceTitle}</p>}
    {record && <p className="plate-source-id">{record}</p>}
    {item.captureNote && <p>{item.captureNote}</p>}
    <p>{item.licenseNote}</p>
    <div>
      {item.assetUrl?.startsWith('https://') && <a href={item.assetUrl} target="_blank" rel="noreferrer">
        发布方文件 <ArrowUpRight size={13}/></a>}
      {item.rightsUrl && <a href={item.rightsUrl} target="_blank" rel="noreferrer">
        使用条款 <ArrowUpRight size={13}/></a>}
    </div>
    <small>资料核查　{item.verifiedOn}</small>
  </details>
}

export default function FolioLead({ items, index, select, onLesson, onVehicle }: Props) {
  const open = useMediaViewer()
  const item = items[index]
  const taken = exposure(item)
  const released = publication(item)
  return <article className="plate-desk" aria-labelledby="plate-name">
    <GuidedFrame key={guideKey(item.id)} item={item} open={() => open(item, items)}/>
    <FrameStrip items={items} index={index} select={select}/>
    <div className="plate-reading">
      <div className="plate-byline">{item.instrument && <strong>{item.instrument}</strong>}{item.kind}</div>
      <h2 id="plate-name" aria-live="polite" aria-atomic="true">{item.title}</h2>
      <Treatments items={items} index={index} select={select}/>
      <p className="plate-description">{item.caption}</p>
      {(taken || released) && <div className="plate-dates">
        {taken ? <span>拍摄 <time dateTime={taken}>{taken.replaceAll('-', '.')}</time></span>
          : item.capturedOn === null && <span>拍摄日未标明</span>}
        {released && <span>发布 <time dateTime={released}>{released.replaceAll('-', '.')}</time></span>}
      </div>}
      <div className="plate-credit">
        <span>{item.credit}</span>
        {item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noreferrer">原始资料<ArrowUpRight size={14}/></a>}
      </div>
      <Evidence key={item.id} item={item}/>
      <Related item={item} onLesson={onLesson} onVehicle={onVehicle}/>
    </div>
  </article>
}
