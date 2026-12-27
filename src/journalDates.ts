import type { Briefing } from './types'

export const clocks = {
  published: {label: '发布', hint:'按原始来源的发文日期统计。'},
  event: {label: '事件', hint:'按可落实到一天的飞行、观测或版本日期统计。'},
  checked: {label: '核查', hint:'按本站逐篇检查资料的日期统计。'},
} as const
export type JournalClock = keyof typeof clocks
export const readClock = (s: unknown):JournalClock => s==='checked'||s==='event'?s:'published'
export const dateOf = (b: Briefing) => b.publishedOn || b.date

// No fallback to a different clock. A publication date is not an observation.
export function journalDate(b:Briefing,clock:JournalClock) {
  switch (clock) {
    case 'checked': return b.verifiedOn || ''
    case 'event': return b.eventDate || ''
    default: return dateOf(b)
  }
}
export function journalWindow(rows:Briefing[], clock:JournalClock, period='') {
  const days = rows.filter(b=>!!journalDate(b,clock))
  const entries = days.filter(b=>journalDate(b,clock).startsWith(period))
    .sort((a,b)=>journalDate(b,clock).localeCompare(journalDate(a,clock)) ||
      dateOf(b).localeCompare(dateOf(a)))
  return {entries,days,unknown:rows.length-days.length}
}
