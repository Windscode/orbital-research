import { publicData } from './usePublicData'
export type RingRow = [number, number, number, number, number, number, number]
export type RingTrace = {
  minKm: number
  maxKm: number
  stepKm: number
  rows: RingRow[]
}
export type Band = 'X' | 'S'
export const features = [
  { name: 'C 环', km: 80000, note: '环较透明，两个波段仍能收到明显的信号。' },
  {
    name: 'B 环',
    km: 107000,
    note: '在这个位置，两个波段的光学厚度都已达到噪声门限。',
  },
  {
    name: '卡西尼环缝',
    km: 120000,
    note: '此处落在拉普拉斯缝，接收功率接近无遮挡时的基线。',
  },
  { name: 'A 环', km: 125000, note: '透过环的信号只剩无遮挡基线的一小部分。' },
  {
    name: '恩克缝',
    km: 133600,
    note: '在 A 环内部的窄缝，两波段的功率都回到基线附近。',
  },
] as const
export const ringFile = '/data/saturn-rings-v25/'
export const trace = publicData<RingTrace>(ringFile + 'samples.json')
export function traceIndex(radius: number, a: RingTrace) {
  return Math.max(
    0,
    Math.min(a.rows.length - 1, Math.round((radius - a.minKm) / a.stepKm)),
  )
}
export const fmtKm = (r: number) => r.toLocaleString('zh-CN')
export const sourceUrl =
  'https://science.nasa.gov/resource/radio-occultation-unraveling-saturns-rings/'
export const archiveUrl =
  'https://pds.nasa.gov/ds-view/pds/viewProfile.jsp?dsid=CO-SR-RSS-4%2F5-OCC-V2.0'
export const ringStudy = (km = 120000, b: Band = 'X') =>
  '#/research?view=rings&radius=' + km + '&band=' + b
