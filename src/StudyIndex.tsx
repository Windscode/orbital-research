import { useEffect, useState, useLayoutEffect, useMemo, useRef } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDown,
  Bookmark,
  ChevronDown,
  Filter,
  List,
  Rows3,
  Search,
  X,
} from 'lucide-react'
import { studies } from './studyCatalog'
import { guides } from './research/guides'
import {
  readFilters,
  counts,
  entryKey,
  studyHash,
  studyList,
  isFiltered,
  studyFormat,
  type Filters,
} from './research/directory'
import { onAddress, studyRestore } from './research/routes'
import ContactSheet from './research/ContactSheet'
import ReadingGuide from './research/ReadingGuide'
import './study-index.css'

type Props = { saved: string[]; toggle: (id: string) => void }
const clean = readFilters('')
function StudyLine({
  study: s,
  saved,
  toggle,
  detail,
}: { study: (typeof studies)[number]; detail: boolean } & Props) {
  const key = entryKey(s.id),
    marked = saved.includes(key)
  const name = marked ? '移出阅读队列' : '加入阅读队列'
  return (
    <article className="ri-row" data-index-row={s.id}>
      <a href={s.href} onClick={() => studyRestore(s.id)}>
        <span className="ri-field">{s.field}</span>
        <div className="ri-title">
          <h3>{s.title}</h3>
          <p>{s.question}</p>
        </div>
        <span className="ri-target">
          {studyFormat(s.href)}
          <ArrowUpRight size={16} />
        </span>
        {detail && (
          <dl>
            <div>
              <dt>{s.group === '解析基准' ? '输入' : '使用资料'}</dt>
              <dd>{s.input}</dd>
            </div>
            <div>
              <dt>
                {s.group === '任务与系统'
                  ? '阅读重点'
                  : s.group === '公开数据'
                    ? '可以检查'
                    : '计算结果'}
              </dt>
              <dd>{s.output}</dd>
            </div>
            <div>
              <dt>资料形式</dt>
              <dd>{s.files}</dd>
            </div>
          </dl>
        )}
      </a>
      <button
        className="ri-flag"
        aria-pressed={marked}
        title={name}
        aria-label={s.title + ' · ' + name}
        onClick={() => toggle(key)}
      >
        <Bookmark size={17} fill={marked ? 'currentColor' : 'none'} />
      </button>
    </article>
  )
}
type Change = (values: Partial<Filters>, replace?: boolean) => void
function Directory({
  saved,
  toggle,
  filters: f,
  change,
}: { filters: Filters; change: Change } & Props) {
  const { query, type, material, detail } = f
  const search = useRef<HTMLInputElement>(null)
  const choices = useMemo(() => counts(f, saved), [f, saved])
  const results = useMemo(() => studyList(f, saved), [f, saved])
  const clear = () => change({ ...clean, detail })
  return (
    <div className="ri-catalog">
      <div className="ri-tools">
        <div className="ri-query">
          <Search size={19} />
          <input
            type="search"
            ref={search}
            placeholder="查任务、仪器、算法或文件格式"
            aria-label="搜索研究与算例"
            value={query}
            onChange={(e) => change({ query: e.target.value }, true)}
          />
          {query && (
            <button
              aria-label="清空检索词"
              onClick={() => {
                change({ query: '' }, true)
                search.current?.focus()
              }}
            >
              <X size={17} />
            </button>
          )}
        </div>
        <label className="ri-source">
          <Filter size={16} />
          <select
            aria-label="按资料形态筛选"
            value={material}
            onChange={(e) => change({ material: e.target.value })}
          >
            {choices.materials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}　{m.n}
              </option>
            ))}
          </select>
          <ChevronDown size={16} />
        </label>
        <button
          className="ri-saved"
          aria-pressed={f.saved}
          onClick={() => change({ saved: !f.saved })}
        >
          <Bookmark size={16} fill={f.saved ? 'currentColor' : 'none'} />
          已收藏 <span>{choices.bookmarked}</span>
        </button>
      </div>
      <div className="ri-browse">
        <aside>
          <div className="ri-categories" role="group" aria-label="筛选研究类型">
            {choices.types.map(({ type: t, n }, i) => (
              <button
                key={t}
                aria-pressed={type === t}
                aria-label={t + ' ' + n}
                onClick={() => change({ type: t })}
              >
                <b>{t}</b>
                <small>{['全部', '任务', '数据', '解析', '验证'][i]}</small>
                <span>{n}</span>
              </button>
            ))}
          </div>
          <div className="ri-side-note">
            <b>按问题连读</b>
            <p>每个问题选三篇，从观测或假设走到一次复核。</p>
            {guides.map((g) => (
              <button key={g.id} onClick={() => change({ guide: g.id })}>
                {g.title}
                <ArrowRight size={14} />
              </button>
            ))}
          </div>
        </aside>
        <div>
          <div className="ri-result">
            <h2>
              <span role="status">{results.length} 项研究</span>
            </h2>
            {isFiltered(f) && (
              <button className="ri-reset" onClick={clear}>
                重置筛选
              </button>
            )}
            <div role="group" aria-label="目录显示形式">
              <button
                aria-pressed={!detail}
                onClick={() => change({ detail: false })}
              >
                <List size={16} />
                题名目录
              </button>
              <button
                aria-pressed={detail}
                onClick={() => change({ detail: true })}
              >
                <Rows3 size={16} />
                资料与结果
              </button>
            </div>
          </div>
          {results.map((study) => (
            <StudyLine key={study.id} {...{ study, saved, toggle, detail }} />
          ))}
          {!results.length && (
            <section className="ri-none">
              <h3>
                {f.saved && !choices.bookmarked
                  ? '暂时没有收藏的专题'
                  : '没有找到匹配的研究'}
              </h3>
              <p>
                {f.saved && !choices.bookmarked
                  ? '在目录右侧点书签，可以把感兴趣的专题存进本机阅读队列。'
                  : '可以试试更短的关键词，或换一种资料。'}
              </p>
              <button onClick={clear}>
                查看全部 {studies.length} 项 <ArrowRight size={16} />
              </button>
            </section>
          )}
        </div>
      </div>
      <footer className="ri-last">
        <button onClick={() => change({ guide: guides[0].id })}>
          按问题连读
          <ArrowUpRight size={16} />
        </button>
        <a href="#/research?view=routes">
          研究路线
          <ArrowUpRight size={16} />
        </a>
        <a href="#/resources">
          工具与数据
          <ArrowUpRight size={16} />
        </a>
      </footer>
    </div>
  )
}

