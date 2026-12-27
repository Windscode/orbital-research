import LoadBoundary from './LoadBoundary'
import { followInline } from './inlineTarget'
import Navigation, { Identity, navItems } from './Navigation'
import { studyAt } from './studyCatalog'
import { readSavedList, toggleSavedList } from './savedLists'
import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Box,
  Check,
  Compass,
  Orbit,
  X,
} from 'lucide-react'

import type { Vehicle, Detail } from './types'
import { homeHeadlines, homeCatalog, useResearchCatalog } from './catalog'
import type { ResearchCatalog } from './catalog'
const SearchPanel = lazy(() => import('./search/SearchPanel'))
const StationIndex = lazy(() => import('./StationIndex'))
const OrbitLab = lazy(() => import('./OrbitLab'))
const IntelligenceHub = lazy(() => import('./IntelligenceHub'))
import HomePage from './HomePage'
import './catalog-reading.css'
const ProjectShowcase = lazy(() => import('./ProjectShowcase'))
const KnowledgeDirectory = lazy(() => import('./KnowledgeDirectory'))

const VehicleAtlas = lazy(() => import('./VehicleAtlas'))
import { workflowStepKey } from './researchWorkflow'
const ResearchHub = lazy(() => import('./ResearchHub'))
const ResearchWorkspace = lazy(() => import('./ResearchWorkspace'))

const MediaLibrary = lazy(() => import('./missionArchive/MediaLibrary'))
import {
  findResearchDetail,
  parseResearchHash,
  researchHash,
  sharedArticleHash,
  useStudyRecords,
} from './reading'
import type { ReaderTarget } from './reading'
const VehicleExplorer = lazy(() => import('./VehicleExplorer'))

const StudyArchive = lazy(() => import('./StudyArchive'))
const ReadingWorkspace = lazy(() => import('./ReadingWorkspace'))
const ReaderArticle = lazy(() => import('./ReaderArticle'))
const StudyProgress = lazy(() =>
  import('./ReadingWorkspace').then((m) => ({ default: m.StudyProgress })),
)

import { modelAddress } from './modelAddress'
import ReadingConnections from './ReadingConnections'
const route = () => parseResearchHash(location.hash).page
const detailFromLocation = (data: ResearchCatalog = homeCatalog) =>
  findResearchDetail(location.hash, data)
function navigate(page: string) {
  location.hash = `/${page}`
}

function focusPageStart(animate = false) {
  if (document.querySelector('dialog[open]')) return
  document.getElementById('main-content')?.focus({ preventScroll: true })
  const smooth =
    animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'instant' })
}

function followFooterLink(event: React.MouseEvent<HTMLElement>) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.shiftKey ||
    !(event.target instanceof Element)
  )
    return
  const link = event.target.closest<HTMLAnchorElement>('a[href^="#/"]')
  if (!link || link.target === '_blank') return
  // Wait for native fragment navigation. The footer remains mounted even on
  // long pages, so otherwise Tab would immediately jump back to the bottom.
  requestAnimationFrame(() => {
    if (location.hash === link.hash) focusPageStart()
  })
}

function rememberReadingPlace() {
  const sheet = document.querySelector<HTMLDialogElement>(
    'dialog.reader-modal[open]',
  )
  if (!sheet || !sheet.querySelector('.reader-content')) return
  const read = parseResearchHash(location.hash).read
  if (!read) return
  history.replaceState(
    { ...history.state, orbitalPosition: { read, top: sheet.scrollTop } },
    '',
    location.href,
  )
}

