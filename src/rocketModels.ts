import type { ModelBuilderContext } from './modelTypes'
import { type Launcher, launcherGeometry } from './launchers/geometry'
import { electron, falcon, newGlenn } from './launchers/recovery'
import { ariane64, h3, longMarch5 } from './launchers/parallel'
import { saturnV, sls } from './launchers/crew'
import { starship } from './launchers/starship'

const assemblies: Record<string, (b: Launcher) => void> = {
  'falcon-9': b => falcon(b, false),
  'falcon-heavy': b => falcon(b, true),
  electron,
  'ariane-6': ariane64,
  'sls-block-1': sls,
  'saturn-v': saturnV,
  starship,
  'new-glenn': newGlenn,
  'long-march-5': longMarch5,
  h3
}

/** Each launcher uses only documented groups, including when isolated or exploded. */
export function buildRocketModel(ctx: ModelBuilderContext): boolean {
  if (ctx.model.kind !== 'rocket') return false
  const build = assemblies[ctx.vehicle.id]
  if (!build) return false
  const b = launcherGeometry(ctx)
  build(b)
  for (const { id } of ctx.model.parts) {
    if (!b.get(id).children.length) throw new Error(ctx.vehicle.id + ': unbuilt launcher group ' + id)
  }
  return true
}
