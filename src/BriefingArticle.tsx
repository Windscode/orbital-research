import { lazy, Suspense } from 'react'
import type { ArticleProps } from './ReaderArticle'
import SourceLinks from './SourceLinks'
import { ArrowUpRight, Crosshair } from 'lucide-react'
const CoverComparison = lazy(()=>import('./bepi/CoverComparison'))
const BriefingArchiveGuide = lazy(() => import('./BriefingArchiveGuide'))
const OrekitBuildCheck = lazy(() => import('./OrekitBuildCheck'))
const TerraProductPair = lazy(() => import('./TerraProductPair'))
const GaiaReleaseRecord = lazy(() => import('./GaiaReleaseRecord'))
const BennuSamples = lazy(() => import('./BennuSamples'))
const formatDate = (date: string) => date.replaceAll('-', '.')
export default function BriefingArticle({
  detail,
  data,
  setDetail,
}: ArticleProps) {
  if (detail.kind !== 'briefing') return null

  return (
    <>
      <span className="eyebrow">
        任务记录　/ {detail.item.category} ·{' '}
        {formatDate(detail.item.date)}
      </span>
      <h1>{detail.item.title}</h1>
      <p className="reader-lead">{detail.item.summary}</p>
      <div className="briefing-evidence-dates">
        <div>
          <span>来源发布日期</span>
          <strong>
            {formatDate(detail.item.publishedOn || detail.item.date)}
          </strong>
        </div>
        {detail.item.scheduled && (
          <div>
            <span>{detail.item.scheduled.label}</span>
            <strong>{formatDate(detail.item.scheduled.date)}</strong>
          </div>
        )}
        {detail.item.eventDate !== undefined && (
          <div>
            <span>事件日期</span>
            <strong>
              {detail.item.eventDate
                ? formatDate(detail.item.eventDate)
                : '来源未明确'}
            </strong>
          </div>
        )}
        {detail.item.verifiedOn && (
          <div>
            <span>本站核查</span>
            <strong>{formatDate(detail.item.verifiedOn)}</strong>
          </div>
        )}
        {(detail.item.eventDateNote || detail.item.dateNote) && (
          <p>{detail.item.eventDateNote || detail.item.dateNote}</p>
        )}
      </div>
      {['bepi-mosif','bepi-separation'].includes(detail.item.id)&&<Suspense fallback={<p role="status">载入两次装配状态…</p>}><CoverComparison/></Suspense>}
      {detail.item.id === 'orekit-14-jvm' && (
        <Suspense fallback={<p>读取两版类文件清单…</p>}>
          <OrekitBuildCheck />
        </Suspense>
      )}
      {detail.item.id === 'gaia-dr4-release' && <GaiaReleaseRecord />}
      {detail.item.id === 'bennu-sample-ledger' && (
        <Suspense fallback={<p>正在打开馆藏图版…</p>}>
          <BennuSamples />
        </Suspense>
      )}
      {detail.item.id === 'voyager-one-light-day' && (
        <section className="data-reading-link">
          <span>JPL Horizons 地心星历</span>
          <p>逐时对照两张表，查看原始分钟列和 13 组读数。</p>
          <a href="#/lab?experiment=light-time">
            打开光行时实验 <ArrowUpRight size={15} />
          </a>
        </section>
      )}
      {detail.item.id === 'swift-science-mission-end-2026' && (
        <Suspense fallback={<p>正在加载观测包说明…</p>}>
          <BriefingArchiveGuide />
        </Suspense>
      )}
      <h2>技术进展与研究背景</h2>
      <div className="reader-prose">
        <p>{detail.item.analysis}</p>
      </div>
      <div className="research-callout exercise">
        <span>
          <Crosshair size={15} /> 研究用途与后续资料
        </span>
        <p>{detail.item.implication}</p>
      </div>
      {['terra-data-transition', 'modis-last-day'].includes(detail.item.id) && (
        <Suspense fallback={<p>正在打开颗粒记录…</p>}>
          <TerraProductPair />
        </Suspense>
      )}
      {detail.item.technicalNotes?.map((note) => (
        <section className="reader-prose" key={note.title}>
          <h2>{note.title}</h2>
          <p>{note.detail}</p>
          {note.sources && (
            <div className="briefing-note-sources">
              {note.sources.map((s) => (
                <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
                  {s.title} ↗
                </a>
              ))}
            </div>
          )}
        </section>
      ))}
      <div className="tags">
        {detail.item.tags.map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
      {!!detail.item.relatedResources?.length && (
        <div className="reader-related">
          <span>相关工具与数据</span>
          <div>
            {detail.item.relatedResources.map((id) => {
              const r = data.references[id]
              return r?.kind === 'resource' ? (
                <button
                  key={id}
                  onClick={() => setDetail({ kind: 'resource', item: { id } })}
                >
                  {r.title}
                  <ArrowUpRight size={12} />
                </button>
              ) : null
            })}
          </div>
        </div>
      )}
      <SourceLinks
        sources={[detail.item.source, ...(detail.item.additionalSources || [])]}
      />
      <p className="reader-footnote">
        以上是基于公开资料的研究解读。原始事件、数据版本与适用范围以所链接的一手来源为准。
      </p>
    </>
  )
}
