import fs from 'node:fs'
import { loadTypeScript as load } from './load-typescript.mjs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
const base = 'public/data/jwst/'
const meta = JSON.parse(fs.readFileSync(base + 'wss.json'))
const checks = JSON.parse(fs.readFileSync(base + 'webb-psf-checks.json'))
const bytes = fs.readFileSync(base + 'wss.bin')
const model = load('src/optics/webb/wave.ts')
const optics = load('src/optics/webb/index.ts')
const data = model.decodePhase(Uint8Array.from(bytes).buffer, meta)
const fits = model.segmentFits(data)
const { labels, before, after } = data

const near = (u, v, eps = 1e-9) =>
  assert.ok(
    Number.isFinite(u) && Math.abs(u - v) < eps,
    u + ' vs ' + v + ' ± ' + eps,
  )
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
assert.equal(bytes.length, 589824)
assert.equal(hash(bytes), meta.sha256)
assert.equal(meta.count, 38822)
assert.equal(fits.length, 18)
assert.equal(checks.length, 20)
const cache = process.argv.indexOf('--cache')
if (cache !== -1) {
  for (const [k, r] of meta.sources.entries()) {
    const buf = fs.readFileSync(process.argv[cache + 1] + '/' + r.file)
    assert.equal(hash(buf), r.sha256)
    assert.equal(buf.length, r.bytes)
    const [opdOffset, maskOffset] = r.offsets
    const values = k ? after : before
    for (let i = 0; i < 65536; i++) {
      assert.equal(values[i], 1000 * buf.readFloatBE(opdOffset + i * 4))
      assert.equal(labels[i], buf.readInt16BE(maskOffset + i * 2))
    }
  }
}
assert.equal(meta.seconds, 2555.389)
for (const [k, r] of meta.sources.entries()) {
  const d = model.summary(k ? after : before, labels, 2000)
  assert.equal(d.n, meta.count)
  near(d.rms, r.rmsNm)
  near(d.std, r.headerNm, 0.001)
  near(d.mean, 0, 1e-6)
  const expected = k ? 0.9601046264014199 : 0.905136
  near(d.central, expected, 1e-6)
}
let energy = 0,
  total = 0,
  dominant = fits[0]
for (const r of fits) {
  const t = meta.segments[r.id - 1],
    s = optics.webbSegments[r.id - 1]
  if (r.energy > dominant.energy) dominant = r
  energy += r.energy
  total += r.n
  assert.equal(r.n, t.n)
  assert.equal(s.id.split('-')[1], String(r.id))
  const [x, y] = s.center
  // The polygon centres are independent of the coarse WSS segment mask.
  // Obscuration and rasterisation change their centroids by up to a few cells.
  assert.ok(
    Math.hypot(
      x / model.samplingM + 127.5 - r.cx,
      y / model.samplingM + 127.5 - r.cy,
    ) < 3,
  )
  assert.equal(
    optics.webbPupilAt([
      (r.cx - 127.5) * model.samplingM,
      (r.cy - 127.5) * model.samplingM,
    ]).segment,
    s.id,
  )
  for (const [i, k] of ['cx', 'cy'].entries()) near(r[k], t.center[i])
  for (const [i, k] of ['dx', 'dy', 'mean'].entries()) near(r[k], t.plane[i])
  for (const k of ['beforeNm', 'afterNm', 'changeNm', 'energy', 'residualNm'])
    near(r[k], t[k])
  const p = model.phaseMap(data, { mode: 'planar', id: r.id })
  let err = 0
  for (const i of r.indices) err += (after[i] - p[i]) ** 2
  near(Math.sqrt(err / r.n), r.residualNm)
}
near(energy, 1)
assert.equal(total, meta.count)
assert.equal(dominant.id, 15)
near(dominant.energy, 0.5447453092622742)
const delta = Float64Array.from(after, (v, i) => v - before[i])
near(model.summary(delta, labels, 2000).rms, meta.deltaRms)
let max = 0
for (const test of checks) {
  const mode = test.label.replace('15', '')
  const wave = test.wave
  const opd = model.phaseMap(data, { mode, wave, id: 15, piston: 0 })
  const image = model.diffraction(opd, labels, wave)
  near(image.step, test.step, 1e-14)
  near(image.peak, test.peak, 1e-12)
  near(model.summary(opd, labels, wave).central, model.at(image, 0, 0), 1e-12)
  near(image.total * meta.count, 1024 ** 2, 1e-5)
  assert.deepEqual(image.peakXY, test.peakXY)
  for (const [i, j, a] of test.samples) {
    const value = model.at(image, i, j)
    near(value, a, 1e-13)
    max = Math.max(max, Math.abs(value - a))
  }
  for (const [r, value] of Object.entries(test.fractions))
    near(model.fraction(image, +r), value, 2e-12)
  assert.throws(
    () => model.fraction(image, image.step * (model.halfChip + 1)),
    RangeError,
  )
  assert.ok(Number.isNaN(model.at(image, 0, -model.halfChip - 1)))
}
for (const id of [1, 6, 12, 15, 18]) {
  const wave = 1000
  const changed = model.phaseMap(data, {
    mode: 'piston',
    wave,
    id,
    piston: wave,
  })
  const p = model.summary(changed, labels, wave),
    ref = model.summary(before, labels, wave)
  near(p.central, ref.central, 1e-11)
  assert.ok(p.std > ref.std)
  const img = model.diffraction(changed, labels, wave)
  const check = checks.find((t) => t.label === 'before' && t.wave === wave)
  for (const [i, j, a] of check.samples) near(model.at(img, i, j), a, 1e-13)
}
for (const wave of [NaN, 699, 5001])
  assert.throws(() => model.diffraction(before, labels, wave), RangeError)
