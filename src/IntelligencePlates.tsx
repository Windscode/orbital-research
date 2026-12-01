import { useId, useState } from 'react'
import { Antenna, BookOpen, CalendarDays, ScanLine } from 'lucide-react'
import type { Briefing } from './types'
import { assetUrl } from './assetUrl'
import { intelligenceSources, sourceRoles } from './intelligenceLibrary'
import bulletin from '../research/mission-bulletins-v20.json'

export const dateOf = (b: Briefing) => b.publishedOn || b.date
const sourceOf = (key: string) =>
  bulletin.sources[key as keyof typeof bulletin.sources]
const channels = [
  {
    id: 'pair',
    label: '双幅对照',
    note: '左为可见光，右为热红外。右图用伪彩色显示热辐射差异。',
  },
  {
    id: 'afc',
    label: 'AFC 可见光',
    note: '可见光记录表面反射的阳光。观察大星体左侧的明亮区域，以及小卫星的受光边缘。',
  },
  {
    id: 'tiri',
    label: 'TIRI 热红外',
    note: '热红外图里，小卫星的阴影侧仍有信号。发布图没有温度色标，颜色只能作相对比较。',
  },
]
export function ObservationFront({
  briefings,
  onRead,
}: {
  briefings: Briefing[]
  onRead: (b: Briefing) => void
}) {
  const mission = bulletin.missions.find((m) => m.id === 'hera')
  const image = mission?.image,
    brief = briefings.find((b) => b.id === mission?.briefing)
  const [channel, setChannel] = useState(0)
  if (!image || !brief || !mission) return null
  const source = sourceOf(image.source)
  const active = channels[channel]
  return (
    <section className="id-front" aria-label="Hera 观测影像">
      <figure className="id-front-plate">
        <div className="id-instrument-head">
          <span>
            <ScanLine size={15} /> HERA / AFC + TIRI
          </span>
          <time dateTime="2026-11-09">2026.11.09</time>
        </div>
        <div
          className={'id-instrument-frame channel-' + active.id}
          aria-live="polite"
        >
          <div className="id-instrument-window">
            <img
              src={assetUrl(image.src)}
              width={image.width}
              height={image.height}
              alt={
                channel === 0
                  ? image.alt
                  : active.label + '通道中所见的 Didymos 和 Dimorphos'
              }
            />
          </div>
        </div>
        <div
          className="id-instrument-controls"
          role="group"
          aria-label="切换观测波段"
        >
          {channels.map((c, i) => (
            <button
              type="button"
              key={c.id}
              onClick={() => setChannel(i)}
              aria-pressed={channel === i}
            >
              {c.label}
            </button>
          ))}
        </div>
        <figcaption>
          <span aria-live="polite">{active.note}</span>
          <a href={source.url} target="_blank" rel="noreferrer">
            图像 © {image.credit}
          </a>
        </figcaption>
      </figure>
      <div className="id-front-story">
        <div className="id-section-label">
          <i /> 任务观察 <span>/ 行星成像</span>
        </div>
        <h2>
          Hera 镜头下的
          <br />
          双小行星
        </h2>
        <p>
          同一对小行星，两台仪器在相隔 11 秒的时间里各拍下一帧。Dimorphos
          在阳光下显出的轮廓，和热红外图里并不相同。
        </p>
        <dl>
          <div>
            <dt>成像日期</dt>
            <dd>11 月 9 日</dd>
          </div>
          <div>
            <dt>任务通报</dt>
            <dd>11 月 25 日</dd>
          </div>
        </dl>
        <div className="id-front-actions">
          <button onClick={() => onRead(brief)}>
            <BookOpen size={16} /> 阅读观测记录
          </button>
          <a href="#/intelligence?view=missions&mission=hera">任务沿革</a>
        </div>
      </div>
    </section>
  )
}

