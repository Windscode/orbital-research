import type { MediaKind, ResearchMedia } from '../media'
import { matchesResearchTerms } from '../researchSearch'
import { exposure, publication } from './dates'

export interface ArchiveLinks {
  onVehicle: (id: string) => void
  onLesson: (id: string) => void
}

const kinds = {
  photo: '实拍影像',
  illustration: '官方示意',
  observation: '观测数据图',
  diagram: '原理图解',
  concept: '生成概念',
} satisfies Record<string, MediaKind>
export const kindsList = Object.values(kinds)

export const earthFrames = [
  ['lro-earthset', '彩色合成'],
  ['lro-earthset-gray', '灰度增强'],
  ['lro-earthset-shadow', '灰度未增强'],
] as const

const featured = [
  'rosetta-agilkia-navcam',
  'apollo11-eagle-descent',
  'webb-lights-out-inspection',
  'hubble-m100-wfpc-1993',
]
const equipment = new Set([
  'moonfall-field-test',
  'moonfall-mockup',
  'lageos-1-reflectors',
  'ladee-thermal-vacuum',
  'ladee-fairing',
  'europe-bepi-mtm',
  'hera-maxwell',
  'goldstone-dss14',
  'clipper-array-deployed',
  'clipper-arrays-stowed',
  'webb-lights-out-inspection',
  'hubble-sm4-radial-bay',
  'hubble-sm4-costar-removal',
  'osiris-rex-array-test',
  'dawn-ground-test',
  'juno-ground-test',
  'kepler-ground-test',
  'lucy-ground-test',
  'tess-ground-test',
  'europe-huygens-shell',
  'europe-huygens-deck',
  'europe-gaia-frames',
  'europe-herschel-main',
  'europe-planck-baffle',
  'voyager-simulator-1977',
  'mro-high-bay-2004',
  'euclid-modules-2022',
  'parker-heatshield-installation',
  'hayabusa2-ground',
  'new-horizons-cleanroom',
  'voyager1-golden-record-installation',
  'voyager2-ground-1977',
])
const front = [
  'lro-earthset',
  'lro-ghost-region',
  'lro-ghost-site',
  'odyssey-final-triptych',
  'moonfall-field-test',
  'lageos-1-reflectors',
  'ladee-thermal-vacuum',
  'europe-bepi-mercury',
  'lro-tycho-peak',
  'moonfall-mockup',
  'odyssey-arsia-limb',
  'europe-bepi-mtm',
  'ladee-fairing',
  'lro-earthset-gray',
  'lro-earthset-shadow',
]

// Curating the gallery must not reorder the existing illustrations in lessons.
export function archiveOrder(items: ResearchMedia[]) {
  const rank = (item: ResearchMedia) => {
    const n = front.indexOf(item.id)
    return n < 0 ? front.length : n
  }
  return [...items].sort((a, b) => rank(a) - rank(b))
}

interface Collection {
  id: string
  label: string
  test: (m: ResearchMedia) => boolean
}

export const collections: Collection[] = [
  { id: '', label: '全部影像', test: () => true },
  {
    id: 'moon',
    label: '月球探索',
    test: (m) =>
      /^(lro-|moonfall-|ladee-|apollo|orion-|chandrayaan3-)/.test(m.id),
  },
  {
    id: 'mars',
    label: '火星观测',
    test: (m) => /^(odyssey-|viking-1-|viking-12|insight-|zhurong-)/.test(m.id),
  },
  { id: 'engineering', label: '工程实拍', test: (m) => equipment.has(m.id) },
  {
    id: 'saturn',
    label: '土星与环带',
    test: (m) => m.id.startsWith('saturn-') && m.id.endsWith('-v25'),
  },
  {
    id: 'esa',
    label: '欧洲科学飞行器',
    test: (m) => m.id.startsWith('europe-'),
  },
  {
    id: 'bennu',
    label: '贝努与取样器',
    test: (m) =>
      !!(
        m.vehicleIds?.includes('osiris-rex') ||
        m.missionIds?.includes('osiris-rex') ||
        m.id.includes('bennu')
      ),
  },
  { id: 'featured', label: '馆藏选片', test: (m) => featured.includes(m.id) },
]

