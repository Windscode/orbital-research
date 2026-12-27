import { useState } from 'react'
import report from '../research/source-access-v19.json'
import {
  type IntelligenceSource,
  readableEntry,
  verificationLabels,
} from './intelligenceLibrary'
import { ArrowUpRight, ArrowRight } from 'lucide-react'

const entries = report.entries
const openCount = entries.filter((x) => x.outcome === 'opened').length
const apiCount = entries.filter((x) => x.outcome === 'api').length
const inspectCount = entries.filter((x) => x.outcome === 'inspect').length
const corrected: Record<string, string> = {
  'rocket-lab': '改为企业现行更新目录，12 月 23 日的发射稿可从目录进入。',
  'orekit-news': '前次可读项目公告。本次改从 Maven Central 核对构建清单。',
  'esa-news': '旧新闻稿入口转到了媒体活动预告，现指向任务新闻。',
  jaxa: '旧页面依赖脚本跳转，现直接打开年度发布目录。',
  nssc: '旧域名未返回页面，现指向国家空间科学中心正在更新的主页。',
}
function resultText(entry: (typeof entries)[number]) {
  if (entry.outcome === 'api') return '已核对数据接口的条目编号与标题字段'
  if (entry.outcome === 'opened') return '已读取页面标题'
  if (entry.code === 200) return '标题缺失或返回验证页，需另行复核'
  if (entry.code === 429) return '站点限制了访问频率（429）'
  if (entry.code === 403) return '站点限制直接读取（403）'
  return entry.code ? '此次请求返回 HTTP ' + entry.code : '此次请求未取得页面'
}
export function AccessLine({ id }: { id: string }) {
  const entry = entries.find((x) => x.id === id)
  return entry ? (
    <div className="source-check-line">
      <strong>
        {report.checkedOn} · {resultText(entry)}
      </strong>
      {entry.outcome === 'opened' && entry.title && (
        <small lang="und">{entry.title}</small>
      )}
      {corrected[id] && <p>{corrected[id]}</p>}
    </div>
  ) : null
}
const furtherReading: Record<string, [string, string]> = {
  'ccsds-publications': [
    '核对两段 OEM 的可用区间',
    '#/knowledge?read=lesson%2Forbit-data-messages',
  ],
  ecss: ['查看 ECSS 的应用范围', '#/resources?read=resource%2Fecss'],
  'orekit-news': ['查看 Orekit 选型说明', '#/resources?read=resource%2Forekit'],
  'freeflyer-help': [
    '查看 FreeFlyer 工作流程',
    '#/resources?read=resource%2Ffreeflyer',
  ],
  'lroc-instrument': [
    '读着陆区图上的阴影',
    '#/project?section=lunar-eclipse&look=shadow',
  ],
  'swedish-space-physics': ['查看 NILS 的能谱', '#/research?view=nils'],
  'swedish-national-data-service': ['查看 NILS 的能谱', '#/research?view=nils'],
  'esa-psa': ['读火星快车 HRSC 影像', '#/research?view=hrsc'],
}
export function SourceEvidence({ source: s }: { source: IntelligenceSource }) {
  const visit = furtherReading[s.id]
  return (
    <section className="source-evidence" aria-label="具体材料与核查范围">
      <h3>{readableEntry(s) ? '查到的材料' : '主入口以外的查阅途径'}</h3>
      <p>{s.verification.note}</p>
      <div>
        {s.verification.links?.map((l) => (
          <a key={l.url} href={l.url} target="_blank" rel="noreferrer">
            <span>{l.label}</span>
            <small>{l.scope}</small>
            <ArrowUpRight size={15} />
          </a>
        ))}
      </div>
      <p>{s.accessNote}</p>
      {visit && (
        <a className="source-onward" href={visit[1]}>
          {visit[0]}
          <ArrowRight size={15} />
        </a>
      )}
    </section>
  )
}
export default function SourceAccessReview({
  sources,
  select,
}: {
  sources: IntelligenceSource[]
  select: (id: string) => void
}) {
  const [view, setView] = useState<'available' | 'partial' | 'fixed'>('partial')
  const rechecked = sources.filter((s) => s.verification.links)
  const partial = rechecked.filter((s) => !readableEntry(s))
  const available = rechecked.filter(readableEntry)
  const fixed = sources.filter((s) => corrected[s.id])
  const items = { partial, available, fixed }[view]
  return (
    <details className="source-review-log">
      <summary>
        入口巡查{' '}
        <span>
          {report.checkedOn} · {entries.length} 个入口
        </span>
      </summary>
      <p>
        自动巡查读到 {openCount} 个页面标题，核对了 {apiCount} 个数据接口，另有{' '}
        {inspectCount} 个入口需查证。随后逐个查看这 {inspectCount} 个入口和{' '}
        {rechecked.length - inspectCount}{' '}
        个以往阅读受限的入口。以下记录分开说明主入口和具体材料的可读范围。
      </p>
      <div
        className="source-review-switch"
        role="group"
        aria-label="选择巡查记录"
      >
        {(
          [
            ['partial', '阅读有限', partial],
            ['available', '栏目或正文可读', available],
            ['fixed', '先前修正', fixed],
          ] as const
        ).map(([key, title, group]) => (
          <button
            key={key}
            aria-pressed={view === key}
            onClick={() => setView(key)}
          >
            {title} · {group.length}
          </button>
        ))}
      </div>
      <ul>
        {items.map((s) => (
          <li key={s.id}>
            <button onClick={() => select(s.id)}>{s.name}</button>
            <span>
              {view === 'fixed'
                ? corrected[s.id]
                : verificationLabels[s.verification.method] +
                  ' · ' +
                  s.verification.links?.map((l) => l.label).join('、')}
            </span>
          </li>
        ))}
      </ul>
    </details>
  )
}
