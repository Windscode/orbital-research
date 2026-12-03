import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'

const root = new URL('../', import.meta.url)
const folder = new URL('public/data/software-v25/', root)
const asset = (name) => readFile(new URL(name, folder))
const json = async (name) => JSON.parse(await asset(name))
const catalog = async (name) => JSON.parse(await readFile(new URL('research/' + name, root)))
const near = (a, b, tolerance) => assert.ok(Math.abs(a - b) <= tolerance, [a, b, tolerance].join(' / '))

const [manifest, resources, cases, marks] = await Promise.all([
  json('sources.json'), catalog('library.json'), catalog('software-field-notes-v24.json'), catalog('software-marks.json'),
])
const supplied = (await readdir(folder)).filter((name) => name !== 'sources.json')
assert.deepEqual(Object.keys(manifest.files).sort(), supplied.sort())
await Promise.all(Object.entries(manifest.files).map(async ([name, {bytes, sha256}]) => {
  const data = await asset(name)
  assert.equal(data.length, bytes, name)
  assert.equal(createHash('sha256').update(data).digest('hex'), sha256, name)
}))
for (const [name, source] of Object.entries(manifest.upstream)) {
  assert.ok(manifest.files[name])
  assert.equal(new URL(source.url).protocol, 'https:')
  assert.ok(source.credit && source.role)
}
for (const sample of manifest.datasets) {
  sample.upstream.forEach((name) => assert.ok(manifest.upstream[name]))
  sample.outputs.forEach((name) => assert.ok(manifest.files[name]))
}
const publications = new Set(['官方案例', '官方任务资料', '机构公开应用记录'])
for (const id of [
  'rms-opus', 'jpl-vicar', 'naif-webgeocalc', 'jpl-monte', 'nasa-copernicus', 'gaia-archive',
  'cds-aladin', 'stilts', 'llnl-visit', 'airbus-thermica', 'ansys-hfss',
]) {
  const entry = resources.find((r) => r.id === id)
  const note = cases.find((r) => r.id === id)
  assert.ok(entry.usageEvidence.some((row) => publications.has(row.evidenceType)), id + ': application evidence filter')
  assert.notEqual(entry.inputs, note.input, id)
  assert.notEqual(entry.outputs, note.output, id)
  assert.ok(note.sources.length >= 3)
}
for (const id of ['stilts', 'gaia-archive', 'llnl-visit', 'rms-opus', 'cds-aladin']) {
  assert.ok(marks.some((m) => m.id === id))
}

const [dn, iof, rawLabel, calibratedLabel, frame, opus, links] = await Promise.all([
  asset('W1866600688_1.IMG'), asset('W1866600688_1_CALIB.IMG'), asset('W1866600688_1.LBL'),
  asset('W1866600688_1_CALIB.LBL'), json('cassini-frame.json'), json('opus-metadata.json'), json('opus-files.json'),
])
const files = links.data[frame.observation.opusId]
for (const url of [...files.coiss_raw.slice(0, 2), ...files.coiss_calib]) {
  assert.equal(manifest.upstream[url.split('/').at(-1)].url, url)
}
const times = opus['General Constraints']
assert.equal(frame.observation.startUtc, times.time1 + 'Z')
assert.equal(frame.observation.stopUtc, times.time2 + 'Z')
assert.equal((Date.parse(frame.observation.stopUtc) - Date.parse(frame.observation.startUtc)) / 1000, 3.8)
assert.match(rawLabel.toString(), /FILTER_NAME = \("CL1","VIO"\)/)
assert.match(rawLabel.toString(), /DATA_CONVERSION_TYPE = "TABLE"/)
assert.match(calibratedLabel.toString(), /FILE_RECORDS = 1025/)
assert.match(calibratedLabel.toString(), /\^IMAGE = \("W1866600688_1_CALIB\.IMG",2\)/)
const rawHead = dn.toString('ascii', 0, 3144)
const calHead = iof.toString('ascii', 0, 4096)
assert.match(rawHead, /LBLSIZE=3144[\s\S]+NBB=24\s+NLB=1/)
assert.match(calHead, /LBLSIZE=4096[\s\S]+NBB=0\s+NLB=1/)
assert.match(calHead, /TASK='CISSCAL 4\.0beta'/)
assert.match(calHead, /UNITS='I\/F'\s+CALIBRATION_STAGE='10'/)
assert.equal(iof.length, 4096 * 1026)
assert.equal(dn.length, 1048 * 1028)
assert.deepEqual(frame.profiles.map((p) => p.row), [256, 512, 768])
for (const line of frame.profiles) {
  assert.equal(line.dn.length, 1024)
  assert.equal(line.iof.length, 1024)
  for (let x = 0; x < 1024; x++) {
    assert.equal(line.dn[x], dn[4192 + (line.row - 1) * 1048 + 24 + x])
    near(line.iof[x], iof.readFloatLE(8192 + 4 * ((line.row - 1) * 1024 + x)), 5.01e-10)
  }
}
let negative = 0
for (let offset = 8192; offset < iof.length; offset += 4) {
  if (iof.readFloatLE(offset) < 0) negative++
}
assert.equal(negative, 16)
assert.equal(frame.profiles[1].dn[511], 255)
near(frame.profiles[1].iof[511], 0.298946410, 1e-9)
for (const name of Object.values(frame.images)) {
  const webp = await asset(name.split('/').at(-1))
  assert.equal(webp.toString('ascii',8,12), 'WEBP')
  assert.equal(webp.toString('ascii',12,16), 'VP8L')
  const header = webp.readUInt32LE(21)
  assert.equal((header & 0x3fff) + 1, 1024)
  assert.equal(((header >>> 14) & 0x3fff) + 1, 1024)
}

