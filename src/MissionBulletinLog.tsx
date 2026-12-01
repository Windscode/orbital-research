import { useEffect, useState } from 'react'
import { ArrowRight, ArrowUpRight, CalendarClock, Clock3 } from 'lucide-react'
import bulletin from '../research/mission-bulletins-v20.json'
import type { Briefing, Source } from './types'
import { assetUrl } from './assetUrl'
import './mission-bulletins.css'

const sources: Record<string, Source> = bulletin.sources
const kinds: Record<string, string> = {
  confirmed: '飞行或观测记录',
  published: '机构公告',
  planned: '计划窗口',
  checked: '本次复核',
}
export const missionHref = (id: string) =>
  '#/intelligence?view=missions&mission=' + encodeURIComponent(id)
export const briefingMissions = new Map(
  bulletin.missions.map((m) => [m.briefing, m.id]),
)
const selectedMission = () =>
  new URLSearchParams(window.location.hash.split('?')[1]).get('mission') ||
  bulletin.missions[0].id

function EvidenceLink({ id }: { id: string }) {
  const source = sources[id]
  return (
    <a href={source.url} target="_blank" rel="noreferrer">
      {source.title}
      <ArrowUpRight size={13} aria-hidden="true" />
    </a>
  )
}

export default function MissionBulletinLog({
  briefings,
  onRead,
}: {
  briefings: Briefing[]
  onRead: (b: Briefing) => void
}) {
  const [id, setId] = useState(selectedMission)
  useEffect(() => {
    const update = () => setId(selectedMission())
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  const mission = bulletin.missions.find((item) => item.id === id)
  const brief =
    mission && briefings.find((item) => item.id === mission.briefing)
  return (
    <section className="mission-log" aria-labelledby="mission-log-title">
      <header className="mission-log-intro">
        <div>
          <h2 id="mission-log-title">任务公告沿革</h2>
          <p>
            按发生日期对读飞行记录、发布公告和后续计划。每个节点可回到当事机构的原文。
          </p>
        </div>
        <small>
          <CalendarClock size={15} aria-hidden="true" />
          核查于 {bulletin.reviewedOn}（香港时间）
        </small>
      </header>
      <label className="mission-log-select">
        查阅任务
        <select
          aria-label="查阅任务"
          value={mission?.id || ''}
          onChange={(event) => {
            window.location.hash = missionHref(event.target.value)
          }}
        >
          {!mission && (
            <option value="" disabled>
              选择任务
            </option>
          )}
          {bulletin.missions.map((item) => (
            <option value={item.id} key={item.id}>
              {item.name} · {item.scope}
            </option>
          ))}
        </select>
      </label>
      <div className="mission-log-workspace">
        <nav className="mission-log-selector" aria-label="选择任务沿革">
          {bulletin.missions.map((item) => (
            <a
              key={item.id}
              className={mission?.id === item.id ? 'active' : ''}
              aria-current={mission?.id === item.id ? 'page' : undefined}
              href={missionHref(item.id)}
            >
              <strong>{item.name}</strong>
              <span>{item.scope}</span>
            </a>
          ))}
        </nav>
        {!mission ? (
          <p className="mission-log-empty" role="status">
            网址中的任务未被收录。可从上方选择任务查看沿革。
          </p>
        ) : (
          <article className="mission-log-sheet" key={mission.id}>
            <header className="mission-log-head">
              <div>
                <span className="mission-log-name">{mission.name}</span>
                <h3>{mission.headline}</h3>
                <p>{mission.summary}</p>
              </div>
              <dl>
                {mission.measures.map((measure) => (
                  <div key={measure.label}>
                    <dt>{measure.label}</dt>
                    <dd>
                      <a
                        href={sources[measure.source].url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {measure.value}
                        <ArrowUpRight size={14} aria-hidden="true" />
                      </a>
                    </dd>
                  </div>
                ))}
              </dl>
            </header>
            {'image' in mission && mission.image && (
              <figure className="mission-log-image">
                <a
                  href={mission.image.original}
                  target="_blank"
                  rel="noreferrer"
                >
                  <img
                    src={assetUrl(mission.image.src)}
                    width={mission.image.width}
                    height={mission.image.height}
                    alt={mission.image.alt}
                    loading="lazy"
                  />
                </a>
                <figcaption>
                  <strong>Hera · 2026 年 11 月 9 日</strong>
                  <span>{mission.image.caption}</span>
                  <span>
                    图像 © {mission.image.credit} ·{' '}
                    <EvidenceLink id={mission.image.source} /> ·{' '}
                    <a
                      href={mission.image.rights}
                      target="_blank"
                      rel="noreferrer"
                    >
                      使用条款
                    </a>
                  </span>
                </figcaption>
              </figure>
            )}
            <div className="mission-log-body">
              <h4>
                <Clock3 size={17} aria-hidden="true" />
                按日期查阅
              </h4>
              <ol>
                {mission.entries.map((entry) => (
                  <li
                    className={'mission-log-row ' + entry.kind}
                    key={entry.date + '-' + entry.title}
                  >
                    <div className="mission-log-date">
                      <time dateTime={entry.date}>{entry.label}</time>
                      <small>{kinds[entry.kind]}</small>
                    </div>
                    <div className="mission-log-event">
                      <h5>{entry.title}</h5>
                      <p>{entry.detail}</p>
                      <div className="mission-log-evidence">
                        {entry.sources.map((key) => (
                          <EvidenceLink id={key} key={key} />
                        ))}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <footer>
              {brief && (
                <button type="button" onClick={() => onRead(brief)}>
                  阅读完整档案
                  <ArrowRight size={15} aria-hidden="true" />
                </button>
              )}
              {mission.related && (
                <a href={mission.related.href}>
                  {mission.related.label}
                  <ArrowRight size={15} aria-hidden="true" />
                </a>
              )}
            </footer>
          </article>
        )}
      </div>
    </section>
  )
}