export function ArchiveCalendar({
  briefings,
  period,
  choose,
}: {
  briefings: Briefing[]
  period: string
  choose: (p: string) => void
}) {
  const months = Array.from({ length: 12 }, (_, i) =>
    String(i + 1).padStart(2, '0'),
  )
  const counts = new Map<string, number>()
  for (const b of briefings) {
    const month = dateOf(b).slice(0, 7)
    counts.set(month, (counts.get(month) || 0) + 1)
  }
  const years = [...new Set(briefings.map((b) => dateOf(b).slice(0, 4)))]
    .sort()
    .reverse()
  return (
    <aside className="id-calendar" aria-label="按情报发布年月筛选">
      <div className="id-subhead">
        <CalendarDays size={17} />
        <h3>发布月历</h3>
      </div>
      <p>按来源发布日期统计本站收录篇数。</p>
      <div className="id-cal-axis" aria-hidden="true">
        <span />
        {months.map((m) => (
          <small key={m}>{Number(m)}</small>
        ))}
      </div>
      {years.map((y) => (
        <div className="id-cal-row" key={y}>
          <button
            className="id-cal-year"
            aria-pressed={period === y}
            onClick={() => choose(period === y ? '' : y)}
            aria-label={y + ' 年全部简报'}
          >
            {y}
          </button>
          {months.map((m) => {
            const id = y + '-' + m,
              count = counts.get(id) || 0
            return (
              <button
                key={id}
                type="button"
                disabled={!count}
                className="id-cal-month"
                data-tone={
                  count < 1
                    ? 'none'
                    : count < 3
                      ? 'light'
                      : count < 6
                        ? 'medium'
                        : 'dense'
                }
                aria-label={y + ' 年 ' + Number(m) + ' 月，' + count + ' 篇'}
                title={y + ' 年 ' + Number(m) + ' 月 · ' + count + ' 篇'}
                aria-pressed={period === id}
                onClick={() => choose(period === id ? '' : id)}
              >
                {count || '·'}
              </button>
            )
          })}
        </div>
      ))}
      <div className="id-cal-footer">
        <span>
          {period
            ? period.replace('-', ' / ') + ' 已选'
            : '选择年份或有记录的月份'}
        </span>
        <button disabled={!period} onClick={() => choose('')}>
          全部日期
        </button>
      </div>
    </aside>
  )
}