const [gaia, csv, selection, adql] = await Promise.all([
  json('gaia-field.json'), asset('gaia-m67-dr3.csv'), asset('m67-motion-1.vot'), asset('m67.adql'),
])
const [csvHead, ...csvRows] = csv.toString().trim().split(/\r?\n/).map((row) => row.split(','))
assert.deepEqual(csvHead, ['source_id','ra','dec','parallax','parallax_error','pmra','pmdec','phot_g_mean_mag','bp_rp','ruwe'])
assert.equal(gaia.stars.length, 756)
const normalizeQuery = (text) => text.replace(/\s+/g, ' ').trim()
assert.equal(normalizeQuery(new URL(manifest.upstream['gaia-m67-dr3.csv'].url).searchParams.get('QUERY')), normalizeQuery(adql.toString()))
const starFields = ['ra', 'dec', 'parallax', 'parallaxError', 'pmra', 'pmdec', 'g', 'color', 'ruwe']
assert.equal(csvRows.length, gaia.stars.length)
csvRows.forEach(([id, ...values], n) => {
  const star = gaia.stars[n]
  assert.equal(star.id, id)
  assert.ok(BigInt(id) > BigInt(Number.MAX_SAFE_INTEGER))
  values.forEach((value, col) => assert.equal(star[starFields[col]], value === '' ? null : Number(value)))
})
const withMotion = gaia.stars.filter((s) => s.pmra !== null && s.pmdec !== null)
assert.equal(withMotion.length, gaia.withMotion)
assert.equal(gaia.missingMotion, gaia.stars.length - withMotion.length)
assert.equal(gaia.withColor, gaia.stars.filter((s) => s.color !== null).length)
assert.deepEqual([withMotion.length, gaia.withColor], [745, 747])
assert.ok(gaia.stars.some((s) => s.parallax !== null && s.parallax < 0))
const inside = (radius) => withMotion.filter((s) => Math.hypot(s.pmra + 10.94, s.pmdec + 2.95) <= radius)
for (const {radius, count} of gaia.cuts) {
  assert.equal(count, inside(radius).length)
}
assert.deepEqual(gaia.cuts.map(({count}) => count), [459,514,538])
const voter = selection.toString()
assert.equal((voter.match(/<FIELD /g) ?? []).length, 10)
assert.match(voter, /datatype="long" name="source_id" ucd="meta.id;meta.main"/)
for (const key of ['ra', 'dec']) {
  assert.ok(voter.includes('name="' + key + '" ucd="pos.eq.' + key + ';meta.main" unit="deg"'))
}
const ids = [...voter.matchAll(/<TR>\s*<TD>(\d+)<\/TD>/g)].map((m) => m[1])
assert.deepEqual(ids, inside(1).map((s) => s.id))

