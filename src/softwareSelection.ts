import { rankResearchSearch } from './researchSearch'
import { accessLabels, resourceAccess } from './resourceAccess'
import { fieldNoteFor } from './softwareFieldData'
import type { DirectoryFilters } from './toolDirectoryRoute'
import type { Resource } from './types'

type Evidence = NonNullable<Resource['usageEvidence']>[number]

export function softwareIndex(resources: Resource[], isApplication: (e: Evidence) => boolean) {
  return resources.map((resource) => {
    const r = resource
    const note = fieldNoteFor(r.id)
    return {
      resource,
      id: r.id,
      title: r.title,
      summary: r.summary,
      label: r.kind,
      access: accessLabels[resourceAccess(r)],
      example: !!note,
      application: !!r.usageEvidence?.some(isApplication),
      searchText: [
        r.id, r.category, r.kind, r.details, r.language, r.license, r.inputs, r.outputs, r.limitations,
        ...r.tags, ...(r.workflow ?? []), ...(r.starterWorkflow ?? []), ...(r.selectionQuestions ?? []),
        ...(r.usageEvidence ?? []).map((e) => e.organization + ' ' + e.context),
        note?.caseTitle, note?.family, note?.question, note?.input, note?.operation, note?.output,
        note?.check, note?.limit, note?.status, ...((note?.files ?? []).map((f) => f.label + ' ' + f.path)),
      ].join(' '),
    }
  })
}

// Each control counts the results it would return after replacing its own selection.
export function selectSoftware(
  index: ReturnType<typeof softwareIndex>,
  filters: DirectoryFilters,
  taskIds?: string[],
) {
  const candidates = taskIds ? index.filter((item) => taskIds.includes(item.id)) : index
  const matched = rankResearchSearch(candidates, filters.query)
  const matrix: Resource[] = [], spectrum: Resource[] = [], results: Resource[] = []
  let examples = 0, applications = 0
  for (const entry of matched) {
    const { resource, access, example, application } = entry
    const inDepth = filters.depth === '全部内容' ||
      (filters.depth === '有工程实例' ? example : filters.depth === '含操作步骤'
        ? !!resource.starterWorkflow?.length : !resource.starterWorkflow?.length)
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
