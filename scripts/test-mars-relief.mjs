import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadTypeScript } from './load-typescript.mjs'

const { makeSurface, projectSurface, drawSurface, surfacePoint } =
  loadTypeScript('src/themis/relief.ts')
const { horizonCsv, section, openPlate, plateAddress } = loadTypeScript(
  'src/themis/sightLine.ts',
)
const { decodeTerrain, terrainAt, sunAt } = loadTypeScript(
  'src/themis/terrain.ts',
)
const { pairs, settings } = loadTypeScript('src/themis/brightness.ts')
const src = (name) =>
  JSON.parse(readFileSync('public/data/themis/' + name + '.json'))
const packet = src('terrain'),
  c = src('catalog'),
  t = await decodeTerrain(packet)
const s = makeSurface(t, c)
assert.ok(s.z.length < 65535)
assert.equal(surfacePoint(s, 65535), undefined)
assert.equal(surfacePoint(s, -1), undefined)
assert.equal(Math.round(Math.min(...s.z)), -4400)
assert.equal(Math.round(Math.max(...s.z)), -3937)
let seen = 0
for (const angle of [-180, -121, -90, -33, 0, 90, 130, 180]) {
  const q = projectSurface(s, angle, angle % 90 === 0 ? 1 : 6, 900)
  const { hit, out } = drawSurface(s, q, 'relief')
  assert.equal(out.length, 4 * q.width * q.height)
  for (let k = 0; k < s.z.length; k++) {
    const i = Math.round(q.x[k]),
      j = Math.round(q.y[k])
    assert.ok(i >= 0 && i < q.width && j >= 0 && j < q.height)
    const idx = i + q.width * j
    if (hit[idx] === k) {
      seen++
      assert.deepEqual(surfacePoint(s, hit[idx]), {
        x: k % 241,
        y: Math.floor(k / 241),
      })
    }
  }
  for (let i = 0; i < hit.length; i++) {
    if (hit[i] === 65535) continue
    assert.equal(out[i * 4 + 3], 255)
    assert.ok(hit[i] < s.z.length)
    // No selectable pixel may be farther than one projected grid interval
    // horizontally from its decoded nearest map centre.
    assert.ok(Math.abs(q.x[hit[i]] - (i % q.width)) <= q.scale * 0.71 + 0.001)
  }
  const crop = new Uint8ClampedArray(s.z.length * 4).map((_, i) =>
    i % 4 === 3 ? 255 : i % 251,
  )
  const heat = drawSurface(s, q, 'b', crop)
  for (let i = 0; i < hit.length; i += 79) {
    assert.equal(heat.hit[i], hit[i])
    if (hit[i] !== 65535)
      assert.equal(heat.out[4 * i + 2], crop[4 * hit[i] + 2])
  }
}
assert.ok(seen > 235000)
for (const { x, y, shots, lights } of packet.checks) {
  const s0 = terrainAt(t, c, { x, y })
  assert.equal(s.observed[x + y * 241], shots)
  for (const { id } of lights) {
    const sky = sunAt(t, s0, id)
    for (const close of [true, false]) {
      const view = section(t, s0, sky, close)
      if (!view.tight) assert.ok(!view.cut)
      assert.ok(view.top >= sky.horizon)
      assert.ok(view.top >= sky.altitude + sky.semiDiameter)
      assert.ok(view.bottom <= sky.altitude - sky.semiDiameter)
      assert.ok(view.bottom <= sky.horizon)
      assert.ok(!/NaN|Infinity/.test(view.d))
    }
    const [head, ...rows] = horizonCsv(s0, t, id, sky)
      .trim()
      .split('\r\n')
      .map((r) => r.split(','))
    assert.equal(rows.length, 236)
    assert.ok(rows.every((row) => row.length === head.length))
    const peaks = rows.filter((row) => row[head.indexOf('is_max')] === '1')
    assert.equal(peaks.length, 1)
    assert.equal(+peaks[0].at(-1), sky.margin)
    assert.equal(+peaks[0][head.indexOf('arc_km')], sky.blockerKm)
  }
  for (const pair of pairs)
    for (const slot of ['a', 'b']) {
      const p = { x, y, pair, mode: 'delta', side: 11 }
      assert.equal(openPlate(plateAddress(p, slot)), slot)
      assert.deepEqual(settings(plateAddress(p, slot)), p)
    }
}
assert.equal(openPlate('#/lab?experiment=themis&terrain=z'), undefined)
console.log(
  'Mars relief · 8 orthographic views,',
  seen,
  'centre picks and 25 solar sections with CSV and shareable points verified.',
)
