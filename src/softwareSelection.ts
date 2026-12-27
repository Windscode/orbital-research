import { accessLabels, resourceAccess } from './resourceAccess'
import { fieldNoteFor } from './softwareFieldData'
import type { Resource } from './types'
export { selectSoftware } from './directorySelection'

type Evidence = NonNullable<Resource['usageEvidence']>[number]

// Full-record reference for offline checks. The UI must not transitively
// import the entire engineering case archive to enumerate tools.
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
