import { lazy, Suspense } from 'react'
import updates from '../research/document-revisions-v29.json'
import type { ArticleProps } from './ReaderArticle'
import SourceLinks from './SourceLinks'
import type { Resource } from './types'
import { ArrowUpRight, BookOpen, ExternalLink } from 'lucide-react'
import DataStudyLink from './DataStudyLink'
import WorkedExampleLinks from './WorkedExampleLinks'
import UsageEvidence from './UsageEvidence'
import ToolReview from './ToolReview'
import { comparisons } from './softwareComparisons'
import { fieldHref, fieldNoteFor } from './softwareFieldIndex'
import './software-field.css'

const MessageCheck = lazy(() =>
  import('./standards/FieldChecks').then((m) => ({ default: m.MessageCheck })),
)
const SimulationCheck = lazy(() =>
  import('./standards/FieldChecks').then((m) => ({
    default: m.SimulationCheck,
  })),
)
function FieldNoteEntry({ id }: { id: string }) {
  const note = fieldNoteFor(id)
  return note ? (
    <a className="field-entry" href={fieldHref(id)}>
      <BookOpen size={17} />
      <span>
        <small>工程实例</small>
        <strong>{note.caseTitle}</strong>
      </span>
    </a>
  ) : null
}
export function ResourceExtras({
  resource,
  resources,
  onRead,
}: {
  resource: Resource
  resources: Pick<Resource, 'id' | 'title'>[]
  onRead: (r: Pick<Resource, 'id'>) => void
}) {
  return (
    <>
      <FieldNoteEntry id={resource.id} />
      {['astropy-fits', 'pds4-tools'].includes(resource.id) && (
        <a className="field-entry" href="#/home?exposure=6&view=pixels">
          <span>
            <small>实际归档样本</small>
            <strong>逐像元读取 SamCam 的 FITS 与 PDS4 标签</strong>
          </span>
        </a>
      )}
      <DataStudyLink kind="resourceIds" id={resource.id} />
      <WorkedExampleLinks kind="resourceIds" id={resource.id} />
      {resource.inputs && (
        <>
          <h2>输入与输出</h2>
          <div className="tool-io-detail">
            <div>
              <span>INPUT</span>
              <p>{resource.inputs}</p>
            </div>
            <div>
              <span>OUTPUT</span>
              <p>{resource.outputs}</p>
            </div>
          </div>
        </>
      )}
      {resource.limitations && (
        <div className="research-callout">
          <span>适用边界与选型注意</span>
          <p>{resource.limitations}</p>
        </div>
      )}
      {!!resource.usageEvidence?.length && (
        <UsageEvidence items={resource.usageEvidence} />
      )}
      {!!resource.starterWorkflow?.length && (
        <>
          <h2>最小上手流程</h2>
          {resource.starterWorkflowStatus && (
            <p className="reader-footnote">{resource.starterWorkflowStatus}</p>
          )}
          <ol className="tool-start-workflow">
            {resource.starterWorkflow.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {resource.starterWorkflowSources?.map((s) => (
            <p className="reader-footnote" key={s.url}>
              <a href={s.url} target="_blank" rel="noreferrer">
                {s.title} ↗
              </a>
            </p>
          ))}
        </>
      )}
      {!!resource.selectionQuestions?.length && (
        <>
          <h2>工具选型条件</h2>
          <ul className="selection-questions">
            {resource.selectionQuestions.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </>
      )}
      {!!resource.alternatives?.length && (
        <div className="reader-related">
          <span>相邻工具与替代路线（不代表能力完全等价）</span>
          <div>
            {resource.alternatives.map((name) => {
              const other = resources.find(
                (r) =>
                  r.id === name || r.title.toLowerCase() === name.toLowerCase(),
              )
              return other ? (
                <button key={name} onClick={() => onRead(other)}>
                  {other.title}
                  <ArrowUpRight size={12} />
                </button>
              ) : (
                <span className="alternative-label" key={name}>
                  {name}
                </span>
              )
            })}
          </div>
        </div>
      )}
    </>
  )
}
export default function ResourceArticle({
  detail,
  data,
  setDetail,
}: ArticleProps) {
  if (detail.kind !== 'resource') return null
  const resources = Object.values(data.references).filter(
    (r) => r.kind === 'resource',
  )
  const update = updates.find((r) => r.id === detail.item.id)
  const comparison = comparisons.find((c) => c.tools.includes(detail.item.id))
  return (
    <>
      <span className="eyebrow">TOOL SELECTION / {detail.item.kind}</span>
      <h1>{detail.item.title}</h1>
      <p className="reader-lead">{detail.item.summary}</p>
      <div className="reader-actions">
        <a
          className="button primary"
          href={detail.item.url}
          target="_blank"
          rel="noreferrer"
        >
          访问官方项目
          <ExternalLink size={15} />
        </a>
        <a
          className="button secondary"
          href={detail.item.docsUrl}
          target="_blank"
          rel="noreferrer"
        >
          {update ? '阅读勘误版' : '阅读文档'}
          <ArrowUpRight size={15} />
        </a>
        {comparison && (
          <a
            className="button secondary"
            href={
              '#/resources?view=compare&compare=' + comparison.tools.join(',')
            }
          >
            {comparison.title} · 工具对照 <ArrowUpRight size={15} />
          </a>
        )}
      </div>
      <div className="resource-facts">
        <div>
          <span>研究领域</span>
          <strong>{detail.item.category}</strong>
        </div>
        <div>
          <span>语言 / 接口</span>
          <strong>{detail.item.language}</strong>
        </div>
        <div>
          <span>许可</span>
          <strong>{detail.item.license}</strong>
        </div>
        <div>
          <span>条目更新</span>
          <strong>{detail.item.verifiedOn}</strong>
        </div>
      </div>
      <ToolReview key={detail.item.id} id={detail.item.id} />
      <h2>功能与适用范围</h2>
      <div className="reader-prose">
        {detail.item.details
          .split('\n')
          .filter(Boolean)
          .map((p, i) => (
            <p key={i}>{p}</p>
          ))}
      </div>
      {detail.item.id === 'ccsds-standards' && (
        <Suspense fallback={<p role="status">正在读取勘误说明…</p>}>
          <MessageCheck />
          <a
            className="field-entry"
            href="#/research?view=oem&case=shared&t=150&method=linear"
          >
            <BookOpen size={17} />
            <span>
              <small>OEM · 轨道数据交换</small>
              <strong>试读两段星历，定位查询的样本</strong>
            </span>
          </a>
        </Suspense>
      )}
      {detail.item.id === 'ecss' && (
        <Suspense fallback={<p role="status">正在读取调度实验…</p>}>
          <SimulationCheck />
        </Suspense>
      )}
      <div className="tags">
        {detail.item.tags.map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
      <ResourceExtras
        resource={detail.item}
        resources={resources}
        onRead={(r) => setDetail({ kind: 'resource', item: r })}
      />
      <SourceLinks
        sources={[
          { title: detail.item.sourceTitle, url: detail.item.url },
          {
            title: update?.label || '官方文档与使用说明',
            url: detail.item.docsUrl,
          },
        ]}
      />
    </>
  )
}
