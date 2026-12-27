import type { ModelBuilderContext } from '../modelTypes'
import { Lander, platform, storage } from './platform'
import { landing, propulsion, transfer } from './gear'
import { instruments } from './instruments'
import { telescope } from './telescope'

/** Chang'e 3 lander after Yutu departed. See docs/CHANGE3_V28.md. */
export function buildChangE3(c: ModelBuilderContext) {
  if (c.vehicle.id !== 'change-3') return false
  const p = new Lander(c)
  platform(p)
  storage(p)
  landing(p)
  propulsion(p)
  transfer(p)
  instruments(p)
  telescope(p)
  return true
}