assert.throws(() => model.decodePhase(new ArrayBuffer(5), meta))
console.log({
  sourceFiles: cache === -1 ? 'derived' : 2,
  pupil: meta.count,
  segments: fits.length,
  fftCases: checks.length,
  referenceMax: max,
})

const session = load('src/optics/webb/session.ts')
const display = load('src/optics/webb/display.ts')
const path = load('src/optics/webb/path.ts')
const { start, readWebb, webbLink } = session
assert.deepEqual(
  readWebb(
    '#/lab?experiment=webb&map=prototype&wave=1e12&field=toString&spot=NaN&id=bad&u=1e11&beam=1&mode=constructor&view=__proto__',
  ),
  start,
)
assert.equal(readWebb('#/lab?wave=-87').wave, 700)
assert.equal(readWebb('#/lab?field=AXIS&spot=4').spot, 0)
let links = 0,
  csvRows = 0,
  samples = 0
function csv(body, cols) {
  const rows = body
    .trim()
    .split('\n')
    .map((row) => row.split(','))
  assert.ok(rows.every((r) => r.length === cols))
  assert.ok(!/undefined|NaN|Infinity/.test(body))
  csvRows += rows.length - 1
  return rows.slice(1)
}
for (const a of Object.keys(session.alternatives))
  for (const view of Object.keys(session.panels))
    for (let id = 1; id <= 18; id++)
      for (const span of ['wide', 'core', 'same']) {
        const state = {
          ...start,
          view,
          mode: a,
          span,
          wave: 1001 + id,
          radius: 302,
          piston: 1234,
          depth: 6,
          id,
          beam: false,
          u: -0.5315,
          v: 1.1011,
          map: 'residual',
          camera: 'side',
          field: 'B2',
          spot: 3,
        }
        const out = webbLink(state, '#/lab?experiment=webb&read=vehicle%2Fjwst')
        assert.ok(out.includes('read=vehicle%2Fjwst'))
        assert.deepEqual(readWebb(out), state)
        assert.equal(
          webbLink(start, out),
          '#/lab?experiment=webb&read=vehicle%2Fjwst',
        )
        links++
      }
const rows = csv(session.nodeCSV(fits), 13)
assert.equal(rows.length, 18)
for (const r of fits) {
  const sig = display.outline(r, labels)
  assert.ok(sig.length > 250)
  const ref = rows[r.id - 1]
  assert.equal(ref[0], session.nameOf(r.id))
  near(+ref[8], r.energy)
  let residual = 0
  for (const i of r.indices) {
    const [u, v] = display.screenXY(i)
    assert.equal(display.waveCell(u / 256, v / 256), i)
    near(display.phaseAt(data, fits, 'change', i), after[i] - before[i])
    residual += display.phaseAt(data, fits, 'residual', i) ** 2
  }
  near(Math.sqrt(residual / r.n), r.residualNm)
}
assert.equal(display.waveCell(1, 1), 255)
assert.equal(display.waveCell(0, 0), 255 * 256)
for (const field of session.fields) {
  const f = session.fieldInfo(field)
  for (const p of [f.ref, ...f.corners]) {
    const { rays } = optics.sampleWebb(p)
    for (const ray of [
      ...rays,
      ...[
        [0, 0],
        [0, 1.3235],
      ].map((point) => optics.traceWebb({ field: p, point })),
    ]) {
      const table = csv(path.rayCSV(ray), 18)
      assert.equal(table.length, ray.reflections.length + 1)
      assert.equal(table[0][5], ray.status)
      if (!ray.reflections.length) assert.equal(path.fromSky(ray), undefined)
      else {
        const s = path.fromSky(ray),
          r = ray.reflections[0],
          len = Math.hypot(...s.map((a, i) => a - r.point[i]))
        near(s[2], 7.85)
        for (let j = 0; j < 3; j++)
          near((r.point[j] - s[j]) / len, r.incoming[j])
        for (const r of ray.reflections) {
          assert.ok(path.angle(r) >= 0 && path.angle(r) < 90)
          const k = r.outgoing.reduce((t, a, j) => t + a * r.normal[j], 0)
          near(k, Math.cos((Math.PI * path.angle(r)) / 180))
        }
      }
    }
  }
}
for (const wave of [700, 1000, 2000, 4400, 5000]) {
  const images = [before, after].map((opd) =>
    model.diffraction(opd, labels, wave),
  )
  const curve = csv(display.profileCsv(...images, { ...start, wave }), 12)
  assert.equal(curve.length, 321)
  for (const [k, image] of images.entries()) {
    const steps = display.growth(image)
    assert.equal(steps[0][0], 0)
    for (let i = 1; i < steps.length; i++)
      assert.ok(steps[i][0] > steps[i - 1][0] && steps[i][1] >= steps[i - 1][1])
    for (let radius = 20; radius <= 400; radius++) {
      near(
        steps.findLast(([r]) => r <= radius)[1],
        model.fraction(image, radius / 1000),
        3e-12,
      )
      samples++
    }
    for (let i = -160; i <= 160; i++) {
      const r = curve[i + 160]
      near(+r[4], i)
      near(+r[5], i * image.step)
      near(+r[6 + k], model.at(image, i, 0))
      near(+r[8 + k], model.at(image, 0, i))
      if (i < 0) assert.equal(r[10 + k], '')
      else near(+r[10 + k], model.fraction(image, i * image.step))
    }
    for (const span of ['wide', 'core', 'same']) {
      const half = display.radiusInCells(image, span)
      assert.ok(half >= 16 && half <= model.halfChip)
      if (span === 'same') assert.ok(Math.abs(0.65 / image.step - half) <= 0.5)
    }
  }
}
console.log({ links, csvRows, samples, pupilPicks: meta.count })
