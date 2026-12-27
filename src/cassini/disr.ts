/** Huygens / DISR numeric archive and nominal rectilinear viewing geometry.
 * Source tables are packed in archive order. See docs/HUYGENS_DISR_V26.md. */
export const disrBands = ['SLI', 'MRI', 'HRI'] as const
export type DisrId = 'near' | 'high'
export type DisrBand = typeof disrBands[number]
export type DisrVector = readonly [number, number, number]
export type DisrFrame = {
  band: DisrBand
  number: number
  width: number
  height: number
  depressionDeg: number
  halfWidthDeg: number
  halfHeightDeg: number
  tableUrl: string
  labelUrl: string
  xmlUrl: string
  min: number
  max: number
  p01: number
  p99: number
  /** Scene order, row-major. Read DN as transmitted and reconstructed, no stretch. */
  dn: Uint32Array
}
export type DisrTriplet = {
  id: DisrId
  startUtc: string
  stopUtc: string
  altitudeKm: number
  predictedKm: number
  exposureMs: number
  azimuthDeg: [number, number]
  eastTiltDeg: [number, number]
  rpm: number
  frames: Record<DisrBand, DisrFrame>
}
type StoredFrame = Omit<DisrFrame,'dn'> & {
  offsetBytes: number
  boresight: DisrVector
}
type StoredTriplet = Omit<DisrTriplet,'frames'> & {
  frames: Record<DisrBand, StoredFrame>
  bytes: number
  sha256: string
}
export type DisrManifest = {
  version: number
  format: string
  captures: Record<DisrId, StoredTriplet>
}
const rad = Math.PI/180
export const titanRadiusKm = 2574.8 // arithmetic mean of the three pck00011 radii
export const disrSaturation = 519168
export const disrCalibrationUrl = 'https://atmos.nmsu.edu/PDS/data/PDS4/Huygens/hpdisr_bundle/document/DISR_CALIBRATION_DOCUMENTS/IMAGERS/IMAGE_CALIBRATION_DOC/IMAGE_CALIBRATION_DOCUMENT.PDF#page=20'

// Doose et al., DISR calibration report, tables 2.2-1 and §2.2, flight unit 3.
// Seven independent angular anchors, not a warp or correction for the raw DN.
const anchor = (yawDeg: number, nadirDeg: number) => ({
  yawDeg, depressionDeg: Number((90-nadirDeg).toFixed(2)),
})
export const disrCalibration = {
  SLI: {
    topLeft:anchor(-11.88,96.45), top:anchor(-.13,96.12), topRight:anchor(11.74,95.51),
    center:anchor(.26,70.85),
    bottomLeft:anchor(-16.75,45.87), bottom:anchor(-.21,45.70), bottomRight:anchor(15.73,47.82),
  },
  MRI: {
    topLeft:anchor(-13.81,47.19), top:anchor(.58,46.21), topRight:anchor(14.18,47.52),
    center:anchor(.63,31.29),
    bottomLeft:anchor(-32.58,19.04), bottom:anchor(1.20,15.98), bottomRight:anchor(34.79,19.23),
  },
  HRI: {
    topLeft:anchor(-12.74,22.57), top:anchor(.45,22.29), topRight:anchor(12.36,22.69),
    center:anchor(.40,14.50),
    bottomLeft:anchor(-35.37,8.24), bottom:anchor(.72,6.71), bottomRight:anchor(36.91,8.42),
  },
} as const

/** Ideal projection, no distortion calibration. Scene coordinates [0,1] over
 * the active 254 rows. +X is up, +Z out through DISR and +Y to the right. */
export function disrDirection(frame: Pick<DisrFrame,'depressionDeg'|'halfWidthDeg'|'halfHeightDeg'>,
                              u: number, v: number) {
  if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) throw RangeError('Outside DISR footprint')
  const a = frame.depressionDeg * rad
  const right = (2*u-1) * Math.tan(frame.halfWidthDeg*rad)
  const up = (1-2*v) * Math.tan(frame.halfHeightDeg*rad)
  const len = Math.hypot(1,right,up)
  const axis: DisrVector = [
    (-Math.sin(a) + up*Math.cos(a))/len,
    right/len,
    (Math.cos(a) + up*Math.sin(a))/len,
  ]
  return {
    axis,
    depressionDeg: Math.atan2(-axis[0], Math.hypot(axis[1],axis[2]))/rad,
    yawDeg: Math.atan2(axis[1],axis[2])/rad,
  }
}

