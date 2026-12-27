import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { loadTypeScript } from './load-typescript.mjs'

const { decodeFrame, thresholds, size, scale } = loadTypeScript('src/pluto/archive.ts')
const G = loadTypeScript('src/pluto/geometry.ts')
const L = loadTypeScript('src/pluto/limb.ts')
const { readPluto, changePluto, plutoAddress } = loadTypeScript('src/pluto/view.ts')
const { modelTours } = loadTypeScript('src/modelTours.ts')
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')
const near = (a, b, tol = 1e-7) => assert(Math.abs(a - b) < tol, a + ' vs ' + b + ' ± ' + tol)
const table = (name) => readFileSync('public/data/pluto/' + name)
const raw = table('index.json')
const manifest = JSON.parse(raw)

assert.equal(sha(raw), '3dcfbc4225f4bc300f42ce9a016397c958b41e879b694e57aca878571f5ed0b9')
assert.deepEqual([size, scale], [1024, 16])
assert.deepEqual(thresholds, [30, 40, 50, 60, 70])
assert.equal(manifest.radiusKm, 1188.3)
assert.equal(Object.keys(manifest.sources).length, 12)
assert.equal(manifest.gaia.rows, 25)
assert.equal(new URL(manifest.gaia.tap).searchParams.get('QUERY'), manifest.gaia.query)
const script = readFileSync('public/repro/pluto_lorri.py', 'utf8')
for (const [name, s] of Object.entries(manifest.sources)) {
  assert(s.url.startsWith('https://') && s.url.endsWith('/' + name) && s.bytes > 0)
  assert(script.includes(s.sha256) && script.includes(name))
}
assert(script.includes(manifest.gaia.selectedSha256))
near(manifest.lens.focalPx, 201467.9065942)
near(1e6 * Math.atan(1 / manifest.lens.focalPx), 4.963569716)
for (const x of [0, 0.5, 230, 511.5, 703, 1023])
  for (const y of [0, 146, 511.5, 905, 1023]) {
    const c = manifest.lens
    const [u, v] = G.detector(c, ...G.linear(c, x, y))
    near(u, x, 1e-8)
    near(v, y, 1e-8)
    const ray = G.ray(c, x, y)
    near(G.norm(ray), 1, 1e-12)
    const pixel = G.project(c, ray)
    near(pixel[0], x, 1e-8)
    near(pixel[1], y, 1e-8)
  }
assert.throws(() => G.tangent(manifest.lens, [0, 0, 1]))
assert.deepEqual(G.ray(manifest.lens, 511.5, 511.5), [0, 0, -1])

function decode(id, bytes, digest) {
  const blob = table(id + '.bin')
  const buffer = blob.buffer.slice(blob.byteOffset, blob.byteOffset + blob.byteLength)
  assert.equal(sha(blob), digest)
  assert.equal(blob.length, bytes)
  assert.equal(manifest.frames[id].sha256, digest)
  assert.throws(() => decodeFrame(manifest, id, buffer.slice(0, -1)))
  for (const pos of [0, 8, 12, 16]) {
    const bad = buffer.slice(0)
    new Uint8Array(bad)[pos] = 255
    assert.throws(() => decodeFrame(manifest, id, bad))
  }
  const a = decodeFrame(manifest, id, buffer)
  const { frame, dn } = a
  assert.equal(frame.product, 'urn:nasa:pds:nh_lorri:pluto_cal:' + frame.stem)
  assert.equal(frame.file, frame.stem + '.fit')
  assert.equal(manifest.sources[frame.file].bytes, 10529280)
  assert.equal(dn.length, size * size)
  let valid = 0,
    negative = 0,
    total = 0
  for (let i = 0; i < dn.length; i++) {
    if (i < 34) assert(Number.isNaN(dn[i]))
    else {
      assert(Number.isInteger(dn[i] * 16))
      valid++
      if (dn[i] < 0) negative++
      total += dn[i]
    }
  }
  assert.equal(valid, 1048542)
  assert.deepEqual(
    [negative, total],
    id === '75p' ? [50897, 319895455.5625] : [462858, 17864816.375],
  )
  near(frame.lightTime * 299792.458, frame.distanceKm, 1e-6)
  for (const key of Object.keys(frame.vectors)) {
    const centre = G.pointing(frame, key)
    near(G.norm(centre), frame.distanceKm, 1e-6)
    // Each detector point on the overlay must be tangent to a 1,188.3 km sphere.
    const outline = G.outline(a, key)
    assert.equal(outline.length, 256)
    for (const p of outline) {
      const [x, y, z] = G.ray(a.camera, ...p)
      const [i, j, k] = centre
      near(Math.hypot(i * y - j * x, i * z - k * x, j * z - k * y), 1188.3, 1e-8)
    }
  }
  return a
}

