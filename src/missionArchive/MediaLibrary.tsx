import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Expand, GalleryHorizontalEnd, Layers, Search, X } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import FolioLead from '../FolioLead'
import { mediaItems } from '../media'
import { useMediaViewer } from '../MediaContext'
import PhotoCollections from '../PhotoCollections'
import { matchesResearchTerms } from '../researchSearch'
import {
  archiveHash, archiveOrder, archiveResults, archiveRoute, collections,
  kindsList, pageSize, type ArchiveLinks, type ArchiveRoute,
} from './archive'
import { exposure } from './dates'
import './archive.css'

const ContactCompare = lazy(() => import('../ContactCompare'))
const items = archiveOrder(mediaItems)
const clear = { collection: '', query: '', kind: '', image: '', compare: false } as const

// These releases stay on the publishing agency's website. They are not counted as local plates.
const agency = [
  {
    title: '天问二号的地球与月球',
    note: '同一台窄视场导航敏感器，地球图合成了三个波段，月球图保留全色成像。',
    code: 'Tianwen-2', released: '2025-07-01',
    url: 'https://www.cnsa.gov.cn/n6758823/n6758838/c10684432/content.html',
    study: '#/intelligence?view=missions&mission=tianwen2', action: '任务进展',
  },
  {
    title: '鹊桥二号转发的月背影像',
    note: '嫦娥六号的降落相机和全景相机负责成像，鹊桥二号把数据送回地球。',
    code: 'Queqiao-2 Chang’e-6', released: '2024-06-04',
    url: 'https://www.cnsa.gov.cn/n6758823/n6758838/c10543340/content.html',
    study: '#/lab?experiment=relay', action: '中继实验',
  },
]

function focusOn(element: HTMLElement | null) {
  if (!element) return
  element.focus({ preventScroll: true })
  element.scrollIntoView({ block: 'start' })
}

