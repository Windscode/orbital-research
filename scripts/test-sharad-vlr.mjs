// Offline by default. --raw-dir <cache> also compares the six PDS source sets
// downloaded by public/repro/sharad_vlr.py, without requiring Python or network.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { inflateSync } from 'node:zlib'
import sharp from 'sharp'
import { loadTypeScript } from './load-typescript.mjs'

const { decodeRadar, profilePath, inflateProfiles, readProfile } = loadTypeScript('src/sharad/radar.ts')
const read = name => readFileSync(join('public/data/sharad', name))
const study = JSON.parse(read('study.json'))
const { inputs, outputs } = JSON.parse(read('sources.json'))
const { preview, profiles, comparisons, histogram, sensitivity, observations } = study
const asArray = b => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)
const mean = a => a.reduce((s, x) => s + x, 0) / a.length
const dB = x => 10 * Math.log10(x)
const centered = (a, i) => mean(a.slice(Math.max(0, i - 100), i + 101))
const near = (x, y, tolerance = 0.000005) => assert(Math.abs(x - y) <= tolerance, String(x) + ' near ' + y)
const within = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
const round = h => [h.signalDb, h.noiseDb, h.localDb].map(x => Number(x.toFixed(2)))
const distance = (p, q) => {
  const rad = Math.PI / 180
  const a = Math.sin((q.lat - p.lat) * rad / 2) ** 2
    + Math.cos(p.lat * rad) * Math.cos(q.lat * rad) * Math.sin((q.lon - p.lon) * rad / 2) ** 2
  return 2 * 3389.5 * Math.asin(Math.sqrt(a))
}
const verify = (record, bytes) => {
  assert.equal(bytes.byteLength, record.bytes, record.name)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), record.sha256, record.name)
}
assert.equal(inputs.length, 38)
assert.equal(new Set(inputs.map(a => a.name)).size, 38)
assert(inputs.every(a => /^https:\/\/pds-geosciences\.wustl\.edu\/mro\//.test(a.url)
  && a.url.endsWith('/' + a.name) && /^[0-9a-f]{64}$/.test(a.sha256) && a.bytes > 0))
const panoramas = [preview.radar, preview.clutter, preview.zero, preview.moderate]
assert.deepEqual(outputs.map(a => a.name), ['study.json', 'traces.bin', ...panoramas, ...profiles.files])
for (const a of outputs) verify(a, read(a.name))
const totalBytes = outputs.reduce((n, a) => n + a.bytes, 0)
assert(totalBytes < 20 * 1024 ** 2)
for (const file of panoramas) {
  const { format, width, height, hasAlpha } = await sharp(read(file)).metadata()
  assert.deepEqual([format, width, height], ['webp', preview.width, preview.height])
  assert.equal(hasAlpha, file === preview.moderate)
}
const alpha = await sharp(read(preview.moderate)).extractChannel('alpha').raw().toBuffer()
for (let i = 0; i < alpha.length; i++) {
  const x = i % preview.width
  assert.equal(alpha[i], x < 2128 ? 255 : x === 2128 ? 128 : 0)
}
assert.deepEqual([study.id, study.date, study.version, study.lines, study.datumLine, study.stepUs,
  study.noiseOffset, study.smoothingWindow], ['7858301', '2023-05-02', 1, 3600, 1800, .0375, 266, 201])
assert.deepEqual([preview.width * 2, preview.height * 2, preview.firstLine, preview.lastLine],
  [study.count, profiles.lastLine + 1 - profiles.firstLine, 900, 2899])
assert.deepEqual(observations.map(t => [t.id, t.rollDeg, t.count]), [
  ['7858301', 120, 6292], ['5725702', 0, 7702], ['7822602', 0, 4520],
  ['2028301', 0, 7436], ['8020401', 28, 2880], ['7787101', 28, 1914],
])

const data = asArray(read('traces.bin'))
const traces = decodeRadar(data)
assert.equal(traces.length, 6292)
assert.throws(() => decodeRadar(data.slice(0, -1)))
const broken = data.slice(0)
new DataView(broken).setUint16(12 + 22, 0, true)
assert.throws(() => decodeRadar(broken))
assert.equal(study.startUtc, '2023-05-02T11:22:41.660Z')
assert.equal(study.endUtc, '2023-05-02T11:37:52.004Z')
assert.equal(traces[0].utc, study.startUtc)
assert.equal(traces.at(-1).utc, study.endUtc)
const example = traces[1232]
assert.equal(example.simGate[3], 2.1471112919297514e-13)
assert.deepEqual([example.utc, example.lat, example.lon, example.nadirLine, example.firstLine,
  example.peakLine, example.noiseLine, example.signal, example.noise, example.zero.index, example.moderate.index],
  ['2023-05-02T11:25:40.891Z', 3.7221, 197.9212, 2214, 2208, 2211, 1945,
    0.005167619790881872, 8.363099914276972e-05, 7220, 1401])

