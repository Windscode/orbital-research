import type { Vehicle } from './types'

// Build the comparison columns from the same evidence used by the reader.
// The full record remains available on demand via the vehicle and model URLs.
export function directoryEntry(v: Vehicle) {
  const { id, name, year, country, family, mission, summary, type, model } = v
  const review = model?.review
  return {
    id,
    name,
    year,
    country,
    family,
    mission,
    summary,
    type,
    dimensions: v.dimensions.map(({ label, value }) => ({ label, value })),
    limitations: v.limitations.slice(0, 1),
    model: model && {
      kind: model.kind,
      color: model.color,
      boosters: model.boosters,
      solarPanels: model.solarPanels,
      disclaimer: model.disclaimer,
      review: review && {
        configuration: review.configuration,
        features: review.features.map(({ title }) => ({ title })),
      },
    },
  }
}
export type DirectoryVehicle = ReturnType<typeof directoryEntry>

// Preserve searches by instrument, configuration and engineering parameter.
// Do not include these descriptions in the initial chronological listing.
export function directoryTerms(v: Vehicle) {
  return [
    v.id,
    v.name,
    v.year,
    v.country,
    v.family,
    v.organization,
    v.mission,
    v.type,
    v.summary,
    ...(v.history || []),
    ...(v.systems || []).map((s) => s.name + ' ' + s.function),
    ...v.publicData.map((d) => d.parameter + ' ' + d.value),
    ...(v.dataProducts || []).map((d) => d.name + ' ' + d.description),
    v.model?.review?.configuration,
    ...(v.model?.review?.features || []).map((f) => f.title + ' ' + f.detail),
  ].join(' ')
}
