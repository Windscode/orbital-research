import { lazy } from 'react'
import { ArrowUpRight } from 'lucide-react'
import type { Detail, Vehicle } from './types'
import type { ResearchCatalog } from './catalog'
import type { ReaderTarget } from './reading'
import AboutResearch from './AboutResearch'
import ReaderRoutes from './ReaderRoutes'
const LessonArticle = lazy(() => import('./LessonArticle'))
const ResourceArticle = lazy(() => import('./ResourceArticle'))
const VehicleArticle = lazy(() => import('./VehicleArticle'))
const BriefingArticle = lazy(() => import('./BriefingArticle'))

export interface ArticleProps {
  detail: Detail
  data: ResearchCatalog
  setDetail: (d: ReaderTarget) => void
  openModel: (v: Vehicle, part?: string, assembly?: string) => void
  go: (page: string) => void
  onPlan: (id: string) => void
}
export default function ReaderArticle(props: ArticleProps) {
  const {
    detail,
    data: { dossiers, workflows },
    go,
    onPlan,
  } = props
  if (detail.kind === 'about') return <AboutResearch />
  return (
    <>
      {detail.kind === 'lesson' ? (
        <LessonArticle {...props} />
      ) : detail.kind === 'briefing' ? (
        <BriefingArticle {...props} />
      ) : detail.kind === 'vehicle' ? (
        <VehicleArticle {...props} />
      ) : (
        <ResourceArticle {...props} />
      )}
      <ReaderRoutes id={detail.item.id} references={props.data.references} />
      {workflows.some((w) =>
        [...w.lessonIds, ...w.resourceIds, ...w.vehicleIds].includes(
          detail.item.id,
        ),
      ) && (
        <section className="reader-programs">
          <h2>关联研究方案</h2>
          <p>沿着输入约定、研究步骤和结果检查继续探索。</p>
          {workflows
            .filter((w) =>
              [...w.lessonIds, ...w.resourceIds, ...w.vehicleIds].includes(
                detail.item.id,
              ),
            )
            .map((w) => (
              <button
                key={w.id}
                onClick={() => {
                  onPlan(w.id)
                  go(`resources?plan=${w.id}`)
                  window.scrollTo({ top: 0 })
                }}
              >
                <span>
                  <small>{w.code}</small>
                  <strong>{w.shortTitle}</strong>
                </span>
                <ArrowUpRight size={18} />
              </button>
            ))}
        </section>
      )}
      {dossiers.some((d) =>
        [
          ...d.lessonIds,
          ...d.resourceIds,
          ...d.vehicleIds,
          ...d.briefingIds,
        ].includes(detail.item.id),
      ) && (
        <section className="reader-programs">
          <h2>相关研究专题</h2>
          <p>查看模型层级、数据检查和跨学科研究步骤。</p>
          {dossiers
            .filter((d) =>
              [
                ...d.lessonIds,
                ...d.resourceIds,
                ...d.vehicleIds,
                ...d.briefingIds,
              ].includes(detail.item.id),
            )
            .map((d) => (
              <button key={d.id} onClick={() => go(`research?topic=${d.id}`)}>
                <span>
                  <small>{d.code}</small>
                  <strong>{d.title}</strong>
                </span>
                <ArrowUpRight size={18} />
              </button>
            ))}
        </section>
      )}
    </>
  )
}