// A DAF summary encodes doubles first, followed by packed 32-bit integers.
const [spk, statesFile] = await Promise.all([asset('Enceladus_NRHO.bsp'), asset('enceladus-geometric.csv')])
assert.equal(spk.toString('ascii', 0, 7), 'DAF/SPK')
assert.equal(spk.toString('ascii', 88, 96), 'LTL-IEEE')
assert.deepEqual([spk.readInt32LE(8), spk.readInt32LE(12)], [2, 6])
const summary = (spk.readInt32LE(76) - 1) * 1024
assert.equal(spk.readDoubleLE(summary + 16), 1)
const descriptor = summary + 24
const [start, end] = [spk.readDoubleLE(descriptor), spk.readDoubleLE(descriptor + 8)]
const [target, center, frameId, spkType, firstWord, lastWord] = Array.from({length:6}, (_, i) => spk.readInt32LE(descriptor + 16 + 4*i))
assert.deepEqual([target,center,frameId,spkType], [-303,602,1,9])
const word = (address) => spk.readDoubleLE((address - 1)*8)
const n = word(lastWord)
const degree = word(lastWord - 1)
assert.deepEqual([degree,n], [7,467])
const epochs = Array.from({length:n}, (_, i) => word(firstWord + 6*n + i))
assert.equal(epochs[0], start)
assert.equal(epochs.at(-1), end)
assert.ok(epochs.every((t, i) => i === 0 || t > epochs[i-1]))
near(end - start, 83747.520, 1e-6)
const states = statesFile.toString().trim().split(/\r?\n/).slice(1).map((line) => line.split(',').map(Number))
assert.equal(states.length, 97)
for (const [row, [et, x, y, z, vx, vy, vz, range]] of states.entries()) {
  near(et, start + row*(end-start)/96, 1e-6)
  near(range, Math.hypot(x, y, z), 2e-12)
  // Type 9 stores six components at each epoch; interpolate the same eight
  // surrounding knots from the native kernel independently of CSPICE.
  const i = epochs.findIndex((t) => t >= et)
  const first = Math.max(0, Math.min(n-degree-1, i - (degree+1)/2))
  const knots = epochs.slice(first, first + degree + 1)
  const weights = knots.map((k, a) => knots.reduce((w, j, b) => a === b ? w : w * ((et - j)/(k - j)), 1))
  const components = [x,y,z,vx,vy,vz]
  components.forEach((value, axis) => {
    const expected = weights.reduce((sum, weight, j) => sum + weight * word(firstWord + 6*(first+j) + axis), 0)
    near(expected, value, axis < 3 ? 1e-6 : 1e-9)
  })
}

const hfss = (await asset('hfss-pentaband.csv')).toString().trim().split(/\r?\n/).slice(1)
assert.equal(hfss.length, 5)
const differences = hfss.map((line) => {
  const [, sim, measured, diff] = line.split(',')
  near(sim - measured, Number(diff), 1e-12)
  return Number(diff)
})
assert.deepEqual(differences, [1.99,1.18,1.5,0.89,1.38])

const vtk = gunzipSync(await readFile(new URL('public/data/software-cases/su2-flow.vtu.gz', root)))
const appended = vtk.indexOf('<AppendedData')
const head = vtk.toString('ascii', 0, appended)
assert.match(head, /header_type="UInt64"/)
const pointMach = head.match(/<PointData>[\s\S]*?Name="Mach"[^>]*offset="(\d+)"[\s\S]*?<\/PointData>/)
assert.ok(pointMach)
const section = vtk.indexOf('_', appended) + 1 + Number(pointMach[1])
const length = Number(vtk.readBigUInt64LE(section)) / 4
const mach = Array.from({length}, (_, i) => vtk.readFloatLE(section + 8 + 4*i))
assert.equal(mach.length, 5233)
assert.equal(mach.indexOf(Math.min(...mach)), 98)
assert.equal(mach.indexOf(Math.max(...mach)), 620)
near(mach[98], 0.005110579, 1e-9)
near(mach[620], 1.383908629, 1e-9)

console.log('Industry software: 11 evidenced entries, all 3,072 paired Cassini pixels, 756 Gaia rows and 514 STILTS selections, 97 six-axis SPK states, 5 measured antenna gains, and 5,233 VTU node values verified.')
