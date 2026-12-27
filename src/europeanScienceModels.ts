import type { AssemblyLoader } from './modelTypes'
export const europeanScience: AssemblyLoader[] = [
  [['huygens'], () => import('./huygensModel').then((m) => m.buildHuygens)],
  [
    ['mars-express'],
    () => import('./marsExpressModel').then((m) => m.buildMarsExpress),
  ],
  [
    ['venus-express'],
    () => import('./venusExpressModel').then((m) => m.buildVenusExpress),
  ],
  [['gaia'], () => import('./gaiaModel').then((m) => m.buildGaia)],
  [['planck'], () => import('./planckModel').then((m) => m.buildPlanck)],
  [['herschel'], () => import('./herschelModel').then((m) => m.buildHerschel)],
]
