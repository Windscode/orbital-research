import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import {
  ChevronDown,
  ArrowUpRight,
  Check,
  GitCompareArrows,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import ToolSelectionGuide, { toolTasks } from './ToolSelectionGuide'
import { accessLabels } from './resourceAccess'
import { comparisons } from './softwareComparisons'
import { directoryIndex, selectSoftware } from './directorySelection'
import { fieldNoteFor } from './softwareFieldIndex'
import { cachedResource } from './cachedResource'
import { useOptionalResource } from './useOptionalResource'
import { isApplicationEvidence } from './UsageEvidence'
import {
  directoryCategories as categories,
  directoryDefaults as defaults,
  readToolRoute,
  toolDirectoryHash,
} from './toolDirectoryRoute'
import type { DirectoryFilters } from './toolDirectoryRoute'
import type { ToolCard } from './directoryData'
import { taskDirectoryHash } from './toolDirectoryRoute'
import {assetUrl} from './assetUrl'
import InstrumentGallery from './InstrumentGallery'
import SoftwareMatrix, {SoftwareSpectrum} from './SoftwareMatrix'
import { SoftwareRecord } from './SoftwareRegister'
import './software-atlas.css'
import './research-plates.css'
import './instrument-room.css'
import './software-selection.css'

const SoftwareComparison = lazy(() => import('./SoftwareComparison'))

const pageSize = 18
const taskIds = toolTasks.map((task) => task.id)
const corpus = cachedResource(async () => (await import('virtual:orbital-tool-terms')).default)

export default function ResourceDirectory({
  navigation,
  resources,
  onRead,
  saved,
  toggle,
}: {
  navigation: React.ReactNode
  resources: ToolCard[]
  onRead: (r: ToolCard) => void
  saved: string[]
  toggle: (id: string) => void
}) {
  const [route, setRoute] = useState(() =>
    readToolRoute(
      location.hash,
      taskIds,
      resources.map((r) => r.id),
    ),
  )
  const { task, filters, compare, showCompare } = route
  const [limit, setLimit] = useState(pageSize)
  const listRef = useRef<HTMLElement>(null)
  const headingRef = useRef<HTMLElement>(null)
  const lastTask = useRef(task)
  const searchRef = useRef<HTMLInputElement>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [asideOpen, setAsideOpen] = useState(false)
  const [viewingComparison, setViewingComparison] = useState(showCompare)
  const comparisonRef = useRef<HTMLElement>(null)
  const focusComparison = () => {
    comparisonRef.current?.focus({ preventScroll: true })
    comparisonRef.current?.scrollIntoView({
      behavior: 'instant',
      block: 'start',
    })
  }
  useEffect(() => {
    const panel = comparisonRef.current
    if (!showCompare || !panel) return
    if (!new URLSearchParams(location.hash.split('?')[1]).has('read')) focusComparison()
    const observer = new IntersectionObserver(([entry]) => setViewingComparison(entry.isIntersecting), {
      rootMargin: '-80px 0px 0px 0px',
    })
    observer.observe(panel)
    return () => observer.disconnect()
  }, [showCompare])
  useEffect(() => {
    if (lastTask.current === task) return
    lastTask.current = task
    if (!showCompare)
      headingRef.current?.scrollIntoView({
        behavior: 'instant',
        block: 'start',
      })
  }, [task, showCompare])
  useEffect(() => {
    const sync = () =>
      setRoute(
        readToolRoute(
          location.hash,
          taskIds,
          resources.map((r) => r.id),
        ),
      )
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [resources])
  useEffect(() => {
    setLimit(pageSize)
  }, [
    task,
    filters.category,
    filters.access,
    filters.query,
    filters.depth,
    filters.applications,
  ])
  function writeState(
    nextFilters: DirectoryFilters,
    nextCompare: string[],
    show: boolean,
    replace = false,
  ) {
    const hash = toolDirectoryHash(
      location.hash,
      nextFilters,
      nextCompare,
      show,
    )
    if (hash !== location.hash) {
      if (replace) history.replaceState(history.state, '', hash)
      else history.pushState(null, '', hash)
    }
    setRoute({
      task,
      filters: nextFilters,
      compare: nextCompare,
      showCompare: show,
    })
  }
  function filter<K extends keyof DirectoryFilters>(
    key: K,
    value: DirectoryFilters[K],
  ) {
    writeState(
      { ...filters, [key]: value },
      compare,
      showCompare,
      key === 'query' && !!filters.query,
    )
  }
  function reset() {
    writeState(defaults, compare, showCompare)
  }
  const selectedTask = toolTasks.find((t) => t.id === task)
  const text = useOptionalResource(corpus, !!filters.query.trim())
  const pending = text.loading || text.failed
  const index = useMemo(
    () => directoryIndex(resources, isApplicationEvidence, fieldNoteFor, text.data),
    [resources, text.data],
  )
  const { results, matrix, spectrum, examples, applications, taskCount } = useMemo(
    () => selectSoftware(index, filters, selectedTask?.tools), [index, filters, selectedTask],
  )
  const comparing = compare
    .map((id) => resources.find((r) => r.id === id))
    .filter((r): r is ToolCard => !!r)
  function toggleCompare(id: string) {
    const next = compare.includes(id)
      ? compare.filter((x) => x !== id)
      : [...compare, id].slice(0, 3)
    writeState(filters, next, next.length >= 2 && showCompare)
  }
  const active = (Object.keys(defaults) as (keyof DirectoryFilters)[]).filter(
    (key) => filters[key] !== defaults[key],
  )
  const hasFilters = active.length > 0
  function revealResults() {
    requestAnimationFrame(() => {
      listRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
      listRef.current?.focus({ preventScroll: true })
    })
  }
  function jumpToList() {
    listRef.current?.scrollIntoView({ behavior: 'instant', block: 'start' })
    searchRef.current?.focus({ preventScroll: true })
  }
  function chartFilter(category: string, access: string) {
    writeState({ ...filters, category, access }, compare, showCompare)
    setAsideOpen(false)
    revealResults()
  }
  return (
    <div className="software-atlas">
      <header
        ref={headingRef}
        className={'sw-header' + (selectedTask ? ' sw-header-compact' : '')}
      >
        <div className="sw-overview">
          <div className="sw-mast-title">
            <h1>{selectedTask ? selectedTask.title : '工程软件与数据'}</h1>
            <span>ENGINEERING CATALOGUE</span>
          </div>
          {navigation}
          {selectedTask && (
            <div className="sw-task-heading-tools">
              <label>
                切换任务{' '}
                <select
                  aria-label="切换研究任务"
                  value={task}
                  onChange={(e) => {
                    location.hash = taskDirectoryHash(
                      location.hash,
                      e.target.value,
                    )
                  }}
                >
                  <option value="all">全部工具</option>
                  {toolTasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </label>
              <button onClick={jumpToList}>
                查看 {taskCount} 项工具
              </button>
            </div>
          )}
        </div>

      </header>
      {!selectedTask&&<nav className="sw-specimens" aria-label="按工程样本进入软件实例"><div className="sw-ask-task"><label>按工作任务
        <select aria-label="按工作任务选择工具" value="all" onChange={e=>{location.hash=taskDirectoryHash(location.hash,e.target.value)}}>
        <option value="all">选择研究问题</option>
        {toolTasks.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}
        </select></label></div><a href="#/resources?bench=jpl-vicar"><img src={assetUrl('/data/software-v25/iss-iof.webp')} alt=""/><span><small>VICAR　/　行星影像</small><strong>读卡西尼的相机底片</strong></span><b>↗</b></a><a href="#/resources?bench=gaia-archive"><img src={assetUrl('/images/software-v25/m67-field.webp')} alt=""/><span><small>Gaia Archive　/　星表</small><strong>在 M67 选一组恒星</strong></span><b>↗</b></a><a href="#/resources?bench=pynastran"><img src={assetUrl('/images/software-marks/pynastran.webp')} alt=""/><span><small>pyNastran　/　结构输入</small><strong>从壳单元读出质量</strong></span><b>↗</b></a></nav>}
      {!selectedTask && (
        <nav className="sw-presets" aria-label="工程应用对照示例">
          <span><GitCompareArrows size={17} />任务中的工具分工</span>
          {comparisons.map((preset) => (
            <a key={preset.id} href={toolDirectoryHash(location.hash, filters, preset.tools, true)}
              onClick={() => { if (showCompare) focusComparison() }}>
              {preset.title} <ArrowUpRight size={14} />
            </a>
          ))}
        </nav>
      )}
      {showCompare && comparing.length >= 2 && (
        <section ref={comparisonRef} tabIndex={-1} className="sw-comparison" aria-label="工具能力对比">
          <Suspense fallback={<p role="status">正在加载工具对比…</p>}>
            <SoftwareComparison resources={resources} comparing={comparing} onRead={onRead}
              update={(next) => writeState(filters, next, true)}
              close={() => {
                writeState(filters, compare, false)
                revealResults()
              }} />
          </Suspense>
        </section>
      )}
      <ToolSelectionGuide
        selected={task}
        resources={resources}
        onRead={onRead}
      />
      <div className={'sw-catalog instrument-room'+(selectedTask?' task-room':'')}>
        {!selectedTask && <InstrumentGallery resources={resources} onRead={onRead}/>}
        <button
          className="sw-rail-toggle"
          type="button"
          aria-expanded={asideOpen}
          onClick={() => setAsideOpen(!asideOpen)}
        >
          <SlidersHorizontal size={17} />
          领域分布与任务索引 <ChevronDown size={16} />
        </button>
        <aside
          className={'sw-rail' + (asideOpen ? ' sw-visible' : '')}
          aria-label="目录索引"
        >
          <section>
            <header>
              <h2>领域与使用条件</h2>
              <span>{pending ? '…' : matrix.length + ' 项'}</span>
            </header>
            {!pending && <SoftwareMatrix
              resources={matrix}
              filters={filters}
              choose={chartFilter}
            />}
          </section>
          <section className="sw-task-index">
            <header>
              <h2>按工作任务</h2>
            </header>
            <nav aria-label="工具目录研究任务">
              <a
                href={taskDirectoryHash(location.hash, 'all')}
                aria-current={!selectedTask ? 'page' : undefined}
              >
                全部目录 <span>{resources.length}</span>
              </a>
              {toolTasks.map((t) => (
                <a
                  key={t.id}
                  href={taskDirectoryHash(location.hash, t.id)}
                  aria-current={t.id === task ? 'page' : undefined}
                >
                  {t.title}
                  <span>{t.tools.length}</span>
                </a>
              ))}
            </nav>
          </section>
        </aside>
        <section
          ref={listRef}
          tabIndex={-1}
          className="sw-directory"
          aria-label="软件与数据索引"
        >
          <header>
            <div>
              <h2>{selectedTask ? '本任务的工具' : '软件与数据索引'}</h2>
              <span aria-live="polite">{text.loading ? '检索中…' : text.failed ? '检索中断' : results.length + ' 个匹配资源'}</span>
            </div>
            <div className="sw-find">
              <label>
                <Search size={17} />
                <input
                  ref={searchRef}
                  aria-label="搜索工具与数据"
                  type="search"
                  placeholder="搜名称、机构或样本文件"
                  value={filters.query}
                  onChange={(e) => filter('query', e.target.value)}
                />
              </label>
              <button
                type="button"
                aria-expanded={filtersOpen}
                onClick={() => setFiltersOpen(!filtersOpen)}
              >
                <SlidersHorizontal size={15} />
                筛选
              </button>
            </div>
          </header>
          <div className="sw-quick" role="group" aria-label="按资料类型筛选">
            <button
              aria-pressed={filters.depth === '有工程实例'}
              disabled={!examples && filters.depth !== '有工程实例'}
              onClick={() => filter('depth', filters.depth === '有工程实例' ? defaults.depth : '有工程实例')}
            >
              {filters.depth === '有工程实例' && <Check size={15} />}工程实例 <b>{pending ? '…' : examples}</b>
            </button>
            <button
              aria-pressed={filters.applications}
              disabled={!applications && !filters.applications}
              onClick={() => filter('applications', !filters.applications)}
            >
              {filters.applications && <Check size={15} />}应用记录 <b>{pending ? '…' : applications}</b>
            </button>
          </div>
          {!pending && <SoftwareSpectrum resources={spectrum} category={filters.category} choose={value=>filter('category',value)}/>}
          {filtersOpen && (
            <div className="sw-selectors">
              <label>
                研究领域
                <select
                  aria-label="工具领域"
                  value={filters.category}
                  onChange={(e) => filter('category', e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                使用条件
                <select
                  aria-label="工具许可筛选"
                  value={filters.access}
                  onChange={(e) => filter('access', e.target.value)}
                >
                  {['全部许可', ...Object.values(accessLabels)].map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </label>
              <label>
                内容深度
                <select
                  aria-label="资源内容深度"
                  value={filters.depth}
                  onChange={(e) => filter('depth', e.target.value)}
                >
                  {['全部内容', '有工程实例', '含操作步骤', '资源索引'].map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </label>
              <label>
                应用案例
                <select
                  aria-label="机构应用资料筛选"
                  value={filters.applications ? 'case' : 'all'}
                  onChange={(e) =>
                    filter('applications', e.target.value === 'case')
                  }
                >
                  <option value="all">全部资料类型</option>
                  <option value="case">有任务或机构应用资料</option>
                </select>
              </label>
            </div>
          )}
          {hasFilters && (
            <div className="sw-active">
              {active.map((key) => {
                const label = key === 'applications' ? '含应用记录' : key === 'query' ? '“' + filters.query + '”' : filters[key]
                return (
                  <button key={key} aria-label={'移除条件 ' + label} onClick={() => filter(key, defaults[key])}>
                    <span>{label}</span><X size={13} />
                  </button>
                )
              })}
              <button type="button" onClick={reset}>清除目录筛选</button>
            </div>
          )}
          {text.failed && (
            <div className="sw-empty" role="alert">
              <p>暂时无法读取工具与实例全文。可重试，或清除搜索浏览目录。</p>
              <button onClick={text.retry}>重试检索</button>
            </div>
          )}
          <div className="sw-records" aria-busy={text.loading}>
            {!pending && results.slice(0, limit).map((r) => (
              <SoftwareRecord
                key={r.id}
                resource={r}
                read={() => onRead(r)}
                saved={saved.includes(r.id)}
                toggle={() => toggle(r.id)}
                chosen={compare.includes(r.id)}
                full={compare.length >= 3}
                compare={() => toggleCompare(r.id)}
                applications={filters.applications}
              />
            ))}
          </div>
          {!pending && results.length === 0 && (
            <div className="sw-empty">
              <Search size={22} />
              <p>当前条件下没有匹配资源。</p>
              {hasFilters && <button onClick={reset}>清除目录筛选</button>}
              {selectedTask && <a href="#/resources">浏览全部任务</a>}
            </div>
          )}
          {!pending && results.length > limit && (
            <button
              className="sw-load"
              onClick={() => setLimit(limit + pageSize)}
            >
              继续展开工具目录 <span>还有 {results.length - limit} 项</span>
              <ChevronDown size={14} />
            </button>
          )}
        </section>
      </div>
      {compare.length > 0 && !(showCompare && viewingComparison) && (
        <div className="sw-compare-dock" role="region" aria-label="已选对比工具">
          <div>
            {comparing.map((r) => (
              <button key={r.id} title={'从对比移除 ' + r.title}
                aria-label={'从对比移除' + r.title} onClick={() => toggleCompare(r.id)}>
                <span>{r.title}</span><X size={14} />
              </button>
            ))}
          </div>
          {compare.length < 2 ? (
            <span role="status">再选一项即可对比</span>
          ) : (
            <button className="sw-show-compare"
              onClick={() => showCompare ? focusComparison() : writeState(filters, compare, true)}>
              比较 {compare.length} 个工具
            </button>
          )}
          <button aria-label="清空工具对比" title="清空工具对比" onClick={() => writeState(filters, [], false)}>
            <X size={18} />
          </button>
        </div>
      )}
    </div>
  )
}
