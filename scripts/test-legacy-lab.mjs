// Offline cross-checks. The existing per-instrument suites verify complete
// archives. Here we also exercise malformed inputs before a view can use them.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import ts from 'typescript'
import sharp from 'sharp'
import { loadTypeScript } from './load-typescript.mjs'

const read = filename => readFileSync('public/data/' + filename)
const text = filename => read(filename).toString('utf8')
const json = filename => JSON.parse(readFileSync(filename, 'utf8'))
const arrayBuffer = b => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const near = (x, y, eps) => assert(Math.abs(x - y) < eps, String(x) + ' vs ' + y)
const source = name => loadTypeScript('src/' + name + '.ts')

// A typed quantity must not silently change a rounded, full-precision preset.
const field = {}
const compiled = ts.transpileModule(readFileSync('src/orbitLabUI.tsx', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
})
new Function('require', 'exports', compiled.outputText)(createRequire(import.meta.url), field)
const { committedOrbitValue: commit } = field
const { synchronousAltitude } = source('orbitObservation')
const { missionState, missionReport, defaultMission } = source('orbitMission')
const { transferPlan, transferReport } = source('orbitTransfer')
const { driftReport } = source('orbitDrift')
for (const input of ['', 'NaN', 'Infinity', synchronousAltitude.toFixed(5)]) {
  assert.equal(commit(input, synchronousAltitude, 200, 36000), synchronousAltitude)
}
assert.equal(commit('700.0000000000001', 1700, 700, 80000), 700)
assert.equal(commit('700.123458', 1700, 700, 80000), 700.12346)
assert.equal(commit('-2', 700, 200, 36000), 200)
assert.equal(commit('1e8', 700, 200, 36000), 36000)
const radii = { perigee: 700, apogee: 700.0000000000001 }
const drift = driftReport({ ...radii, inclination: 51.6, raan: 0, argPerigee: 270, meanAnomaly: 0 }, 30)
assert.equal(drift.result.circular, true)
assert.equal(drift.result.apsidal, null)
assert.equal(drift.check.fine.apsidal, null)
assert.equal(transferPlan({ initial: radii.apogee, target: radii.perigee, plane: 20 }, 3).guides.coastTime, 0)
const { units } = missionReport(defaultMission, 0)
assert.equal(units.earthRotation, 'rad/s')
assert.equal(units.energy, 'km^2/s^2')
assert.equal(transferReport({ initial: 400, target: 800, plane: 0 }, 0, 50).units.mu, 'km^3/s^2')

// NAIF conics_c via SpiceyPy 8.4.0. Elements are rp, e, i, Ω, ω, M0,
// t0=0 and GM=398600.4418. Use R=6378.137 km and angles in radians.
for (const [elements, t, expected] of [
  [[200, 80000, 89.999999, 37, 270, 15], 211406.75,
    [18337.843272105474, 13818.557212588023, 52381.64353653701, -.26177308957103146, -.19726012175579657, 2.2924237359224238]],
  [[600, 39700, 180, 15, 75, 300], 49686.25,
    [7023.384464738996, -2981.3706096892342, 0, -5.900728260937088, -7.391793762553226, 0]],
  [[400, 400, 51.6, 25, 0, 0], 1234.5,
    [-688.1506293843754, 4254.333336819325, 5231.657267183567, -7.193733488010116, -2.4439609236538336, 1.0411714540541819]],
]) {
  const [perigee, apogee, inclination, raan, argPerigee, meanAnomaly] = elements
  const { position, velocity } = missionState({ perigee, apogee, inclination, raan, argPerigee, meanAnomaly }, t)
  position.forEach((x, i) => near(x, expected[i], 2e-8))
  velocity.forEach((x, i) => near(x, expected[i + 3], 1e-11))
}

// The 6 h grid uses 10:16:00. NASA's finer event time is 10:16:07.
const light = json('research/voyager-light-time-v18.json')
const horizons = kind => {
  const src = light.sources[kind]
  const raw = read('voyager-light-day/' + src.file)
  assert.equal(sha(raw), src.sha256)
  return JSON.parse(raw).result.split('$$SOE')[1].split('$$EOE')[0].trim().split(/\r?\n/)
    .map(row => row.split(',').map(s => s.trim()))
}
const geometric = horizons('vectors'), received = horizons('observer')
assert.deepEqual([geometric.length, received.length, light.samples.length], [13, 13, 13])
for (const [i, row] of light.samples.entries()) {
  const v = geometric[i], o = received[i]
  const stamp = row.utc.replace('-11-', '-Nov-')
  assert.equal(v[1], 'A.D. ' + stamp + ':00.0000')
  assert.equal(o[0], stamp)
  near(Math.hypot(...v.slice(2, 5).map(Number)), row.rangeKm, 0.0001)
  near(row.rangeKm / 299792.458, row.geometricSeconds, 1e-9)
  near(+v[8], row.geometricSeconds, 1e-9)
  near(+o[5], row.downlinkMinutes, 1e-10)
}
assert.equal(light.samples[4].utc, '2026-11-18 10:16')
const gapKm = 299792.458 * 86400 - light.samples[4].rangeKm
near(gapKm, 177.7341, .0001)
near(gapKm / Number(geometric[4][10]), 7, .01)
near(light.samples[4].downlinkMinutes * 60, 86395.1369772, 1e-7)

