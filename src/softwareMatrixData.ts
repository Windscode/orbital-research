import { accessLabels, resourceAccess } from './resourceAccess'
import { directoryCategories } from './toolDirectoryRoute'
import type { ToolCard } from './directoryData'

export const matrixAccess = [
  'open',
  'source',
  'commercial',
  'restricted',
  'data',
  'standard',
] as const satisfies ReadonlyArray<keyof typeof accessLabels>
export const matrixDomains = directoryCategories.slice(1)
export function countSoftwareMatrix(resources: ToolCard[]) {
  const counts = matrixDomains.map(() => matrixAccess.map((): number => 0))
  for (const resource of resources) {
    const row = matrixDomains.indexOf(resource.category)
    const col = matrixAccess.indexOf(resourceAccess(resource))
    if (row >= 0 && col >= 0) counts[row][col]++
  }
  return counts
}
