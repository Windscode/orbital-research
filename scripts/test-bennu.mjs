import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { loadTypeScript as load } from './load-typescript.mjs'
import fs from 'node:fs'
const siteFile = 'public/data/osiris/'
const read = (name) =>
  JSON.parse(fs.readFileSync(siteFile + name + '.json', 'utf8'))
const timeline = read('tag'),
  meta = read('site'),
  checks = read('checks'),
  packed = fs.readFileSync(siteFile + 'nightingale.i16')
const { makeSite, samcam, fieldEdge, lonLat, plateImage } =
  load('src/bennu/site.ts')
const {
  loadAcceleration,
  imuTable,
  interpolate,
  integrate,
  travelBand,
  sam50,
} = load('src/bennu/acceleration.ts')
const { osirisPoseAt, osirisAnchors, osirisWing } = load('src/osirisPose.ts')
const readings = loadAcceleration(fs.readFileSync(siteFile + 'imu.txt', 'utf8'))
const site = makeSite(
  meta,
  packed.buffer.slice(packed.byteOffset, packed.byteOffset + packed.byteLength),
)
const poseAt = (id) =>
  osirisPoseAt(
    timeline,
    Date.parse(timeline.frames.find((f) => f.sourceIndex === id).geometryUtc),
  )

const { spacecraft, localSurface } = load('src/bennu/drawing.ts')
const {
  readSession,
  sessionHash,
  changeSection,
  bounds,
  poseTable,
  relative,
  findFrame,
} = load('src/bennu/session.ts')
const { segments, extent } = load('src/bennu/trajectory.ts')
const {
  limits,
  correlate,
  getPeak,
  loadPairs,
  scoreAt,
  crop,
  pairTable,
  scoreTable,
  compare,
} = load('src/bennu/registration.ts')
const { readSamcamFits } = load('src/samcamFits.ts')
const approx = (a, b, e = 1e-10) =>
  assert.ok(Math.abs(a - b) < e, a + ' vs ' + b + ' at ' + e)
const buf = (a) => a.buffer.slice(a.byteOffset, a.byteOffset + a.byteLength)
const hash = (b) => createHash('sha256').update(b).digest('hex')
const csv = (s, rows, cols) => {
  const lines = s
    .trimEnd()
    .split('\n')
    .map((s) => s.split(','))
  assert.equal(lines.length, rows + 1)
  assert.ok(lines.every((line) => line.length === cols))
  return lines.slice(1)
}
const f = fs.readFileSync('public/models/osiris-rex.glb')
const { scene } = await new GLTFLoader().parseAsync(buf(f), '')
const model = spacecraft(scene.children[0])
assert.equal(model.batches, 5)
const anchors = osirisAnchors()
for (const [ms] of timeline.samples) {
  const pose = osirisPoseAt(timeline, timeline.startMs + ms)
  model.update(pose)
  const cam = samcam(meta, pose, 'pitch')
  approx(cam.origin.distanceTo(model.locate(anchors.samCam)), 0, 3e-10)
  approx(
    model.locate(anchors.com).distanceTo(new THREE.Vector3(...pose.positionM)),
    0,
    5e-11,
  )
}
assert.equal(hash(packed), meta.mesh.sha256)
assert.throws(() => makeSite(meta, new ArrayBuffer(32)))
const ground = localSurface(site)
assert.equal(ground.geometry.index.count, 320000 * 3)
assert.equal(ground.geometry.getAttribute('position').count, 160801)
let peakOrigin = 0,
  peakDirection = 0,
  peakPoint = 0