const slr = source('slrObservations')
const crd = name => text('lageos-slr/' + slr.snapshotFile(name))
const greenbelt = crd('greenbelt')
for (const wrong of [
  greenbelt.replace(/^11 .*$/gm, ''),
  greenbelt.replace(/^20 .*$/gm, ''),
  greenbelt.replace(/^h4\s+1/m, 'h4 0'),
  greenbelt.replace('0.053763715376', '-0.053763715376'),
  greenbelt.replace('120.0', '0.0'),
]) assert.throws(() => slr.readSession(wrong))
const normal = Object.fromEntries(slr.stations.map(({ id }) => [id, slr.readSession(crd(id))]))
const full = slr.readSession(crd('simosato-full'))
assert.equal(slr.checkedObservations({ normal, full }).full.shots.length, 89)
for (const wrong of [
  { ...normal.greenbelt, stationDelay: 0 }, { ...normal.greenbelt, code: 'SISL' },
  { ...normal.greenbelt, date: '2026-12-02' }, { ...normal.greenbelt, points: normal.greenbelt.points.slice(1) },
]) assert.throws(() => slr.checkedObservations({ normal: { ...normal, greenbelt: wrong }, full }))
assert.throws(() => slr.checkedObservations({ normal, full: { ...full, shots: full.shots.slice(1) } }))
const moved = structuredClone(full)
moved.shots[0].seconds += .001
assert.throws(() => slr.checkedObservations({ normal, full: moved }))

const { readTelemetry, readField, parseDaily } = source('ctimPackets')
const packets = read('ctim-telemetry/ctim-2021.ccsds')
const daily = text('ctim-telemetry/ctim-l3-daily.txt')
const ctim = readTelemetry(packets, daily)
assert.equal(ctim.days.filter(d => d.one > 0).length, 225)
assert.equal(readField(packets, ctim.packets[0], [123, 16, false]), 7527)
for (const def of [[-1, 8], [0, 0], [100, 54], [911, 2], [912, 1]]) {
  assert.throws(() => readField(packets, ctim.packets[0], [...def, false]), RangeError)
}
assert.throws(() => readField(packets.subarray(0, 100), ctim.packets[0], [0, 1, false]), RangeError)
const altered = Buffer.from(packets)
altered[ctim.packets[159].start + 1] = 33
assert.throws(() => readTelemetry(altered, daily))
assert.throws(() => parseDaily(daily.replace('20220805.500', '20220230.500')))
assert.throws(() => readTelemetry(packets, daily.replace(/^20220805.*$/m, '')))

const pws = source('voyagerPlasma')
const catalog = pws.densityFiles.map((name, i) => pws.readCatalog(text('voyager-pws/' + name + '.csv'), i))
assert.deepEqual(catalog.map(rows => rows.length), [755, 5])
assert.equal(catalog[0].length - new Set(catalog[0].map(r => r.utc)).size, 7)
assert.throws(() => pws.readCatalog(text('voyager-pws/' + pws.densityFiles[0] + '.csv'), 1))
const spectrum = pws.readSpectrum(json('public/data/voyager-pws/spectrum.json'))
for (const bad of [null, {}, { ...spectrum, epochs: [] }, { ...spectrum, bins: spectrum.bins.slice(1) },
  { ...spectrum, power: [Array(81).fill(0), ...spectrum.power.slice(1)] }]) assert.throws(() => pws.readSpectrum(bad))
for (const [i, avg] of spectrum.average.entries()) {
  near(avg, spectrum.power.reduce((s, row) => s + row[i], 0) / spectrum.power.length, 5.1e-6)
}
assert.equal(catalog[1][1].density, .087)
near(pws.electronDensity(2650), .087, .0002)

const seismic = source('marsSeis')
const wave = read('mars-seis/s0173a.mseed')
for (const short of [wave.subarray(512), wave.subarray(0, -512)]) {
  assert.throws(() => seismic.readMarsMiniSeed(arrayBuffer(short)), /完整八分钟/)
}
for (const trace of Object.values(seismic.readMarsMiniSeed(arrayBuffer(wave)))) {
  assert.deepEqual(seismic.timeWindow(trace.times, seismic.eventStart, seismic.eventEnd), { lo: 0, hi: 9599 })
  const y = seismic.shortPeriodCounts(trace.counts)
  assert.equal(y.filter(x => x === null).length, 100)
  assert(Number.isFinite(y[50]) && Number.isFinite(y[9549]))
}

for (const [i, frame] of json('research/viking-camera-v19.json').frames.entries()) {
  const raw = await sharp('public/images/archive/viking-12a00' + (i + 1) + '.png').greyscale().raw().toBuffer()
  assert.equal(raw.length, frame.width * frame.height)
  assert.equal(sha(raw), frame.pixelSha256)
  assert.equal(raw.reduce((sum, v) => sum + v, 0), frame.checksum)
  assert(raw.every(v => v % 4 === 0))
  for (const p of frame.landmarks) assert.equal(raw[(p.y - 1) * frame.width + p.x - 1], p.dn)
  for (const x of frame.missingColumns) {
    for (let y = 0; y < frame.height; y++) assert.equal(raw[y * frame.width + x - 1], 0)
  }
}
console.log('PASS legacy laboratory · CSPICE states, rounded inputs, paired CRD, Horizons, CTIM, PWS, miniSEED and Viking DN')
