import { useState } from 'react'
import report from '../research/source-access-v19.json'
import type { IntelligenceSource } from './intelligenceLibrary'

const entries = report.entries
const openCount = entries.filter((x) => x.outcome === 'opened').length
const apiCount = entries.filter((x) => x.outcome === 'api').length
const inspectCount = entries.filter((x) => x.outcome === 'inspect').length
const corrected: Record<string, string> = {
  'rocket-lab': '改为企业现行更新目录，12 月 23 日的发射稿可从目录进入。',
  'orekit-news':
    '本次批量检查遇到访问验证。已另行查阅项目公告和 Maven Central 的构建清单。',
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
export default function SourceAccessReview({
  sources,
  select,
}: {
  sources: IntelligenceSource[]
  select: (id: string) => void
}) {
  const [view, setView] = useState<'inspect' | 'fixed'>('inspect')
  const items = sources.filter((s) =>
    view === 'fixed'
      ? !!corrected[s.id]
      : entries.some((e) => e.id === s.id && e.outcome === 'inspect'),
  )
  return (
    <details className="source-review-log">
      <summary>
        入口巡查{' '}
        <span>
          {report.checkedOn} · {entries.length} 个入口
        </span>
      </summary>
      <p>
        从登记地址直接读取，{openCount} 个返回网页标题，{apiCount}{' '}
        个通过数据接口格式检查，{inspectCount}{' '}
        个需要进一步复核。访问受限的期刊和数据服务仍保留在目录里。每篇文章引用的具体材料另有核查记录。
      </p>
      <div className="source-review-switch">
        <button
          aria-pressed={view === 'inspect'}
          onClick={() => setView('inspect')}
        >
          待复核 · {inspectCount}
        </button>
        <button
          aria-pressed={view === 'fixed'}
          onClick={() => setView('fixed')}
        >
          先前修正 · {Object.keys(corrected).length}
        </button>
      </div>
      <ul>
        {items.map((s) => (
          <li key={s.id}>
            <button onClick={() => select(s.id)}>{s.name}</button>
            <span>
              {view === 'fixed'
                ? corrected[s.id]
                : resultText(entries.find((e) => e.id === s.id)!)}
            </span>
          </li>
        ))}
      </ul>
    </details>
  )
}
