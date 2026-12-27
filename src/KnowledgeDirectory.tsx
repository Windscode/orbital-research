import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import {
  Bookmark,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Filter,
  Network,
  Search,
  X,
} from 'lucide-react'
import type { KnowledgeGraphData } from './types'
import type { LessonCard, LessonDirectory } from './directoryData'
import { directoryThumbnail } from './directoryData'
import {
  notesPerPage,
  browsePage,
  libraryAddress,
  chartAddress,
  sliceMatches,
} from './knowledgeBrowse'
import { plates, plateImage } from './lessonPlates'
import { cachedResource } from './cachedResource'
import { useOptionalResource } from './useOptionalResource'
import { rankResearchSearch, searchExcerpt } from './researchSearch'
import { assetUrl } from './assetUrl'
import './knowledge-directory.css'
import './reading-room.css'

const KnowledgeMap = lazy(() => import('./KnowledgeMap'))
const corpus = cachedResource(
  async () => (await import('virtual:orbital-lesson-terms')).default,
)
type Props = {
  lessons: LessonCard[]
  domains: LessonDirectory['domains']
  edgeCount: number
  graph: KnowledgeGraphData
  onRead: (l: LessonCard) => void
  saved: string[]
  toggle: (id: string) => void
  completed: string[]
  children: React.ReactNode
}
const getHash = () => new URLSearchParams(location.hash.split('?')[1])
function ReadingPlate({
  lessons,
  onRead,
}: {
  lessons: LessonCard[]
  onRead: (l: LessonCard) => void
}) {
  const [active, setActive] = useState(0),
    p = plates[active],
    note = lessons.find((l) => l.id === p.lesson)
  return (
    <section className="k22-folio" aria-label="实物与方法笔记">
      <header className="room-folio-label">
        <span>本期图版</span>
        <span>
          {String(active + 1).padStart(2, '0')} /{' '}
          {String(plates.length).padStart(2, '0')}
        </span>
      </header>
      <div className="k22-feature">
        <figure>
          <img
            src={assetUrl(plateImage(p.image))}
            alt={p.alt}
            fetchPriority="high"
          />
          <figcaption>{p.credit}</figcaption>
        </figure>
        <div className="k22-annotation" aria-live="polite">
          <div className="k22-plate-meta">
            <span>{p.instrument}</span>
            <time>{p.date}</time>
          </div>
          <h2>{p.title}</h2>
          <p>{p.body}</p>
          <div className="k22-plate-links">
            {note && (
              <button onClick={() => onRead(note)}>
                <BookOpen size={15} />
                方法笔记
              </button>
            )}
            <a href={p.href}>{p.asset}</a>
          </div>
        </div>
      </div>
      <div className="k22-contact-sheet" role="group" aria-label="选择研究图版">
        {plates.map((v, i) => (
          <button
            key={v.lesson}
            aria-pressed={i === active}
            onClick={() => setActive(i)}
          >
            <img
              src={assetUrl(directoryThumbnail(plateImage(v.image)))}
              alt=""
              loading="lazy"
            />
            <span>
              <small>{v.label}</small>
              <b>{v.instrument}</b>
            </span>
          </button>
        ))}
      </div>
    </section>
  )
}
export default function KnowledgeDirectory({
  lessons,
  domains,
  edgeCount,
  graph,
  onRead,
  saved,
  toggle,
  completed,
  children,
}: Props) {
  const [params, setParams] = useState(getHash)
  useEffect(() => {
    const read = () => setParams(getHash())
    window.addEventListener('hashchange', read)
    return () => window.removeEventListener('hashchange', read)
  }, [])
  const field =
      domains.find(
        (d) => d.label === (params.get('field') || params.get('libraryField')),
      )?.label || '全部',
    q = params.get('q') || params.get('libraryQuery') || ''
  const graphMode = params.get('view') === 'graph',
    libraryRef = useRef<HTMLElement>(null)
  const fieldObj = domains.find((d) => d.label === field)
  const text = useOptionalResource(corpus, !!q.trim())
  function update(nextField: string, query: string, page = 1, replace = false) {
    const href = libraryAddress(nextField, query, page)
    if (location.hash === href) return
    if (replace) {
      history.replaceState(history.state, '', href)
      setParams(getHash())
    } else location.hash = href
  }
  const entries = useMemo(
    () =>
      lessons.map((item) => ({
        id: item.id,
        title: item.title,
        summary: item.summary,
        searchText: text.data?.[item.id] ?? '',
        label: item.category,
        item,
      })),
    [lessons, text.data],
  )
  const results = useMemo(
    () =>
      rankResearchSearch(
        entries.filter((v) => field === '全部' || v.label === field),
        q,
      ),
    [entries, field, q],
  )
  const pageSize = notesPerPage
  const { page, pages: totalPages } = browsePage(params, results.length)
  const pageRows = useMemo(() => sliceMatches(results, page), [results, page])
  const ids = useMemo(() => pageRows.map((r) => r.id), [pageRows])
  const graphHref = chartAddress(fieldObj, q, page)
  const counts = useMemo(
    () =>
      Object.fromEntries(
        domains.map((d) => [
          d.id,
          lessons.filter((l) => l.category === d.label).length,
        ]),
      ),
    [domains, lessons],
  )
  function turnPage(n: number) {
    update(field, q, n)
    libraryRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
  }
  return (
    <div
      className={
        'k22-directory content-wrap ' +
        (graphMode ? 'atlas-edition' : 'library-edition')
      }
    >
      <header className="k22-header">
        <div>
          <span>
            {graphMode
              ? 'ORBITAL  /  CONCEPT ATLAS'
              : 'ORBITAL  /  FIELD LIBRARY'}
          </span>
          <h1>{graphMode ? '知识图谱' : '知识与方法'}</h1>
        </div>
        <div className="k22-tabnav" role="navigation" aria-label="知识浏览方式">
          <a
            href={libraryAddress(field, q, page)}
            aria-current={!graphMode ? 'page' : undefined}
          >
            <BookOpen size={16} />
            笔记目录 <span>{lessons.length}</span>
          </a>
          <a href={graphHref} aria-current={graphMode ? 'page' : undefined}>
            <Network size={17} />
            知识图谱 <span>{edgeCount} 条关系</span>
          </a>
        </div>
      </header>
      {graphMode ? (
        <Suspense
          fallback={
            <p role="status" className="ka-loading">
              正在读取图谱…
            </p>
          }
        >
          <KnowledgeMap
            graph={graph}
            library={
              q.trim()
                ? {
                    query: q.trim(),
                    field: fieldObj?.label,
                    ids,
                    page,
                    pages: totalPages,
                    total: results.length,
                    loading: text.loading,
                    failed: text.failed,
                    retry: text.retry,
                  }
                : undefined
            }
            lessons={lessons}
            onRead={onRead}
            completed={completed}
          />
        </Suspense>
      ) : (
        <div
          className={
            'room-spread' +
            (!q && field === '全部' && page === 1 ? '' : ' room-filtered')
          }
        >
          {!q && field === '全部' && page === 1 && (
            <ReadingPlate lessons={lessons} onRead={onRead} />
          )}
          <section
            className="k22-library"
            ref={libraryRef}
            aria-label="方法笔记索引"
          >
            <div className="k22-index">
              <div className="k22-index-head">
                <div>
                  <h2>{field === '全部' ? '方法笔记' : field}</h2>
                  <span role="status">
                    {text.loading
                      ? '检索中…'
                      : text.failed
                        ? '检索中断'
                        : results.length + ' 篇'}
                  </span>
                </div>
                <label>
                  <Search size={16} />
                  <input
                    aria-label="搜索知识库"
                    value={q}
                    placeholder="检索术语、仪器或正文"
                    onChange={(e) => update(field, e.target.value, 1, true)}
                  />
                  {q && (
                    <button
                      aria-label="清除笔记搜索"
                      onClick={() => update(field, '')}
                    >
                      <X size={14} />
                    </button>
                  )}
                </label>
              </div>
              <div className="room-filter">
                <label>
                  <Filter size={14} />
                  <select
                    aria-label="按研究领域筛选笔记"
                    value={field}
                    onChange={(e) => update(e.target.value, q)}
                  >
                    <option value="全部">全部学科 · {lessons.length}</option>
                    {domains.map((d) => (
                      <option key={d.id} value={d.label}>
                        {d.label} · {counts[d.id]}
                      </option>
                    ))}
                  </select>
                </label>
                <a href={graphHref}>
                  <Network size={15} />
                  {q.trim() || field === '全部'
                    ? '在星图中浏览'
                    : '查看领域关系'}
                </a>
              </div>
              {text.failed && (
                <div className="k22-empty" role="alert">
                  <p>暂时无法读取正文索引。可重试，或清除搜索浏览目录。</p>
                  <button onClick={text.retry}>重试检索</button>
                </div>
              )}
              {text.data || !q.trim()
                ? pageRows.map((row) => {
                    const item = row.item
                    const thumb = item.image
                    return (
                      <article key={item.id} className="room-note">
                        <div>
                          <div className="k22-note-meta">
                            <span>{item.category}</span>
                            <span>
                              <Clock3 size={12} />
                              {item.readTime} 分钟
                            </span>
                            {completed.includes(item.id) && (
                              <span>
                                <Check size={12} />
                                已读
                              </span>
                            )}
                          </div>
                          <h3>
                            <button onClick={() => onRead(item)}>
                              {item.title}
                            </button>
                          </h3>
                          <p>{q ? searchExcerpt(row, q) : item.summary}</p>
                        </div>
                        {thumb && (
                          <button
                            className="room-thumb"
                            tabIndex={-1}
                            aria-label={'阅读' + item.title}
                            onClick={() => onRead(item)}
                          >
                            <img
                              src={assetUrl(directoryThumbnail(thumb.src))}
                              alt={thumb.alt}
                              style={{ objectPosition: thumb.focus }}
                              loading="lazy"
                            />
                          </button>
                        )}
                        <button
                          className="k22-save"
                          aria-label={
                            (saved.includes(item.id) ? '取消收藏' : '收藏') +
                            item.title
                          }
                          aria-pressed={saved.includes(item.id)}
                          onClick={() => toggle(item.id)}
                        >
                          <Bookmark
                            size={16}
                            fill={
                              saved.includes(item.id) ? 'currentColor' : 'none'
                            }
                          />
                        </button>
                      </article>
                    )
                  })
                : null}
              {!text.loading && !text.failed && !results.length && (
                <div className="k22-empty">
                  <p>当前领域没有匹配的笔记。</p>
                  <button onClick={() => update('全部', '')}>
                    查看全部笔记
                  </button>
                </div>
              )}
              {!text.loading && !text.failed && totalPages > 1 && (
                <nav className="k22-pages" aria-label="笔记目录翻页">
                  <span>
                    第 {(page - 1) * pageSize + 1}–
                    {Math.min(page * pageSize, results.length)} 篇 /{' '}
                    {results.length}
                  </span>
                  <button
                    disabled={page <= 1}
                    onClick={() => turnPage(page - 1)}
                  >
                    <ChevronLeft size={14} />
                    上一页
                  </button>
                  <button
                    disabled={page >= totalPages}
                    onClick={() => turnPage(page + 1)}
                  >
                    下一页
                    <ChevronRight size={14} />
                  </button>
                </nav>
              )}
            </div>
          </section>
        </div>
      )}
      <details className="k22-records">
        <summary>
          学习记录与备份 <span>知识库已读 {completed.length} 篇</span>
        </summary>
        {children}
      </details>
    </div>
  )
}
