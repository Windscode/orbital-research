import { useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { ArrowUpRight, Bookmark, ChevronDown, Search, X } from 'lucide-react'
import headings from 'virtual:orbital-search-headings'
import { assetUrl } from '../assetUrl'
import { cachedResource } from '../cachedResource'
import { useOptionalResource } from '../useOptionalResource'
import { photoIndex, useMediaViewer } from '../MediaContext'
import SearchResultType from '../SearchResultType'
import {
  rankResearchSearch,
  searchExcerpt,
  highlightedSegments,
} from '../researchSearch'
import type { ReaderTarget } from '../reading'
import type { SearchDocument, SearchHeading } from './documents'
import '../search-refinement.css'

const size = 24
const scopes = [
  '全部',
  '公开数据研究',
  '交互实验',
  '知识库',
  '研究专题',
  '计算算例',
  '研究方案',
  '工具与数据',
  '工程实例',
  '工程图版',
  '个人项目',
  '飞行器档案',
  '机构原模',
  'ESA 发布模型',
  '影像图鉴',
  '研究情报',
  '情报来源',
]
const withText = (contents: Record<string, string>): SearchDocument[] =>
  headings.map((h) => ({ ...h, searchText: contents[h.id] ?? '' }))
const directory = withText({})
const body = cachedResource(async () =>
  withText((await import('virtual:orbital-search-text')).default),
)
type Props = {
  saved: string[]
  savedOnly: boolean
  setSavedOnly: (only: boolean) => void
  onClose: () => void
  onRead: (target: ReaderTarget) => void
  onBrowse: (page: string, plan?: string) => void
}

function Highlight({ value, query }: { value: string; query: string }) {
  return (
    <>
      {highlightedSegments(value, query).map((part, i) =>
        i % 2 ? <mark key={i}>{part}</mark> : part,
      )}
    </>
  )
}

export default function SearchPanel({
  saved,
  savedOnly,
  setSavedOnly,
  onClose,
  onRead,
  onBrowse,
}: Props) {
  const [query, setQuery] = useState('')
  const [scope, setScope] = useState('全部')
  const [limit, setLimit] = useState(size)
  const [requested, setRequested] = useState<string>()
  const input = useRef<HTMLInputElement>(null)
  const group = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const openMedia = useMediaViewer()
  const terms = query.trim()
  const text = useOptionalResource(body, !!terms)
  const photo = useOptionalResource(photoIndex, !!requested)
  const dataset = text.data || directory
  const savedSet = useMemo(() => new Set(saved), [saved])
  const matches = useMemo(
    () =>
      rankResearchSearch(
        savedOnly ? dataset.filter((row) => savedSet.has(row.id)) : dataset,
        terms,
      ),
    [dataset, savedOnly, savedSet, terms],
  )
  const counts = new Map<string, number>([['全部', matches.length]])
  for (const entry of matches)
    counts.set(entry.label, (counts.get(entry.label) ?? 0) + 1)
  const options = scopes.filter(
    (k) => k === '全部' || k === scope || counts.has(k),
  )
  const results =
    scope === '全部' ? matches : matches.filter((item) => item.label === scope)
  const visible = results.slice(0, limit)
  const missingPhoto =
    !!requested &&
    photo.data &&
    !photo.data.some((item) => item.id === requested)
  useEffect(() => {
    input.current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => {
    if (!requested || !photo.data) return
    const item = photo.data.find((i) => i.id === requested)
    if (item) {
      onClose()
      openMedia(item)
    }
  }, [requested, photo.data, openMedia, onClose])
  function resetResults() {
    setRequested(undefined)
    setLimit(size)
    if (list.current) list.current.scrollTop = 0
  }
  function changeQuery(value: string) {
    setQuery(value)
    resetResults()
    if (group.current) group.current.scrollTop = 0
  }
  function changeScope(next: string) {
    setScope(next)
    resetResults()
  }
  function changeMode(only: boolean) {
    setSavedOnly(only)
    changeScope('全部')
  }
  function open(entry: SearchHeading) {
    if ('image' in entry) {
      setRequested(entry.id)
      return
    }
    onClose()
    if ('kind' in entry) onRead({ kind: entry.kind, item: { id: entry.id } })
    else if ('plan' in entry)
      onBrowse('resources?plan=' + entry.plan, entry.plan)
    else onBrowse(entry.page)
  }
  function move(e: KeyboardEvent, index = -1) {
    if (
      e.nativeEvent.isComposing ||
      e.keyCode === 229 ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey
    )
      return
    if (index === -1 && e.key === 'Enter') {
      if (results.length && !text.loading) {
        e.preventDefault()
        open(results[0])
      }
      return
    }
    if (!['ArrowUp', 'ArrowDown'].includes(e.key) || e.shiftKey) return
    const position = index + (e.key === 'ArrowUp' ? -1 : 1)
    if (position < 0) {
      if (index !== -1) {
        e.preventDefault()
        input.current?.focus()
      }
      return
    }
    const row =
      list.current?.querySelectorAll<HTMLButtonElement>('button[data-hit]')[
        position
      ]
    if (row) {
      e.preventDefault()
      row.focus({ preventScroll: true })
      row.scrollIntoView({ block: 'nearest' })
    }
  }
  const queued = directory.filter((row) => savedSet.has(row.id)).length
  return (
    <>
      <div className="find-input">
        <Search size={23} strokeWidth={1.7} />
        <input
          ref={input}
          value={query}
          placeholder={
            savedOnly ? '查找已收藏的资料' : '搜索任务、数据、模型与工具'
          }
          aria-label="全站搜索关键词"
          aria-controls="find-list"
          aria-describedby="find-tip"
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => changeQuery(e.target.value)}
          onKeyDown={(e) => move(e)}
        />
        {query && (
          <button
            className="find-clear"
            onClick={() => {
              changeQuery('')
              input.current?.focus()
            }}
          >
            清空
          </button>
        )}
        <button className="find-close" aria-label="关闭搜索" onClick={onClose}>
          <X size={21} />
        </button>
      </div>
      <div className="find-bar">
        <div role="group" aria-label="检索范围">
          <button aria-pressed={!savedOnly} onClick={() => changeMode(false)}>
            全部内容 <span>{headings.length}</span>
          </button>
          <button aria-pressed={savedOnly} onClick={() => changeMode(true)}>
            <Bookmark size={14} />
            阅读队列 <span>{queued}</span>
          </button>
        </div>
        <span role="status" aria-live="polite">
          {text.loading
            ? '正在检索全文…'
            : text.failed
              ? '仅检索标题和摘要'
              : photo.loading
                ? '正在打开影像…'
                : results.length + ' 项结果'}
        </span>
      </div>
      {text.failed && (
        <div className="find-notice">
          正文索引加载失败，标题和摘要仍可用。
          <button onClick={text.retry}>重试全文检索</button>
        </div>
      )}
      {(photo.failed || missingPhoto) && (
        <div role="alert" className="find-notice">
          无法打开该影像。
          {photo.failed && <button onClick={photo.retry}>重新读取</button>}
        </div>
      )}
      <div className="find-main">
        <div
          className="find-groups"
          ref={group}
          role="group"
          aria-label="搜索内容类型"
        >
          {options.map((label) => (
            <button
              key={label}
              aria-pressed={scope === label}
              onClick={() => changeScope(label)}
            >
              {label === '全部' ? '全部类型' : label}
              <span>{counts.get(label) || 0}</span>
            </button>
          ))}
        </div>
        <label className="find-select">
          <select
            aria-label="选择搜索结果类型"
            value={scope}
            onChange={(e) => changeScope(e.target.value)}
          >
            {options.map((k) => (
              <option key={k} value={k}>
                {k === '全部' ? '全部类型' : k}　{counts.get(k) || 0}
              </option>
            ))}
          </select>
          <ChevronDown size={15} />
        </label>
        <div
          id="find-list"
          className="find-list"
          ref={list}
          aria-busy={text.loading}
        >
          {visible.map((row, index) => (
            <button
              data-hit=""
              key={row.id}
              onClick={() => open(row)}
              onKeyDown={(e) => move(e, index)}
            >
              <SearchResultType
                vehicle={'kind' in row && row.kind === 'vehicle'}
                id={row.id}
                label={row.label}
                image={'image' in row ? assetUrl(row.image) : undefined}
              />
              <span className="find-copy">
                <strong>
                  <Highlight value={row.title} query={terms} />
                </strong>
                <span>
                  <Highlight value={searchExcerpt(row, terms)} query={terms} />
                </span>
              </span>
              <ArrowUpRight size={17} />
            </button>
          ))}
          {results.length > limit && (
            <button
              className="find-more"
              data-hit=""
              onClick={() => setLimit((previous) => previous + size)}
              onKeyDown={(e) => move(e, visible.length)}
            >
              再显示 {Math.min(size, results.length - limit)} 项（还余{' '}
              {results.length - limit} 项）
              <ChevronDown size={16} />
            </button>
          )}
          {!visible.length && (
            <div className="find-zero">
              {text.loading ? (
                <p>正在比对技术正文与档案…</p>
              ) : savedOnly && !queued ? (
                <>
                  <strong>阅读队列还是空的</strong>
                  <p>
                    在知识、飞行器、工具或情报详情页点击书签，就能在这里找到它。
                  </p>
                  <button onClick={() => changeMode(false)}>
                    浏览全部内容
                  </button>
                </>
              ) : (
                <>
                  <strong>没有匹配的{scope === '全部' ? '条目' : scope}</strong>
                  <p>可用空格组合关键词，例如「木星 自旋」。</p>
                  {scope !== '全部' && (
                    <button onClick={() => changeScope('全部')}>
                      查看全部类型（{matches.length}）
                    </button>
                  )}
                  {query && (
                    <button
                      onClick={() => {
                        changeQuery('')
                        input.current?.focus()
                      }}
                    >
                      清除关键词
                    </button>
                  )}
                  {savedOnly && (
                    <button onClick={() => changeMode(false)}>
                      到全站搜索
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="find-foot" id="find-tip">
        <span>标题优先　·　空格分隔多个关键词</span>
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> 选择　<kbd>Enter</kbd> 打开　<kbd>Esc</kbd> 关闭
        </span>
      </div>
    </>
  )
}
