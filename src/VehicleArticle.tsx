import { lazy, Suspense } from 'react'
import type { ArticleProps } from './ReaderArticle'
import SourceLinks from './SourceLinks'
import { ArrowUpRight, ExternalLink, Box } from 'lucide-react'
import type { Vehicle } from './types'
import audit from '../research/vehicle-audit-v26.json'
import DataStudyLink from './DataStudyLink'
import WorkedExampleLinks from './WorkedExampleLinks'
import ApolloMassNote from './ApolloMassNote'
import { agencyCollection, objectAddress } from './agencyData'
import VehicleModelRecord from './VehicleModelRecord'
import { VehicleMedia } from './VisualMedia'
const HubbleServicingStudy = lazy(() => import('./HubbleServicingStudy'))
const RosettaFieldStudy = lazy(() => import('./RosettaFieldStudy'))
const VoyagerPlasmaStudy = lazy(() => import('./VoyagerPlasmaStudy'))
const VikingCameraStudy = lazy(() => import('./VikingCameraStudy'))
export function VehicleResearch({ vehicle }: { vehicle: Vehicle }) {
  return (
    <>
      {vehicle.id === 'apollo-csm' && <ApolloMassNote />}
      <DataStudyLink kind="vehicleIds" id={vehicle.id} />
      <WorkedExampleLinks kind="vehicleIds" id={vehicle.id} />
      {!!vehicle.dataProducts?.length && (
        <>
          <h2>公开数据产品</h2>
          <div className="vehicle-data-products">
            {vehicle.dataProducts.map((data) => (
              <a
                key={data.url + data.name}
                href={data.url}
                target="_blank"
                rel="noreferrer"
              >
                <strong>
                  {data.name}
                  <ArrowUpRight size={15} />
                </strong>
                <p>{data.description}</p>
              </a>
            ))}
          </div>
        </>
      )}
      {!!vehicle.studyQuestions?.length && (
        <>
          <h2>仿真研究问题</h2>
          <ol className="vehicle-study-questions">
            {vehicle.studyQuestions.map((question) => (
              <li key={question}>{question}</li>
            ))}
          </ol>
        </>
      )}
    </>
  )
}
export function VehicleExtras({
  vehicle,
  onModel,
}: {
  vehicle: Vehicle
  onModel: (v: Vehicle, part?: string) => void
}) {
  return (
    <>
      {vehicle.id === 'osiris-rex' && (
        <div className="agency-record-entry">
          <a href="#/home?exposure=6">SamCam 接触前后两幅曝光</a>
          <a href="#/home?exposure=6&view=pixels">读取接触前的 FITS 像元</a>
        </div>
      )}
      {agencyCollection.entries.some((m) => m.id === vehicle.id) && (
        <a className="field-entry" href={objectAddress(vehicle.id)}>
          <Box size={16} />
          <span>
            <small>NASA 3D Resources</small>
            <strong>对读机构原模</strong>
          </span>
        </a>
      )}
      {vehicle.id === 'voyager-1' ? (
        <Suspense fallback={<p>正在打开旅行者频谱资料…</p>}>
          <VoyagerPlasmaStudy onPart={(part) => onModel(vehicle, part)} />
        </Suspense>
      ) : vehicle.id === 'hubble' ? (
        <Suspense fallback={<p>正在加载哈勃维修记录…</p>}>
          <HubbleServicingStudy onModel={() => onModel(vehicle)} />
        </Suspense>
      ) : vehicle.id === 'rosetta' ? (
        <Suspense fallback={<p>正在读取菲莱观测影像…</p>}>
          <RosettaFieldStudy />
        </Suspense>
      ) : vehicle.id === 'viking-1-lander' ? (
        <Suspense fallback={<p>正在读取着陆相机扫描…</p>}>
          <VikingCameraStudy onModel={(part) => onModel(vehicle, part)} />
        </Suspense>
      ) : (
        <VehicleMedia vehicle={vehicle} />
      )}
      {vehicle.model && vehicle.id !== 'hubble' && (
        <button className="reader-model-entry" onClick={() => onModel(vehicle)}>
          <span className="reader-model-icon">
            <Box size={34} strokeWidth={1} />
          </span>
          <span>
            <strong>打开 {vehicle.name} 的三维结构研究</strong>
            <small>正交视图 · 三向剖切 · 隐藏部件 · 构型依据 · GLB 下载</small>
          </span>
          <ArrowUpRight size={22} />
        </button>
      )}
      <VehicleModelRecord vehicle={vehicle} />
      {!!vehicle.history?.length && (
        <>
          <h2>任务背景与技术脉络</h2>
          <div className="reader-prose">
            {vehicle.history.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
        </>
      )}
      {!!vehicle.systems?.length && (
        <>
          <h2>系统组成与功能</h2>
          <div className="vehicle-systems">
            {vehicle.systems.map((s, i) => (
              <article key={s.name}>
                <div>
                  <span className="mono">{String(i + 1).padStart(2, '0')}</span>
                  <h3>{s.name}</h3>
                  <span className="pill">{s.evidence}</span>
                </div>
                <p>{s.function}</p>
                <a href={s.sourceUrl} target="_blank" rel="noreferrer">
                  功能与结构来源
                  <ExternalLink size={12} />
                </a>
              </article>
            ))}
          </div>
        </>
      )}
    </>
  )
}
const VehicleInference = lazy(() => import('./VehicleInference'))
export default function VehicleArticle({ detail, openModel }: ArticleProps) {
  if (detail.kind !== 'vehicle') return null
  const review=audit.entries.find(a=>a.id===detail.item.id)

  return (
    <>
      <span className="eyebrow">
        VEHICLE DOSSIER / {detail.item.organization}
      </span>
      <h1>{detail.item.name}</h1>
      <p className="reader-lead">{detail.item.summary}</p>
      <div className="vehicle-reader-status">
        <span className="pill">{detail.item.type}</span>
        <span>{detail.item.status}</span>
      </div>
      <VehicleExtras vehicle={detail.item} onModel={openModel} />
      <h2>
        <span className="legend-dot verified" /> 公开参数与数据说明
      </h2>
      <p className="reader-footnote">
        保留来源给出的构型、单位与口径，不把不同版本拼接为一套确定模型。
      </p>
      <div className="data-table">
        {[
          ...detail.item.dimensions.map((d) => ({
            parameter: d.label,
            value: d.value,
            sourceUrl: d.sourceUrl,
          })),
          ...detail.item.publicData,
        ].map((d, i) => (
          <div key={i}>
            <span>{d.parameter}</span>
            <strong>{d.value}</strong>
            <a
              href={d.sourceUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`${d.parameter}的来源`}
            >
              <ArrowUpRight size={15} />
            </a>
          </div>
        ))}
      </div>
      {review&&<section className="review-fact">
        <div>参数复核 <time>{review.reviewedOn}</time></div>
        <h2>{review.subject}</h2>
        <p>{review.finding}</p>
        <p><strong>适用范围</strong>　{review.boundary}</p>
        {review.sources.map(s=><a key={s.url+s.title} href={s.url} target="_blank" rel="noreferrer">{s.title} <ArrowUpRight size={15}/></a>)}
      </section>}
      <VehicleInference vehicle={detail.item} />
      <VehicleResearch vehicle={detail.item} />
      <div className="research-callout">
        <span>模型适用边界</span>
        <ul>
          {detail.item.limitations.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </div>
      <SourceLinks sources={detail.item.sources} />
      <p className="reader-footnote">
        核查日期：{detail.item.verifiedOn} ·
        图示为依据公开资料重建的构型示意，非工程尺寸图。
      </p>
    </>
  )
}