export default function StudyIndex(props: Props) {
  const [filters, set] = useState(() => readFilters(location.hash))
  const [cover, showCover] = useState(
    () => !isFiltered(filters) && !filters.guide && !filters.detail,
  )
  const list = useRef<HTMLDivElement>(null)
  const guide = guides.find((g) => g.id === filters.guide)
  const jump = (focus = false) => {
    const box = list.current
    if (!box) return
    box.scrollIntoView({
      block: 'start',
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    })
    if (focus) box.querySelector('input')?.focus({ preventScroll: true })
  }
  useEffect(
    () =>
      onAddress(() => {
        const next = readFilters(location.hash)
        set(next)
        if (location.hash === '#/research') showCover(true)
      }),
    [],
  )
  useLayoutEffect(() => {
    const memory = history.state?.studyReturn
    if (!memory || memory.address !== location.hash) return
    const item = [
      ...document.querySelectorAll<HTMLElement>('[data-index-row]'),
    ].find((n) => n.dataset.indexRow === memory.id)
    if (item) {
      const raf = requestAnimationFrame(() => {
        item.scrollIntoView({ block: 'center', behavior: 'instant' })
        item.querySelector('a')?.focus({ preventScroll: true })
      })
      return () => cancelAnimationFrame(raf)
    }
  }, [])
  const change: Change = (partial, replace = false) => {
    const next = { ...filters, ...partial }
    if (next.guide !== filters.guide) {
      showCover(false)
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    const address = studyHash(next)
    set(next)
    if (location.hash !== address) {
      if (replace)
        history.replaceState(
          { ...history.state, studyReturn: null },
          '',
          address,
        )
      else history.pushState({}, '', address)
    }
  }
  function openList() {
    if (guide || isFiltered(filters)) {
      change({ ...clean, detail: filters.detail })
      if (guide) return
    }
    jump(true)
  }
  return (
    <div className="ri-directory">
      <header className="ri-mast">
        <h1>研究专题</h1>
        <nav aria-label="专题阅读方式">
          <button onClick={openList} aria-pressed={!guide}>
            全部专题 <b>{studies.length}</b>
            {!guide && cover && <ArrowDown size={14} />}
          </button>
          <button
            aria-pressed={!!guide}
            onClick={() => change({ guide: guide?.id ?? guides[0].id })}
          >
            按问题连读
          </button>
          <a href="#/research?view=routes">
            研究路线
            <ArrowUpRight size={15} />
          </a>
        </nav>
      </header>
      {guide ? (
        <ReadingGuide
          {...props}
          guide={guide}
          change={(id) => change({ guide: id })}
        />
      ) : (
        <>
          {cover ? (
            <ContactSheet />
          ) : (
            <div className="ri-restore">
              <button
                onClick={() => {
                  showCover(true)
                  window.scrollTo({ top: 0, behavior: 'instant' })
                }}
              >
                展开精选观测 · 贝努采样
                <ChevronDown size={14} />
              </button>
            </div>
          )}
          <div className="ri-desk" ref={list}>
            <Directory {...props} filters={filters} change={change} />
          </div>
        </>
      )}
    </div>
  )
}
