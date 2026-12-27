import { Part } from '../modelDetail'
import type { Context, P } from '../modelAssembly'
import { orbital, docking, kurs } from './soyuzExterior'
import { descent } from './soyuzCabin'
import { aftSection, wings, control } from './soyuzService'
import { lining } from './soyuzLining'
import { seats } from './kazbek'
import { consoleAssembly } from './soyuzPanel'

// Crew flight, not launch configuration. Orthogonal axes are +Y to the
// docking port, +X along the arrays, +Z on the periscope side. The MS
// reference planes split 7.2 m into 2.5 / 2.1 / 2.6 m propulsion, descent
// and orbital sections. The extended probe projects beyond the plane.
export const SOYUZ_SCALE = 0.775
export function buildSoyuz(c: Context) {
  const parts: Part[] = []
  const part = (name: string, direction: P) => {
    const p = new Part(name, direction)
    parts.push(p)
    return p
  }
  orbital(part('body', [0, 1.47, 0.22]), false)
  docking(part('docking', [0, 2.83, 0.06]), false)
  kurs(part('kurs', [1.85, 1.34, -1.1]), false)
  descent(part('crew', [0, 0.41, -2]), part('recovery', [-1.69, -0.41, 0.76]), {
    variant: 'ms',
    lining,
  })
  const cockpit = part('cabin', [0.1, 0.75, 1.91])
  seats(cockpit)
  consoleAssembly(cockpit)
  aftSection(
    part('service', [-1.22, -1.51, 0]),
    part('propulsion', [0.58, -2.45, 0]),
    false,
  )
  control(part('dpo', [1.87, -1.47, 0.65]), false)
  wings(part('solar', [-0.29, -0.81, -1.75]), false)
  for (const p of parts) p.finish(c, SOYUZ_SCALE)
  return true
}