assert.equal(checks.rays.length, 252)
for (const [id, lens, u, v, plate, ...control] of checks.rays) {
  const pose = poseAt(id),
    cam = samcam(meta, pose, lens),
    ray = cam.ray({ u, v }),
    hit = site.hit(ray)
  assert.equal(hit.plate, plate)
  const dist = (p, a) =>
    Math.hypot(...p.toArray().map((v, i) => v - control[i + a]))
  peakOrigin = Math.max(peakOrigin, dist(ray.origin, 0))
  peakDirection = Math.max(peakDirection, dist(ray.unit, 3))
  peakPoint = Math.max(peakPoint, dist(hit.point, 6))
}
assert.ok(
  peakOrigin < 0.000001 && peakDirection < 9e-12 && peakPoint < 0.000112,
)
const cast = new THREE.Raycaster()
let seed = 0x6540
const dice = () => {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  return seed / 2 ** 32
}
let picks = 0,
  direct = 0,
  edge = 0,
  maxDirect = 0
for (const { sourceIndex } of timeline.frames)
  for (const lens of ['pitch', 'field']) {
    const cam = samcam(meta, poseAt(sourceIndex), lens)
    const reverse = cam.centre.clone().negate()
    assert.equal(site.hit({ origin: cam.origin, unit: reverse }), null)
    assert.equal(cam.project(cam.origin.clone().add(reverse)), null)
    const outline = fieldEdge(cam, site)
    assert.equal(outline.filter(Boolean).length, 96)
    edge += outline.length
    const camera = new THREE.PerspectiveCamera(cam.halfAngle * 2, 1, 0.005, 140)
    camera.position.copy(cam.origin)
    camera.up.copy(cam.up)
    camera.lookAt(cam.origin.clone().add(cam.centre))
    camera.updateMatrixWorld()
    for (let i = 0; i < 100; i++) {
      const u = Math.floor(dice() * 1024),
        v = Math.floor(dice() * 1024)
      const r = cam.ray({ u, v }),
        hit = site.hit(r)
      assert.ok(hit && hit.range > 0)
      const q = cam.project(hit.point),
        ll = lonLat(hit.point)
      assert.ok(
        ll.latitude > 43 &&
          ll.latitude < 70 &&
          ll.longitude > 18 &&
          ll.longitude < 58,
      )
      approx(u, q.u, 1e-7)
      approx(v, q.v, 1e-7)
      const clip = new THREE.Vector3().copy(hit.point).project(camera)
      approx(clip.x * 512 + 511.5, u, 1e-6)
      approx(511.5 - clip.y * 512, v, 1e-6)
      const tri = plateImage(site, cam, hit)
      const sides = tri.map(({ u: x, v: y }, i) => {
        const b = tri[(i + 1) % 3]
        return (u - x) * (b.v - y) - (v - y) * (b.u - x)
      })
      assert.ok(sides.every((a) => a >= -1e-5) || sides.every((a) => a <= 1e-5))
      picks++
      if (i < 2) {
        cast.set(r.origin, r.unit)
        const [h] = cast.intersectObject(ground, false)
        maxDirect = Math.max(maxDirect, Math.abs(h.distance - hit.range))
        direct++
      }
    }
  }
assert.ok(maxDirect < 3e-5, 'Float32 mesh vs affine cast ' + maxDirect)
const txt = fs.readFileSync(siteFile + 'imu.txt', 'utf8')
assert.equal(hash(txt), meta.accelerometer.sha256)
assert.equal(readings.length, 300)
assert.throws(() => loadAcceleration(txt.replace('49.004', '49.005')))
assert.throws(() => loadAcceleration(txt.slice(0, -35)))
assert.throws(() => interpolate(readings, 50.5))
assert.throws(() => integrate(readings, 50.1, 50.05))
assert.equal(checks.integrals.length, 36)
for (const [start, end, speed, v, x] of checks.integrals) {
  const result = integrate(readings, start, end, speed)
  approx(result.velocity, v, 7e-13)
  approx(result.travel, x, 7e-13)
}
for (let i = 0; i < 300; i++)
  approx(interpolate(readings, readings[i].t), readings[i].z, 1e-12)
