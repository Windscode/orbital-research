import type { KnowledgeGraphData, Lesson, Resource } from './types'
import type { ResearchMedia } from './media'
import type { SoftwareFieldNote } from './softwareFieldData'

/** Directory records are deliberately distinct from reader records. A card
 * must never satisfy an article request for the same ID. */
export type LessonCard = Pick<
  Lesson, 'id' | 'title' | 'category' | 'readTime' | 'summary' | 'prerequisites'
> & { image?: Pick<ResearchMedia, 'src' | 'alt' | 'focus'> }

export type LessonDirectory = {
  lessons: LessonCard[]
  domains: Pick<KnowledgeGraphData['domains'][number], 'id' | 'label'>[]
  edgeCount: number
}

export function lessonDirectory(
  lessons: Lesson[],
  graph: KnowledgeGraphData,
  photos: ResearchMedia[],
): LessonDirectory {
  return {
    domains: graph.domains.map(({ id, label }) => ({ id, label })),
    edgeCount: graph.edges.length,
    lessons: lessons.map(({ id, title, category, readTime, summary, prerequisites }) => {
      const m = photos.find(p => p.lessonIds?.includes(id) && p.kind !== '生成概念')
      const image = m && { src: m.src, alt: m.alt, focus: m.focus }
      return { id, title, category, readTime, summary, prerequisites, image }
    }),
  }
}

export function lessonText(item: Lesson) {
  return [item.category, ...item.body, ...(item.bodyHeadings || []), item.formula || ''].join(' ')
}

// Keep all fields needed by the expandable rows, selection guide, evidence
// panel and comparison export. Search-only fields arrive on the first query.
export function toolCard(r: Resource) {
  const {
    id, title, summary, category, kind, language, license, accessModel,
    docsUrl, verifiedOn, inputs, outputs, limitations, workflow, usageEvidence,
  } = r
  return {
    id, title, summary, category, kind, language, license, accessModel,
    docsUrl, verifiedOn, inputs, outputs, limitations, workflow, usageEvidence,
    hasSteps: !!r.starterWorkflow?.length,
  }
}
export type ToolCard = ReturnType<typeof toolCard>
export type BenchTool = Pick<Resource, 'id' | 'title' | 'tags'>

export function fieldCard({ id, caseTitle, status, files }: SoftwareFieldNote) {
  return { id, caseTitle, status, fileCount: files?.length || 0 }
}
export type FieldCard = ReturnType<typeof fieldCard>

export function toolSupplement(r: Resource, note?: SoftwareFieldNote) {
  const { details, tags, starterWorkflow, selectionQuestions } = r
  const exampleText = [
    note?.caseTitle, note?.family, note?.question, note?.input, note?.operation,
    note?.output, note?.check, note?.limit, note?.status,
    ...(note?.files ?? []).map(f => f.label + ' ' + f.path),
  ].join(' ')
  return { details, tags, starterWorkflow, selectionQuestions, exampleText }
}
export type ToolSupplement = ReturnType<typeof toolSupplement>

export function toolText(r: ToolCard, extra: ToolSupplement) {
  return [
    r.id, r.category, r.kind, extra.details, r.language, r.license,
    r.inputs, r.outputs, r.limitations, ...extra.tags, ...(r.workflow ?? []),
    ...(extra.starterWorkflow ?? []), ...(extra.selectionQuestions ?? []),
    ...(r.usageEvidence ?? []).map(e => e.organization + ' ' + e.context),
    extra.exampleText,
  ].join(' ')
}

export function directoryThumbnail(source: string) {
  if (source.endsWith('.svg')) return source
  const key = source.replace(/^\/+/, '').replace(/\.[^.]+$/, '').replace(/[^\w.-]+/g, '-')
  return '/images/directory-v28/' + key + '.webp'
}
