import { Bookmark, Database, FileSearch, Search, Archive } from 'lucide-react'
import { useMemo } from 'react'
import { ArchiveCalendar, dateOf } from './IntelligencePlates'
import {assetUrl} from './assetUrl'
import JournalFront from './JournalFront'
import { briefingMissions, missionHref } from './MissionBulletinLog'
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
              b.analysis,
              b.source.title,
              ...(b.technicalNotes || []).map((n) => n.title + ' ' + n.detail),
              ...b.tags,
            ].join(' '),
            q,
          ),
      ),
    [briefings, category, q],
  )
  const entries = matches
    .filter((b) => !period || dateOf(b).startsWith(period))
    .sort((a, b) =>
      order === 'checked'
        ? (b.verifiedOn || '').localeCompare(a.verifiedOn || '') ||
          dateOf(b).localeCompare(dateOf(a))
        : dateOf(b).localeCompare(dateOf(a)),
    )
  const filtered = !!(q || category !== '全部' || period)
  const recent = briefings
    .filter((b) => b.eventDate && briefingMissions.has(b.id))
    .sort((a, b) => b.eventDate!.localeCompare(a.eventDate!))
    .slice(0, 4)
  const clear = () => update({ category: '全部', period: '', q: '' })
  return (
    <>
      {!filtered && <a className="journal-release" href="#/intelligence?read=briefing%2Fgaia-dr4-release"><img src={assetUrl('/images/software-v25/m67-field.webp')} alt="M67 的 DR3 源位置图"/><span><small>2026.12.02　/　GAIA DR4</small><strong>新星表发布，怎样找回旧编号？</strong></span><span>邻近源表 · 6 个字段</span><em>↗</em></a>}
      {!filtered && <JournalFront briefings={briefings} onRead={onRead} />}
      <div className="id-archive-layout">
        <section className="id-journal" aria-labelledby="id-journal-title">
          <header className="id-archive-head">
            <h2 id="id-journal-title">情报索引</h2>
            <span>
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
              onChange={(e) => update({ order: e.target.value })}
            >
              <option value="published">按发布日期</option>
              <option value="checked">按核查日期</option>
            </select>
          </div>
          {filtered && (
            <div className="id-journal-selection">
              <span>
                {[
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
          <details className="edition-dates"><summary>按年月查阅 <span>{period || '全部日期'}</span></summary>
            <ArchiveCalendar briefings={matches} period={period} choose={s=>update({period:s})}/>
          </details>
          <div className="id-dispatches">
            {entries.map((b, i) => {
              const source = matchIntelligenceSource(b.source.url),
                mission = briefingMissions.get(b.id)
              const savedItem = saved.includes(b.id)
              return (
                <article key={b.id}>
                  <div className="id-date">
                    <time dateTime={dateOf(b)}>
                      {dateOf(b).slice(5).replace('-', '.')}
                    </time>
                    <small>{dateOf(b).slice(0, 4)}</small>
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
                      <small>核查 {b.verifiedOn || '见原文'}</small>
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
            briefings={matches}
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