export default function MediaLibrary(links: ArchiveLinks) {
  const open = useMediaViewer()
  const [route, setRoute] = useState(() => archiveRoute(location.hash))
  const desk = useRef<HTMLElement>(null)
  const list = useRef<HTMLElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const { results, matched, index, item } = archiveResults(items, route)
  const [sheet, setSheet] = useState(() => Math.floor(index / pageSize))
  const pages = Math.ceil(results.length / pageSize)
  const page = Math.max(0, Math.min(sheet, pages - 1))
  const start = page * pageSize
  const outside = (!route.kind || route.kind === '实拍影像') && (!route.collection || route.collection === 'moon')
    ? agency.filter(row => matchesResearchTerms([row.title, row.note, row.code, row.released, '国家航天局 CNSA'].join(' '), route.query))
    : []

  useEffect(() => {
    const sync = () => {
      if (location.hash.split('?')[0] === '#/images') setRoute(archiveRoute(location.hash))
    }
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])

  useEffect(() => {
    setSheet(Math.floor(index / pageSize))
  }, [index, route.collection, route.kind, route.query])

  useLayoutEffect(() => {
    // The stage above the index can collapse or return mid-keystroke. Keep the
    // editing caret visible without moving focus or scrolling on every input.
    const field = search.current
    if (!field || document.activeElement !== field) return
    const rect = field.getBoundingClientRect()
    const viewport = window.visualViewport
    const offset = viewport?.offsetTop ?? 0
    const top = Math.max(offset, document.querySelector('.mission-nav')?.getBoundingClientRect().bottom ?? 0)
    const bottom = offset + (viewport?.height ?? window.innerHeight)
    if (rect.top < top + 6 || rect.bottom > bottom - 6) {
      const desired = Math.max(top + 6, Math.min(top + 80, bottom - rect.height - 8))
      window.scrollBy({ top: rect.top - desired, behavior: 'instant' })
    }
  }, [route.query, item?.id])

  function change(patch: Partial<ArchiveRoute>) {
    const hash = archiveHash(location.hash, patch)
    // A slide change or a keystroke must not create an extra Back step.
    if (hash !== location.hash) history.replaceState(history.state, '', hash)
    setRoute(archiveRoute(hash))
  }
  const show = (id: string) => change({ image: id, compare: false })
  const filters = (patch: Partial<ArchiveRoute>) => change({ ...patch, image: '' })
  const types = ['', ...kindsList] as const
  const count = (type: typeof types[number]) => !type ? matched.length : matched.filter(m => m.kind === type).length
  const collection = collections.find(c => c.id === route.collection)
  const heading = route.collection && !route.compare ? collection?.label : '影像图鉴'

  return <div className="mission-plates">
    <section className="plates-room" ref={desk} tabIndex={-1} aria-label="阅览影像">
      <div>
        <header className="plates-head">
          <h1>{heading}</h1>
          <div role="group" aria-label="影像阅览方式">
            <button onClick={() => change({ compare: false })} aria-pressed={!route.compare}><GalleryHorizontalEnd size={16}/>单幅阅览</button>
            <button onClick={() => change({ compare: true })} aria-pressed={route.compare}><Layers size={16}/>双帧对读</button>
          </div>
          <button className="plates-find" onClick={() => {
            focusOn(list.current)
            search.current?.focus({ preventScroll: true })
          }}><Search size={16}/>查找影像</button>
        </header>
        {route.compare
          ? <Suspense fallback={<p role="status">正在打开贝努连拍…</p>}><ContactCompare/></Suspense>
          : item
            ? <FolioLead items={results} index={index} select={show} {...links}/>
            : <div className="plates-no-match">
                <h2>{outside.length ? '找到国家航天局发布的影像' : '未找到符合条件的图版'}</h2>
                <button onClick={() => focusOn(list.current)}>{outside.length ? '查看原站链接' : '调整筛选'} <ChevronDown size={15}/></button>
                <button onClick={() => change(clear)}>显示全部影像</button>
              </div>}
        {!route.compare && route.image && item && item.id !== route.image &&
          <p role="status">这幅影像不在当前结果中，已显示第一幅。</p>}
      </div>
    </section>
    <section ref={list} tabIndex={-1} className="plates-index" aria-labelledby="plates-index-title">
      <header>
        <h2 id="plates-index-title">影像目录</h2>
        <span role="status">{results.length} 幅{outside.length ? ' · 另有 ' + outside.length + ' 组原站影像' : ''}</span>
        <div className="plates-search" role="search" aria-label="影像目录">
          <Search size={17}/>
          <input ref={search} type="search" aria-label="搜索影像图鉴" placeholder="任务、仪器、图号或署名"
            value={route.query} onChange={e => filters({ query: e.target.value })}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && item) {
                show(item.id)
                requestAnimationFrame(() => focusOn(desk.current))
              }
            }}/>
          {route.query && <button aria-label="清空检索词" onClick={() => {
            filters({ query: '' })
            search.current?.focus()
          }}><X size={17}/></button>}
        </div>
      </header>
      <div className="plate-filters">
        <PhotoCollections id={route.collection} items={items}/>
        <div className="plates-kinds" role="group" aria-label="按图像类型筛选">
          {types.map(type => <button key={type} aria-pressed={type === route.kind}
            onClick={() => filters({ kind: type })}>{type || '全部类型'} <small>{count(type)}</small></button>)}
          <label>
            <select aria-label="选择图像类型" value={route.kind}
              onChange={e => filters({ kind: kindsList.find(k => k === e.target.value) || '' })}>
              {types.map(type => <option key={type} value={type}>{type || '全部类型'}　{count(type)}</option>)}
            </select>
            <ChevronDown size={15} aria-hidden="true"/>
          </label>
        </div>
        {(route.query || route.collection || route.kind) && <button className="plates-reset" onClick={() => change(clear)}>
          <X size={14}/>清除筛选
        </button>}
      </div>
      {results.length > 0 ? <ol className="plates-register" start={start + 1}>
        {results.slice(start, start + pageSize).map((m, n) => {
          const taken = exposure(m)
          return <li key={m.id}>
            <button className="plate-entry" aria-current={item?.id === m.id && !route.compare ? 'true' : undefined}
              onClick={() => {
                show(m.id)
                requestAnimationFrame(() => focusOn(desk.current))
              }}>
              <span className="plate-number">{String(start + n + 1).padStart(2, '0')}</span>
              <span className="plate-preview"><img alt="" loading="lazy" decoding="async"
                src={m.thumbnail ? assetUrl(m.thumbnail) : m.src}/></span>
              <span className="plate-entry-name"><strong>{m.title}</strong><small>{m.instrument || m.credit}</small></span>
              <span className="plate-entry-date">{taken && <time dateTime={taken}>拍摄　{taken.replaceAll('-', '.')}</time>}</span>
              <span className="plate-entry-kind">{m.kind}</span>
              <ArrowRight size={16}/>
            </button>
            <button className="plate-expand" aria-label={'查看细节：' + m.title} onClick={() => open(m, results)}>
              <Expand size={16}/>
            </button>
          </li>
        })}
      </ol> : <div role="status" className="plates-empty">
        <p>{outside.length ? '检索词匹配下方的原站影像。' : '没有匹配的影像。试试更短的关键词，或清除筛选。'}</p>
      </div>}
      {pages > 1 && <nav aria-label="影像目录翻页" className="plates-pagination">
        <button disabled={!page} onClick={() => { setSheet(page - 1); focusOn(list.current) }}><ChevronLeft size={16}/>上一页</button>
        <span>第 {page + 1} / {pages} 页</span>
        <button disabled={page + 1 === pages} onClick={() => { setSheet(page + 1); focusOn(list.current) }}>下一页<ChevronRight size={16}/></button>
      </nav>}
      {outside.length > 0 && <section className="plates-agency" aria-label="国家航天局原站影像">
        <h3>国家航天局原站影像</h3>
        {outside.map(row => <div key={row.url}>
          <a href={row.url} target="_blank" rel="noreferrer">
            <time dateTime={row.released}>发布 {row.released.replaceAll('-', '.')}</time>
            <strong>{row.title} <ArrowUpRight size={15}/></strong>
            <span>{row.note}</span>
          </a>
          <a href={row.study}>{row.action}<ArrowRight size={15}/></a>
        </div>)}
      </section>}
      <p className="plates-reuse">拍摄时间与资料发布日期分列。引用影像时，请按图像记录核对署名、处理方法与使用条件。</p>
    </section>
  </div>
}
