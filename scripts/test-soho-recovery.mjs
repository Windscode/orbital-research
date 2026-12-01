import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { gunzipSync } from 'node:zlib'
import { loadTypeScript } from './load-typescript.mjs'

const data = new URL('../public/data/soho-recovery/', import.meta.url)
const read = (name) => readFileSync(new URL(name, data))
const json = (name) => JSON.parse(read(name))
const { readEitPixels } = loadTypeScript('src/eitPixels.ts')
const frames = json('frames.json')
assert.deepEqual(frames, json('../../../research/soho-frames-v21.json'))
assert.deepEqual(
  frames.map((f) => f.sector),
  ['195A', '171A', '284A', '195A', '304A'],
)
assert.deepEqual(
  frames.map((f) => f.zeros),
  [0, 3072, 0, 0, 0],
)
for (const frame of frames) {
  const raw = gunzipSync(read(frame.id + '.fts.gz'))
  assert.equal(createHash('sha256').update(raw).digest('hex'), frame.sha256)
  const header = new Map()
  let pos = 0
  for (; pos < raw.length; pos += 80) {
    const card = raw.toString('ascii', pos, pos + 80)
    const key = card.slice(0, 8).trim()
    if (key === 'END') break
    if (card.slice(8, 10) === '= ') {
      const value = card.slice(10).trim()
      header.set(
        key,
        value.startsWith("'")
          ? value.split("'")[1].trim()
          : value.split('/')[0].trim(),
      )
    }
  }
  assert.ok(pos < raw.length)
  assert.equal(header.get('TIME-OBS'), frame.time)
  assert.equal(header.get('SECTOR'), frame.sector)
  assert.equal(Number(header.get('EXPTIME')), frame.exposure)
  assert.equal(header.get('BITPIX'), '16')
  assert.equal(header.get('DATE-OBS'), '1998/10/13')
  assert.equal(header.get('NAXIS1'), '1024')
  assert.equal(header.get('NAXIS2'), '1024')
  const start = Math.ceil((pos + 80) / 2880) * 2880
  const pixel = readEitPixels(Uint8Array.from(raw).buffer)
  for (const [x, y] of [
    [1, 1],
    [1024, 1024],
    [769, 481],
    [512, 512],
  ])
    assert.equal(
      pixel(x, y),
      raw.readInt16BE(start + 2 * ((y - 1) * 1024 + x - 1)),
    )
  assert.equal(pixel(0, 1), null)
  assert.equal(pixel(1, 1025), null)
  const zeroLocations = new Set()
  for (let i = 0; i < 1024 * 1024; i++)
    if (raw.readInt16BE(start + i * 2) === 0) zeroLocations.add(i)
  const expected = new Set()
  for (const [left, bottom] of frame.zeroTiles)
    for (let y = bottom; y < bottom + 32; y++)
      for (let x = left; x < left + 32; x++) expected.add(y * 1024 + x)
  assert.deepEqual(zeroLocations, expected)
  assert.equal(zeroLocations.size, frame.zeros)
  assert.equal(read(frame.id + '.webp').toString('ascii', 8, 12), 'WEBP')
}
const { stages, sources } = json('../../../research/soho-recovery-v21.json')
for (const s of stages) {
  assert.ok(
    s.sources.length &&
      s.sources.every((k) => sources[k]?.[1].startsWith('https://')),
  )
  assert.ok(read('events.csv').toString().includes(s.evidence))
}
assert.equal(stages.find((s) => s.id === 'telemetry').time, '23:14')
assert.ok(stages.find((s) => s.id === 'telemetry').evidence.includes('23:15'))
for (const f of ['celias-off.gif', 'celias-on.gif'])
  assert.equal(read(f).readUInt16LE(6), 792)
const {readingOrder}=loadTypeScript('src/readingOrder.ts')
const lessons=json('../../../research/learning.json')
for(const note of lessons) {
  const order=readingOrder(lessons,note.id)
  const visited=new Set()
  for(const pre of order) {
    assert.ok(!visited.has(pre.id) && pre.id!==note.id)
    assert.ok(pre.prerequisites.every(id=>visited.has(id)))
    visited.add(pre.id)
  }
  assert.ok(note.prerequisites.every(id=>visited.has(id)))
}
const { studies, materialGroups, filterStudies } = loadTypeScript(
  'src/studyCatalog.ts',
)
const all = new Set(studies.map((s) => s.id))
assert.deepEqual(new Set(materialGroups.flatMap((m) => m.items)), all)
for (const m of materialGroups)
  assert.equal(filterStudies('全部', '', m.id).length, m.items.length)
assert.deepEqual(
  filterStudies('任务与系统', 'EIT', 'records').map((s) => s.id),
  ['soho-recovery'],
)
console.log(
  'PASS: five SOHO arrays, headers, every zero pixel, eight cited events, model originals and material facets.',
)