export interface ArchiveRoute {
  collection: string
  query: string
  kind: MediaKind | ''
  image: string
  compare: boolean
}

function paramsOf(hash: string) {
  return new URLSearchParams(hash.split('?')[1])
}

export function archiveRoute(hash: string): ArchiveRoute {
  const params = paramsOf(hash)
  const kind = params.get('kind')
  return {
    collection:
      collections.find((c) => c.id === params.get('collection'))?.id || '',
    query: params.get('q') || '',
    kind:
      kindsList.find(
        (label) =>
          label === kind ||
          (kind && kinds[kind as keyof typeof kinds] === label),
      ) || '',
    image: params.get('image') || '',
    compare: params.get('view') === 'compare',
  }
}

export function archiveHash(hash: string, changes: Partial<ArchiveRoute>) {
  const params = paramsOf(hash)
  const set = (key: string, value?: string) =>
    value ? params.set(key, value) : params.delete(key)
  if (changes.collection !== undefined) set('collection', changes.collection)
  if (changes.query !== undefined) set('q', changes.query)
  if (changes.kind !== undefined)
    set(
      'kind',
      Object.keys(kinds).find(
        (k) => kinds[k as keyof typeof kinds] === changes.kind,
      ),
    )
  if (changes.image !== undefined) set('image', changes.image)
  if (changes.compare !== undefined)
    set('view', changes.compare ? 'compare' : '')
  return '#/images' + (params.size ? '?' + params.toString() : '')
}

// Match Chinese mission names without importing the full vehicle catalogue.
const aliases: Record<string, string> = {
  lro: '月球勘测轨道器 月球侦察轨道器 Lunar Reconnaissance Orbiter',
  ladee: '月球大气与尘埃探测器 Lunar Atmosphere and Dust Environment Explorer',
  'lageos-1': '激光测地卫星 激光测距 Laser Geodynamics Satellite SLR',
  odyssey: '2001 Mars Odyssey 火星奥德赛号 热辐射成像系统',
  bepicolombo: '贝皮科伦坡 水星转移舱',
  'osiris-rex': '贝努 Bennu',
  cassini: '卡西尼 土星 Saturn',
  rosetta: '罗塞塔 菲莱 67P',
  hubble: '哈勃空间望远镜',
  jwst: '詹姆斯韦布空间望远镜 Webb',
}

export function searchArchive(items: ResearchMedia[], query: string) {
  if (!query.trim()) return items
  return items.filter((m) =>
    matchesResearchTerms(
      [
        m.id,
        m.title,
        m.caption,
        m.credit,
        m.alt,
        m.instrument,
        m.kind,
        m.record,
        m.photojournalId,
        m.sourceTitle,
        m.captureNote,
        m.studyLabel,
        exposure(m),
        publication(m),
        ...(m.vehicleIds || []).flatMap((id) => [id, aliases[id]]),
        ...(m.lessonIds || []),
        ...(m.missionIds || []),
      ].join(' '),
      query,
    ),
  )
}
export function selectPhotographs(items: ResearchMedia[], id: string) {
  const c = collections.find((x) => x.id === id)
  if (!c?.id) return items
  const found = items.filter(c.test)
  if (c.id === 'featured')
    found.sort((a, b) => featured.indexOf(a.id) - featured.indexOf(b.id))
  return found
}

export const pageSize = 12
export function archiveResults(items: ResearchMedia[], route: ArchiveRoute) {
  const current = selectPhotographs(items, route.collection)
  const matched = searchArchive(current, route.query)
  const results = route.kind
    ? matched.filter((m) => m.kind === route.kind)
    : matched
  const index = Math.max(
    0,
    results.findIndex((m) => m.id === route.image),
  )
  return {
    current,
    matched,
    results,
    index,
    item: results[index] as ResearchMedia | undefined,
  }
}
