import notes from 'virtual:orbital-field-index'
export { fieldHref } from './toolDirectoryRoute'

// Keep the body, sources and attached files in the engineering desk.
export const fieldNotes = notes
const cards = new Map(notes.map(note => [note.id, note]))
export const fieldNoteFor = (id: string) => cards.get(id)