let integrals = 0
for (const clock of ['paper', 'label', 'geometry']) {
  for (let mm = 90; mm <= 110; mm++) {
    const row = travelBand(readings, mm / 1000)[
      Math.round(sam50[clock] * 1000) - 49795
    ]
    const results = []
    for (let t = 49795; t <= 49895; t++) {
      const a = integrate(readings, t / 1000, sam50[clock], mm / 1000)
      assert.ok(a.travel > 0 && a.travel < 0.036 && a.velocity > 0)
      results.push(a.travel)
      integrals++
    }
    approx(Math.min(...results), row.lo, 7e-13)
    approx(Math.max(...results), row.hi, 7e-13)
  }
  const lines = csv(imuTable(readings, 49.845, clock, 0.1), 302, 9)
  assert.equal(lines.filter((l) => l[1] === 'S1').length, 300)
  const row = lines.find((l) => +l[0] === sam50[clock])
  approx(+row[7], integrate(readings, 49.845, sam50[clock]).travel, 6e-11)
}
for (const speed of [0.09, 0.1, 0.11]) {
  const band = travelBand(readings, speed)
  assert.equal(band.length, 705)
  for (const { t, lo, hi } of band) {
    const d = []
    for (let k = 49795; k <= Math.min(49895, Math.round(t * 1000)); k++)
      d.push(integrate(readings, k / 1000, t, speed).travel)
    approx(lo, Math.min(...d), 7e-13)
    approx(hi, Math.max(...d), 7e-13)
  }
  const late = band.at(-1)
  assert.ok(
    late.hi > integrate(readings, 49.795, late.t, speed).travel + 0.00048 ||
      late.lo < integrate(readings, 49.895, late.t, speed).travel - 0.00048,
  )
}
const pairs = read('pairs'),
  input = fs.readFileSync(siteFile + 'pairs.f32')
assert.equal(hash(input), pairs.sha256)
const { windows } = loadPairs(pairs, buf(input))
assert.throws(() => loadPairs(pairs, new ArrayBuffer(16)))
const fits = readSamcamFits(
  buf(
    fs.readFileSync('public/images/bennu-v24/' + timeline.frames[5].filename),
  ),
)
let projected = 0,
  outside = 0,
  correlations = 0,
  fitsSamples = 0,
  maxProjection = 0
for (const p of pairs.grid) {
  const { start, stop, predicted, u, v } = p
  const a = samcam(meta, poseAt(start), 'pitch'),
    b = samcam(meta, poseAt(stop), 'pitch')
  const to = b.project(site.hit(a.ray({ u, v })).point)
  maxProjection = Math.max(
    maxProjection,
    Math.hypot(to.u - predicted[0], to.v - predicted[1]),
  )
  projected++
  const data = correlate(windows, p)
  if (!data) {
    assert.ok(predicted[0] < 0 && p.offset < 0)
    outside++
    continue
  }
  const left = start === 69,
    size = left ? 49 : 97
  const c = left ? [u, v] : predicted.map(Math.round)
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const z = fits.pixel(
        1 + c[0] + i - (size >> 1),
        1024 - c[1] - j + (size >> 1),
      )
      const stored = windows[p.offset + (left ? 0 : 49 ** 2) + i + size * j]
      assert.equal(z, stored)
      fitsSamples++
    }
  const { field, target, template } = data
  assert.ok(field.every((n) => Math.abs(n) <= 1 + 1e-8))
  correlations += field.length
  let z = -Infinity
  for (const [i, r] of [0, ...limits].entries()) {
    const peak = getPeak(field, r)
    assert.ok(peak.score >= z)
    assert.deepEqual([peak.x, peak.y], p.peaks[i].slice(0, 2))
    z = peak.score
    approx(z, p.peaks[i][2], 5.1e-10)
    const image = crop(target, peak)
    for (const k of [0, 32, 33 * 16 + 16, 1088])
      assert.equal(
        image[k],
        target[
          (Math.floor(k / 33) + 32 + peak.y) * 97 + (k % 33) + 32 + peak.x
        ],
      )
  }
  if (p.start === 69 && p.u === 686 && p.v === 228)
    csv(scoreTable(field, p), 4225, 9)
}
assert.ok(maxProjection < 0.008)
assert.equal(outside, 8)
assert.equal(projected, 64)
assert.equal(correlations, 56 * 4225)
csv(pairTable(pairs), 288, 14)
const on = (id, r) =>
  compare(
    pairs.grid.filter((p) => p.start === id),
    r,
  )
