import type { ModelBuilderContext } from '../modelTypes'
import { service, interior, propulsion } from './platform'
import { solarWings } from './solar'
import { communications } from './communications'
import { magneticBoom, wavePackage, plasmaProbes, radar } from './fields'
import { optics } from './instruments'

/** Fully deployed JUICE, metres, solar array drives at their nominal zero.
 * No commanded epoch. Sources and pose conventions in docs/JUICE_V29.md.
 */
export function buildJuice(c:ModelBuilderContext): boolean {
  if (c.vehicle.id !== 'juice') return false
  service(c)
  interior(c)
  propulsion(c)
  communications(c)
  optics(c)
  magneticBoom(c)
  wavePackage(c)
  plasmaProbes(c)
  radar(c)
  solarWings(c)
  return true
}