const nearFrame = decode(
  '75p',
  1207598,
  '94afb6566bb04f94a6047e99b39d55e1a6f21111f06e3b71287b68a415592302',
)
const farFrame = decode(
  '72p',
  1032966,
  '309cd6cbc12047a0954265d3f218cc27013d9f337947c2bd0ba7467fceb35df7',
)
assert.equal(nearFrame.frame.utc, '2015-07-13T20:58:18.780Z')
assert.equal(farFrame.frame.utc, '2015-07-12T08:45:45.804Z')
assert.equal(nearFrame.frame.exposureMs, 150)
assert.equal(farFrame.frame.exposureMs, 100)
near(nearFrame.frame.distanceKm, 736064.2849348)
near(farFrame.frame.distanceKm, 2534171.998696)
assert.equal(nearFrame.frame.interval, null)
assert.throws(() => G.pointing(nearFrame.frame, 'sky'))
assert.throws(() => G.pointing(nearFrame.frame, 'extra'))
const [start, end] = farFrame.frame.interval
assert(start < farFrame.frame.et && end > farFrame.frame.et)
near(end - start, 0.1, 0.00011)

function verifyArc(a, expected, pixel, counts, pointingDelta) {
  const { frame } = a
  // Never use the answers in the Python reference rows to measure a limb.
  const blank = { ...a, frame: { ...frame, checks: [] } }
  let prev = Infinity
  for (const [index, level] of thresholds.entries()) {
    const fit = L.measureLimb(blank, level)
    const ref = frame.checks[index]
    assert.equal(ref.fraction, level)
    assert.equal(fit.keep, counts[index])
    assert.equal(fit.keep, ref.keep)
    assert.equal(fit.lines.length, 161)
    assert.equal(fit.lines.filter((z) => z.used).length, fit.keep)
    assert(fit.km < prev)
    prev = fit.km
    for (const key of ['km', 'radius', 'rms']) near(fit[key], ref[key], 1e-8)
    for (let k = 0; k < 2; k++) near(fit.centre[k], ref.centre[k], 1e-8)
    near(fit.km, ref.fullKm, 0.0005)
    if (level === 50) {
      near(fit.km, expected)
      near(fit.radius, pixel)
      const measured = G.detector(a.camera, ...fit.centre)
      for (const [key, value] of Object.entries(pointingDelta)) {
        const predicted = G.project(a.camera, G.pointing(frame, key))
        near(Math.hypot(predicted[0] - measured[0], predicted[1] - measured[1]), value)
      }
    }
    for (const [n, line] of fit.lines.entries()) {
      assert.equal(line.angle, n - 80)
      assert.equal(line.profile.length, a === nearFrame ? 105 : 33)
      assert(line.profile.every(Number.isFinite))
      assert.deepEqual(L.along(line, line.crossing), line.point)
      const r = (line.crossing - L.sampleRadius(line, 0)) * 4
      const i = Math.floor(r)
      assert(i >= 0 && i + 1 < line.profile.length)
      const edge = L.level(line, level)
      near(edge, line.profile[i] * (i + 1 - r) + line.profile[i + 1] * (r - i), 1e-8)
      assert(line.profile[i] >= edge && line.profile[i + 1] < edge)
    }
  }
}
verifyArc(nearFrame, 1190.88503731, 325.95716759, [157, 155, 150, 150, 146], {
  state: 13.20704649,
})
verifyArc(farFrame, 1181.2045756, 93.90634854, [161, 146, 141, 139, 138], {
  state: 9.44304064,
  sky: 1.43976073,
  extra: 5.01473797,
})
assert.throws(() => L.measureLimb({ ...farFrame, dn: new Float32Array(size * size) }, 50))