function Modal({
  children,
  onClose,
  className = '',
  label,
}: {
  children: React.ReactNode
  onClose: () => void
  className?: string
  label: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    el?.showModal()
    return () => {
      el?.close()
    }
  }, [])
  return (
    <dialog
      className={`modal ${className}`}
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className="modal-inner">
        <LoadBoundary scope="dialog" onClose={onClose}>
          {children}
        </LoadBoundary>
      </div>
    </dialog>
  )
}
// Keep the mobile menu dismissible and focused before its links arrive.
function StationMenu({ close, trigger }: {
  close: () => void
  trigger: HTMLElement | null
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const previous = document.body.style.overflow
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = previous
      if (trigger?.isConnected && !document.querySelector('dialog[open]'))
        trigger.focus({ preventScroll: true })
    }
  }, [trigger])
  return (
    <dialog
      ref={ref}
      id="station-index"
      className="station-index"
      aria-labelledby="station-title"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <div className="station-panel">
        <header>
          <div>
            <Compass size={21} />
            <h2 id="station-title">站点索引</h2>
          </div>
          <button type="button" aria-label="关闭导航" onClick={close}>
            <X size={20} />
          </button>
        </header>
        <LoadBoundary scope="menu" onClose={close}>
          <Suspense fallback={<p role="status">正在打开目录…</p>}>
            <StationIndex close={close} />
          </Suspense>
        </LoadBoundary>
      </div>
    </dialog>
  )
}

function PageHeading({
  index,
  kicker,
  title,
  description,
  children,
}: {
  index: string
  kicker: string
  title: string
  description: string
  children?: React.ReactNode
}) {
  return (
    <header className="page-heading">
      <div className="eyebrow">
        <span>{index} /</span> {kicker}
      </div>
      <h1>{title}</h1>
      <p>{description}</p>
      {children}
    </header>
  )
}
function SaveButton({
  id,
  saved,
  toggle,
}: {
  id: string
  saved: string[]
  toggle: (id: string) => void
}) {
  return (
    <button
      className={`icon-button save-button ${saved.includes(id) ? 'is-saved' : ''}`}
      aria-label={saved.includes(id) ? '从阅读队列移除' : '加入阅读队列'}
      aria-pressed={saved.includes(id)}
      onClick={(e) => {
        e.stopPropagation()
        toggle(id)
      }}
    >
      <Bookmark size={16} fill={saved.includes(id) ? 'currentColor' : 'none'} />
    </button>
  )
}

