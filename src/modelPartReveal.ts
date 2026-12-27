import type { CabinPose } from './cabinPath'
import type { Configuration } from './flightConfigurations'
import { modelTours, openingStop } from './modelTours'
import {
  initialModelView,
  type ModelViewState,
  type ViewPreset,
} from './modelView'

type Display = Pick<ModelViewState, 'mode' | 'isolated'>
type Reveal = { internal?: string[]; isolate?: string[]; xray?: string[] }

// The skin flag belongs to the mesh, not the part. Removing the skin can
// expose a whole optical bench, but on some vehicles the obstruction is
// itself an inner part. Keep those enclosed assemblies intact in isolation.
// No geometry or ray casting is required to resolve an address.
export const partReveals: Record<string, Reveal> = {
  electron: { xray: ['stage-3'] },
  'ariane-6': { xray: ['engine'] },
  starship: { xray: ['payload'] },
  'sputnik-1': { internal: ['avionics', 'instruments', 'service'] },
  'explorer-1': { internal: ['avionics', 'instruments', 'service'] },
  mercury: { isolate: ['avionics', 'rcs'] },
  gemini: { isolate: ['heatshield'], xray: ['propulsion', 'service'] },
  'apollo-csm': { internal: ['equipment'], isolate: ['heatshield'] },
  'apollo-lm': { internal: ['crew'] },
  starliner: { isolate: ['cabin', 'heatshield'] },
  orion: { isolate: ['cabin', 'heatshield'], internal: ['tanks'] },
  'dragon-2': { isolate: ['cabin'] },
  shenzhou: { xray: ['seats'] },
  tianzhou: { xray: ['tank', 'rack'] },
  'tiangong-2': { xray: ['tank', 'crew'], isolate: ['scintillator'] },
  'queqiao-2': { xray: ['relay'] },
  hubble: {
    internal: ['instruments', 'cos', 'stis', 'acs', 'nicmos'],
    isolate: ['baffles'],
  },
  jwst: {
    isolate: ['backplane', 'nirspec', 'miri', 'niriss'],
    internal: ['propulsion'],
  },
  kepler: { internal: ['primary'], isolate: ['focal-plane'] },
  euclid: {
    internal: ['frame', 'baseplate', 'relays', 'vis-fold'],
    isolate: ['vis-shutter', 'fgs', 'nisp-filters'],
  },
  gaia: { isolate: ['secondary-p', 'secondary-f', 'tertiary-p', 'tertiary-f'] },
  planck: { xray: ['structure', 'cryo'] },
  herschel: { internal: ['shields'], isolate: ['mirror-blanket'] },
  'parker-solar-probe': { internal: ['avionics'], isolate: ['spc-grids'] },
  bepicolombo: { isolate: ['science'] },
  juice: { internal: ['frame', 'propulsion'] },
  slim: { internal: ['avionics'] },
  mangalyaan: { internal: ['avionics'] },
  'luna-9': { internal: ['avionics', 'service'] },
  'venera-7': { internal: ['body', 'avionics', 'instruments', 'service'] },
  'mariner-4': { internal: ['avionics'], xray: ['propulsion'] },
  'pioneer-10': { internal: ['avionics'] },
  'tiros-1': { internal: ['avionics', 'instruments', 'frame'] },
  'telstar-1': { internal: ['avionics', 'instruments', 'frame'] },
  'landsat-1': { internal: ['avionics'] },
  insight: { isolate: ['seis'] },
  mro: { isolate: ['avionics'] },
}

export function partDisplay(
  id: string,
  part: string,
  rocket: boolean,
  assembly?: Configuration,
): Display {
  const profile = partReveals[id]
  if (
    profile?.isolate?.includes(part) ||
    (id === 'shenzhou' && part === 'heatshield' && assembly?.key === 'mission') ||
    (id === 'dragon-2' && part === 'docking' && assembly?.noseDegrees === 0)
  )
    return { mode: 'solid', isolated: true }
  if (profile?.internal?.includes(part))
    return { mode: 'internal', isolated: false }
  const buried =
    (rocket || !!modelTours[id]) &&
    !['shenzhou', 'tianzhou', 'tiangong-2'].includes(id) &&
    ['tanks', 'tank', 'avionics', 'battery', 'core', 'wheels', 'stud'].includes(part)
  return {
    mode: profile?.xray?.includes(part) || buried ? 'xray' : 'solid',
    isolated: false,
  }
}

export const huygensShells = ['front-shield', 'back-cover']
export function revealHuygens(id?: string) {
  if (!id || huygensShells.includes(id)) return []
  return id === 'instrument-deck'
    ? [...huygensShells, 'descent-module', 'relay', 'disr']
    : [...huygensShells]
}

/** A named stop owns its framing, including a deliberate whole-craft
 * view. A part without a stop still gets its own close-up and layers. */
export function openingModelView(
  id: string,
  part: string | undefined,
  rocket: boolean,
  assembly?: Configuration,
  cabin?: CabinPose,
  spot?: string,
) {
  const shot = openingStop(modelTours[id], part, !!cabin, spot)
  const display = partDisplay(id, part ?? '', rocket, assembly)
  const ortho = id === 'lageos-1' && part === 'infrared'
  const view: ModelViewState = {
    ...initialModelView,
    selected: part ?? '',
    hidden: id === 'huygens' ? revealHuygens(part) : [],
    ...(shot ? shot.state : display),
    ...(cabin ? { cabin } : {}),
    ...(ortho ? { labels: false } : {}),
    ...(id === 'dragon-2' && display.isolated ? { isolated: true } : {}),
  }
  let direction: ViewPreset = shot?.direction ?? 'iso'
  let focus = shot ? shot.focus : part
  if (id === 'rosetta' && (!part || part === 'philae' || part === 'payload')) {
    direction = 'rear-quarter'
    focus = part ? 'body' : undefined
  } else if (!shot && id === 'huygens' && part === 'instrument-deck') {
    direction = 'bottom'
  }
  return { view, direction, focus, ortho }
}
