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
}
export interface AgencyCollection {
  revision: string
  source: string
  rights: string
  reviewedOn: string
  entries: AgencyObject[]
}
import collection from '../research/nasa-model-collection-v24.json'
export const agencyCollection: AgencyCollection = collection
export const objectAddress = (id: string) =>
  '#/vehicles?exhibit=external&object=' + encodeURIComponent(id)
