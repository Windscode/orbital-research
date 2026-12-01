import { useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ChevronDown,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import ToolSelectionGuide, { toolTasks } from './ToolSelectionGuide'
import { accessLabels, resourceAccess } from './resourceAccess'
import { rankResearchSearch } from './researchSearch'
import { isApplicationEvidence } from './UsageEvidence'
import {
  directoryCategories as categories,
  directoryDefaults as defaults,
  readToolRoute,
  toolDirectoryHash,
} from './toolDirectoryRoute'
import type { DirectoryFilters } from './toolDirectoryRoute'
import type { Resource } from './types'
import { taskDirectoryHash } from './toolDirectoryRoute'
import SoftwareMeshBench from './SoftwareMeshBench'
import SoftwareMatrix from './SoftwareMatrix'
import { SoftwareRecord } from './SoftwareRegister'
import { assetUrl } from './assetUrl'
import './software-atlas.css'

const pageSize = 18
const taskIds = toolTasks.map((task) => task.id)
function comparisonSources(resource: Resource) {
  const evidence = resource.usageEvidence ?? []
  const applications = evidence.filter(isApplicationEvidence)
  if (applications.length)
    return (
      <ul>
        {applications.map((e) => (
          <li key={e.sourceUrl}>
            <a href={e.sourceUrl} target="_blank" rel="noreferrer">
              {e.organization} · {e.evidenceType}
            </a>
            <p>{e.context}</p>
          </li>
        ))}
      </ul>
    )
  const platform = evidence.filter((e) => e.evidenceType === '相关软件平台案例')
  if (platform.length)
    return (
      <>
        任务资料确认使用所属软件平台，未明确是否用了此附加模块。
        <ul>
          {platform.map((e) => (
            <li key={e.sourceUrl}>
              <a href={e.sourceUrl} target="_blank" rel="noreferrer">
                {e.organization}
              </a>
            </li>
          ))}
        </ul>
      </>
    )
  return (
    <ul>
      {evidence.map((e) => (
        <li key={e.sourceUrl}>
          <a href={e.sourceUrl} target="_blank" rel="noreferrer">
            {e.organization} · {e.evidenceType}
          </a>
          <p>{e.context}</p>
        </li>
      ))}
    </ul>
  )
}
const comparisonRows: {
  name: string
  value: (r: Resource) => React.ReactNode
}[] = [
  { name: '工程阶段', value: (r) => r.workflow?.join(' / ') || r.category },
  { name: '输入', value: (r) => r.inputs || '参见原始文档' },
  { name: '输出', value: (r) => r.outputs || '参见原始文档' },
  { name: '许可', value: (r) => r.license },
  { name: '语言与接口', value: (r) => r.language },
  { name: '适用边界', value: (r) => r.limitations || '参见原始文档' },
  { name: '应用资料', value: comparisonSources },
]
export default function ResourceDirectory({
  navigation,
  resources,
  onRead,
  saved,
  toggle,
}: {
  navigation: React.ReactNode
  resources: Resource[]
  onRead: (r: Resource) => void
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
  const comparisonRef = useRef<HTMLElement>(null)
  const focusComparison = () => {
    comparisonRef.current?.focus({ preventScroll: true })
    comparisonRef.current?.scrollIntoView({
      behavior: 'instant',
      block: 'start',
    })
  }
  useEffect(() => {
    if (showCompare) focusComparison()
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
  const filtered = resources.filter(
    (r) =>
      (!selectedTask || selectedTask.tools.includes(r.id)) &&
      (filters.depth === '全部内容' ||
        (filters.depth === '含操作步骤'
          ? !!r.starterWorkflow?.length
          : !r.starterWorkflow?.length)) &&
      (filters.category === '全部' || r.category === filters.category) &&
      (filters.access === '全部许可' ||
        accessLabels[resourceAccess(r)] === filters.access) &&
      (!filters.applications || r.usageEvidence?.some(isApplicationEvidence)),
  )
  const results = rankResearchSearch(
    filtered.map((r) => ({
      ...r,
      label: r.kind,
      searchText: [
        r.id,
        r.category,
        r.kind,
        r.details,
        r.language,
        r.license,
        r.inputs,
        r.outputs,
        r.limitations,
        ...(r.starterWorkflow || []),
        ...(r.selectionQuestions || []),
        ...r.tags,
        ...(r.workflow || []),
        ...(r.usageEvidence || []).map((e) => e.organization + ' ' + e.context),
      ].join(' '),
    })),
    filters.query,
  )
  const comparing = compare
    .map((id) => resources.find((r) => r.id === id))
    .filter((r): r is Resource => !!r)
  function toggleCompare(id: string) {
    const next = compare.includes(id)
      ? compare.filter((x) => x !== id)
      : [...compare, id].slice(0, 3)
    writeState(filters, next, next.length >= 2 && showCompare)
  }
  const hasFilters = Object.keys(defaults).some(
    (k) =>
      filters[k as keyof typeof defaults] !==
      defaults[k as keyof typeof defaults],
  )
  const taskResources = selectedTask
    ? resources.filter((r) => selectedTask.tools.includes(r.id))
    : resources
  const gmsh = resources.find((r) => r.id === 'gmsh')
  const directTools = ['gmat', 'openmdao', 'su2', 'paraview']
    .map((id) => resources.find((r) => r.id === id))
    .filter((r): r is Resource => !!r)
  function jumpToList() {
    listRef.current?.scrollIntoView({ behavior: 'instant', block: 'start' })
    searchRef.current?.focus({ preventScroll: true })
  }
  function chartFilter(category: string, access: string) {
    writeState({ ...filters, category, access }, compare, showCompare)
  }
  return (
    <div className="software-atlas">
      <header
        ref={headingRef}
        className={'sw-header' + (selectedTask ? ' sw-header-compact' : '')}
      >
        <div className="sw-overview">
          {navigation}
          <h1>{selectedTask ? selectedTask.title : '工程软件与数据'}</h1>
          {!selectedTask && (
            <>
              <p>
                从任务轨道、飞行仿真到载荷分析，查找工程软件和数据产品，比较模型输入、许可与机构应用记录。
              </p>
              <div className="sw-shortcuts">
                <span>软件速查</span>
                <div>
                  {directTools.map((r) => (
                    <button
                      type="button"
                      key={r.id}
                      title={r.title}
                      aria-label={'打开' + r.title + '档案'}
                      onClick={() => onRead(r)}
                    >
                      <img
                        src={assetUrl(
                          '/images/software-marks/' + r.id + '.webp',
                        )}
                        alt=""
                      />
                      <span>
                        {r.id === 'gmat'
                          ? 'GMAT'
                          : r.id === 'su2'
                            ? 'SU2'
                            : r.id === 'openmdao'
                              ? 'OpenMDAO'
                              : 'ParaView'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              <button className="sw-browse" onClick={jumpToList}>
                检索目录 <span>{resources.length}</span>
                <ArrowDown size={15} />
              </button>
            </>
          )}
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
                查看 {taskResources.length} 项工具
              </button>
            </div>
          )}
        </div>
        {!selectedTask && gmsh && (
          <SoftwareMeshBench openTool={() => onRead(gmsh)} />
        )}
      </header>
      <ToolSelectionGuide
        selected={task}
        resources={resources}
        onRead={onRead}
      />
      <div className="sw-catalog">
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
              <h2>领域分布</h2>
              <span>{taskResources.length} 项</span>
            </header>
            <SoftwareMatrix
              resources={taskResources}
              filters={filters}
              choose={chartFilter}
            />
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
          className="sw-directory"
          aria-label="软件与数据索引"
        >
          <header>
            <div>
              <h2>{selectedTask ? '本任务的工具' : '软件与数据索引'}</h2>
              <span aria-live="polite">{results.length} 个匹配资源</span>
            </div>
            <div className="sw-find">
              <label>
                <Search size={17} />
                <input
                  ref={searchRef}
                  aria-label="搜索工具与数据"
                  placeholder="搜工具、文件格式或机构"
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
                  {['全部内容', '含操作步骤', '资源索引'].map((d) => (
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
              <span>
                {[
                  filters.category !== '全部' && filters.category,
                  filters.access !== '全部许可' && filters.access,
                  filters.depth !== '全部内容' && filters.depth,
                  filters.applications && '含机构应用资料',
                  filters.query && '“' + filters.query + '”',
                ]
                  .filter(Boolean)
                  .join(' / ')}
              </span>
              <button type="button" onClick={reset}>
                清除目录筛选 <X size={13} />
              </button>
            </div>
          )}
          <div className="sw-records">
            {results.slice(0, limit).map((r) => (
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
          {results.length === 0 && (
            <div className="sw-empty">
              <Search size={22} />
              <p>当前条件下没有匹配资源。</p>
              {hasFilters && <button onClick={reset}>清除目录筛选</button>}
              {selectedTask && <a href="#/resources">浏览全部任务</a>}
            </div>
          )}
          {results.length > limit && (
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
      {compare.length > 0 && (
        <div className="comparison-dock" aria-label="已选对比工具">
          <div className="resource-selected-tools">
            {comparing.map((r) => (
              <button
                key={r.id}
                aria-label={'从对比移除' + r.title}
                onClick={() => toggleCompare(r.id)}
              >
                {r.title}
                <X size={12} />
              </button>
            ))}
          </div>
          {compare.length < 2 ? (
            <span className="tool-comparison-hint">再选一个工具即可对比</span>
          ) : (
            <button
              className="button primary"
              onClick={() =>
                showCompare
                  ? focusComparison()
                  : writeState(filters, compare, true)
              }
            >
              比较 {compare.length} 个工具
            </button>
          )}
          <button
            className="icon-button"
            aria-label="清空工具对比"
            onClick={() => writeState(filters, [], false)}
          >
            <X size={17} />
          </button>
        </div>
      )}
      {showCompare && comparing.length >= 2 && (
        <section
          ref={comparisonRef}
          tabIndex={-1}
          aria-label="工具能力对比"
          className="atlas-comparison tool-compare-panel"
        >
          <div>
            <h3>工具能力对比</h3>
            <button
              className="icon-button"
              onClick={() => writeState(filters, compare, false)}
              aria-label="关闭工具对比"
            >
              <X size={18} />
            </button>
          </div>
          <div className="comparison-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">选型依据</th>
                  {comparing.map((r) => (
                    <th scope="col" key={r.id}>
                      {r.title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparisonRows.map((row) => (
                  <tr key={row.name}>
                    <th scope="row">{row.name}</th>
                    {comparing.map((r) => (
                      <td key={r.id}>{row.value(r)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}
