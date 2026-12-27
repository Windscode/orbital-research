import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  List,
  Network,
  Route,
  Search,
  X,
} from 'lucide-react'
import type { KnowledgeGraphData } from './types'
import { notesPerPage, libraryAddress, type MatchSet } from './knowledgeBrowse'
import type { LessonCard } from './directoryData'
import { readingOrder } from './readingOrder'
import {
  domainConnections,
  domainInk,
  relationInk,
  relationNames,
} from './graphLayout'
import type { Relation } from './graphLayout'
import ConceptPaths, { type PathSelection } from './ConceptPathFinder'
import AtlasChart from './AtlasChart'
import ConceptSky from './ConceptSky'
import './knowledge-atlas.css'
import './research-plates.css'
import './concept-sky.css'
import { assetUrl } from './assetUrl'

type Props = {
  graph: KnowledgeGraphData
  library?: MatchSet
  lessons: LessonCard[]
  onRead: (l: LessonCard) => void
  completed: string[]
}
const paramsNow = () => new URLSearchParams(location.hash.split('?')[1])
type Selection = PathSelection & {
  domain?: string | null
  node?: string | null
  pair?: string | null
  path?: string | null
  relation?: string | null
  display?: string | null
  libraryQuery?: string | null
  libraryPage?: string | null
  libraryField?: string | null
  scope?: string | null
}
export function atlasAddress(update: Selection) {
  const p = paramsNow()
  p.set('view', 'graph')
  p.delete('read')
  p.delete('field')
  p.delete('q')
  p.delete('page')
  for (const [key, value] of Object.entries(update)) {
    if (value) p.set(key, value)
    else p.delete(key)
  }
  if (p.get('display') !== 'route')
    for (const key of ['from', 'to', 'walk', 'via']) p.delete(key)
  return '#/knowledge?' + p.toString()
}
export default function KnowledgeMap({
  graph,
  library,
  lessons,
  onRead,
  completed,
}: Props) {
  const [params, setParams] = useState(paramsNow),
    [query, setQuery] = useState(''),
    [searchOpen, setSearchOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const restore = () => {
      setParams(paramsNow())
      setQuery('')
      setSearchOpen(false)
    }
    window.addEventListener('hashchange', restore)
    return () => window.removeEventListener('hashchange', restore)
  }, [])
  const byLesson = useMemo(
    () => new Map(lessons.map((l) => [l.id, l])),
    [lessons],
  )
  const byNode = useMemo(
    () => new Map(graph.nodes.map((n) => [n.id, n])),
    [graph],
  )
  const selected = byNode.get(params.get('node') || ''),
    lesson = selected && byLesson.get(selected.id)
  const path = graph.paths.find((p) => p.id === params.get('path'))
  const domain = graph.domains.find(
    (d) =>
      d.id === (selected?.domain || params.get('domain')) ||
      d.label === params.get('field'),
  )
  const routeNodes = useMemo(
    () => path?.nodeIds.map((id) => byNode.get(id)!).filter(Boolean),
    [path, byNode],
  )
  const filter = params.get('relation') || 'all',
    relation: Relation = Object.hasOwn(relationNames, filter)
      ? (filter as Relation)
      : 'all'
  const relationEdges = graph.edges.filter(
    (e) => relation === 'all' || relation === e.type,
  )
  const pairs = useMemo(
    () => domainConnections(graph, relation),
    [graph, relation],
  )
  const allPairs = useMemo(() => domainConnections(graph, 'all'), [graph])
  const activePair = allPairs.find(
    (p) => p.a + '/' + p.b === params.get('pair'),
  )
  const tracing = params.get('display') === 'route'
  const list = params.get('display') === 'list'
  const chord = params.get('display') === 'chord'
  const ids = library?.ids
  const notes = useMemo(
    () => ids?.flatMap((id) => byNode.get(id) ?? []) || [],
    [byNode, ids],
  )
  const showResults =
    !!library &&
    !selected &&
    !domain &&
    !path &&
    !activePair &&
    !tracing &&
    params.get('scope') !== 'all'
  const resultNodes = showResults ? notes : undefined
  const prereqs = useMemo(
    () => readingOrder(lessons, selected?.id || ''),
    [selected, lessons],
  )
  const related = selected
    ? relationEdges.filter(
        (e) => e.to === selected.id || e.from === selected.id,
      )
    : []
  const nearest = new Set(
    related.map((e) => (e.to === selected?.id ? e.from : e.to)),
  )
  const scoped = selected
    ? graph.nodes.filter((n) => nearest.has(n.id))
    : routeNodes ||
      resultNodes ||
      graph.nodes.filter((n) => !domain || n.domain === domain.id)
  const scopeIds = new Set(scoped.map((n) => n.id))
  const scopeEdges = selected
    ? graph.edges.filter((e) => e.from === selected.id || e.to === selected.id)
    : path || domain || resultNodes
      ? graph.edges.filter((e) => scopeIds.has(e.from) && scopeIds.has(e.to))
      : activePair
        ? activePair.edges
        : chord
          ? allPairs.flatMap((p) => p.edges)
          : graph.edges
  const pairEdges =
    activePair?.edges.filter(
      (e) => relation === 'all' || e.type === relation,
    ) || []
  const matches = query.trim()
    ? graph.nodes.filter((n) => {
        const note = byLesson.get(n.id)
        return (
          n.label +
          ' ' +
          note?.title +
          ' ' +
          note?.category +
          ' ' +
          note?.summary
        )
          .toLowerCase()
          .includes(query.trim().toLowerCase())
      })
    : []
  const name = (id: string) =>
    graph.domains.find((d) => d.id === id)?.label || id
  const visit = (updates: Selection) => {
    const url = atlasAddress(
      tracing && updates.display === undefined
        ? { display: null, ...updates }
        : updates,
    )
    setQuery('')
    setSearchOpen(false)
    if (location.hash !== url) location.hash = url
  }
  const trace = (selection: PathSelection = {}) =>
    visit({
      display: 'route',
      node: null,
      pair: null,
      path: null,
      domain: null,
      relation: null,
      from: selected?.id,
      to: null,
      walk: null,
      via: null,
      ...selection,
    })
  const chooseDomain = (id: string) =>
    visit({ domain: id, node: null, pair: null, path: null })
  const chooseNode = (id: string) =>
    visit({
      node: id,
      domain: null,
      pair: null,
      path: path?.nodeIds.includes(id) ? path.id : null,
    })
  const home = () =>
    visit({
      node: null,
      domain: null,
      pair: null,
      path: null,
      scope: library ? 'all' : null,
    })
  const showPage = (page: number) =>
    visit({
      node: null,
      domain: null,
      pair: null,
      path: null,
      scope: null,
      libraryPage: page > 1 ? String(page) : null,
    })
  const clearLibrary = () =>
    visit({
      scope: null,
      libraryQuery: null,
      libraryField: null,
      libraryPage: null,
      display: params.get('display'),
    })
  const empty = library && (library.loading || library.failed || !notes.length)
  const selectedMatch =
    selected && ids?.includes(selected.id) ? selected.id : ''
  return (
    <section className="ka-workspace" aria-label="知识图谱工作区">
      <div className="ka-toolbar">
        <nav className="ka-crumbs" aria-label="图谱层级">
          <button
            onClick={home}
            aria-current={
              !domain && !path && !activePair && !tracing && !showResults
                ? 'page'
                : undefined
            }
          >
            <Compass size={16} />
            全域图
          </button>
          {showResults && (
            <>
              <ChevronRight size={13} />
              <strong>目录检索</strong>
            </>
          )}
          {tracing && (
            <>
              <ChevronRight size={13} />
              <strong>关系寻径</strong>
            </>
          )}
          {path && (
            <>
              <ChevronRight size={13} />
              <button onClick={() => visit({ node: null, domain: null })}>
                {path.title}
              </button>
            </>
          )}
          {domain && (
            <>
              <ChevronRight size={13} />
              <button onClick={() => chooseDomain(domain.id)}>
                {domain.label}
              </button>
            </>
          )}
          {selected && (
            <>
              <ChevronRight size={13} />
              <strong>{selected.label}</strong>
            </>
          )}
          {activePair && !selected && !domain && (
            <>
              <ChevronRight size={13} />
              <strong>跨域关系</strong>
            </>
          )}
        </nav>
        <div
          className="ka-search"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node))
              setSearchOpen(false)
          }}
        >
          <label>
            <Search size={15} />
            <input
              ref={searchRef}
              aria-label="搜索图谱节点"
              placeholder="定位概念…"
              value={query}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value)
                setSearchOpen(true)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setQuery('')
                  setSearchOpen(false)
                }
                if (e.key === 'Enter' && matches[0]) chooseNode(matches[0].id)
              }}
            />
          </label>
          {query && (
            <button
              aria-label="清除概念搜索"
              onClick={() => {
                setQuery('')
                searchRef.current?.focus()
              }}
            >
              <X size={14} />
            </button>
          )}
          {query && searchOpen && (
            <div className="ka-matches" aria-label="概念搜索结果">
              <small role="status">{matches.length} 个概念</small>
              {matches.map((n) => (
                <button key={n.id} onClick={() => chooseNode(n.id)}>
                  <i style={{ background: domainInk[n.domain] }} />
                  {n.label}
                  <span>{name(n.domain)}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="ka-view-toggle" role="group" aria-label="图谱显示方式">
          <button
            aria-pressed={!list && !chord && !tracing}
            onClick={() => visit({ display: null })}
          >
            <Compass size={15} /> 概念星图
          </button>
          <button
            aria-pressed={chord}
            onClick={() => visit({ display: 'chord' })}
          >
            <Network size={15} /> 学科弦图
          </button>
          <button
            aria-pressed={tracing}
            onClick={() => {
              if (!tracing) trace()
            }}
          >
            <Route size={15} /> 关系寻径
          </button>
          <button
            aria-pressed={list}
            onClick={() => visit({ display: 'list' })}
          >
            <List size={15} />
            列表
          </button>
        </div>
      </div>
      {library && (
        <nav className="ka-results" aria-label="目录检索结果">
          <a
            href={libraryAddress(
              library.field || '全部',
              library.query,
              library.page,
            )}
            title="返回检索目录"
          >
            <BookOpen size={15} />
            <strong>
              {library.field && library.field + ' · '}「{library.query}」
            </strong>
            {!empty && <span>{library.total} 篇</span>}
          </a>
          {!empty && (
            <div className="ka-results-pick">
              <select
                aria-label="定位目录检索结果"
                value={showResults ? '' : selectedMatch || '__else'}
                onChange={(e) =>
                  e.target.value
                    ? chooseNode(e.target.value)
                    : showPage(library.page)
                }
              >
                {!showResults && !selectedMatch && (
                  <option value="__else" disabled>
                    返回检索结果…
                  </option>
                )}
                <option value="">
                  {showResults ? '显示' : '返回'}本页 {notes.length} 篇
                </option>
                {notes.map((n, i) => (
                  <option value={n.id} key={n.id}>
                    {(library.page - 1) * notesPerPage + i + 1} · {n.label}
                  </option>
                ))}
              </select>
              {library.pages > 1 && (
                <>
                  <button
                    aria-label="检索结果上一页"
                    disabled={library.page === 1}
                    onClick={() => showPage(library.page - 1)}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span role="status">
                    {library.page} / {library.pages}
                  </span>
                  <button
                    aria-label="检索结果下一页"
                    disabled={library.page >= library.pages}
                    onClick={() => showPage(library.page + 1)}
                  >
                    <ChevronRight size={16} />
                  </button>
                </>
              )}
            </div>
          )}
          <button
            className="ka-results-clear"
            aria-label="清除目录检索"
            title="清除目录检索"
            onClick={clearLibrary}
          >
            <X size={16} />
          </button>
        </nav>
      )}
      {showResults && library && empty ? (
        <div className="ka-loading" role={library.failed ? 'alert' : 'status'}>
          {library.failed ? (
            <>
              <p>正文索引读取中断。</p>
              <button onClick={library.retry}>重试检索</button>
            </>
          ) : library.loading ? (
            '正在查找正文中的概念…'
          ) : (
            <>
              <p>没有匹配的笔记。</p>
              <a href={libraryAddress(library.field || '全部', library.query)}>
                返回目录修改检索词
              </a>
            </>
          )}
        </div>
      ) : tracing ? (
        <ConceptPaths
          graph={graph}
          params={params}
          byLesson={byLesson}
          completed={completed}
          onRead={onRead}
          onPick={trace}
          onNode={chooseNode}
        />
      ) : (
        <div className="ka-surface">
          <div className="ka-chart-area">
            {list ? (
              <div className="ka-list-mode">
                <h2>
                  {selected
                    ? '直接关联'
                    : path?.title ||
                      domain?.label ||
                      (showResults ? '本页检索结果' : '全域概念列表')}
                </h2>
                <div>
                  {scoped.map((n) => (
                    <button key={n.id} onClick={() => chooseNode(n.id)}>
                      <i style={{ background: domainInk[n.domain] }} />
                      <strong>{n.label}</strong>
                      <span>{name(n.domain)}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : !chord ? (
              <ConceptSky
                matches={resultNodes}
                graph={graph}
                domain={domain?.id}
                selected={selected}
                pathNodes={routeNodes}
                pair={activePair && activePair.a + '/' + activePair.b}
                relation={relation}
                completed={completed}
                onNode={chooseNode}
                onDomain={chooseDomain}
                onRead={(id) => {
                  const l = byLesson.get(id)
                  if (l) onRead(l)
                }}
              />
            ) : (
              <AtlasChart
                matches={resultNodes}
                graph={graph}
                domain={domain?.id}
                selected={selected}
                pathNodes={routeNodes}
                relation={relation}
                completed={completed}
                pair={activePair && activePair.a + '/' + activePair.b}
                onPair={(pair) =>
                  visit({ pair, node: null, domain: null, path: null })
                }
                onDomain={chooseDomain}
                onNode={chooseNode}
              />
            )}
            <div
              className="ka-relations-filter"
              role="group"
              aria-label="按关系类型筛选"
            >
              <button
                aria-pressed={relation === 'all'}
                onClick={() => visit({ relation: null })}
              >
                全部关系
              </button>
              {(
                Object.keys(relationNames) as (keyof typeof relationNames)[]
              ).map((key) => (
                <button
                  key={key}
                  aria-pressed={relation === key}
                  onClick={() => visit({ relation: key })}
                >
                  <i
                    data-kind={key}
                    style={{ borderColor: relationInk[key] }}
                  />
                  {relationNames[key]}
                  <span>{scopeEdges.filter((e) => e.type === key).length}</span>
                </button>
              ))}
            </div>
          </div>
          <aside className="ka-inspector" aria-label="当前图谱对象">
            {selected && lesson ? (
              <>
                <div className="ka-kicker">
                  <i style={{ background: domainInk[selected.domain] }} />
                  {domain?.label} / 概念
                </div>
                <h2>{lesson.title}</h2>
                <p>{lesson.summary}</p>
                {['radio-occultation', 'catalogue-crossmatch'].includes(
                  lesson.id,
                ) && (
                  <div className="ka-evidence">
                    <a
                      href={
                        lesson.id === 'radio-occultation'
                          ? '#/research?view=rings&radius=107000&field=tau'
                          : '#/resources?bench=gaia-archive'
                      }
                    >
                      <img
                        src={assetUrl(
                          lesson.id === 'radio-occultation'
                            ? '/images/saturn-v25/jewel-small.webp'
                            : '/images/software-v25/m67-field.webp',
                        )}
                        alt=""
                      />
                      <span>
                        <small>查读这篇笔记的原件</small>
                        <strong>
                          {lesson.id === 'radio-occultation'
                            ? '两路掩星曲线'
                            : 'M67 的运动矢量'}
                        </strong>
                      </span>
                      <em>↗</em>
                    </a>
                  </div>
                )}
                <button className="ka-read" onClick={() => onRead(lesson)}>
                  <BookOpen size={16} />
                  阅读完整笔记
                </button>
                <button className="ka-trace" onClick={() => trace()}>
                  <Route size={15} />
                  从这里查找关联路径
                </button>
                {prereqs.length > 0 && (
                  <details className="ka-pre" key={lesson.id}>
                    <summary>
                      先修笔记 · 已读{' '}
                      {prereqs.filter((l) => completed.includes(l.id)).length} /{' '}
                      {prereqs.length}
                    </summary>
                    <ol>
                      {prereqs.map((p) => (
                        <li key={p.id}>
                          <button onClick={() => onRead(p)}>
                            {p.title}
                            {completed.includes(p.id) && <Check size={13} />}
                          </button>
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
                <h3>
                  直接关系 <span>{related.length}</span>
                </h3>
                <div className="ka-related">
                  {related.map((e) => {
                    const incoming = e.to === selected.id,
                      other = byNode.get(incoming ? e.from : e.to)!
                    return (
                      <button
                        key={e.from + e.to + e.type}
                        onClick={() => chooseNode(other.id)}
                      >
                        <small style={{ color: relationInk[e.type] }}>
                          {e.type === 'prerequisite'
                            ? incoming
                              ? '先修概念'
                              : '后续概念'
                            : relationNames[e.type]}
                        </small>
                        <strong>{other.label}</strong>
                        <p>{e.reason}</p>
                      </button>
                    )
                  })}
                  {!related.length && <p>此概念没有当前类型的标注关系。</p>}
                </div>
              </>
            ) : showResults && library ? (
              <>
                <div className="ka-kicker">
                  <BookOpen size={15} /> 笔记目录 / 检索结果
                </div>
                <h2>本页的 {scoped.length} 篇笔记</h2>
                <p>
                  {scopeEdges.length
                    ? '仅连接本页笔记之间已标注的关系。'
                    : '本页笔记之间尚无直接关系。'}
                  点选概念，展开它在整个知识库中的直接关联。
                </p>
                <h3>
                  按检索顺序
                  <span>
                    {
                      scopeEdges.filter(
                        (e) => relation === 'all' || relation === e.type,
                      ).length
                    }{' '}
                    条关系
                  </span>
                </h3>
                <div className="ka-sequence">
                  {scoped.map((n, i) => (
                    <button key={n.id} onClick={() => chooseNode(n.id)}>
                      <span>
                        {String(
                          (library.page - 1) * notesPerPage + i + 1,
                        ).padStart(2, '0')}
                      </span>
                      {byLesson.get(n.id)?.title || n.label}
                      {completed.includes(n.id) && <Check size={13} />}
                    </button>
                  ))}
                </div>
              </>
            ) : path ? (
              <>
                <div className="ka-kicker">
                  <Compass size={14} />
                  阅读路线
                </div>
                <h2>{path.title}</h2>
                <p>{path.description}</p>
                <h3>
                  路线顺序{' '}
                  <span>
                    {path.nodeIds.filter((id) => completed.includes(id)).length}{' '}
                    / {path.nodeIds.length} 已读
                  </span>
                </h3>
                <div className="ka-sequence">
                  {routeNodes?.map((n, i) => (
                    <button key={n.id} onClick={() => chooseNode(n.id)}>
                      <span>{String(i + 1).padStart(2, '0')}</span>
                      {n.label}
                      {completed.includes(n.id) && <Check size={13} />}
                    </button>
                  ))}
                </div>
              </>
            ) : domain ? (
              <>
                <div className="ka-kicker">
                  <i style={{ background: domainInk[domain.id] }} />
                  学科分区
                </div>
                <h2>{domain.label}</h2>
                <p>{domain.description}</p>
                <h3>
                  领域概念 <span>{scoped.length} 篇</span>
                </h3>
                <div className="ka-sequence">
                  {scoped.map((n) => (
                    <button key={n.id} onClick={() => chooseNode(n.id)}>
                      <i style={{ background: domainInk[n.domain] }} />
                      {n.label}
                      {completed.includes(n.id) && <Check size={13} />}
                    </button>
                  ))}
                </div>
              </>
            ) : activePair ? (
              <>
                <div className="ka-kicker">
                  <Network size={14} />
                  跨学科联系
                </div>
                <h2>
                  {name(activePair.a)}
                  <em>×</em>
                  {name(activePair.b)}
                </h2>
                <h3>
                  已标注的关系 <span>{pairEdges.length}</span>
                </h3>
                <div className="ka-related">
                  {pairEdges.length === 0 && (
                    <p>这两个领域之间没有当前类型的关系。</p>
                  )}
                  {pairEdges.map((e) => (
                    <div key={e.from + e.to + e.type}>
                      <small style={{ color: relationInk[e.type] }}>
                        {relationNames[e.type]}
                      </small>
                      <div>
                        <button onClick={() => chooseNode(e.from)}>
                          {byNode.get(e.from)?.label}
                        </button>{' '}
                        →{' '}
                        <button onClick={() => chooseNode(e.to)}>
                          {byNode.get(e.to)?.label}
                        </button>
                      </div>
                      <p>{e.reason}</p>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="ka-kicker">
                  <Network size={15} />
                  学科分布
                </div>
                <h2>学科索引</h2>
                <p>
                  {chord
                    ? '点选色弧查看学科，点选弦线查阅跨学科关系。'
                    : '每颗星对应一篇笔记。选中一个概念，可以沿连线查看先修、耦合和验证关系。'}
                </p>
                <div
                  className="ka-domain-index"
                  role="group"
                  aria-label="知识领域"
                >
                  {graph.domains.map((d) => (
                    <button key={d.id} onClick={() => chooseDomain(d.id)}>
                      <i style={{ background: domainInk[d.id] }} />
                      {d.label}
                      <span>
                        {graph.nodes.filter((n) => n.domain === d.id).length} 篇
                      </span>
                    </button>
                  ))}
                </div>
                <label className="ka-pair-pick">
                  <span>跨学科联系</span>
                  <select
                    aria-label="选择跨学科联系"
                    value=""
                    onChange={(e) =>
                      visit({
                        pair: e.target.value,
                        node: null,
                        domain: null,
                        path: null,
                      })
                    }
                  >
                    <option value="" disabled>
                      查看两个领域的关联
                    </option>
                    {pairs.map((p) => (
                      <option key={p.a + p.b} value={p.a + '/' + p.b}>
                        {name(p.a)} × {name(p.b)} · {p.edges.length}
                      </option>
                    ))}
                  </select>
                </label>
                {!chord && (
                  <nav
                    className="ka-evidence"
                    aria-label="从观测资料进入知识路径"
                  >
                    {[
                      {
                        id: 'shadow-and-storage',
                        title: '阴影段如何供电',
                        note: 'LRO · 重建轨道',
                        img: '/images/lro/globe-688.webp',
                      },
                      {
                        id: 'saturn-receiver',
                        title: '从天线到环缝',
                        note: '卡西尼 RSS',
                        img: '/images/saturn-v25/sweep.webp',
                      },
                      {
                        id: 'm67-catalogues',
                        title: '从天区到源编号',
                        note: 'Gaia DR3 / DR4',
                        img: '/images/software-v25/m67-field.webp',
                      },
                    ].map((p) => (
                      <a
                        key={p.id}
                        href={atlasAddress({
                          path: p.id,
                          domain: null,
                          node: null,
                          pair: null,
                        })}
                      >
                        <img src={assetUrl(p.img)} alt="" />
                        <span>
                          <small>{p.note}</small>
                          <strong>{p.title}</strong>
                        </span>
                        <em>↗</em>
                      </a>
                    ))}
                  </nav>
                )}
              </>
            )}
          </aside>
        </div>
      )}
      <div className="ka-route-shelf" id="atlas-routes">
        <Compass size={21} />
        <div>
          <h2>学习路线</h2>
          <p>沿同一个研究问题阅读跨学科笔记。</p>
        </div>
        <label>
          <span>选择路线</span>
          <select
            aria-label="选择学习路线"
            value={path?.id || ''}
            onChange={(e) =>
              visit({
                path: e.target.value || null,
                node: null,
                domain: null,
                pair: null,
              })
            }
          >
            <option value="">全部 {graph.paths.length} 条路线</option>
            {graph.paths.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title} · {p.nodeIds.length} 篇
              </option>
            ))}
          </select>
        </label>
      </div>
    </section>
  )
}
