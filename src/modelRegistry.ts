import { europeanScience } from './europeanScienceModels'
import { cachedResource } from './cachedResource'
import type { AssemblyLoader, AssemblyBuilder } from './modelTypes'

// The website, offline checks and GLB exporter resolve the same builders.
// Only literal imports are permitted. A URL never becomes a module name.
const catalogue: AssemblyLoader[] = [
  ...europeanScience,
  [
    ['tianzhou', 'tiangong-2'],
    () => import('./ferryModels').then((m) => m.buildFerry),
  ],
  [['apollo-lm'], () => import('./crew/eagle').then((m) => m.buildEagle)],
  [['shenzhou'], () => import('./shenzhouModel').then((m) => m.buildShenzhou)],
  [['iss'], () => import('./issModel').then((m) => m.buildIss)],
  [['tiangong'], () => import('./tiangongModel').then((m) => m.buildTiangong)],
  [['tianwen-2'], () => import('./tianwen2Model').then((m) => m.buildTianwen2)],
  [['maven'], () => import('./maven/mavenModel').then((m) => m.buildMaven)],
  [['mro'], () => import('./mroModel').then((m) => m.buildMro)],
  [
    ['bepicolombo'],
    () => import('./bepiColomboModel').then((m) => m.buildBepiColombo),
  ],
  [
    ['lro', 'queqiao-2', 'ladee'],
    () => import('./lunarMissions').then((m) => m.buildLunarMissions),
  ],
  [['lageos-1'], () => import('./lageosModel').then((m) => m.buildLageos)],
  [['odyssey'], () => import('./odysseyModel').then((m) => m.buildOdyssey)],
  [['tess'], () => import('./tessModel').then((m) => m.buildTess)],
  [['jwst'], () => import('./webbModel').then((m) => m.buildWebb)],
  [['euclid'], () => import('./euclidModel').then((m) => m.buildEuclid)],
  [
    ['viking-1-lander'],
    () => import('./viking/lander').then((m) => m.buildViking),
  ],
  [
    [
      'falcon-9',
      'electron',
      'ariane-6',
      'sls-block-1',
      'saturn-v',
      'starship',
      'falcon-heavy',
      'new-glenn',
      'long-march-5',
      'h3',
    ],
    () => import('./rocketModels').then((m) => m.buildRocketModel),
  ],
  [['vostok-1'], () => import('./crew/vostok').then((m) => m.buildVostok)],
  [['mercury'], () => import('./crew/mercury').then((m) => m.buildFriendship)],
  [['gemini'], () => import('./crew/gemini').then((m) => m.buildGeminiEight)],
  [
    ['apollo-csm'],
    () => import('./crew/columbia').then((m) => m.buildColumbia),
  ],
  [['soyuz'], () => import('./crew/soyuz').then((m) => m.buildSoyuz)],
  [['orion'], () => import('./crew/orion').then((m) => m.buildIntegrity)],
  [['dragon-2'], () => import('./crew/dragon').then((m) => m.buildGrace)],
  [['starliner'], () => import('./crew/starliner').then((m) => m.buildCalypso)],
  [['hubble'], () => import('./hubbleModel').then((m) => m.buildHubble)],
  [['voyager-1'], () => import('./voyagerModel').then((m) => m.buildVoyager)],
  [['cassini'], () => import('./cassiniModel').then((m) => m.buildCassini)],
  [['galileo'], () => import('./galileoModel').then((m) => m.buildGalileo)],
  [
    ['new-horizons'],
    () => import('./newHorizonsModel').then((m) => m.buildNewHorizons),
  ],
  [['rosetta'], () => import('./rosettaModel').then((m) => m.buildRosetta)],
  [
    ['tianwen-1'],
    () => import('./chinaMars/orbiter').then((m) => m.buildTianwen),
  ],
  [
    [
      'sputnik-1',
      'explorer-1',
      'parker-solar-probe',
      'juice',
      'hayabusa2',
      'mangalyaan',
    ],
    () => import('./spacecraftModels').then((m) => m.buildSpacecraftModel),
  ],
  [
    ['space-shuttle'],
    () => import('./crew/shuttle').then((m) => m.buildShuttle),
  ],
  [['mir'], () => import('./crew/mir').then((m) => m.buildMir)],
  [
    ['zhurong'],
    () => import('./chinaMars/zhurong').then((m) => m.buildZhurong),
  ],
  [['change-3'], () => import('./change3/lander').then((m) => m.buildChangE3)],
  [['change-6'], () => import('./change6/lander').then((m) => m.buildChange6)],
  [
    ['change-5', 'chandrayaan-3', 'slim'],
    () => import('./surfaceModels').then((m) => m.buildSurfaceModel),
  ],
  [['osiris-rex'], () => import('./asteroids/osiris').then((m) => m.osiris)],
  [['dawn'], () => import('./asteroids/dawn').then((m) => m.dawn)],
  [['juno'], () => import('./junoModel').then((m) => m.juno)],
  [['lucy'], () => import('./lucyModel').then((m) => m.lucy)],
  [['insight'], () => import('./insightModel').then((m) => m.insight)],
  [['kepler'], () => import('./scienceFlightModels').then((m) => m.kepler)],
  [
    [
      'luna-9',
      'venera-7',
      'mariner-4',
      'pioneer-10',
      'tiros-1',
      'telstar-1',
      'landsat-1',
    ],
    () => import('./historicModels').then((m) => m.historicVehicle),
  ],
]
const registry = new Map<
  string,
  ReturnType<typeof cachedResource<AssemblyBuilder>>
>()
for (const [ids, load] of catalogue) {
  const resource = cachedResource(load)
  for (const id of ids) {
    if (registry.has(id)) throw Error('Duplicate vehicle ' + id)
    registry.set(id, resource)
  }
}
export const registeredModels = Array.from(registry.keys())
export function assemblyFor(id: string) {
  const entry = registry.get(id)
  if (!entry) throw Error('Unknown model ' + id)
  return entry
}