const typeOrder = [
  '机构与任务',
  '企业与工程',
  '软件与数据',
  '论文与学术',
  '专业媒体',
]
const roleOrder = ['index', 'official', 'research', 'release', 'reporting']
const colors = ['#78d1cd', '#ed9a74', '#93adc9', '#a9a3dc', '#b9c99e']
function bands(ids: string[], count: (key: string) => number) {
  const total = intelligenceSources.length,
    space = 14
  const scale = (204 - (ids.length - 1) * space) / total
  let y = 9
  return ids.map((id) => {
    const n = count(id),
      height = n * scale,
      band = { id, start: y, height, count: n }
    y += height + space
    return band
  })
}
const types = bands(
  typeOrder,
  (t) => intelligenceSources.filter((s) => s.type === t).length,
)
const roles = bands(
  roleOrder,
  (r) => intelligenceSources.filter((s) => s.evidenceRole === r).length,
)
function routes() {
  const rightY = roles.map((r) => r.start)
  return types.flatMap((t, ti) => {
    let leftY = t.start
    return roles.flatMap((r, ri) => {
      const n = intelligenceSources.filter(
        (s) => s.type === t.id && s.evidenceRole === r.id,
      ).length
      if (!n) return []
      const h = (t.height * n) / t.count,
        l = leftY,
        y = rightY[ri]
      leftY += h
      rightY[ri] += h
      return [
        {
          left: t.id,
          right: r.id,
          count: n,
          color: colors[ti],
          path: `M 0 ${l} C 76 ${l},104 ${y},180 ${y} v ${h} C 105 ${y + h},76 ${l + h},0 ${l + h} Z`,
        },
      ]
    })
  })
}
const flows = routes()
export function SourceFlow({
  type,
  role,
  choose,
}: {
  type: string
  role: string
  choose: (type: string, role: string) => void
}) {
  const label = useId()
  const resolve = (key: string) => sourceRoles[key] || key
  const [hover, setHover] = useState<{ left?: string; right?: string } | null>(
    null,
  )
  const picked = flows
    .filter(
      (f) =>
        (type === '全部' || f.left === type) && (!role || f.right === role),
    )
    .reduce((sum, f) => sum + f.count, 0)
  return (
    <section className="id-flow" aria-labelledby={label}>
      <div className="id-flow-intro">
        <span>
          <Antenna size={16} /> SOURCE DIRECTORY
        </span>
        <h2 id={label}>情报来源图谱</h2>
        <p>顺着色带，从发布主体找到证据用途。带宽表示收录的来源数。</p>
        <div className="id-flow-readout" aria-live="polite">
          <strong>{picked}</strong>
          <span>
            {type === '全部' && !role ? '个已编目来源' : '个来源符合图中选择'}
          </span>
        </div>
        <button
          className="id-flow-reset"
          disabled={type === '全部' && !role}
          onClick={() => choose('全部', '')}
        >
          重置图中选择
        </button>
      </div>
      <div className="id-flow-figure">
        <div className="id-flow-caption">
          <span>发布类型</span>
          <span>证据用途</span>
        </div>
        <div className="id-flow-map">
          <div className="id-flow-labels left">
            {types.map((t, i) => (
              <button
                type="button"
                key={t.id}
                aria-pressed={type === t.id}
                style={{
                  top: ((t.start + t.height / 2) / 222) * 100 + '%',
                  borderColor: colors[i],
                }}
                onMouseEnter={() => setHover({ left: t.id })}
                onMouseLeave={() => setHover(null)}
                onClick={() =>
                  choose(
                    type === t.id ? '全部' : t.id,
                    role &&
                      flows.some((f) => f.left === t.id && f.right === role)
                      ? role
                      : '',
                  )
                }
              >
                {t.id}
                <b>{t.count}</b>
              </button>
            ))}
          </div>
          <svg
            className="id-flow-ribbons"
            viewBox="0 0 180 222"
            preserveAspectRatio="none"
            role="group"
            aria-label="来源类型与用途交叉筛选"
          >
            {flows.map((f) => {
              const selected =
                  (!role || role === f.right) &&
                  (type === '全部' || f.left === type),
                emphasized =
                  !hover ||
                  ((!hover.left || hover.left === f.left) &&
                    (!hover.right || hover.right === f.right))
              const name =
                f.left + ' · ' + resolve(f.right) + '，' + f.count + ' 个来源'
              const pick = () =>
                choose(
                  type === f.left && role === f.right ? '全部' : f.left,
                  type === f.left && role === f.right ? '' : f.right,
                )
              return (
                <path
                  key={f.left + f.right}
                  d={f.path}
                  fill={f.color}
                  opacity={selected && emphasized ? 0.86 : 0.19}
                  role="button"
                  tabIndex={0}
                  aria-label={name}
                  aria-pressed={type === f.left && role === f.right}
                  onClick={pick}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      pick()
                    }
                  }}
                  onMouseEnter={() =>
                    setHover({ left: f.left, right: f.right })
                  }
                  onMouseLeave={() => setHover(null)}
                >
                  <title>{name}</title>
                </path>
              )
            })}
          </svg>
          <div className="id-flow-labels right">
            {roles.map((r) => (
              <button
                key={r.id}
                aria-pressed={role === r.id}
                style={{ top: ((r.start + r.height / 2) / 222) * 100 + '%' }}
                onMouseEnter={() => setHover({ right: r.id })}
                onMouseLeave={() => setHover(null)}
                onClick={() =>
                  choose(
                    flows.some((f) => f.left === type && f.right === r.id)
                      ? type
                      : '全部',
                    role === r.id ? '' : r.id,
                  )
                }
              >
                {resolve(r.id)}
                <b>{r.count}</b>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
