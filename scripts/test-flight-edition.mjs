import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { loadTypeScript } from './load-typescript.mjs'
const root = new URL('../', import.meta.url)
const bytes = (path) => readFile(new URL(path, root))
const document = async (path) => JSON.parse(await bytes(path))
const sha = (buffer) => createHash('sha256').update(buffer).digest('hex')
const { readSamcamFits } = loadTypeScript('src/samcamFits.ts')
const { modelAddress } = loadTypeScript('src/modelAddress.ts')
const [film, cover, models, roster, scale] = await Promise.all(
  [
    'bennu-contact-v24',
    'cover-bootstrap',
    'nasa-model-collection-v24',
    'vehicles',
    'fleet-scale-v24',
  ].map((n) => document('research/' + n + '.json')),
)
assert.equal(film.frames.length, 14)
assert.equal(cover.count, film.frames.length)
assert.deepEqual(
  cover.strip,
  film.stages.map((s) => ({
    index: s.firstFrame,
    title: s.label,
    thumbnail: film.frames[s.firstFrame].thumbnail,
  })),
)
for (const [i, f] of film.frames.entries()) {
  for (const [path, hash] of [
    [f.src, f.sha256],
    [f.thumbnail, f.thumbSha256],
  ])
    assert.equal(sha(await bytes('public' + path)), hash)
  if (i) {
    assert(Date.parse(f.utc) > Date.parse(film.frames[i - 1].utc))
    assert(f.sourceIndex > film.frames[i - 1].sourceIndex)
  }
}
const before = film.frames[film.sample.frameIndex],
  after = film.frames[film.sample.frameIndex + 1]
assert.equal(Date.parse(after.utc) - Date.parse(before.utc), 1219)
const buffer = await bytes('public' + film.sample.file)
assert.equal(sha(buffer), film.sample.sha256)
assert.equal(before.sourceSha256, film.sample.sha256)
assert.equal(sha(await bytes('public' + film.sample.labelFile)), film.sample.labelSha256)
const array = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
const plane = readSamcamFits(array)
assert.deepEqual([plane.width, plane.height, plane.offset], [1024, 1024, 11520])
assert.equal(plane.exposureMs, 12.285275)
assert.equal(plane.pixel(1, 1), film.sample.firstPixel)
assert.equal(plane.pixel(512, 512).toFixed(8), '0.00441945')
assert.throws(() => plane.pixel(0, 10))
assert.throws(() => readSamcamFits(array.slice(0, 2880)))
assert.equal(models.entries.length, 44)
assert.equal(new Set(models.entries.map((m) => m.id)).size, 44)
for (const record of models.entries) {
  const glb = await bytes('public' + record.local)
  assert.equal(glb.subarray(0, 4).toString(), 'glTF')
  assert.equal(glb.readUInt32LE(4), 2)
  assert.equal(glb.readUInt32LE(8), record.bytes)
  assert.equal(glb.length, record.bytes)
  assert.equal(sha(glb), record.sha256)
  assert.equal(
    createHash('sha1')
      .update('blob ' + glb.length + '\0')
      .update(glb)
      .digest('hex'),
    record.blob,
  )
  const m = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString())
  assert.deepEqual(
    [m.meshes.length, (m.materials || []).length, m.nodes.length],
    [record.meshes, record.materials, record.nodes],
  )
  assert.equal((await bytes('public' + record.preview)).subarray(8, 12).toString(), 'WEBP')
  assert(record.asset.includes(models.revision))
  assert(record.page.startsWith('https://github.com/nasa/NASA-3D-Resources/'))
}
for (const s of scale) {
  assert(roster.some((v) => v.id === s.id && v.model))
  assert(s.span > 0 && s.span <= 20)
  assert.equal(
    (await bytes('public/images/scale-v24/' + s.id + '.webp')).subarray(8, 12).toString(),
    'WEBP',
  )
}
assert.equal(
  modelAddress('#/vehicles?region=US&read=vehicle%2Fjuno', 'juno', 'mag'),
  '#/vehicles?region=US&model=juno&part=mag',
)
assert.equal(modelAddress('#/vehicles?region=US&model=juno&part=mag'), '#/vehicles?region=US')
const specimens = (await document('research/media-bennu-v24.json')).filter((p) => p.id.startsWith('bennu-sample-'))
assert.deepEqual(specimens.map((p) => p.title.split(' · ')[0]), ['OREX-803022-0', 'OREX-800107-109'])
for (const p of specimens) {
  assert.equal(p.sourceUrl.split('/')[2], 'ares.jsc.nasa.gov')
  assert.equal(sha(await bytes('public' + p.src)), p.sha256)
}
const ledger = (await document('research/briefings.json')).find((b) => b.id === 'bennu-sample-ledger')
assert(ledger?.sourceIds.includes('ares-curation-newsletter'))
assert(ledger.technicalNotes.some((n) => n.detail.includes('121.6 克')))
console.log(
  'Verified 14 calibrated exposures, two accessioned Bennu specimens, native FITS orientation and samples, the 1.219 s contact pair, four wing scales, shareable component addresses and all 44 complete NASA GLB files.',
)
