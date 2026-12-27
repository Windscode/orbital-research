import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { loadTypeScript } from './load-typescript.mjs'
const dir = 'public/data/tess-photometry/'
const sample = JSON.parse(await readFile(dir + 'sample.json', 'utf8'))
const csv = (await readFile(dir + 'official.csv', 'utf8'))
  .trim()
  .split(/\r?\n/)
  .slice(1)
const bytes = gunzipSync(await readFile(dir + 'window.fits.gz'))
// Decode native BINTABLE records independently of the Python export.
let pos = 0
const extensions = new Map()
while (pos < bytes.length) {
  const start = pos,
    keys = {}
  let card
  do {
    card = bytes.toString('ascii', pos, pos + 80)
    pos += 80
    assert.equal(card.length, 80)
    if (card.slice(8, 10) === '= ') {
      const value = card.slice(10).split('/')[0].trim()
      keys[card.slice(0, 8).trim()] = value.replace(/^'|'$/g, '').trim()
    }
  } while (card.slice(0, 8).trim() !== 'END')
  pos = start + Math.ceil((pos - start) / 2880) * 2880
  const n = Number(keys.NAXIS),
    size = n
      ? (Math.abs(Number(keys.BITPIX)) / 8) *
          Array.from({ length: n }, (_, i) =>
            Number(keys['NAXIS' + (i + 1)]),
          ).reduce((a, b) => a * b, 1) +
        Number(keys.PCOUNT || 0)
      : 0
  extensions.set(keys.EXTNAME || 'PRIMARY', { keys, offset: pos })
  pos += Math.ceil(size / 2880) * 2880
}
const pixels = extensions.get('PIXELS'),
  curve = extensions.get('LIGHTCURVE'),
  mask = extensions.get('APERTURE')
function column(hdu, col) {
  const width = { J: 4, E: 4, D: 8, I: 2, B: 1 }
  let off = 0
  for (let i = 1; i <= Number(hdu.keys.TFIELDS); i++) {
    if (hdu.keys['TTYPE' + i] === col) return off
    const [, count, kind] = hdu.keys['TFORM' + i].match(/^(\d*)([JDIEB])$/)
    off += Number(count || 1) * width[kind]
  }
  throw Error('Missing ' + col)
}
assert.deepEqual(
  sample.mask,
  Array.from({ length: 121 }, (_, i) => i).filter(
    (i) => bytes.readInt32BE(mask.offset + 4 * i) & 2,
  ),
)
assert.equal(sample.mask.length, 28)
assert.equal(sample.time.length, 223)
const pixelFlux = column(pixels, 'FLUX'),
  cadence = column(pixels, 'CADENCENO'),
  sap = column(curve, 'SAP_FLUX'),
  pdc = column(curve, 'PDCSAP_FLUX')
for (let i = 0; i < 223; i++) {
  const a = pixels.offset + i * Number(pixels.keys.NAXIS1),
    b = curve.offset + i * Number(curve.keys.NAXIS1)
  assert.equal(bytes.readDoubleBE(a), sample.time[i])
  assert.equal(bytes.readInt32BE(a + cadence), sample.cadence[i])
  assert.equal(bytes.readFloatBE(b + sap), sample.sap[i])
  assert.equal(bytes.readFloatBE(b + pdc), sample.pdc[i])
  assert.deepEqual(
    sample.pixels[i],
    Array.from({ length: 121 }, (_, j) =>
      bytes.readFloatBE(a + pixelFlux + 4 * j),
    ),
  )
  const sum = sample.mask.reduce((t, j) => t + sample.pixels[i][j], 0)
  assert.equal(Number(csv[i].split(',')[5]), sum)
  assert(Math.abs(sum - sample.sap[i]) < 0.00518)
}
const { measureTess } = loadTypeScript('src/tessPhotometry.ts')
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9)
const official = measureTess(sample, sample.mask, false)
near(official.local.outer, 45884.66416168213)
near(official.local.inner, 45400.30335235596)
near(official.local.delta, 1.0556050004407735)
near(official.ref.delta, 1.0556061333809597)
assert.equal(official.local.rel.length, 223)
const brightening = measureTess(sample, [76], true)
near(brightening.local.delta, -77.70367528518445)
near(brightening.ref.delta, 1.0583747603772564)
assert.equal(brightening.local.rel.length, 223)
assert.ok(brightening.sum.some((v) => v < 0))
for (const i of [87, 98, 109]) {
  const selected = measureTess(sample, [i], false)
  assert.deepEqual(selected.sum, sample.pixels.map((row) => row[i]))
  assert.equal(selected.local.outer > 0, i === 87)
  assert.ok(selected.local.inner < 0)
  assert.equal(selected.local.valid, false)
  assert.ok(Number.isNaN(selected.local.delta))
  assert.deepEqual(selected.local.rel, [])
  assert.deepEqual(selected.ref, official.ref)
}
const empty = measureTess(sample, [], false)
assert.equal(empty.local.valid, false)
assert.ok(empty.sum.every(Number.isNaN))
assert.deepEqual(empty.local.rel, [])
assert.deepEqual(empty.ref, official.ref)
const zero = measureTess({ ...sample, pixels: sample.pixels.map(() => [0]) }, [0], false)
assert.equal(zero.local.outer, 0)
assert.equal(zero.local.valid, false)
assert.deepEqual(zero.local.rel, [])
const { studies, studySearchEntries } = loadTypeScript('src/studyCatalog.ts')
const entries = studySearchEntries([
  {
    id: 'alias',
    page: 'research?view=tess',
    title: 'TESS',
    summary: '',
    searchText: 'sample alias',
    label: '公开数据研究',
  },
])
assert.equal(entries.length, studies.length)
assert.equal(new Set(entries.map((e) => e.id)).size, studies.length)
assert(
  entries
    .find((e) => e.id === 'study-tess')
    .searchText.includes('sample alias'),
)
console.log(
  'PASS: 26,983 native pixel values, both curves, signed/empty apertures, sampling IDs, CSV and full study search.',
)

const glb = await readFile('public/models/tess.glb')
const gltf = JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString('utf8'))
for (let i=1; i<=4; i++) {
  const group=gltf.nodes.find(n=>n.name==='camera-'+i)
  const nodes=group.children.map(index=>gltf.nodes[index])
  assert.equal(nodes.filter(n=>n.name?.startsWith('focal-plane-ccd')).length,4)
  const barrel=nodes.find(n=>n.name?.startsWith('optical-baffle'))
  const angle=Math.atan2(barrel.matrix[1],barrel.matrix[0])*180/Math.PI
  assert(Math.abs(angle+(i-2.5)*24)<0.00001)
}
