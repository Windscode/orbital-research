import { Bookmark, Database, FileSearch, Search, Archive } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { ArchiveCalendar } from './IntelligencePlates'
import { clocks, dateOf, journalDate, journalWindow, readClock } from './journalDates'
import JournalFront from './JournalFront'
import { briefingMissions, missionHref } from './missionChronology'
import { matchIntelligenceSource } from './intelligenceLibrary'
import { matchesResearchTerms } from './researchSearch'
import type { Briefing } from './types'
import type { useIntelligenceDeskRoute } from './intelligenceDeskRoute'
type Props = ReturnType<typeof useIntelligenceDeskRoute> & {
  briefings: Briefing[]
  onRead: (b: Briefing) => void
  saved: string[]
  toggle: (id: string) => void
  openSource: (id: string) => void
}
export default function IntelligenceJournal({
  briefings,
  filters,
  update,
  onRead,
  saved,
  toggle,
  openSource,
}: Props) {
  const { category, period, order, q } = filters
  const matches = useMemo(
    () =>
      briefings.filter(
        (b) =>
          (category === '全部' || b.category === category) &&
          matchesResearchTerms(
            [
              b.title,
              b.summary,
              b.analysis,b.implication,b.dateNote,b.eventDateNote,b.eventDate,b.date,b.verifiedOn,
              ...(b.additionalSources || []).map(s=>s.title),
              b.source.title,
              ...(b.technicalNotes || []).map((n) => n.title + ' ' + n.detail),
              ...b.tags,
            ].join(' '),
            q,
          ),
      ),
    [briefings, category, q],
  )
  const clock=readClock(order)
  const {entries,days,unknown}=journalWindow(matches,clock,period)
  const filtered=!!(q||category!=='全部'||period||clock!=='published')
  const index=useRef<HTMLElement>(null)
  const lastFiltered=useRef(filtered)
  useLayoutEffect(()=>{
    // Keep a focused search field in view as the cover retracts or returns.
    const el=index.current
    const changed=lastFiltered.current!==filtered
    lastFiltered.current=filtered
    if(!el||!el.contains(document.activeElement))return
    const keepFilterVisible=()=>{
      const focused=document.activeElement
      if(!focused?.closest('.id-filter-bar'))return
      const y=focused.getBoundingClientRect()
      const top=document.querySelector('.mission-nav')?.getBoundingClientRect().bottom??0
      const vp=window.visualViewport
      if(changed||y.top<top+8||y.bottom>(vp?.height??innerHeight)+(vp?.offsetTop??0)-8)
        el.querySelector('.id-archive-head')?.scrollIntoView({block:'start',behavior:'instant'})
    }
    keepFilterVisible()
    const frame=requestAnimationFrame(keepFilterVisible)
    return ()=>cancelAnimationFrame(frame)
  },[filtered,q,category,period,clock])
  const recent = briefings
    .filter((b) => b.eventDate && briefingMissions.has(b.id))
    .sort((a, b) => b.eventDate!.localeCompare(a.eventDate!))
    .slice(0, 4)
  const clear = () => update({ category: '全部', period: '', q: '',order:'published' })
  return (
    <>
      {!filtered && <JournalFront briefings={briefings} onRead={onRead} />}
      <div className="id-archive-layout">
        <section ref={index} className="id-journal" aria-labelledby="id-journal-title">
          <header className="id-archive-head">
            <h2 id="id-journal-title">情报索引</h2>
            <span role="status" aria-atomic="true">
              {entries.length} / {briefings.length} 篇
            </span>
          </header>
          <div className="id-filter-bar">
            <label>
              <Search size={16} />
              <input
                aria-label="搜索研究情报"
                placeholder="查找任务、仪器或论文"
                value={q}
                onChange={(e) => update({ q: e.target.value }, true)}
              />
            </label>
            <select
              aria-label="情报研究领域"
              value={category}
              onChange={(e) => update({ category: e.target.value })}
            >
              {['全部', ...new Set(briefings.map((b) => b.category))].map(
                (c) => (
                  <option value={c} key={c}>
                    {c === '全部' ? '全部领域' : c}
                  </option>
                ),
              )}
            </select>
            <select
              aria-label="情报时间排序"
              value={order}
              onChange={(e) => update({ order: readClock(e.target.value) })}
            >
              <option value="published">按发布日期</option>
              <option value="event">按事件日期</option>
              <option value="checked">按核查日期</option>
            </select>
          </div>
          {filtered && (
            <div className="id-journal-selection">
              <span>
                {[
                  clock!=='published'||period?'按'+clocks[clock].label+'日':'',
                  period,
                  category === '全部' ? '' : category,
                  q ? '“' + q + '”' : '',
                ]
                  .filter(Boolean)
                  .join(' / ')}
              </span>
              <button onClick={clear}>清除筛选</button>
            </div>
          )}
          {unknown>0 && <p className="id-date-exception" role="status">{unknown} 篇没有确切{clocks[clock].label}日，未列入此时间轴。<button type="button" onClick={()=>update({order:'published',period:''})}>查看全部发布日期</button></p>}
          <details className="edition-dates"><summary>按年月查阅 <span>{period || '全部日期'}</span></summary>
            <ArchiveCalendar briefings={days} clock={clock} period={period} choose={s=>update({period:s})}/>
          </details>
          <div className="id-dispatches">
            {entries.map((b, i) => {
              const source = matchIntelligenceSource(b.source.url),
                mission = briefingMissions.get(b.id)
              const savedItem = saved.includes(b.id)
              const stamp = journalDate(b,clock)
              return (
                <article key={b.id}>
                  <div className="id-date">
                    <time dateTime={stamp} aria-label={clocks[clock].label+'日 '+stamp}>
                      {stamp.slice(5).replace('-', '.')}
                    </time>
                    <small>{stamp.slice(0,4)} {clocks[clock].label}</small>
                  </div>
                  <div className="id-dispatch">
                    <div className="id-story-type">
                      {b.category}
                      <span>{source?.name || b.source.title}</span>
                    </div>
                    <h3>
                      <button onClick={() => onRead(b)}>{b.title}</button>
                    </h3>
                    {i < 5 && <p>{b.summary}</p>}
                    <div className="id-dispatch-actions">
                      <button onClick={() => onRead(b)}>阅读分析</button>
                      {mission && <a href={missionHref(mission)}>任务沿革</a>}
                      {source && (
                        <button onClick={() => openSource(source.id)}>
                          来源档案
                        </button>
                      )}
                      <span className="dispatch-clocks">{clock!=='published'&& <small>发布 {dateOf(b)}</small>}
                      {clock!=='event'&&b.eventDate&&b.eventDate!==dateOf(b)&& <small>事件 {b.eventDate}</small>}
                      {clock!=='checked'&& <small>核查 {b.verifiedOn || '见原文'}</small>}</span>
                    </div>
                  </div>
                  <button
                    className="id-save"
                    aria-label={(savedItem ? '取消收藏' : '收藏') + b.title}
                    aria-pressed={savedItem}
                    onClick={() => toggle(b.id)}
                  >
                    <Bookmark
                      size={15}
                      fill={savedItem ? 'currentColor' : 'none'}
                    />
                  </button>
                </article>
              )
            })}
            {!entries.length && (
              <div className="id-empty">
                <FileSearch size={23} />
                <p>没有符合当前日期与关键词的记录。</p>
                <button onClick={clear}>显示全部情报</button>
              </div>
            )}
          </div>
        </section>
        <div className="id-index-rail">
          <ArchiveCalendar
            briefings={days} clock={clock}
            period={period}
            choose={(s) => update({ period: s })}
          />
          <section className="id-tracking">
            <div className="id-subhead">
              <Archive size={17} />
              <h3>任务观测日</h3>
            </div>
            <p>按事件发生日排列，可进入任务沿革。</p>
            {recent.map((b) => (
              <a key={b.id} href={missionHref(briefingMissions.get(b.id)!)}>
                <time>{b.eventDate}</time>
                <strong>{b.title.split('：')[0].split('，')[0]}</strong>
              </a>
            ))}
          </section>
          <a className="id-source-entry" href="#/intelligence?view=sources">
            <Database size={17} />
            <span>查阅情报来源</span>
          </a>
        </div>
      </div>
    </>
  )
}