assert.equal(on(65, 32).high, 31)
assert.equal(on(69, 32).high, 0)
assert.equal(on(69, 4).boundary, 22)
assert.equal(on(65, 8).boundary, 0)
approx(on(65, 32).median, 0.9669197475)
approx(on(69, 32).median, 0.463521024)
const defaults = readSession(timeline, '#/research?view=bennu')
const checkRoute = (partial, testKeys = Object.keys(partial)) => {
  const src = { ...defaults, ...partial },
    href = sessionHash(timeline, src)
  const dst = readSession(timeline, href)
  for (const field of testKeys)
    assert.deepEqual(dst[field], src[field], field + ' on ' + href)
  assert.equal(sessionHash(timeline, dst), href)
  return dst
}
for (const span of ['all', 'site', 'close']) {
  const g = segments(timeline, span)
  if (span === 'close') assert.equal(g.b - g.a, 1219)
  for (const key of ['h', 'v', 'ny', 'py']) {
    for (const group of g[key])
      assert.ok(group[0].time >= g.join || group.at(-1).time < g.join)
    const [l, h] = extent(g[key], 0.002)
    assert.ok(l < h && Number.isFinite(h + l))
  }
  for (const t of [g.a, g.join - 1, g.join, g.b]) {
    const s = checkRoute({
      section: 'flight',
      span,
      t,
      sight: 'above',
      lines: false,
    })
    const photo = changeSection(timeline, s, 'photo')
    assert.equal(photo.frame, findFrame(timeline, t))
    assert.equal(relative(timeline, photo.frame), photo.t)
  }
}
for (const lens of ['field', 'pitch'])
  for (const frame of timeline.frames.keys()) {
    const s = checkRoute({
      section: 'photo',
      lens,
      frame,
      sight: 'sensor',
      u: 0,
      v: 1023,
    })
    assert.equal(s.t, relative(timeline, frame))
  }
for (const sample of [1, 219, 261, 300])
  checkRoute({
    section: 'imu',
    from: 49864,
    speed: 109,
    sample,
    reference: 'label',
  })
for (const reach of limits)
  for (const pair of [65, 69])
    for (let patch = 1; patch <= 32; patch++) {
      const outside = pair === 69 && (patch - 1) % 8 < 2
      const s = checkRoute({
        section: 'pairs',
        pair,
        patch,
        reach,
        probe: outside ? null : { x: -reach, y: reach },
      })
      const shot = changeSection(timeline, s, 'photo')
      const p = pairs.grid[patch - 1 + (pair === 65 ? 0 : 32)]
      assert.equal(shot.u, p.u)
      assert.equal(shot.v, p.v)
      assert.equal(pair, timeline.frames[shot.frame].sourceIndex)
    }
const bad = readSession(
  timeline,
  '#/research?view=bennu&u=-1&v=1024&sample=301&speed=NaN&reach=0&section=x&frame=999&probe=-999,6',
)
assert.deepEqual(bad, defaults)
const feats = new URLSearchParams('part=tagsam-head&model=osiris-rex&unused=1')
assert.equal(
  sessionHash(timeline, defaults, feats),
  '#/research?view=bennu&frame=69&model=osiris-rex&part=tagsam-head',
)
for (const only of [true, false]) {
  const rows = csv(
    poseTable(timeline, only),
    only ? 14 : timeline.samples.length,
    26,
  )
  assert.equal(rows.filter((p) => p[1]).length, 14)
}
console.log({
  modelSamples: timeline.samples.length,
  batches: model.batches,
  spiceRays: checks.rays.length,
  peakOrigin,
  peakDirection,
  peakPoint,
  picks,
  edge,
  direct,
  maxDirect,
  integrals,
  projected,
  outside,
  maxProjection,
  fitsSamples,
  correlations,
})
