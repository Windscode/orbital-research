import type { Point3 as P } from '../modelTypes'
import { cross, reference, unit, zero } from '../modelDetail'
import { juiceSensorsMm } from './reference'

export const cream = '#eadfc9', alloy = '#b8c7c8', carbon = '#27343d', dark = '#141e29'
export const foil = '#c0995f', bronze = '#956336', copper = '#c07238', amber = '#dfbd76'
export const ceramic = '#e4eaed', slate = '#536670', lens = '#20435d'
export const rad = Math.PI / 180
export const axes = ['U', 'V', 'W'] as const
export const probes = ['LP1', 'LP2', 'LP3', 'LP4'] as const

// Right handed change of basis from the mission frame to Y-up display space.
// Neither the adapter datum nor the instrument positions use the mass centre.
export const sc = (x: number, y: number, z: number): P => [y, -x, z]
export const mm = ([x,y,z]: readonly number[]): P => sc(x/1000, y/1000, z/1000)
export const sensor = (id: keyof typeof juiceSensorsMm) => mm(juiceSensorsMm[id])
export const direction = ([x,y,z]: readonly number[]) => unit(zero, sc(x,y,z))

// ESA IK juice_jmag_v02.ti, JMAG structure location specification. These three
// sensor points are *in JUICE_MAG_BOOM*, not in JUICE_SPACECRAFT.
export const magOrigin = mm([1380.1, -857.4, 168.2])
export const magSites = {
  MAGIBS: [7.1984, .0737, .1219],
  MAGOBS: [10.0863, -.1167, .0019],
  MAGSCA: [10.4224, .0036, .1503],
} as const
// Nominal deployed angle in juice_v46.tf. +Y of the boom points out of
// the -Y spacecraft view. The old ASCII sketch in the IK is not to scale.
export const magU = sc(Math.sin(141*rad),0,Math.cos(141*rad))
export const magV = sc(0,-1,0)
export const magW = cross(magU,magV)
export const boom = reference(magOrigin,magU,magV,magW)
export const along = (t:number) => boom(t,0,0)
// Inferred by extending the MAG centreline to the plane Xsc=0. This places
// the SADA line as described in §3.4 and the mechanisms section of the
// spacecraft system paper. It is not an independent SADA mounting survey.
export const arrayZ = along(-magOrigin[1]/magU[1])[2]

// Columns of Wahlund et al. Tables 7 and 8. The rounded axes are normalised
// separately, without imposing exact orthogonality on the tabulated values.
export const searchCoil = [
  [-.0677,-.9962,-.0548], [.7742,-.0872,.6269], [-.6293,0,.7771],
].map(direction)
export const radio = [
  [-.8749,.3303,-.3541], [.2683,-.2779,-.9224], [-.4031,-.902,.1546],
].map(direction)

// JMAG IK, table rows JUICE_JACS-{X,Y}_1 … _8. The coil corner coordinates
// are explicit. Lead-out paths and conductor cross sections are not.
export const jacsX = [
  [-1012.7,2734.2],[-909.5,2837.5],[909.4,2837.5],[999.5,2747.5],
  [999.5,292.7],[759.2,52.5],[-520.7,52.5],[-1012.7,465.3],
].map(([y,z])=>mm([-1233.8,y,z]))
export const jacsY = [
  [1042.5,2983.4],[703.8,3322],[-703.8,3322],[-1042.5,2983.4],
  [-1042.5,623.4],[-762.1,289.3],[762.1,289.3],[1042.5,623.4],
].map(([x,z])=>mm([x,-1077.3,z]))
