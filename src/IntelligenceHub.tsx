import MissionBulletinLog from './MissionBulletinLog'
import SourceAccessReview, {
  AccessLine,
  SourceEvidence,
} from './SourceAccessReview'
import { readSavedList, toggleSavedList } from './savedLists'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDownToLine,
  ArrowUpRight,
  Bookmark,
  Check,
  Copy,
  Plus,
  Search,
} from 'lucide-react'
import type { Briefing } from './types'
import maintenance from '../research/intelligence-maintenance-v9.json'
import IntelligenceJournal from './IntelligenceJournal'
import { SourceFlow } from './IntelligencePlates'
import { useIntelligenceDeskRoute } from './intelligenceDeskRoute'
import './intelligence-desk.css'
import './journal-spread.css'
import './mission-register.css'
import {
  intelligenceSources,
  matchesSource,
  parseSourceWatchlist,
  sourceBriefings,
  sourceMaintenancePacket,
  sourceRoles,
  sourceStatuses,
  verificationLabels,
} from './intelligenceLibrary'
import { save } from './orbitLabUI'
const WATCH_KEY = 'orbital-intelligence-watch-v1'
function sourceHost(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
export default function IntelligenceHub({
  briefings,
  onRead,
  saved,
  toggle,
}: {
  briefings: Briefing[]
  onRead: (b: Briefing) => void
  saved: string[]
  toggle: (id: string) => void
}) {
  const { filters, update } = useIntelligenceDeskRoute()
  const {
    view: tab,
    q: query,
    type: sourceType,
    region,
    watch: watchOnly,
    role,
    source: chosen,
  } = filters
  const [watch, setWatch] = useState<string[]>(() => {
    try {
      return parseSourceWatchlist(localStorage.getItem(WATCH_KEY))
    } catch {
      return []
    }
  })
  const [notice, setNotice] = useState(''),
    [proposal, setProposal] = useState(false),
    [proposalName, setProposalName] = useState(''),
    [proposalURL, setProposalURL] = useState(''),
    [proposalReason, setProposalReason] = useState(''),
    [topic, setTopic] = useState('航天仿真')
  useEffect(() => {
    setNotice('')
  }, [tab])
  const [stage, setStage] = useState(maintenance.stages[0].id)
  const phase =
    maintenance.stages.find((s) => s.id === stage) || maintenance.stages[0]
  const detailRef = useRef<HTMLElement>(null),
    catalogRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === null || event.key === WATCH_KEY)
        setWatch((current) => readSavedList(WATCH_KEY, current))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  const navigate = (view: string, id?: string) => {
    setNotice('')
    update({ view, source: id || '' }, false, true)
  }
  const select = (id: string) => {
    if (tab === 'sources') update({ source: id })
    else navigate('sources', id)
    if (matchMedia('(max-width: 850px)').matches)
      requestAnimationFrame(() =>
        detailRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        }),
      )
  }
  const resetSource = () =>
    update({
      q: '',
      type: '全部',
      role: '',
      region: '全部地区',
      watch: false,
      source: chosen,
    })
  const follow = async (id: string) => {
    const { values, persisted } = await toggleSavedList(WATCH_KEY, id, watch)
    setWatch(values)
    setNotice(
      persisted
        ? '已更新本机关注清单。'
        : '本次会话已更新关注清单；浏览器不允许持久保存。',
    )
  }
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setNotice('检索式已复制。')
    } catch {
      setNotice('无法写入剪贴板，请选取检索式文本复制。')
    }
  }
  const filtered = intelligenceSources.filter(
    (s) =>
      (sourceType === '全部' || s.type === sourceType) &&
      (region === '全部地区' || s.region.includes(region)) &&
      (!role || s.evidenceRole === role) &&
      (!watchOnly || watch.includes(s.id)) &&
      matchesSource(s, query),
  )
  const selected = chosen
      ? intelligenceSources.find((s) => s.id === chosen)
      : filtered[0],
    linked = useMemo(
      () => (selected ? sourceBriefings(selected.id, briefings) : []),
      [selected?.id, briefings],
    )
  useEffect(() => {
    if (detailRef.current) detailRef.current.scrollTop = 0
  }, [selected?.id])
  const exportPacket = () => {
    const sources =
      tab === 'sources'
        ? filtered
        : watch.length
          ? intelligenceSources.filter((s) => watch.includes(s.id))
          : intelligenceSources
    save(
      { ...sourceMaintenancePacket(sources, briefings, topic), maintenance },
      'orbital-intelligence-maintenance.json',
    )
    setNotice(
      `已导出 ${sources.length} 个来源、现有情报索引和维护规范；未执行联网采集。`,
    )
  }
  const submitProposal = () => {
    let url: URL
    try {
      url = new URL(proposalURL)
      if (url.protocol !== 'https:') throw Error()
    } catch {
      setNotice('请填写有效的 HTTPS 来源地址。')
      return
    }
    if (!proposalName.trim() || !proposalReason.trim()) {
      setNotice('请补齐来源名称与收录理由。')
      return
    }
    if (
      intelligenceSources.some(
        (s) => s.url.replace(/\/$/, '') === url.href.replace(/\/$/, ''),
      )
    ) {
      setNotice('这个入口已经在来源库中，可在来源列表中查阅。')
      return
    }
    save(
      {
        format: 'orbital-source-proposal',
        version: 1,
        status: 'unreviewed',
        name: proposalName.trim(),
        url: url.href,
        reason: proposalReason.trim(),
        createdAt: new Date().toISOString(),
        requiredReview: maintenance.inclusionCriteria,
      },
      'orbital-source-proposal.json',
    )
    setNotice('已导出待核查提案。共享来源库需完成核查后随仓库更新。')
  }
  return (
    <div className="intelligence-hub-v9 id-desk">
      <header className="id-mast">
        <div>
          <span>Mission Journal</span>
          <h1>
            {tab === 'sources'
              ? '情报来源库'
              : tab === 'missions'
                ? '任务沿革'
                : tab === 'maintenance'
                  ? '情报资料维护'
                  : '研究情报'}
          </h1>
        </div>
        <div className="id-edition">
          <span>档案更新</span>
          <time dateTime={maintenance.reviewedOn}>
            {maintenance.reviewedOn.replaceAll('-', '.')}
          </time>
        </div>
      </header>
      <nav className="intelligence-tabs" aria-label="情报工作区">
        {[
          { id: 'briefings', name: '情报档案', count: briefings.length },
          { id: 'missions', name: '任务沿革', count: undefined },
          { id: 'sources', name: '来源库', count: intelligenceSources.length },
          { id: 'maintenance', name: '搜集与维护', count: undefined },
        ].map((item) => (
          <button
            key={item.id}
            aria-pressed={tab === item.id}
            onClick={() => navigate(item.id)}
          >
            {item.name}
            {item.count && <small>{item.count}</small>}
          </button>
        ))}
      </nav>
      {notice && (
        <div className="intelligence-notice" role="status">
          <Check size={15} />
          {notice}
          <button aria-label="关闭情报提示" onClick={() => setNotice('')}>
            ×
          </button>
        </div>
      )}
      {tab === 'missions' ? (
        <MissionBulletinLog briefings={briefings} onRead={onRead} />
      ) : tab === 'briefings' ? (
        <IntelligenceJournal
          briefings={briefings}
          onRead={onRead}
          update={update}
          filters={filters}
          saved={saved}
          toggle={toggle}
          openSource={select}
        />
      ) : tab === 'sources' ? (
        <>
          <SourceFlow
            matches={filtered}
            open={select}
            type={sourceType}
            role={role}
            choose={(type, role) => update({ type, role, source: '' })}
          />
          <div className="id-directory-head">
            <h2>来源目录</h2>
            <span>
              匹配 {filtered.length} / {intelligenceSources.length}
            </span>
          </div>
          <div className="source-library-toolbar">
            <label className="source-search">
              <Search size={16} />
              <input
                aria-label="搜索情报来源"
                placeholder="搜索机构、主题、地区、语言…"
                value={query}
                onChange={(e) =>
                  update({ q: e.target.value, source: '' }, true)
                }
              />
            </label>
            <select
              aria-label="来源地区"
              value={region}
              onChange={(e) => update({ region: e.target.value, source: '' })}
            >
              {[
                '全部地区',
                ...new Set(intelligenceSources.flatMap((s) => s.region)),
              ].map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
            <button
              className={watchOnly ? 'selected' : ''}
              aria-pressed={watchOnly}
              onClick={() => update({ watch: !watchOnly, source: '' })}
            >
              <Bookmark size={14} />
              我的关注 {watch.length}
            </button>
            <button onClick={exportPacket}>
              <ArrowDownToLine size={14} />
              导出当前来源
            </button>
          </div>
          {(sourceType !== '全部' ||
            role ||
            watchOnly ||
            query ||
            region !== '全部地区') && (
            <div className="id-journal-selection">
              <span>
                {[
                  sourceType === '全部' ? '' : sourceType,
                  role ? sourceRoles[role] : '',
                  watchOnly ? '已关注' : '',
                  query,
                  region === '全部地区' ? '' : region,
                ]
                  .filter(Boolean)
                  .join(' / ')}
              </span>
              <button onClick={resetSource}>清除筛选</button>
            </div>
          )}
          <div className="source-library-layout">
            <section
              ref={catalogRef}
              className="source-catalog"
              aria-label="来源目录"
            >
              <header>
                <span>发布主体 / 官网</span>
                <small>证据用途</small>
              </header>
              {filtered.map((source) => (
                <button
                  key={source.id}
                  className="id-source-row"
                  aria-pressed={selected?.id === source.id}
                  onClick={() => select(source.id)}
                >
                  <span>
                    <strong>
                      {source.name}{' '}
                      {watch.includes(source.id) && (
                        <Bookmark size={12} fill="currentColor" />
                      )}
                    </strong>
                    <small>
                      {sourceHost(source.url)} · {source.region.join(' / ')}
                    </small>
                  </span>
                  <em>{sourceRoles[source.evidenceRole]}</em>
                </button>
              ))}
              {!filtered.length && (
                <div className="source-empty">
                  <Search size={28} />
                  <p>当前筛选没有来源。可以调整地区、类型或关注范围。</p>
                </div>
              )}
            </section>
            {!selected && chosen && (
              <aside className="source-empty">
                <h2>没有找到此来源</h2>
                <p>请选择目录中的来源。网址中的来源标识没有匹配记录。</p>
              </aside>
            )}
            {selected && (
              <aside
                ref={detailRef}
                className="source-detail"
                aria-label="来源详情"
              >
                <button
                  className="source-back"
                  onClick={() =>
                    catalogRef.current?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'start',
                    })
                  }
                >
                  ↑ 返回来源目录
                </button>
                <div className="source-detail-top">
                  <span>
                    {sourceRoles[selected.evidenceRole] ||
                      selected.evidenceRole}
                  </span>
                  <button
                    aria-label={`${watch.includes(selected.id) ? '取消关注' : '关注'}${selected.name}`}
                    aria-pressed={watch.includes(selected.id)}
                    onClick={() => follow(selected.id)}
                  >
                    <Bookmark
                      size={17}
                      fill={
                        watch.includes(selected.id) ? 'currentColor' : 'none'
                      }
                    />
                  </button>
                </div>
                <h2>{selected.name}</h2>
                {!filtered.some((s) => s.id === selected.id) && (
                  <p className="source-selection-note">
                    当前来源不在筛选结果中。
                    <button onClick={resetSource}>清除筛选并显示</button>
                  </p>
                )}
                <p>{selected.description}</p>
                <a
                  className="source-open"
                  href={selected.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  打开来源网站
                  <ArrowUpRight size={15} />
                </a>
                <div className="source-facts">
                  <div>
                    <span>维护状态</span>
                    <strong>{sourceStatuses[selected.status]}</strong>
                  </div>
                  <div>
                    <span>建议查阅节奏</span>
                    <strong>{selected.cadence}</strong>
                  </div>
                  <div>
                    <span>主入口可读范围</span>
                    <strong>
                      {verificationLabels[selected.verification.method]}
                    </strong>
                  </div>
                  <div>
                    <span>最近核查</span>
                    <strong>{selected.reviewedOn}</strong>
                  </div>
                </div>
                {selected.verification.links && (
                  <SourceEvidence source={selected} />
                )}
                <div className="source-topics">
                  {selected.topics.map((t) => (
                    <button
                      key={t}
                      onClick={() => update({ q: t, source: '' })}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <section>
                  <h3>在这里搜集什么</h3>
                  <ul>
                    {selected.whatToLookFor.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </section>
                <section>
                  <h3>检索式</h3>
                  {selected.queryExamples.map((q) => (
                    <div className="source-query" key={q}>
                      <code>{q}</code>
                      <div>
                        <button
                          aria-label={`复制检索式：${q}`}
                          onClick={() => copy(q)}
                        >
                          <Copy size={12} />
                          复制
                        </button>
                        <a
                          href={`https://www.google.com/search?q=${encodeURIComponent(q)}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          搜索
                          <ArrowUpRight size={12} />
                        </a>
                      </div>
                    </div>
                  ))}
                </section>
                <section>
                  <h3>核查要点</h3>
                  <ul>
                    {selected.checks.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                </section>
                <section className="source-access">
                  <h3>
                    {selected.verification.links
                      ? '自动巡查记录'
                      : '访问与核查记录'}
                  </h3>
                  <AccessLine id={selected.id} />
                  {!selected.verification.links && (
                    <>
                      <p>{selected.accessNote}</p>
                      {selected.accessNote.trim() !==
                        selected.verification.note.trim() && (
                        <p>{selected.verification.note}</p>
                      )}
                    </>
                  )}
                </section>
                {linked.length > 0 && (
                  <section className="source-linked">
                    <h3>本站相关情报 · {linked.length}</h3>
                    <p>
                      按来源
                      ID、域名与入口路径关联；具体证据仍以各条目引用的页面为准。
                    </p>
                    {linked.map((b) => (
                      <button key={b.id} onClick={() => onRead(b)}>
                        {b.title}
                        <ArrowUpRight size={13} />
                      </button>
                    ))}
                  </section>
                )}
              </aside>
            )}
          </div>
          <SourceAccessReview
            sources={intelligenceSources}
            select={(id) => {
              update({
                q: '',
                region: '全部地区',
                type: '全部',
                role: '',
                watch: false,
                source: id,
              })
              requestAnimationFrame(() =>
                detailRef.current?.scrollIntoView({ block: 'start' }),
              )
            }}
          />
          <p className="source-local-note">
            关注清单保存在本机。来源详情中的查阅节奏是人工维护建议。
          </p>
        </>
      ) : (
        <div className="intelligence-maintenance">
          <div className="maintenance-intro">
            <div>
              <span className="lab-kicker">ARCHIVE MAINTENANCE</span>
              <h2>编辑与核查流程</h2>
              <p>{maintenance.summary}</p>
            </div>
            <div className="maintenance-export">
              <label>
                本轮研究主题
                <input
                  aria-label="本轮研究主题"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  maxLength={200}
                />
              </label>
              <button onClick={exportPacket}>
                <ArrowDownToLine size={15} />
                导出维护资料包
              </button>
              <small>
                包含{watch.length ? `${watch.length} 个关注来源` : '完整来源库'}
                、现有条目索引和维护规则，供人工搜集使用。
              </small>
            </div>
          </div>
          <section className="id-maintenance-route" aria-label="搜集流程">
            <nav aria-label="选择维护环节">
              {maintenance.stages.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={s.id === stage}
                  onClick={() => setStage(s.id)}
                >
                  <span>{String(i + 1).padStart(2, '0')}</span>
                  {s.title}
                </button>
              ))}
            </nav>
            <article aria-live="polite">
              <small>
                维护步骤 {maintenance.stages.indexOf(phase) + 1} /{' '}
                {maintenance.stages.length}
              </small>
              <h3>{phase.title}</h3>
              <p>{phase.detail}</p>
              <ul>
                {phase.checks.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
              <strong>留下的记录</strong>
              <p>{phase.outputs.join(' · ')}</p>
            </article>
          </section>
          <section className="maintenance-searches">
            <h2>来源库之外，继续补充检索</h2>
            <p>
              来源库是起点。每轮仍需按任务、主题、地区与语言搜索新材料，检查遗漏与不同观点。
            </p>
            <div>
              {maintenance.searchTemplates.map((t) => (
                <details key={t.id}>
                  <summary>{t.title}</summary>
                  <p>{t.purpose}</p>
                  <code>{t.query}</code>
                  <button onClick={() => copy(t.query)}>
                    <Copy size={13} />
                    复制模板
                  </button>
                  <small>{t.followUp}</small>
                </details>
              ))}
            </div>
          </section>
          <section className="maintenance-policies">
            <h2>来源变更与更正</h2>
            <div>
              {maintenance.changePolicy.map((p) => (
                <article key={p.title}>
                  <h3>{p.title}</h3>
                  <p>{p.detail}</p>
                </article>
              ))}
            </div>
          </section>
          <section className="source-proposal">
            <div>
              <h2>补充一个新来源</h2>
              <p>
                先记录入口、用途和收录理由，再核对发布主体、原创性、更新情况与长期访问方式。
              </p>
              <button
                onClick={() => setProposal(!proposal)}
                aria-expanded={proposal}
              >
                <Plus size={15} />
                {proposal ? '收起提案表' : '填写来源提案'}
              </button>
            </div>
            {proposal && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  submitProposal()
                }}
              >
                <label>
                  来源名称
                  <input
                    required
                    maxLength={160}
                    value={proposalName}
                    onChange={(e) => setProposalName(e.target.value)}
                  />
                </label>
                <label>
                  HTTPS 入口
                  <input
                    required
                    type="url"
                    placeholder="https://…"
                    value={proposalURL}
                    onChange={(e) => setProposalURL(e.target.value)}
                    maxLength={2000}
                  />
                </label>
                <label>
                  收录理由与研究用途
                  <textarea
                    required
                    value={proposalReason}
                    onChange={(e) => setProposalReason(e.target.value)}
                    maxLength={2000}
                  />
                </label>
                <button type="submit">
                  <ArrowDownToLine size={15} />
                  导出待核查提案
                </button>
                <p>提案仅下载到本机，不直接加入共享来源库。</p>
              </form>
            )}
            <details>
              <summary>新来源的纳入条件</summary>
              <ul>
                {maintenance.inclusionCriteria.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </details>
          </section>
        </div>
      )}
    </div>
  )
}
