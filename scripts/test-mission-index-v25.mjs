import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { loadTypeScript } from './load-typescript.mjs'
const local = (path) => readFile(new URL('../' + path, import.meta.url))
const read = async (path) => JSON.parse(await local(path))
const v = await read('research/vehicles.json'),
  addition = await read('research/nasa-missions-v25.json'),
  esa = await read('research/esa-flight-collection-v25.json')
const { missionIndex, filterMissions } = loadTypeScript(
  'src/missionIndexData.ts',
)
const { turntables } = loadTypeScript('src/missionPoses.ts')
const rows = missionIndex(v)
assert.equal(new Set(rows.map((r) => r.id)).size, rows.length)
const nasa = rows.flatMap((r) => r.nasa),
  eu = rows.flatMap((r) => r.esa)
assert.equal(rows.filter((r) => r.vehicle).length, v.length)
assert.equal(nasa.length, 73)
assert.equal(new Set(nasa.map((r) => r.id)).size, nasa.length)
assert.equal(eu.length, 44)
assert.equal(new Set(eu.map((r) => r.id)).size, eu.length)
assert.equal(addition.entries.length, 29)
for (const e of addition.entries) {
  const bytes = await local('public' + e.local)
  assert.equal(bytes.length, e.bytes, e.id)
  assert.equal(bytes.subarray(0, 4).toString(), 'glTF', e.id)
  assert.equal(bytes.readUInt32LE(8), e.bytes)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), e.sha256)
  assert.equal(
    createHash('sha1')
      .update('blob ' + bytes.length + '\0')
      .update(bytes)
      .digest('hex'),
    e.blob,
  )
  assert.ok(e.asset.includes(addition.revision), e.id)
  const preview = await sharp(await local('public' + e.preview)).metadata()
  assert.ok(preview.width >= 200)
}
for (const group of turntables)
  for (const [id] of group.states) {
    assert.ok(nasa.some((n) => n.id === id))
    const sheet = await local('public/images/model-turns-v25/' + id + '.webp')
    const { width, height } = await sharp(sheet).metadata()
    assert.equal(width, 640 * 6)
    assert.equal(height, 432 * 4)
    const frames = await Promise.all(
      [0, 8, 16].map(async (n) =>
        createHash('sha256')
          .update(
            await sharp(sheet)
              .extract({
                left: (n % 6) * 640,
                top: Math.floor(n / 6) * 432,
                width: 640,
                height: 432,
              })
              .raw()
              .toBuffer(),
          )
          .digest('hex'),
      ),
    )
    assert.equal(new Set(frames).size, 3, id + ' should turn')
  }
for (const e of esa.entries)
  assert.ok(
    filterMissions(rows, e.id, '', 'esa').some((r) =>
      r.esa.some((c) => c.id === e.id),
    ),
    e.id,
  )
const hu = rows.find((r) => r.id === 'huygens')
assert.ok(
  hu.vehicle && hu.esa.length && hu.nasa.some((n) => n.id === 'huygens'),
)
assert.ok(filterMissions(rows, 'euclid', '空间天文', 'local').length)
const trace = await read('public/data/saturn-rings-v25/samples.json'),
  preview = await read('research/ring-foundation-v25.json')
for (const p of preview.points)
  assert.deepEqual(p, trace.rows[(p[0] - trace.minKm) / trace.stepKm])
const strip = await sharp(
  await local('public/images/saturn-v25/rss-x-strip.webp'),
)
  .raw()
  .toBuffer()
assert.ok(new Set(strip).size > 100)
const gal = await read('research/gaia-release-v25.json')
assert.deepEqual(
  gal.fields.map((f) => f[0]),
  [
    'source_id',
    'dr3_source_id',
    'angular_distance',
    'magnitude_difference',
    'proper_motion_propagation',
    'probable_match',
  ],
)
console.log(
  'PASS unified catalogue:',
  rows.length,
  'groups,',
  v.length,
  'structural studies,',
  nasa.length,
  'NASA files and',
  eu.length,
  'ESA entries. All new GLBs, nine 24-view turntables and signal summaries verified.',
)