export default function App() {
  const [page, setPage] = useState(route)
  const [selectedProgram, setSelectedProgram] = useState('ground-replay')
  const [programEpoch, setProgramEpoch] = useState(0)

  const [menuOpen, setMenuOpen] = useState(false)
  const mobileToggle = useRef<HTMLButtonElement>(null)
  const captureVisit = useRef<(() => void) | null>(null)
  const [detail, setDetailState] = useState<Detail | null>(detailFromLocation)
  const study = useStudyRecords()
  const currentPage = useRef(route())
  const currentHash = useRef(location.hash),
    pendingReaderClose = useRef(false)
  function closeReader() {
    setDetailState(null)
    const depth = history.state?.orbitalReaderDepth
    if (Number.isInteger(depth) && depth > 0) {
      pendingReaderClose.current = true
      history.go(-depth)
    } else {
      const hash = researchHash(route(), null, location.hash)
      history.replaceState(history.state, '', hash)
      currentHash.current = hash
      setLocationVersion((n) => n + 1)
    }
  }
  function setDetail(next: ReaderTarget | null) {
    if (!next) {
      closeReader()
      return
    }
    const hash = researchHash(route(), next, location.hash)
    if (location.hash !== hash) {
      const previous = parseResearchHash(location.hash).read
        ? history.state?.orbitalReaderDepth
        : 0
      const depth =
        Number.isInteger(previous) && previous > 0 ? previous + 1 : 1
      captureVisit.current?.()
      rememberReadingPlace()
      const address = new URLSearchParams(location.hash.split('?')[1])
      const from = address.has('read')
        ? 'article'
        : address.has('model')
          ? 'model'
          : undefined
      history.pushState(
        { orbitalReaderDepth: depth, orbitalFrom: from },
        '',
        hash,
      )
      currentHash.current = hash
      setLocationVersion((n) => n + 1)
    }
    setDetailState(detailFromLocation(catalog.data))
  }
  const [searchOpen, setSearchOpen] = useState(false)
  const [savedOnly, setSavedOnly] = useState(false)
  const [locationVersion, setLocationVersion] = useState(0)
  const requestedRead = parseResearchHash(location.hash).read
  const researchParams = new URLSearchParams(location.hash.split('?')[1])
  const requestedModel = researchParams.get('model')
  const modelPart = researchParams.get('part') || undefined
  const catalog = useResearchCatalog(page, researchParams)
  const {
    lessonIndex: { lessons, domains, edgeCount },
    toolIndex,
    benchTools,
    vehicles,
    briefings,
    workflows,
    graph: knowledgeGraph,
  } = catalog.data
  const modelVehicle =
    requestedModel && !requestedRead
      ? vehicles.find((v) => v.id === requestedModel && v.model)
      : undefined
  const pageReady = catalog.pageStatus === 'ready'
  const missingRead =
    catalog.readerStatus === 'ready' &&
    !!requestedRead &&
    !detailFromLocation(catalog.data)
  const studyLabels = useMemo(
    () =>
      new Map([
        ['about', '关于本站'] as const,
        ...Object.values(catalog.data.references).map(
          (r) => [r.id, r.title] as const,
        ),
        ...workflows.flatMap((w) =>
          w.steps.map(
            (s) =>
              [
                workflowStepKey(w.id, s.id),
                `${w.shortTitle} / ${s.title}`,
              ] as const,
          ),
        ),
      ]),
    [catalog.data.references, workflows],
  )
  useEffect(() => {
    if (catalog.readerStatus === 'ready' && !pendingReaderClose.current)
      setDetailState(detailFromLocation(catalog.data))
  }, [catalog.data, catalog.readerStatus])
  const [saved, setSaved] = useState<string[]>(() => {
    try {
      const value = JSON.parse(
        localStorage.getItem('orbital-reading-list') || '[]',
      )
      return Array.isArray(value)
        ? value.filter((v) => typeof v === 'string')
        : []
    } catch {
      return []
    }
  })
  const [toast, setToast] = useState('')
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  )
  const flash = (message: string) => {
    setToast(message)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(''), 2600)
  }
  const toggleSaved = async (id: string) => {
    const { values, persisted } = await toggleSavedList(
      'orbital-reading-list',
      id,
      saved,
    )
    setSaved(values)
    flash(
      persisted
        ? values.includes(id)
          ? '已加入阅读队列'
          : '已移出阅读队列'
        : '已在本次会话保存；浏览器未允许本地存储',
    )
  }
  useEffect(() => {
    const change = () => {
      // A child can push a local filter without updating currentHash. Even
      // when Back reaches that same hash, dismiss transient foreground UI.
      setMenuOpen(false)
      setSearchOpen(false)
      if (currentHash.current === location.hash && !pendingReaderClose.current)
        return
      const wasEdition = new URLSearchParams(
        currentHash.current.split('?')[1],
      ).get('edition')
      const closing = pendingReaderClose.current
      pendingReaderClose.current = false
      if (closing)
        history.replaceState(
          history.state,
          '',
          researchHash(route(), null, location.hash),
        )
      currentHash.current = location.hash
      setLocationVersion((n) => n + 1)
      const next = route()
      setPage(next)
      setDetailState(closing ? null : detailFromLocation(catalog.data))
      if (
        currentPage.current !== next ||
        (next === 'home' &&
          wasEdition !==
            new URLSearchParams(location.hash.split('?')[1]).get('edition'))
      ) {
        window.scrollTo({ top: 0, behavior: 'instant' })
      }
      currentPage.current = next
    }
    window.addEventListener('hashchange', change)
    window.addEventListener('popstate', change)
    return () => {
      window.removeEventListener('hashchange', change)
      window.removeEventListener('popstate', change)
    }
  }, [catalog.data])
  const activeStudy = studyAt(location.hash)
  const readerTitle =
    detail?.kind === 'about'
      ? '关于本站'
      : detail?.kind === 'vehicle'
        ? detail.item.name
        : detail?.item.title
  const pageTitle =
    readerTitle ||
    (modelVehicle ? modelVehicle.name + ' 三维构型' : null) ||
    activeStudy?.title ||
    navItems.find((n) => n.id === page)?.label ||
    '轨研'
  // A pending overlay would otherwise reuse the page title and replace
  // the instrument visit in the log before the reader's own title arrives.
  const visitReady = requestedRead ? !!readerTitle : requestedModel ? !!modelVehicle : pageReady
  useEffect(() => {
    document.title = pageTitle + ' · ORBITAL 航天仿真研究站'
  }, [pageTitle])
  useEffect(() => {
    const sync = (e: StorageEvent) => {
      if (e.key === null || e.key === 'orbital-reading-list')
        setSaved((current) => readSavedList('orbital-reading-list', current))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        if (e.repeat) return
        setMenuOpen(false)
        setSavedOnly(false)
        setSearchOpen((v) => !v)
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])
  const openSearch = (onlySaved = false) => {
    setMenuOpen(false)
    setSavedOnly(onlySaved)
    setSearchOpen(true)
  }

  const go = (id: string) => {
    rememberReadingPlace()
    navigate(id)
  }
  const openModel = (
    v: Pick<Vehicle, 'id'>,
    part?: string,
    assembly?: string,
    cabin?: string,
    spot?: string,
  ) => {
    captureVisit.current?.()
    rememberReadingPlace()
    const hash = modelAddress(location.hash, v.id, part, assembly, cabin, spot)
    if (location.hash !== hash)
      history.pushState({ orbitalModelLayer: true }, '', hash)
    currentHash.current = hash
    setDetailState(null)
    setSearchOpen(false)
    setLocationVersion((n) => n + 1)
  }
  useEffect(() => {
    const follow = (event: MouseEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest('.reader-content a[href^="#/"]')
      )
        rememberReadingPlace()
      const next = followInline(event)
      if (!next) return
      event.preventDefault()
      if (next.type === 'model')
        openModel(
          { id: next.id },
          next.part,
          next.assembly,
          next.cabin,
          next.spot,
        )
      else setDetail(next.reader)
    }
    document.addEventListener('click', follow)
    return () => document.removeEventListener('click', follow)
  }, [catalog.data])
  const closeModel = () => {
    if (history.state?.orbitalModelLayer) {
      history.back()
      return
    }
    captureVisit.current?.()
    const hash = modelAddress(location.hash)
    history.replaceState(history.state, '', hash)
    currentHash.current = hash
    setLocationVersion((n) => n + 1)
  }
  const rememberPart = (
    part?: string,
    assembly?: string,
    inside?: string,
    spot?: string,
  ) => {
    if (!modelVehicle) return
    const hash = modelAddress(
      location.hash,
      modelVehicle.id,
      part,
      assembly,
      inside,
      spot,
    )
    if (hash !== location.hash) {
      history.replaceState(history.state, '', hash)
      currentHash.current = hash
    }
  }

  return (
    <>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main-content')?.focus()
        }}
      >
        跳转到内容
      </a>
      <Navigation
        page={page}
        saved={saved.length}
        onSearch={openSearch}
        buttonRef={mobileToggle}
        menuOpen={menuOpen}
        onMenu={() => setMenuOpen(true)}
      />
      {menuOpen && (
        <StationMenu trigger={mobileToggle.current} close={() => setMenuOpen(false)} />
      )}

      <main id="main-content" data-section={page} tabIndex={-1}>
        <LoadBoundary scope="page" resetKey={page + '/' + locationVersion}>
          <Suspense fallback={<CatalogStatus />}>
            {!pageReady && (
              <CatalogStatus
                error={catalog.pageStatus === 'error'}
                onRetry={catalog.retry}
              />
            )}
            {page === 'home' && (
              <HomePage
                briefings={homeHeadlines}
                onSearch={() => openSearch()}
                archive={
                  researchParams.has('edition') ||
                  researchParams.has('exposure')
                }
              />
            )}

            {pageReady && page === 'research' && (
              <ResearchWorkspace
                saved={saved}
                toggleSaved={toggleSaved}
                catalog={catalog.data}
                onRead={setDetail}
                completed={catalog.data.routeLinks.lessons
                  .filter((l) => study.entries[l.id]?.completed)
                  .map((l) => l.id)}
              />
            )}
            {pageReady && page === 'knowledge' && (
              <KnowledgeDirectory
                lessons={lessons}
                domains={domains}
                edgeCount={edgeCount}
                graph={knowledgeGraph}
                saved={saved}
                toggle={toggleSaved}
                onRead={(item) => setDetail({ kind: 'lesson', item })}
                completed={lessons
                  .filter((l) => study.entries[l.id]?.completed)
                  .map((l) => l.id)}
              >
                <StudyProgress
                  total={lessons.length}
                  completed={
                    lessons.filter((l) => study.entries[l.id]?.completed).length
                  }
                  notes={
                    Object.values(study.entries).filter((entry) => entry.note)
                      .length
                  }
                  onExport={study.exportRecords}
                />
                <StudyArchive
                  entries={study.entries}
                  labels={studyLabels}
                  onRestore={study.restore}
                />
              </KnowledgeDirectory>
            )}

            {pageReady && page === 'resources' && (
              <div className="content-wrap inner-page research-page software-hub-page">
                <ResearchHub
                  key={programEpoch}
                  workflows={workflows}
                  selectedId={selectedProgram}
                  onSelect={setSelectedProgram}
                  resources={toolIndex}
                  benchTools={benchTools}
                  routeLinks={catalog.data.routeLinks}
                  onRead={setDetail}
                  saved={saved}
                  toggle={toggleSaved}
                  records={study.entries}
                  onUpdate={study.update}
                />
              </div>
            )}

            {pageReady && page === 'intelligence' && (
              <div className="content-wrap inner-page">
                <IntelligenceHub
                  briefings={briefings}
                  onRead={(item) => setDetail({ kind: 'briefing', item })}
                  saved={saved}
                  toggle={toggleSaved}
                />
              </div>
            )}

            {pageReady && page === 'vehicles' && (
              <div className="content-wrap inner-page vehicle-gallery-page">
                <VehicleAtlas
                  onRead={(v) => setDetail({ kind: 'vehicle', item: v })}
                  onModel={openModel}
                  saved={saved}
                  toggle={toggleSaved}
                />
              </div>
            )}

            {pageReady && page === 'images' && (
              <div className="content-wrap inner-page visual-library-page">
                <MediaLibrary
                  onVehicle={(id) =>
                    setDetail({ kind: 'vehicle', item: { id } })
                  }
                  onLesson={(id) => setDetail({ kind: 'lesson', item: { id } })}
                />
              </div>
            )}
            {page === 'lab' && (
              <div className="content-wrap inner-page">
                <OrbitLab />
              </div>
            )}

            {page === 'project' && <ProjectShowcase />}

            {!navItems.some((n) => n.id === page) && (
              <div className="content-wrap inner-page">
                <PageHeading
                  index="404"
                  kicker="OFF TRAJECTORY"
                  title="页面未找到"
                  description="页面地址无效，请从导航或研究总览打开内容。"
                />
                <button className="button primary" onClick={() => go('home')}>
                  返回总览
                  <ArrowRight size={17} />
                </button>
              </div>
            )}
          </Suspense>
        </LoadBoundary>
      </main>
      <ReadingConnections
        capture={captureVisit}
        page={page}
        study={activeStudy?.id}
        href={location.hash || '#/home'}
        title={
          !visitReady
            ? ''
            : !requestedRead && !requestedModel && page === 'resources' && researchParams.has('bench')
              ? (benchTools.find((r) => r.id === researchParams.get('bench'))
                  ?.title || '工程软件') + ' 实例'
              : pageTitle
        }
      />
      <footer className="site-footer" onClick={followFooterLink}>
        <div className="footer-main">
          <Identity />
          <div>
            <a href="#/knowledge">知识库</a>
            <a href="#/resources">工具与数据</a>
            <a href="#/images">影像图鉴</a>
            <a href="#/project">我的研究</a>
            <button onClick={() => setDetail({ kind: 'about' })}>
              关于本站
              <ArrowUpRight size={13} />
            </button>
          </div>
          <button className="back-top" onClick={() => focusPageStart(true)}>
            回到顶部 <ArrowUpRight size={14} />
          </button>
        </div>
        <div className="footer-bottom">
          <span>© 2026 轨研 ORBITAL · 独立航天仿真研究</span>
          <span>
            <i className="status-dot" /> SPACEFLIGHT / MODELS / RESEARCH
          </span>
          <span>最近更新 2026.12.27</span>
        </div>
      </footer>

      {searchOpen && (
        <Modal
          onClose={() => setSearchOpen(false)}
          label={savedOnly ? '阅读队列' : '全站搜索'}
          className="finder"
        >
          <Suspense
            fallback={
              <div className="catalog-status">
                <p role="status">正在打开检索目录…</p>
                <button
                  className="button secondary"
                  onClick={() => setSearchOpen(false)}
                >
                  关闭搜索
                </button>
              </div>
            }
          >
            <SearchPanel
              saved={saved}
              savedOnly={savedOnly}
              setSavedOnly={setSavedOnly}
              onClose={() => setSearchOpen(false)}
              onRead={setDetail}
              onBrowse={(page, plan) => {
                if (plan) {
                  setSelectedProgram(plan)
                  setProgramEpoch((v) => v + 1)
                }
                go(page)
                window.scrollTo({ top: 0 })
              }}
            />
          </Suspense>
        </Modal>
      )}

      {requestedRead &&
        requestedRead !== 'about' &&
        !pendingReaderClose.current &&
        (catalog.readerStatus !== 'ready' || missingRead) && (
          <Modal
            onClose={() => closeReader()}
            label="资料加载"
            className="reader-modal"
          >
            <button
              className="icon-button"
              aria-label="关闭资料加载"
              onClick={() => closeReader()}
            >
              <X size={20} />
            </button>
            {catalog.readerStatus === 'ready' ? (
              <div className="empty-state">
                <h2>没有找到这个资料条目</h2>
                <p>链接中的条目标识可能已变更。</p>
                <button
                  className="button secondary"
                  onClick={() => closeReader()}
                >
                  返回当前页面
                </button>
              </div>
            ) : (
              <CatalogStatus
                error={catalog.readerStatus === 'error'}
                onRetry={catalog.retry}
              />
            )}
          </Modal>
        )}
      {requestedModel && !modelVehicle && !requestedRead && pageReady && (
        <Modal label="型号链接" onClose={closeModel}>
          {catalog.readerStatus === 'ready' ? (
            <div className="empty-state">
              <h2>没有找到这个模型</h2>
              <button className="button primary" onClick={closeModel}>
                返回目录
              </button>
            </div>
          ) : (
            <>
              <button
                className="icon-button"
                aria-label="关闭模型加载"
                onClick={closeModel}
              >
                <X size={20} />
              </button>
              <CatalogStatus
                error={catalog.readerStatus === 'error'}
                onRetry={catalog.retry}
              />
            </>
          )}
        </Modal>
      )}
      {modelVehicle && (
        <Modal
          key={`model/${modelVehicle.id}`}
          onClose={closeModel}
          label={`${modelVehicle.name} 三维结构`}
          className="model-modal"
        >
          <div className="reader-toolbar">
            <span>
              <Box size={16} /> 轨研　/　三维构型
            </span>
            <button
              className="icon-button"
              onClick={closeModel}
              aria-label="关闭三维模型"
            >
              <X size={22} />
            </button>
          </div>
          <Suspense
            fallback={<div className="empty-state">正在加载三维引擎…</div>}
          >
            {/* A second public link may target this same spacecraft. Reapply
                its camera only on navigation, never on a live drag or turn. */}
            <VehicleExplorer
              key={locationVersion}
              initialAssembly={researchParams.get('assembly') || undefined}
              initialPart={modelPart}
              initialCabin={researchParams.get('cabin') || undefined}
              initialSpot={researchParams.get('spot') || undefined}
              vehicle={modelVehicle}
              onPartChange={rememberPart}
              onRead={() => setDetail({ kind: 'vehicle', item: modelVehicle })}
            />
          </Suspense>
        </Modal>
      )}
      {detail &&
        (detail.kind === 'about' || catalog.readerStatus === 'ready') && (
          <Modal
            key={
              detail.kind === 'about'
                ? 'about'
                : `reader/${detail.kind}/${detail.item.id}`
            }
            onClose={() => setDetail(null)}
            label={detail.kind === 'about' ? '关于本站' : '研究详情'}
            className="reader-modal"
          >
            <div className="reader-toolbar">
              {history.state?.orbitalFrom && (
                <button className="reader-back" onClick={() => history.back()}>
                  <ArrowLeft size={17} />
                  {history.state.orbitalFrom === 'model'
                    ? '返回模型'
                    : '上一篇'}
                </button>
              )}
              <span>
                <b>ORBITAL</b> <i>/</i>{' '}
                {detail.kind === 'lesson'
                  ? '方法笔记'
                  : detail.kind === 'resource'
                    ? '工程软件与数据'
                    : detail.kind === 'briefing'
                      ? '研究情报'
                      : detail.kind === 'vehicle'
                        ? '飞行器档案'
                        : '关于本站'}
              </span>
              <div>
                {detail.kind !== 'about' && (
                  <SaveButton
                    id={detail.item.id}
                    saved={saved}
                    toggle={toggleSaved}
                  />
                )}
                <button
                  className="icon-button"
                  onClick={() => setDetail(null)}
                  aria-label="关闭详情"
                >
                  <X size={22} />
                </button>
              </div>
            </div>
            {toast && (
              <div className="reader-toast" role="status">
                {toast}
              </div>
            )}
            <Suspense
              fallback={
                <p className="reader-lead" role="status">
                  正在打开正文与资料…
                </p>
              }
            >
              <ReadingWorkspace
                id={detail.kind === 'about' ? 'about' : detail.item.id}
                record={
                  study.entries[
                    detail.kind === 'about' ? 'about' : detail.item.id
                  ]
                }
                onUpdate={(v) =>
                  study.update(
                    detail.kind === 'about' ? 'about' : detail.item.id,
                    v,
                  )
                }
                onCopyLink={async () => {
                  const link = `${location.origin}${location.pathname}${sharedArticleHash(detail)}`
                  try {
                    await navigator.clipboard.writeText(link)
                    flash('条目链接已复制')
                  } catch {
                    window.prompt(
                      '浏览器未允许写入剪贴板，请手动复制条目链接',
                      link,
                    )
                  }
                }}
              >
                <ReaderArticle
                  detail={detail}
                  data={catalog.data}
                  go={go}
                  onPlan={(id) => {
                    setSelectedProgram(id)
                    setProgramEpoch((v) => v + 1)
                  }}
                  setDetail={setDetail}
                  openModel={openModel}
                />
              </ReadingWorkspace>
            </Suspense>
          </Modal>
        )}
      {toast && !detail && (
        <div className="toast" role="status">
          <Check size={16} />
          {toast}
        </div>
      )}
    </>
  )
}
function CatalogStatus({
  error = false,
  onRetry,
}: {
  error?: boolean
  onRetry?: () => void
}) {
  return (
    <div className="catalog-status" role="status">
      <Orbit size={30} strokeWidth={1} />
      <h2>{error ? '资料暂时未能加载' : '正在打开研究资料'}</h2>
      <p>
        {error
          ? '请检查网络连接并重试。如果网站刚更新，可重新载入当前地址。刷新前请保存输入。'
          : '按需加载当前工作区所需的内容。'}
      </p>
      {error && (
        <div className="recovery-actions">
          <button className="button secondary" onClick={onRetry}>
            重试加载
          </button>
          <button
            className="button secondary"
            onClick={() => location.reload()}
          >
            重新载入当前地址
          </button>
        </div>
      )}
    </div>
  )
}