/** Zero-based x,y in scene order. Archive row and pixel column are one-based.
 * Column 1 of the table itself is the row counter, outside the detector array. */
export function disrPixel(frame: DisrFrame, x: number, y: number) {
  const { width, height, dn } = frame
  if (!Number.isInteger(x) || !Number.isInteger(y) || !(x >= 0 && x < width && y >= 0 && y < height))
    throw RangeError('Outside DISR array')
  const edgeRow = y === 0 || y === height-1
  const d = dn[y*width+x], usable = !edgeRow && d > 0 && d < disrSaturation
  // Outside the active area report only the boundary direction, tagged unusable.
  const v = Math.min(1,Math.max(0,(y-.5)/(height-2)))
  return { dn:d, rawRow:height-y, rawColumn:width-x, edgeRow, usable,
           ...disrDirection(frame,(x+.5)/width,v) }
}

/** Level probe above a smooth spherical Titan. Distances along the surface
 * are measured from the sub-probe point. A ray above the limb has no intercept. */
export function disrGround(altitudeKm: number, depressionDeg: number) {
  if (!(Number.isFinite(altitudeKm) && altitudeKm > 0 && Math.abs(depressionDeg) <= 90))
    throw RangeError('Expected a descent altitude and a signed angle')
  const radius = titanRadiusKm, initial = radius + altitudeKm
  const dip = Math.acos(radius / initial)
  const horizon = { horizonDipDeg:dip/rad, horizonKm:dip*radius }
  if (depressionDeg < horizon.horizonDipDeg)
    return { ...horizon, groundKm:null, slantKm:null }
  const a = depressionDeg*rad, down = initial*Math.sin(a)
  const q = altitudeKm * (initial + radius)
  const disc = Math.max(0, down*down - q)
  const slantKm = q / (down + Math.sqrt(disc)) // nearer solution, stable at nadir
  const groundKm = radius * Math.atan2(slantKm*Math.cos(a),initial-slantKm*Math.sin(a))
  return { ...horizon, groundKm, slantKm }
}

export async function decodeDisr(manifest: DisrManifest, id: DisrId, buffer: ArrayBuffer): Promise<DisrTriplet> {
  const t = manifest.captures[id]
  if (manifest.version !== 1 || manifest.format !== 'uint24le' || !t || t.id !== id ||
      t.bytes !== 356352 || buffer.byteLength !== t.bytes || !(t.altitudeKm > 0))
    throw Error('Unexpected DISR product')
  const bytes = new Uint8Array(buffer)
  if (globalThis.crypto?.subtle) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256',buffer))
    const hex = Array.from(digest,n => n.toString(16).padStart(2,'0')).join('')
    if (hex !== t.sha256) throw Error('DISR digest mismatch')
  }
  const frames = {} as Record<DisrBand, DisrFrame>
  let next=0
  for (const band of disrBands) {
    const f = t.frames[band]
    if (f.band !== band || f.offsetBytes !== next || f.height !== 256 ||
        f.width !== ({ SLI:128, MRI:176, HRI:160 })[band] ||
        !(f.p01 < f.p99 && f.min <= f.p01 && f.max >= f.p99) ||
        !(f.halfWidthDeg > 0 && f.halfHeightDeg > 0)) throw Error('Unexpected DISR label')
    const direction = disrDirection(f,.5,.5).axis
    if (direction.some((n,i) => !(Math.abs(n-f.boresight[i]) < 1e-10)))
      throw Error('Unexpected DISR camera axis')
    const dn = new Uint32Array(f.width*f.height)
    let min = Infinity, max = -Infinity
    for (let i=dn.length-1;i>=0;i--,next+=3) {
      // Both axes reverse from transmitted row/column order. Do this exactly once.
      const raw = bytes[next] + 256*bytes[next+1] + 65536*bytes[next+2]
      if (raw > disrSaturation) throw Error('Invalid DISR DN')
      dn[i]=raw
      min=Math.min(min,raw)
      max=Math.max(max,raw)
    }
    if (min !== f.min || max !== f.max) throw Error('DISR range mismatch')
    frames[band] = { ...f, dn }
  }
  if (next !== buffer.byteLength) throw Error('Incomplete DISR decode')
  return { ...t, frames }
}