const intervals = new Set(), offsets = Array(7).fill(0)
const noise = mean(traces.map(t => t.noise))
near(noise, study.meanNoise, 1e-14)
near(noise, 6.145737912399667e-5, 1e-14)
const curve = traces.map(t => dB(t.signal / noise))
near(mean(curve), study.peakMeanDb)
let arc = 0
for (const [i, t] of traces.entries()) {
  if (i) {
    intervals.add(Date.parse(t.utc) - Date.parse(traces[i - 1].utc))
    arc += distance(t, traces[i - 1])
  }
  near(t.distanceKm, arc, .0002)
  assert.equal(t.index, i)
  assert.equal(t.gate.length, 7)
  assert.equal(t.simGate.length, 7)
  assert(t.gate.every(x => Number.isFinite(x) && x > 0))
  assert(t.simGate.every(x => Number.isFinite(x) && x >= 0))
  assert.equal(t.signal, Math.max(...t.gate))
  assert.equal(t.peakLine, t.nadirLine - 3 + t.gate.indexOf(t.signal))
  assert.equal(t.noiseLine, t.peakLine - 266)
  assert(t.noiseLine >= profiles.firstLine && t.nadirLine + 3 <= profiles.lastLine)
  offsets[t.peakLine - t.nadirLine + 3]++
  near(t.localDb, dB(t.signal / t.noise))
  near(t.trackDb, curve[i])
  near(t.smoothDb, centered(curve, i))
}
assert.deepEqual(intervals, new Set([137, 138, 148, 149]))
assert.deepEqual(study.peakOffsets, offsets)
assert.deepEqual(offsets, [1026, 442, 511, 593, 723, 807, 2190])
near(arc, study.distanceKm)
near(arc, 2907.293158468132)
near(histogram.predicted.signalDb, mean(traces.map(t => dB(t.gate[3]))))
near(histogram.optimized.signalDb, mean(traces.map(t => dB(t.signal))))
near(histogram.optimized.noiseDb, mean(traces.map(t => dB(t.noise))))
near(histogram.optimized.localDb, mean(traces.map(t => t.localDb)))
// Appendix A1, d–f. Nearest-integer 267 is close but does not reproduce all six labels.
assert.deepEqual(round(histogram.predicted), [-19.62, -42.65, 23.03])
assert.deepEqual(round(histogram.optimized), [-16.33, -42.63, 26.30])
assert.deepEqual(round(histogram.predicted267), [-19.62, -42.66, 23.04])
assert.deepEqual(round(histogram.roundedUp), [-16.33, -42.62, 26.29])

