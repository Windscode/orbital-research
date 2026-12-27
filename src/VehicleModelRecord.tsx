import { ArrowUpRight } from 'lucide-react'
import type { Vehicle } from './types'
import { modelScale } from './modelUnits'
import { ModelScaleNote } from './ModelScaleNote'

export default function VehicleModelRecord({ vehicle }: { vehicle: Vehicle }) {
  const review = vehicle.model?.review
  if (!review) return null
  const coordinates = modelScale(vehicle.id)
  return (
    <section className="vehicle-configuration-record">
      <span>MODEL CONFIGURATION / {review.reviewedOn}</span>
      <h3>{review.configuration}</h3>
      <p>以下特征说明各系统的连接关系。公开资料能够确定的尺寸、建模时估计的位置和内部结构应分别核对。</p>
      {coordinates && <ModelScaleNote scale={coordinates} />}
      <div className="vehicle-configuration-features">
        {review.features.map(feature => (
          <article key={feature.title}>
            <h4>{feature.title}</h4>
            <p>{feature.detail}</p>
            <a href={feature.sourceUrl} target="_blank" rel="noreferrer">
              核对构型资料<ArrowUpRight size={12} />
            </a>
          </article>
        ))}
      </div>
      <details>
        <summary>建模假设与未确定项 · {review.uncertainties.length}</summary>
        <ul>{review.uncertainties.map(item => <li key={item}>{item}</li>)}</ul>
      </details>
    </section>
  )
}
