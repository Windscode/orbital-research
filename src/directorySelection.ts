import { rankResearchSearch, type SearchableResearch } from './researchSearch'
import { accessLabels, resourceAccess } from './resourceAccess'
import { toolText, type ToolCard, type ToolSupplement } from './directoryData'
import type { DirectoryFilters } from './toolDirectoryRoute'
import type { Resource } from './types'

type SoftwareRow<T> = SearchableResearch & {
  resource: T
  access: string
  example: boolean
  application: boolean
}
type Evidence = NonNullable<Resource['usageEvidence']>[number]

export function directoryIndex(
  cards: ToolCard[],
  application: (e: Evidence) => boolean,
  exampleFor: (id: string) => unknown,
  terms?: Record<string, ToolSupplement>,
): SoftwareRow<ToolCard>[] {
  return cards.map(r => ({
    resource: r,
    id: r.id,
    title: r.title,
    summary: r.summary,
    label: r.kind,
    access: accessLabels[resourceAccess(r)],
    example: !!exampleFor(r.id),
    application: !!r.usageEvidence?.some(application),
    searchText: terms ? toolText(r, terms[r.id]) : '',
  }))
}

// Each control counts the results it would return after replacing its own selection.
export function selectSoftware<T extends Resource | ToolCard>(
  index: SoftwareRow<T>[],
  filters: DirectoryFilters,
  taskIds?: string[],
) {
  const candidates = taskIds ? index.filter((item) => taskIds.includes(item.id)) : index
  const matched = rankResearchSearch(candidates, filters.query)
  const matrix: T[] = [], spectrum: T[] = [], results: T[] = []
  let examples = 0, applications = 0
  for (const entry of matched) {
    const { resource, access, example, application } = entry
    const hasSteps = 'hasSteps' in resource ? resource.hasSteps : !!resource.starterWorkflow?.length
    const inDepth = filters.depth === '全部内容' ||
      (filters.depth === '有工程实例' ? example : filters.depth === '含操作步骤'
        ? hasSteps : !hasSteps)
    const inEvidence = !filters.applications || application
    const inLicense = filters.access === '全部许可' || access === filters.access
    const inDomain = filters.category === '全部' || resource.category === filters.category
    if (inLicense && inDomain) {
      if (example && inEvidence) examples++
      if (application && inDepth) applications++
    }
    if (!inDepth || !inEvidence) continue
    matrix.push(resource)
    if (!inLicense) continue
    spectrum.push(resource)
    if (inDomain) results.push(resource)
  }
  return { results, matrix, spectrum, applications, examples, taskCount: candidates.length }
}