const scenes = new Map(observations.map(t => [t.id, t]))
for (const [key, count, expected, alt, starts] of [
  ['zero', 6292, 8.95977303, 8.97281026, [0, 1715, 1925]],
  ['moderate', 4257, 4.64034391, 4.66603863, [0, 2710]],
]) {
  const summary = comparisons[key]
  const pairs = traces.filter(t => t[key])
  assert.equal(pairs.length, count)
  assert.equal(summary.count, count)
  const unique = new Set(pairs.map(t => t[key].id + '/' + t[key].index))
  assert.equal(summary.uniqueFootprints, unique.size)
  assert.equal(unique.size, key === 'zero' ? 6211 : 4226)
  assert.deepEqual(summary.segments.map(s => s.startIndex), starts)
  const full = [], separations = []
  for (const [i, t] of pairs.entries()) {
    const match = t[key], scene = scenes.get(match.id)
    assert.equal(t.index, i)
    assert.equal(scene.rollDeg, key === 'zero' ? 0 : 28)
    assert(match.index >= 0 && match.index < scene.count)
    const km = distance(t, match)
    near(match.separationKm, km, .000001)
    separations.push(km)
    if (i >= 100 && i + 100 < study.count && match.index >= 100 && match.index + 100 < scene.count) {
      full.push(t.smoothDb - match.smoothDb)
    }
  }
  separations.sort((a, b) => a - b)
  near(summary.medianSeparationKm, (separations[Math.floor((count - 1) / 2)] + separations[Math.floor(count / 2)]) / 2)
  near(summary.maxSeparationKm, separations.at(-1))
  near(summary.vlrMeanDb, mean(pairs.map(t => t.smoothDb)))
  near(summary.referenceMeanDb, mean(pairs.map(t => t[key].smoothDb)))
  near(summary.gainDb, summary.vlrMeanDb - summary.referenceMeanDb)
  near(summary.gainDb, expected)
  near(sensitivity[key + '267Db'], alt)
  near(sensitivity[key + 'FullWindowDb'], mean(full))
  assert.equal(sensitivity[key + 'FullWindowCount'], full.length)
  for (const segment of summary.segments) {
    const part = pairs.slice(segment.startIndex, segment.endIndex + 1)
    assert.equal(part.length, segment.count)
    assert(part.every(t => t[key].id === segment.id))
    near(segment.gainDb, mean(part.map(t => t.smoothDb - t[key].smoothDb)))
  }
}
assert.equal(study.paperGainDb, 9)
assert.equal(Math.round(comparisons.zero.gainDb), study.paperGainDb)
const common = traces.filter(t => t.zero && t.moderate)
assert.equal(sensitivity.commonCount, common.length)
near(sensitivity.commonZeroDb, mean(common.map(t => t.smoothDb - t.zero.smoothDb)))
near(sensitivity.commonModerateDb, mean(common.map(t => t.smoothDb - t.moderate.smoothDb)))
near(sensitivity.commonZeroDb, 8.49186)

for (const i of [-1, .5, 6292]) assert.throws(() => profilePath(study, i))
assert.throws(() => readProfile(study, new Uint8Array(1), 0))
assert.equal(profiles.files.length, Math.ceil(traces.length / profiles.tracesPerFile))
assert.equal(profiles.totalSamples, 12584000)
assert.equal(profiles.clipped, 124)
const { clutterLog10Floor: floor, clutterLog10Max: ceiling } = preview
const brightness = x => within((Math.log10(x + 1e-30) - floor) / (ceiling - floor), 0, 1)
for (let start = 0; start < traces.length; start += profiles.tracesPerFile) {
  const path = profilePath(study, start)
  const packed = read(path)
  assert(packed.length < 512 * 1024)
  const block = await inflateProfiles(asArray(packed))
  assert.deepEqual(Buffer.from(block), inflateSync(packed))
  for (const t of traces.slice(start, start + profiles.tracesPerFile)) {
    assert.equal(profilePath(study, t.index), path)
    const { db, firstLine, clutter } = readProfile(study, block, t.index)
    const level = (row, power) => near(db[row - firstLine], within(dB(power / noise), -12, 51.75), .125001)
    level(t.noiseLine, t.noise)
    for (let j = 0; j < 7; j++) {
      const line = t.nadirLine - 3 + j
      level(line, t.gate[j])
      near(clutter[line - firstLine], brightness(t.simGate[j]), .5 / 255 + 1e-7)
    }
  }
}

if (process.argv[2] === '--raw-dir') verifyOriginals(process.argv[3])
console.log('SHARAD VLR1 ·', traces.length, '迹 · 0° +8.96 dB · 约 28° +4.64 dB ·',
  profiles.files.length, '份剖面 ·', (totalBytes / 1e6).toFixed(2), 'MB')

