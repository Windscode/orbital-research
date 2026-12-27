// The quaternions supplied by SPICE are scalar first, local to parent.
// A Basis below is the three *axes* (the columns of that rotation matrix).
import {
  clockAngle,
  count,
  eventHash,
  wrap,
  type MavenFrame,
  type Row,
  type Triple,
} from '../momag/observations'

export const reconstructionPath = '/data/maven/reconstruction.json'
export const reconstructionHash =
  '54f9b7ba7b2cca74ebe93dc5cf17b9be67c4887c1a7246a665a72d3b7ff22dd3'
export const modelSample = 355
export const marsRadius = 3390
export const axisLabels: Record<MavenFrame, string> = {
  mso: 'MSO',
  sc: '机体',
  py: '+Y 探头',
  my: '−Y 探头',
}
export type Basis = [Triple, Triple, Triple]
type Quat = [number, number, number, number]
export type Reconstruction = {
  schema: string
  eventHash: string
  referenceRow: number
  referenceUtc: string
  iauMars: { radiiKm: Triple; nadirRows: [number, number] }
  scToMso: Quat
  appToSc: Quat
  quaternionScale: number
  spacecraft: {
    originsScM: Record<string, Triple>
    localAxesSc: Record<string, Basis>
    boresightsSc: Record<string, Triple>
  }
  summary: {
    maxDriftDeg: number
    fieldSpanDeg: number
    fieldMaxAbsFrozenShiftDeg: number
    maxFieldDiffNT: number
    maxAppDriftDeg: number
    positionDiffM: Record<string, [number, number]>
  }
  rows: number[][]
}
export type FlightSample = {
  time: number
  field: Record<MavenFrame, Triple>
  position: Triple
  altitude: number
  clock: number
  frozen: number
  shift: number
  drift: number
  appDrift: number
  sunAngle: number
  marsSunAngle: number
  earthAngle: number
  txAngle: number
  lightTime: number
  diskAngle: number
  limbAngle: number
  nadirAngle: number
  ellipsoidHit: boolean
  deltaB: number
  geoError: number
  ltError: number
}
function requireValid(ok: unknown): asserts ok {
  if (!ok) throw Error('MAVEN geometry or epoch mismatch')
}
const norm = (v: readonly number[]) => Math.hypot(...v)
const dot = (a: Triple, b: Triple) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const degrees = 180 / Math.PI
function unit(q: number[]) {
  const d = norm(q)
  requireValid(Math.abs(d - 1) < 2e-10)
  return q.map((x) => x / d) as Quat
}
export function basis([w, x, y, z]: Quat): Basis {
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)],
    [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)],
    [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)],
  ]
}
export const localVector = (v: Triple, b: Basis): Triple => [
  dot(v, b[0]),
  dot(v, b[1]),
  dot(v, b[2]),
]
export function parentVector(v: Triple, b: Basis): Triple {
  return [0, 1, 2].map((i) => v[0] * b[0][i] + v[1] * b[1][i] + v[2] * b[2][i]) as Triple
}
// The reference and measured quaternions are in the same hemisphere.
// Half-chord form avoids catastrophic precision loss near zero rotation.
function rotation(ref: Quat, q: Quat) {
  return 4 * degrees * Math.asin(norm(ref.map((x, j) => x - q[j])) / 2)
}
export function flight(raw: unknown, samples: Row[]): FlightSample[] {
  const a = raw as Reconstruction
  requireValid(
    a?.schema === 'maven-1' &&
      a.eventHash === eventHash &&
      a.referenceRow === modelSample + 1 &&
      a.referenceUtc === '2021-12-23T23:07:54.488Z',
  )
  requireValid(
    a.rows?.length === count && samples.length === count && a.quaternionScale === 1e10,
  )
  const q = (base: Quat, deltas = [0, 0, 0, 0]) =>
    unit(base.map((x, j) => (x + deltas[j]) / a.quaternionScale))
  const ref = q(a.scToMso),
    appRef = q(a.appToSc),
    refAxes = basis(ref)
  const { MAG_PY: plus, MAG_MY: minus } = a.spacecraft.localAxesSc
  const [entry, exit] = a.iauMars.nadirRows
  requireValid(
    a.iauMars.radiiKm.join(',') === '3396.19,3396.19,3376.2' &&
      Number.isInteger(entry) &&
      entry > 1 &&
      entry < exit &&
      exit === count,
  )
  const result = a.rows.map((row, i) => {
    const { mv } = samples[i]
    requireValid(
      row.length === 19 &&
        row.every(Number.isSafeInteger) &&
        row[0] === mv.time &&
        mv.field &&
        mv.angle !== null,
    )
    const sc = q(a.scToMso, row.slice(1, 5)),
      app = q(a.appToSc, row.slice(8, 12))
    const bodyAxes = basis(sc)
    const body = localVector(mv.field, bodyAxes)
    const field = {
      mso: mv.field,
      sc: body,
      py: localVector(body, plus),
      my: localVector(body, minus),
    }
    const frozen = clockAngle(parentVector(body, refAxes))
    requireValid(
      frozen !== null &&
        Object.values(field).every((v) => Math.abs(norm(v) - norm(mv.field!)) < 1e-7),
    )
    const position = row.slice(5, 8).map((v) => v / 1000) as Triple
    const altitude = norm(position) - marsRadius
    const towardMars = localVector(position.map((v) => -v / norm(position)) as Triple, bodyAxes)
    const diskAngle = Math.asin(marsRadius / norm(position)) * degrees
    // The opening centres rotate with the articulated platform. The
    // actual look direction depends on a scan mirror and is not measured.
    const aim = (key: string) => {
      const appFixed = localVector(a.spacecraft.boresightsSc[key], basis(appRef))
      return Math.acos(dot(towardMars, parentVector(appFixed, basis(app)))) * degrees
    }
    const limbAngle = aim('IUVS_LIMB')
    const nadirAngle = aim('IUVS_NADIR')
    const earthAngle = row[15] / 1e7,
      txAngle = row[16] / 1e7
    const lightTime = 1188 + row[17] / 1e6,
      sunAngle = 15 + row[18] / 1e6
    requireValid(
      earthAngle > 0 &&
        earthAngle < 0.005 &&
        txAngle > 0.009 &&
        txAngle < 0.014 &&
        lightTime > 1188.69 &&
        lightTime < 1188.71 &&
        sunAngle > 15.54 &&
        sunAngle < 15.55 &&
        limbAngle >= 0 &&
        limbAngle < 90 &&
        nadirAngle >= 0 &&
        nadirAngle < 90,
    )
    const drift = rotation(ref, sc),
      appDrift = rotation(appRef, app)
    requireValid(
      altitude > 210 &&
        altitude < 755 &&
        drift < 0.004 &&
        appDrift < 0.006 &&
        (i !== modelSample || (drift === 0 && appDrift === 0)),
    )
    const [deltaB, geoError, ltError] = [row[12] / 1e5, row[13] / 100, row[14] / 100]
    requireValid(
      deltaB >= 0 &&
        deltaB < 0.014 &&
        geoError > 280 &&
        geoError < 330 &&
        ltError >= 0 &&
        ltError < 5,
    )
    return {
      time: mv.time,
      field,
      position,
      altitude,
      clock: mv.angle,
      frozen,
      shift: wrap(frozen - mv.angle),
      drift,
      appDrift,
      marsSunAngle: Math.acos(bodyAxes[2][0]) * degrees,
      sunAngle,
      earthAngle,
      txAngle,
      lightTime,
      diskAngle,
      limbAngle,
      nadirAngle,
      ellipsoidHit: i + 1 >= entry && i + 1 <= exit,
      deltaB,
      geoError,
      ltError,
    }
  })
  const max = (f: (v: FlightSample) => number) => Math.max(...result.map(f))
  const summary = a.summary
  requireValid(
    result[0].nadirAngle > result[0].diskAngle &&
      result[count - 1].nadirAngle < result[count - 1].diskAngle,
  )
  requireValid(
    Math.abs(max((v) => v.drift) - summary.maxDriftDeg) < 1e-7 &&
      Math.abs(max((v) => v.appDrift) - summary.maxAppDriftDeg) < 1e-7 &&
      Math.abs(max((v) => Math.abs(v.shift)) - summary.fieldMaxAbsFrozenShiftDeg) < 1e-7 &&
      Math.abs(max((v) => v.clock) + max((v) => -v.clock) - summary.fieldSpanDeg) < 1e-7,
  )
  return result
}
