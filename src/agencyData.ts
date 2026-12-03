export interface AgencyObject {
  id: string
  name: string
  original: string
  group: string
  bytes: number
  meshes: number
  materials: number
  nodes: number
  page: string
  asset: string
  preview: string
  previewSource: string
  blob: string
  previewBlob: string
  local?: string
  missionId?: string
  previewKind?: string
}
export interface AgencyCollection {
  revision: string
  source: string
  rights: string
  reviewedOn: string
  entries: AgencyObject[]
}
import collection from '../research/nasa-model-collection-v24.json'
import additions from '../research/nasa-missions-v25.json'
export const agencyCollection: AgencyCollection = { ...collection, entries: [...collection.entries, ...additions.entries] }
export const objectAddress = (id: string) =>
  '#/vehicles?exhibit=external&object=' + encodeURIComponent(id)
