import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { ArrowUpRight, Bookmark, ChevronDown, Search, X } from 'lucide-react'
import { assetUrl } from '../assetUrl'
import { useOptionalResource } from '../useOptionalResource'
import { photoIndex, useMediaViewer } from '../MediaContext'
import SearchResultType from '../SearchResultType'
import {
  excerptTerms,
  searchExcerpt,
  highlightedSegments,
} from '../researchSearch'
import type { ReaderTarget } from '../reading'
import type { SearchHeading } from './documents'
import type { SearchEngine, SearchRow } from './engine'
import { pageSize as size } from './shards'
import { useSearch } from './useSearch'
import '../search-refinement.css'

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

// Exact postings can settle the rank without downloading the source article.
// Only fetch a missing passage when its result is near the visible list.
function Excerpt({
  row,
  query,
  store,
  onError,
}: {
  row: SearchRow
  query: string
  store?: SearchEngine
  onError: () => void
}) {
  const node = useRef<HTMLSpanElement>(null)
  const [loaded, setLoaded] = useState<SearchRow>()
  const entry = loaded ?? row
  useEffect(() => {
    const el = node.current
    if (!store || !el || entry.searchText || !excerptTerms(entry, query)) return
    let current = true
    const read = () =>
      store.read(row).then(
        (result) => {
          if (current) setLoaded(result)
        },
        () => {
          if (current) onError()
        },
      )
    let observer: IntersectionObserver | undefined
    if (
      typeof IntersectionObserver === 'undefined' ||
      el.closest('button') === document.activeElement
    )
      void read()
    else {
      observer = new IntersectionObserver(
        (items) => {
          if (current && items.some((item) => item.isIntersecting)) {
            observer?.disconnect()
            void read()
          }
        },
        { root: el.closest('.find-list'), rootMargin: '110px 0px' },
      )
      observer.observe(el)
    }
    return () => {
      current = false
      observer?.disconnect()
    }
  }, [store, entry, query, row, onError])
  return (
    <span ref={node}>
      <Highlight value={searchExcerpt(entry, query)} query={query} />
    </span>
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
  const [composing, setComposing] = useState(false)
  const [scope, setScope] = useState('全部')
  const [limit, setLimit] = useState(size)
  const [requested, setRequested] = useState<string>()
  const input = useRef<HTMLInputElement>(null)
  const openWhenReady = useRef(false)
  const group = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const openMedia = useMediaViewer()
  const terms = query.trim()
  const text = useSearch(terms, scope, limit, composing, saved, savedOnly)
  const photo = useOptionalResource(photoIndex, !!requested)
  const { matches, counts, queued } = text
  const options = scopes.filter(
    (k) => k === '全部' || k === scope || counts.has(k),
  )
  const results =
    scope === '全部' ? matches : matches.filter((item) => item.label === scope)
  const total = counts.get(scope) ?? 0
  const visible = results.slice(0, limit)
  const missingPhoto =
    !!requested &&
    photo.data &&
    !photo.data.some((item) => item.id === requested)
  useEffect(() => {
    input.current?.focus({ preventScroll: true })
  }, [])
  // Preserve Enter during the short typing delay. A newer query, scope,
  // focus change or failed lookup cancels the pending action.
  useEffect(() => {
    if (!openWhenReady.current || text.loading) return
    openWhenReady.current = false
    if (!text.failure && results[0] && document.activeElement === input.current)
      open(results[0])
  }, [text.loading, text.failure, results[0]])
  useEffect(() => {
    if (!requested || !photo.data) return
    const item = photo.data.find((i) => i.id === requested)
    if (item) {
      onClose()
      openMedia(item)
    }
  }, [requested, photo.data, openMedia, onClose])
  function resetResults() {
    openWhenReady.current = false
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
      composing ||
      e.keyCode === 229 ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey
    )
      return
    if (index === -1 && e.key === 'Enter') {
      if (text.loading) {
        e.preventDefault()
        openWhenReady.current = true
      } else if (results.length) {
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
          onBlur={() => {
            openWhenReady.current = false
          }}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={(e) => {
            setComposing(false)
            changeQuery(e.currentTarget.value)
          }}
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
            全部内容 <span>{text.size}</span>
          </button>
          <button aria-pressed={savedOnly} onClick={() => changeMode(true)}>
            <Bookmark size={14} />
            阅读队列 <span>{queued}</span>
          </button>
        </div>
        <span role="status" aria-live="polite">
          {text.loading
            ? composing
              ? '正在输入…'
              : terms
                ? '正在检索全文…'
                : '正在读取目录…'
            : text.failure === '目录'
              ? '仅显示部分目录'
              : text.failure === '正文'
                ? '仅检索标题和摘要'
                : photo.loading
                  ? '正在打开影像…'
                  : total + ' 项结果'}
        </span>
      </div>
      {text.failure && (
        <div className="find-notice">
          {text.failure === '目录'
            ? '完整目录加载失败。'
            : text.failure === '摘录'
              ? '部分正文摘录加载失败，仍可打开条目。'
              : '正文索引加载失败，标题和摘要仍可用。'}
          <button onClick={text.retry}>
            {text.failure === '正文' ? '重试全文检索' : '重试'}
          </button>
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
                <Excerpt
                  row={row}
                  query={terms}
                  store={text.store}
                  onError={text.onSnippetError}
                />
              </span>
              <ArrowUpRight size={17} />
            </button>
          ))}
          {total > limit && !text.loading && text.failure !== '目录' && (
            <button
              className="find-more"
              data-hit=""
              onClick={() => setLimit((previous) => previous + size)}
              onKeyDown={(e) => move(e, visible.length)}
            >
              再显示 {Math.min(size, total - limit)} 项（还余 {total - limit}{' '}
              项）
              <ChevronDown size={16} />
            </button>
          )}
          {!visible.length && (
            <div className="find-zero">
              {text.loading ? (
                <p>{terms ? '正在比对技术正文与档案…' : '正在读取完整目录…'}</p>
              ) : text.failure === '目录' ? (
                <p>请重试加载目录，或先查看全部类型中的首批条目。</p>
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
