import rows from '../research/model-units-v29.json'
import type { Vehicle } from './types'

type Evidence = {
  basis: string
  limit: string
  builder: string
  sourceTitle: string
  sourceUrl: string
}

// "unitsPerMetre" maps a reference length in metres to a distance in
// the assembled scene, *after* applying the hierarchy's node transforms.
// A local value never supplies a missing whole-vehicle scale.
export type ModelScale = Evidence & (
  | { scope: 'model'; unitsPerMetre: number }
  | { scope: 'reference'; unitsPerMetre: null; local: { reference: string; unitsPerMetre: number } }
  | { scope: 'unknown'; unitsPerMetre: null }
)
const catalogue = new Map(Object.entries(rows) as [string, ModelScale][])
export function modelScale(id: string) {
  return catalogue.get(id)
}
export function scaleLabel(s: ModelScale) {
  if (s.scope === 'unknown') return '整机比例未标定'
  if (s.scope === 'reference') return '仅有局部尺寸参照'
  const n = s.unitsPerMetre
  return '1 m ' + (n === +n.toFixed(6) ? '= ' + n : '≈ ' + +n.toFixed(6)) + ' 坐标单位'
}

// Shared by the full GLB exporter, its metadata-only path and the JSON
// companion. physicalScaleKnown stays false: a conversion does not verify
// approximate placements, drawing tolerances, or local exaggerations.
export function modelUnitMetadata(v: Pick<Vehicle, 'id' | 'model'>) {
  const scale = modelScale(v.id)
  const configuration = v.model?.review?.configuration
  if (!scale || !configuration) throw Error('Missing coordinate record for ' + v.id)
  const units = scale.scope === 'model'
    ? 'glTF display metres. ' + scale.unitsPerMetre + ' assembled scene units per nominal metre. See coordinateScale.limit.'
    : scale.scope === 'reference'
      ? 'glTF display metres. Only the named reference in coordinateScale.local has a conversion.'
      : 'glTF display metres. No documented conversion to spacecraft dimensions.'
  const coordinateScale = { ...scale, configuration }
  return { units, coordinateScale }
}
