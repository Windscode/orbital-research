import type {Lesson} from './types'

export function readingOrder<T extends Pick<Lesson, 'id' | 'prerequisites'>>(lessons: T[], target: string) {
 const byId = new Map(lessons.map(note => [note.id, note]))
 const seen = new Set([target])
 const order: T[] = []
 function visit(id: string) {
   const note = byId.get(id)
   if (!note || seen.has(id)) return
   seen.add(id)
   for (const pre of note.prerequisites || []) visit(pre)
   order.push(note)
 }
 for (const pre of byId.get(target)?.prerequisites || []) visit(pre)
 return order
}
