export interface SoftwareFieldNote {
  id: string
  caseTitle: string
  family: string
  question: string
  input: string
  operation: string
  output: string
  check: string
  limit: string
  status: string
  reviewedOn: string
  sources: { label: string; url: string }[]
  files?: { label: string; path: string }[]
}
import notes from '../research/software-field-notes-v24.json'
export const fieldNotes: SoftwareFieldNote[] = notes
export const fieldHref = (id: string) => '#/resources?bench=' + encodeURIComponent(id)
export const fieldNoteFor = (id: string) => fieldNotes.find((n) => n.id === id)
