import snapshot from '../research/source-access-v19.json'
import data from '../research/intelligence-sources-v9.json'
import { matchesResearchTerms } from './researchSearch'
import type { Briefing } from './types'
export interface IntelligenceSource {
  id: string
  name: string
  url: string
  type: string
  region: string[]
  language: string[]
  topics: string[]
  evidenceRole: string
  description: string
  whatToLookFor: string[]
  queryExamples: string[]
  checks: string[]
  cadence: string
  reviewedOn: string
  accessNote: string
  status: string
  verification: {
    method: string
    note: string
    links?: Array<{ scope: string; url: string; label: string }>
  }
  feedUrl?: string
  searchUrl?: string
  matchPrefixes?: string[]
}
export const intelligenceSources = data as IntelligenceSource[]
export function matchesSource(source: IntelligenceSource, query: string) {
  return matchesResearchTerms(
    [
      source.name,
      source.description,
      source.type,
      source.url,
      source.accessNote,
      source.verification.note,
      ...(source.verification.links || []).flatMap((x) => [
        x.label,
        x.url,
        x.scope,
      ]),
      ...source.topics,
      ...source.region,
      ...source.language,
      ...source.whatToLookFor,
      ...source.queryExamples,
    ].join(' '),
    query,
  )
}
const host = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}
/** Exact hostname and longest applicable entry path; association is discovery, not endorsement. */
export function matchIntelligenceSource(
  url: string,
  sources = intelligenceSources,
) {
  let target: URL
  try {
    target = new URL(url)
  } catch {
    return undefined
  }
  const same = sources.filter((s) => host(s.url) === host(url))
  const scored = same
    .map((s) => ({
      source: s,
      score: Math.max(
        ...[new URL(s.url).pathname, ...(s.matchPrefixes || [])].map((p) => {
          const path = p.replace(/\/$/, '')
          return target.pathname === path ||
            target.pathname.startsWith(path + '/')
            ? path.length + 1
            : 0
        }),
      ),
    }))
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
  // A single GitHub entry only identifies its repository, never the rest of github.com.
  return (
    scored[0]?.source ||
    (same.length === 1 && host(url) !== 'github.com' ? same[0] : undefined)
  )
}

function briefingSourceUrls(briefing: Briefing) {
  const sources = [
    briefing.source,
    ...(briefing.additionalSources ?? []),
    ...(briefing.technicalNotes ?? []).flatMap((note) => note.sources ?? []),
  ]
  return [...new Set(sources.map((source) => source.url))]
}

export function sourceBriefings(id: string, briefings: Briefing[]) {
  return briefings.filter(
    (briefing) =>
      briefing.sourceIds?.includes(id) ||
      briefingSourceUrls(briefing).some(
        (url) => matchIntelligenceSource(url)?.id === id,
      ),
  )
}
export function parseSourceWatchlist(
  raw: string | null,
  sources = intelligenceSources,
) {
  try {
    const value = JSON.parse(raw || '[]')
    return Array.isArray(value)
      ? [
          ...new Set(
            value.filter(
              (id): id is string =>
                typeof id === 'string' && sources.some((s) => s.id === id),
            ),
          ),
        ]
      : []
  } catch {
    return []
  }
}

export function sourceMaintenancePacket(
  sources: IntelligenceSource[],
  briefings: Briefing[],
  topic: string,
) {
  return {
    format: 'orbital-intelligence-maintenance',
    version: 1,
    createdAt: new Date().toISOString(),
    topic,
    mode: 'Manual research preparation; no feeds fetched and no new briefings automatically published',
    sources,
    sourceChecks: {
      checkedOn: snapshot.checkedOn,
      entries: snapshot.entries.filter((e) =>
        sources.some((s) => s.id === e.id),
      ),
    },
    existingBriefings: briefings.map((b) => ({
      id: b.id,
      title: b.title,
      publishedOn: b.publishedOn || b.date,
      eventDate: b.eventDate ?? null,
      ...(b.scheduled ? { scheduled: b.scheduled } : {}),
      verifiedOn: b.verifiedOn,
      sourceIds: b.sourceIds || [],
      sourceUrls: briefingSourceUrls(b),
    })),
    instructions: [
      '先逐项检查来源库及其核查说明，再按主题、区域、语言与方法补充检索。',
      '打开原始资料，区分发布时间、事件时间、计划与已执行状态。',
      '记录证据、用途与不确定性，按 URL、DOI、事件和版本去重。',
      '完成核查后修改共享来源库与情报条目，保留来源状态变更及更正记录。',
    ],
  }
}
export const sourceRoles: Record<string, string> = {
  official: '机构原始发布',
  research: '研究文献',
  release: '版本与数据发布',
  reporting: '报道与线索',
  index: '检索与元数据',
}
export const sourceStatuses: Record<string, string> = {
  active: '持续查阅',
  archive: '历史档案',
  review: '待复核入口',
}
export const verificationLabels: Record<string, string> = {
  'page-read': '已阅读页面',
  'index-read': '目录或栏目可读',
  'search-result': '索引核对',
  'access-limited': '访问受限',
  'form-only': '仅见检索框',
  'title-only': '仅标题或脚本提示',
  'not-retrieved': '本次未取得页面',
}
export function readableEntry(s: IntelligenceSource) {
  return (
    s.verification.method === 'page-read' ||
    s.verification.method === 'index-read'
  )
}