const centre = G.pixelFacts(nearFrame, 'state', 432, 522)
assert.equal(centre.dn, 1384.8125)
near(centre.hit.range, 734875.98558188)
near(centre.hit.emission, 0.059841264)
near(centre.hit.width, 3.64708533)
near(centre.hit.height, 3.64741216)
const rim = G.pixelFacts(nearFrame, 'state', 725, 522)
assert.equal(rim.dn, 251.5)
near(rim.hit.width, 8.39537591)
near(rim.hit.height, 3.65049272)
assert.equal(G.pixelFacts(nearFrame, 'state', 757, 522).hit.width, null)
assert.equal(G.pixelFacts(nearFrame, 'state', 758, 522).hit, null)
assert.deepEqual(G.pixelFacts(nearFrame, 'state', 0, 0), { dn: NaN, hit: null })
assert.deepEqual(G.pixelFacts(farFrame, 'sky', 34, 0), { dn: -0.875, hit: null })
const far = G.pixelFacts(farFrame, 'sky', 352, 454)
assert.equal(far.dn, 788.875)
near(far.hit.width, 12.56650035)

assert.equal(G.withMeasuredStars(nearFrame), nearFrame)
assert.equal(G.starErrors(nearFrame.frame, 'state').rms, null)
const { stars } = farFrame.frame
assert.equal(new Set(stars.map((s) => s.id)).size, 9)
const blank = {
  ...farFrame,
  frame: { ...farFrame.frame, stars: stars.map((s) => ({ ...s, observed: [NaN, NaN] })) },
}
const web = G.withMeasuredStars(blank)
for (const [i, s] of stars.entries()) {
  assert(/^[0-9]{19}$/.test(s.id) && s.mag < 12 && s.ruwe < 1.4)
  const [x, y] = web.frame.stars[i].observed
  assert(Math.hypot(x - s.observed[0], y - s.observed[1]) < 0.002)
  assert(Math.hypot(s.predicted.state[0] - x, s.predicted.state[1] - y) < 23)
  assert(s.seed.every((n) => n >= 12 && n < size - 12)) // 25 x 25 stamp
  for (const prediction of Object.values(s.predicted))
    assert(prediction.every((n, k) => Math.abs(n - s.seed[k]) < 11.1))
}
for (const [k, full, measured] of [
  ['state', 10.610856051, 10.61066443],
  ['sky', 0.292407597, 0.292255833],
  ['extra', 3.720836396, 3.720653555],
]) {
  near(G.starErrors(farFrame.frame, k).rms, full)
  near(G.starErrors(web.frame, k).rms, measured)
}

const url = '#/research?view=pluto'
assert.equal(modelTours['new-horizons'].reading[1], url)
const initial = readPluto(url)
assert.equal(plutoAddress(initial), url)
assert.equal(initial.sky, 'state')
assert.equal(initial.frame, '75p')
const starView = changePluto(initial, { tool: 'stars' })
assert.equal(starView.frame, '72p')
assert.equal(starView.sky, 'sky')
assert.deepEqual(readPluto(url + '&tool=stars'), starView)
const selected = changePluto(starView, {
  star: 8,
  sky: 'extra',
  angle: -36,
  full: true,
  threshold: 40,
  x: 23,
  y: 890,
})
const address = plutoAddress(selected, url + '&via=notes&x=-7')
assert(address.includes('via=notes') && !address.includes('x=-7'))
assert.deepEqual(readPluto(address), selected)
const reset = changePluto(selected, { frame: '75p' })
assert.deepEqual(
  [reset.tool, reset.sky, reset.x, reset.y, reset.full],
  ['limb', 'state', 432, 522, false],
)
const invalid = readPluto(
  url + '&frame=bad&tool=xyz&angle=-900&level=11&star=88&x=1e7&y=1024&sky=extra',
)
assert.deepEqual(invalid, { ...initial, angle: -80, star: 8, y: 1023 })
const main = readFileSync('src/pluto/PlutoObservatory.tsx', 'utf8')
for (const link of [
  '#/research?view=lucy',
  '#/research?view=disr',
  '#/vehicles?model=new-horizons&part=mirrors',
])
  assert(main.includes(link))

console.log(
  'PASS: LORRI 75p/72p — 2,097,084 DN, 1,610 radial profiles, 4 sphere projections, 9 Gaia DR3 centroids, 3 pointing choices, URL and model links.',
)
