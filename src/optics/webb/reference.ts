// Coordinates [x,y,z] = [V2,V3,V1]. Lengths are metres. NIRCam reference
// positions and corners are *sky* coordinates in arcsec, never millimetres.
// A detector aperture (A1) and a primary segment (A1-1) are unrelated IDs.
import { webbPupil, webbPupilStruts } from '../../webbPupil'

export type XY = readonly [number, number]
export type XYZ = readonly [number, number, number]
export type Mirror = 'PM' | 'SM' | 'TM' | 'FSM'
export type SegmentId = typeof webbPupil[number]['id']
export type StrutId = typeof webbPupilStruts[number]['id']

export const webbSegments = webbPupil
export const webbStruts = webbPupilStruts
export const webbSources = {
  prescription: 'https://ntrs.nasa.gov/citations/20230010809',
  telescope: 'https://jwst-docs.stsci.edu/jwst-observatory-hardware/jwst-telescope',
  fields: 'https://jwst-docs.stsci.edu/jwst-near-infrared-camera/nircam-operations/nircam-apertures',
  sampling: 'https://jwst-docs.stsci.edu/jwst-near-infrared-camera/nircam-observing-modes/nircam-imaging',
  masks: 'https://pypi.org/project/stpsf/2.3.1/',
} as const

// Table 2 of McElwain et al. (2023) in metres. y is a *parent conic*
// vertex, not the centre of the off-axis tertiary clear aperture.
export const webbMirrors = {
  PM: {z:0, y:0, radius:15.8797, conic:-.9967, diameter:6.6052},
  SM: {z:7.169, y:0, radius:1.7789, conic:-1.6598, diameter:.738},
  TM: {z:-.7963, y:-.00019, radius:3.0162, conic:-.6595, width:.728, height:.517},
  FSM: {z:1.0478, y:-.00236, diameter:.1725},
} as const

// Explicit educational assumptions shared with the 3D exhibit. The table
// gives TM width and height but no edge polygon, and no flat detector plane.
export const webbApproximation = {
  tmRectangleCenterY: .223,
  sectionZM: -1.96,
  steeringTiltRad: 0,
} as const
export const arcsecToRad = Math.PI / 648000

// STScI NIRCam Apertures, Table 1 (all ten FULL detectors). Numbers in
// that table have two decimals. These are plotting positions, not a
// substitute for an observation's calibrated distortion or SIAF version.
function field(id:string, ref:XY, ...corners:XY[]){
  const channel = id.endsWith('5') ? 'LW' : 'SW'
  return {id,ref,corners,channel,arcsecPerPixel:channel==='LW'?.063:.031} as const
}
export const webbFields = {
  A5: field('A5',[85.93,-493.50],[151.24,-558.01],[20.71,-558.84],[22.11,-428.75],[149.56,-428.88]),
  B5: field('B5',[-89.40,-491.36],[-24.03,-556.76],[-154.79,-556.04],[-153.19,-426.72],[-25.54,-426.46]),
  A1: field('A1',[120.58,-527.50],[153.05,-559.36],[88.80,-560.00],[88.62,-495.73],[151.99,-495.26]),
  A2: field('A2',[119.74,-459.78],[151.55,-491.18],[88.23,-491.55],[88.35,-428.30],[150.98,-428.07]),
  A3: field('A3',[51.95,-527.93],[84.00,-560.18],[19.45,-560.32],[20.22,-495.68],[83.88,-495.89]),
  A4: field('A4',[52.36,-459.90],[84.05,-491.56],[20.45,-491.67],[20.90,-428.05],[83.82,-428.29]),
  B1: field('B1',[-122.43,-457.71],[-91.03,-489.52],[-154.29,-488.98],[-153.57,-425.95],[-90.99,-426.34]),
  B2: field('B2',[-122.68,-525.42],[-91.10,-558.04],[-155.29,-557.09],[-153.91,-493.05],[-90.60,-493.85]),
  B3: field('B3',[-54.61,-457.70],[-22.54,-489.23],[-86.07,-489.52],[-86.23,-426.33],[-23.39,-425.70]),
  B4: field('B4',[-54.39,-525.63],[-21.90,-557.95],[-86.38,-557.88],[-86.31,-493.66],[-22.73,-493.40]),
  // This reference direction falls between NIRCam modules A and B.
  ALL: {id:'ALL',ref:[-1.96,-492.90] as XY,corners:[] as XY[],channel:'gap',arcsecPerPixel:null},
} as const
export type WebbFieldId = keyof typeof webbFields

// A separate first-order check of Table 2. Use global signed slopes dx/dz.
// The reflection reverses the axial propagation sign. For a meridional
// height x, the outgoing slope is -slope - 2*x/R. The intercept is obtained
// from the input-height column, the angular scale from the angle column.
// Ignore decentre, field curvature and finite aperture in this check.
function paraxial(){
  let a=1, b=0, c=0, d=1, lastZ=0
  function reflect(z:number, r:number){
    const dz=z-lastZ
    a+=dz*c
    b+=dz*d
    c=-c-2*a/r
    d=-d-2*b/r
    lastZ=z
    const toFocus=-a/c
    const eflM=b+toFocus*d
    return {zM:z+toFocus,eflM,mmPerArcsec:Math.abs(eflM)*arcsecToRad*1000}
  }
  const {PM,SM,TM,FSM}=webbMirrors
  const primary=reflect(PM.z,PM.radius)
  const cassegrain=reflect(SM.z,SM.radius)
  reflect(TM.z,TM.radius)
  const final=reflect(FSM.z,Infinity)
  const sectionEflM=b+(webbApproximation.sectionZM-lastZ)*d
  const nominalEflM=131.4
  return {
    primary,cassegrain,final,
    nominalCassegrainEflM:59.4, nominalEflM,
    nominalMmPerArcsec:nominalEflM*arcsecToRad*1000,
    sectionMmPerArcsec:sectionEflM*arcsecToRad*1000,
    fractionalDifference:final.eflM/nominalEflM-1,
  }
}
export const webbParaxial=paraxial()
