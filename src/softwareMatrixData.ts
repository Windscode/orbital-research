import { accessLabels, resourceAccess } from './resourceAccess'
import { directoryCategories } from './toolDirectoryRoute'
import type { Resource } from './types'

export const matrixAccess = [
  'open',
  'source',
  'commercial',
  'restricted',
  'data',
  'standard',
] as const satisfies ReadonlyArray<keyof typeof accessLabels>
export const matrixDomains = directoryCategories.slice(1)
export function countSoftwareMatrix(resources: Resource[]) {
  return matrixDomains.map((domain) =>
    matrixAccess.map(
      (access) =>
        resources.filter(
          (r) => r.category === domain && resourceAccess(r) === access,
        ).length,
    ),
  )
}