function verifyOriginals(dir) {
  assert(dir, 'Provide the directory of the cached PDS files')
  const load = name => readFileSync(join(dir, name))
  for (const a of inputs) verify(a, load(a.name))
  const tracks = observations.map(({ id, count, meanNoise, rollDeg }) => {
    const prefix = 's_0' + id + '_'
    const rows = suffix => load(prefix + suffix).toString('ascii').trim().split(/\r?\n/).map(s => s.split(','))
    const geom = rows('geom.tab'), [header, ...rtrn] = rows('rtrn.csv')
    const radar = load(prefix + 'rgram.img')
    const power = (line, i) => radar.readFloatLE(4 * (count * line + i))
    assert.equal(radar.length, 4 * 3600 * count)
    assert.equal(geom.length, count)
    assert.equal(rtrn.length, count)
    const points = geom.map(([col, utc, lat, lon], i) => {
      const row = rtrn[i]
      assert.equal(+col, i + 1)
      assert.equal(+row[0], i + 1)
      const line = +row[header.indexOf('NadirLine')]
      const gate = Array.from({ length: 7 }, (_, j) => power(line + j - 3, i))
      const signal = Math.max(...gate), peak = line - 3 + gate.indexOf(signal)
      const sample = power(peak - 266, i)
      if (id === study.id) {
        const t = traces[i]
        assert.deepEqual([t.utc, t.lat, t.lon, t.firstLine, t.nadirLine, t.gate, t.noise],
          [utc.trim() + 'Z', +lat, +lon, +row[header.indexOf('FirstLine')], line, gate, sample])
      }
      return { lat: +lat, lon: +lon, peak, signal, sample, alt: power(peak - 267, i),
        predicted: power(line - 266, i), predicted267: power(line - 267, i) }
    })
    if (id === study.id) {
      for (const k of ['predicted', 'predicted267']) {
        near(mean(points.map(p => dB(p[k]))), histogram[k].noiseDb, 1e-10)
      }
      near(mean(points.map(p => dB(p.alt))), histogram.roundedUp.noiseDb, 1e-10)
    }
    near(mean(points.map(p => p.sample)), meanNoise, 1e-14)
    const track = points.map(p => dB(p.signal / meanNoise))
    const altShift = dB(meanNoise / mean(points.map(p => p.alt)))
    points.forEach((p, i) => { p.smooth = centered(track, i) })
    const lats = points.map(p => p.lat)
    return { id, points, altShift, min: Math.min(...lats), max: Math.max(...lats), rollDeg }
  })
  // Verify independent matching at uniform intervals plus every splice, including
  // the last moderate pair. Compare all matched values at original sample indices.
  const boundary = new Set(Object.values(comparisons).flatMap(c =>
    c.segments.flatMap(s => [s.startIndex, s.endIndex, s.endIndex + 1])))
  for (const key of ['zero', 'moderate']) {
    const eligible = tracks.filter(a => a.rollDeg === (key === 'zero' ? 0 : 28))
    const alt = []
    for (const t of traces) {
      const options = eligible.filter(a => t.lat >= a.min && t.lat <= a.max)
      const match = t[key]
      assert.equal(Boolean(match), options.length > 0)
      if (!match) continue
      const source = options.find(a => a.id === match.id)
      const p = source.points[match.index]
      assert.deepEqual([match.lat, match.lon, match.peakLine], [p.lat, p.lon, p.peak])
      near(match.localDb, dB(p.signal / p.sample))
      near(match.smoothDb, p.smooth)
      if (t.index % 64 === 0 || boundary.has(t.index)) {
        const best = Math.min(...options.map(a => Math.min(...a.points.map(q => distance(t, q)))))
        near(best, distance(t, p), 1e-9)
      }
      alt.push(tracks[0].points[t.index].smooth + tracks[0].altShift - p.smooth - source.altShift)
    }
    near(mean(alt), sensitivity[key + '267Db'], 1e-9)
  }
  const sim = load('s_07858301_sim.img')
  assert.equal(sim.length, 271814400)
  const radar = load('s_07858301_rgram.img')
  let block, clipped = 0
  for (const t of traces) {
    for (let row = 0; row <= t.firstLine; row++) {
      const sample = sim.readFloatLE(181209600 + 4 * (row * traces.length + t.index))
      assert.equal(sample > 0, row === t.firstLine)
    }
    t.simGate.forEach((sample, j) => {
      const p = (t.nadirLine - 3 + j) * traces.length + t.index
      assert.equal(sample, sim.readFloatLE(181209600 + 4 * p))
    })
    // Cover the full depth interval, including delays outside the picker.
    if (t.index % profiles.tracesPerFile === 0) block = inflateSync(read(profilePath(study, t.index)))
    const { db, firstLine, clutter } = readProfile(study, block, t.index)
    for (let j = 0; j < db.length; j++) {
      const p = 4 * ((firstLine + j) * traces.length + t.index)
      const relative = dB(radar.readFloatLE(p) / noise)
      const gray = brightness(sim.readFloatLE(181209600 + p))
      if (relative < -12 || relative > 51.75) clipped++
      assert(Math.abs(db[j] - within(relative, -12, 51.75)) <= .125001)
      assert(Math.abs(clutter[j] - gray) <= .5 / 255 + 1e-7)
    }
  }
  assert.equal(clipped, profiles.clipped)
  console.log('PDS 原件一致 · 38 份输入 · 六景实测功率 ·', profiles.totalSamples, '对剖面样点')
}
