import { agencyCollection, type AgencyObject } from './agencyData'
import european from '../research/esa-flight-collection-v25.json'
import type { Vehicle } from './types'
export type MissionVehicle = Pick<Vehicle,'id'|'name'|'family'|'type'|'country'|'year'|'organization'|'mission'>
export type EuropeanEntry = (typeof european.entries)[number]
export type FileMission = {
  id: string
  name: string
  field: string
  keywords: string
  vehicle?: MissionVehicle
  nasa: AgencyObject[]
  esa: EuropeanEntry[]
}
const scienceGroups: Record<string, string> = {
  空间天文: '空间天文',
  太阳与空间环境: '日地空间',
  空间环境: '日地空间',
  日地空间: '日地空间',
  地球观测: '地球与近地',
  行星探测: '行星探测',
  月球与行星: '行星探测',
  行星与小天体: '行星探测',
}
const localField = (v: MissionVehicle) => {
  if (['jwst', 'hubble', 'euclid'].includes(v.id) || v.family === '空间天文')
    return '空间天文'
  if (['parker-solar-probe', 'explorer-1'].includes(v.id)) return '日地空间'
  if (v.family === '运载火箭') return '运载火箭'
  if (
    ['mir', 'iss', 'tiangong', 'tianzhou', 'apollo-lm'].includes(v.id) ||
    v.family === '载人飞船'
  )
    return '载人航天'
  return v.family === '卫星与空间站' ? '地球与近地' : '行星探测'
}
export const sourceLabels = {
  all: '全部来源',
  local: '本站拆解',
  nasa: 'NASA 原件',
  esa: 'ESA 发布',
}
export const europeanCount = european.entries.length
export const nasaCount = agencyCollection.entries.length
export function missionIndex(vehicles: MissionVehicle[]) {
  const map = new Map<string, FileMission>()
  function ensure(id: string, name: string, field: string) {
    const previous = map.get(id)
    if (previous) return previous
    const row: FileMission = {
      id,
      name,
      field,
      keywords: id + ' ' + name,
      nasa: [],
      esa: [],
    }
    map.set(id, row)
    return row
  }
  for (const v of vehicles) {
    const r = ensure(v.id, v.name, localField(v))
    r.vehicle = v
    r.keywords +=
      ' ' +
      [v.organization, v.type, v.country, v.year, v.mission]
        .filter(Boolean)
        .join(' ')
  }
  for (const o of agencyCollection.entries) {
    const r = ensure(
      map.get(o.id)?.vehicle ? o.id : o.missionId || o.id,
      o.name,
      scienceGroups[o.group] || o.group,
    )
    r.nasa.push(o)
    r.keywords += ' ' + o.id + ' ' + o.name + ' ' + o.original
  }
  const aliases: Record<string, string> = {
    cluster: 'cluster2',
    bepi_mcs: 'bepicolombo',
    cassini_huygens: 'cassini',
  }
  for (const e of european.entries) {
    const key = e.localVehicle || aliases[e.parent || e.id] || e.parent || e.id
    const parent = european.entries.find((o) => o.id === key)
    const r = ensure(
      key,
      parent?.name || e.name,
      ['ariel', 'plato'].includes(e.id)
        ? '空间天文'
        : scienceGroups[e.group] || e.group,
    )
    r.esa.push(e)
    r.keywords += ' ' + e.id + ' ' + e.name + ' ' + e.original
  }
  return [...map.values()]
}
export function filterMissions(
  rows: FileMission[],
  query: string,
  field: string,
  source: string,
) {
  const terms = query
    .normalize('NFKC')
    .toLocaleLowerCase()
    .trim()
    .split(/\s+/u)
    .filter(Boolean)
  return rows.filter(
    (r) =>
      (!field || r.field === field) &&
      (source === 'local'
        ? !!r.vehicle
        : source === 'nasa'
          ? !!r.nasa.length
          : source === 'esa'
            ? !!r.esa.length
            : true) &&
      terms.every((t) =>
        (r.keywords + ' ' + r.field)
          .normalize('NFKC')
          .toLocaleLowerCase()
          .includes(t),
      ),
  )
}
