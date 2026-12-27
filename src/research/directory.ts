import { filterStudies, materialGroups, studies } from '../studyCatalog'
import { guides } from './guides'

export const groups = [
  '全部',
  '任务与系统',
  '公开数据',
  '解析基准',
  '估计与验证',
]
export const entryKey = (id: string) => 'study-' + id
export function readFilters(hash: string) {
  const q = new URLSearchParams(hash.split('?')[1])
  return {
    type: groups.find((x) => x === q.get('type')) ?? '全部',
    material: materialGroups.find((m) => m.id === q.get('material'))?.id ?? '',
    query: q.get('q') ?? '',
    detail: q.get('layout') === 'detail',
    saved: q.get('show') === 'saved',
    guide: guides.find((g) => g.id === q.get('guide'))?.id ?? '',
  }
}
export type Filters = ReturnType<typeof readFilters>
export function studyHash(f: Filters) {
  const q = new URLSearchParams()
  if (f.guide) q.set('guide', f.guide)
  if (f.type !== '全部') q.set('type', f.type)
  if (f.material) q.set('material', f.material)
  if (f.query) q.set('q', f.query)
  if (f.detail) q.set('layout', 'detail')
  if (f.saved) q.set('show', 'saved')
  return '#/research' + (q.size ? '?' + q : '')
}
export function studyList(f: Filters, saved: string[]) {
  return filterStudies(f.type, f.query, f.material).filter(
    (s) => !f.saved || saved.includes(entryKey(s.id)),
  )
}
export function counts(f: Filters, saved: string[]) {
  const types = groups.map((type) => ({
    type,
    n: studyList({ ...f, type }, saved).length,
  }))
  const materials = [{ id: '', label: '全部资料' }, ...materialGroups].map(
    ({ id, label }) => ({
      id,
      label,
      n: studyList({ ...f, material: id }, saved).length,
    }),
  )
  return {
    types,
    materials,
    bookmarked: studies.filter((s) => saved.includes(entryKey(s.id))).length,
  }
}
export const studyFormat = (href: string) => {
  const destination = href.slice(2).split('?')[0]
  return (
    (
      {
        research: '专题',
        resources: '数据实作',
        project: '工程记录',
        lab: '实验',
        knowledge: '知识条目',
        vehicles: '型号档案',
        intelligence: '任务情报',
      } as Record<string, string>
    )[destination] || '研究'
  )
}
export const indexOf = (id: string) => studies.findIndex((s) => s.id === id)
export const isFiltered = (f: Filters) =>
  !!(f.saved || f.material || f.query || f.type !== '全部')
