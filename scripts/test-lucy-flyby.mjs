import fs from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { loadTypeScript as load } from './load-typescript.mjs'
const base = 'public/data/lucy/dinkinesh/'
const read = (n) => JSON.parse(fs.readFileSync(base + n + '.json'))
const g = read('geometry'),
  c = read('calibration')
const im = load('src/lucy/imaging.ts'),
  ccd = load('src/lucy/ccd.ts'),
  st = load('src/lucy/stereo.ts'),
  tr = load('src/lucy/tracking.ts')
const data = async (p) =>
  im.unpack(new Uint8Array(fs.readFileSync(base + p.name)).buffer, p)
const flight = tr.decodeTrack(g, await data(g.track.file)),
  areas = st.decodeWindows(g, await data(g.areas))
const d = ccd.decodeCcd(c, await data(c.inputs)),
  m = ccd.columnModel(d, ccd.baseline)
const ids = areas.map((a) => a.frame.id)

const u = load('src/lucy/session.ts')
const close = (x, y, t = 1e-9) =>
  assert.ok(Math.abs(x - y) < t, x + ' != ' + y + ' at ' + t)
const vclose = (x, y, t) => {
  assert.equal(x.length, y.length)
  x.forEach((n, j) => close(n, y[j], t))
}
const sum = (x) => x.reduce((a, b) => a + b, 0)
const cache = process.argv.indexOf('--cache')
const source = (filename) =>
  fs.readFileSync(process.argv[cache + 1] + '/' + filename)
const manifest = JSON.parse(fs.readFileSync('public/repro/lucy-inputs.json'))
assert.equal(new Set(manifest.map((r) => r.file)).size, 80)
assert.equal(sum(manifest.map((r) => r.bytes)), 455486138)
if (cache > 0)
  for (const input of manifest) {
    const b = source(input.file)
    assert.equal(input.bytes, b.length)
    assert.equal(createHash('sha256').update(b).digest('hex'), input.sha256)
  }
const offsets = (file) =>
  Array.from(
    source(file.replace(/\.fit$/, '.xml'))
      .toString()
      .matchAll(/<offset unit="byte">(\d+)<\/offset>/g),
    (v) => +v[1],
  )
const raw = cache > 0 ? source(d.t.raw) : null,
  sci = cache > 0 ? source(d.t.sci) : null
assert.equal(d.t.id, 3607)
if (cache > 0) {
  const o = offsets(d.t.raw)[1]
  for (let i = 0; i < d.raw.length; i++)
    assert.equal(raw.readInt16BE(o + i * 2), d.raw[i])
}
const off = cache > 0 ? offsets(d.t.sci) : []
d.trace.forEach((r, i) => vclose(r, c.clip[i], 1e-11))
close(d.level, 477523 / 4079 + 3.2, 1e-13)
assert.equal(d.trace.at(-1)[0], 4079)
assert.equal(d.raw.length, 1052672)
let good = 0,
  neg = 0,
  lit = 0,
  noise2 = 0,
  samples = 0
for (const [j, p] of c.references.entries()) {
  const tile = ccd.decodeTile(j, await data(p))
  for (let x = j * 64; x < (j + 1) * 64; x++) {
    const r = ccd.compareColumn(m, x, tile)
    assert.equal(r.mismatches, 0)
    assert.equal(r.uncertainty, 0)
    good += r.n
    neg += r.negative
    for (const a of r.rows) {
      if (Number.isFinite(a.sis)) {
        lit++
        noise2 += (a.sis - a.error) ** 2
        assert.notEqual(Math.fround(a.sis), a.error)
      }
      if (a.flag)
        assert.ok([a.dn, a.sigma, a.official, a.error].every(Number.isNaN))
      if (cache > 0) {
        const i = a.y * 1024 + x,
          k = a.y * 64 + (x % 64)
        assert.equal(sci.readFloatBE(off[1] + 4 * i), tile.dn[k])
        assert.equal(sci.readFloatBE(off[3] + 4 * i), tile.uncertainty[k])
        assert.equal(sci.readInt16BE(off[5] + 2 * i) + 32768, a.flag)
      }
    }
    if (x === 637) {
      close(r.rows[613].dn, 397.954700451631)
      close(r.rows[2].input, 1)
      close(r.rows[6].input, 0.9109441478209429)
      assert.equal(ccd.columnCsv(m, r).trim().split('\n').length, 1025)
      for (const [patch, rms] of [
        [{ twice: true }, 0.464948826],
        [{ flat: false }, 3.297711808],
        [{ fill: false }, 2.58088405],
        [{ transfer: 0 }, 821.731725557],
      ]) {
        const mod = ccd.columnModel(d, { ...ccd.baseline, ...patch })
        close(ccd.compareColumn(mod, x, tile).rms, rms, 2e-8)
      }
    }
  }
}
assert.equal(good, 1046433)
assert.equal(neg, 358888)
assert.equal(lit, 1044601)
close(Math.sqrt(noise2 / lit), d.t.sis.rms)
assert.deepEqual(
  c.tests.map((t) => t.id),
  [3589, 3607, 3608, 3609, 3613, 3625, 3679],
)
for (const test of c.tests) {
  assert.equal(test.signal.mismatches + test.error.mismatches, 0)
  assert.equal(test.sis.mismatches, test.sis.n)
  assert.equal(test.error.n, test.signal.n)
}
close(c.tests[3].exposureMs, 99.76875)

assert.equal(g.frames.length, 24)
assert.equal(g.track.sampleCount, 8050)
assert.ok(g.track.maxMm < 0.258 && g.track.maxPixels < 0.00013)
assert.equal(g.track.tests.length, 25)
const intercept = [0, 0, 0]
for (let i = 0; i < g.track.sampleCount; i++) {
  if (i) assert.ok(flight.time(i) > flight.time(i - 1))
  const s = flight.sample(flight.time(i))
  tr.locks.forEach((l, k) => (intercept[k] += +tr.getView(s, l).inside))
  assert.ok(s.actual.distance < 0.071)
  assert.ok(s.swing[1] < 1.303)
  if (i) {
    const m = flight.sample((flight.time(i - 1) + flight.time(i)) / 2)
    assert.ok(m.actual.inside)
    close(im.norm(m.actual.axis), 1)
  }
}
assert.deepEqual(intercept, [8050, 772, 7])
const seen = [0, 0, 0]
for (const record of g.track.tests) {
  const s = flight.sample(record.time)
  vclose(s.swing, record.swing)
  vclose(
    tr.locks.map((l) => tr.getView(s, l).distance),
    record.offset,
  )
  if (!record.id) {
    close(s.range, g.closest.km)
    continue
  }
  tr.locks.forEach((l, k) => (seen[k] += +tr.getView(s, l).inside))
  const f = u.findFrame(g, record.id)
  const camera = im.camera(f, g.sip)
  vclose(s.r, im.scale(f.sc, -1), 2e-8)
  close(s.range, f.rangeKm, 2e-8)
  vclose(camera.pixel(s.r), f.nominal, 1e-6)
  vclose(camera.sight([511.5, 511.5]), s.actual.boresight, 2e-12)
  for (const [x, y, a, b] of f.anchors) {
    const v = camera.sight([x, y])
    vclose(im.celestial(v), [a, b], 1e-10)
    vclose(camera.pixel(v), [x, y], 1e-7)
  }
  assert.ok(f.utcRoundKm <= 0.0023)
  assert.ok(fs.statSync(base + f.id + '.webp').size > 500)
}
assert.deepEqual(seen, [24, 4, 1])
assert.equal(tr.trackCsv(flight, g).trim().split('\n').length, 26)
for (const row of areas) {
  const f = row.frame
  const img = cache > 0 ? source(f.file) : null
  const off = cache > 0 ? offsets(f.file) : []
  for (const {
    rect: [x, y, w, h],
    dn,
  } of [row.primary, row.secondary]) {
    samples += w * h
    if (cache > 0)
      for (let i = 0; i < w * h; i++) {
        const k = (y + Math.floor(i / w)) * 1024 + x + (i % w)
        assert.equal(
          img.readInt16BE(off[5] + 2 * k) === -32768
            ? img.readFloatBE(off[1] + 4 * k)
            : NaN,
          dn[i],
        )
      }
  }
}
assert.equal(samples, 693290)
const checks = read('checks')
assert.equal(checks.length, 33)
for (const test of checks) {
  const sol = st.triangulate(
    st.directions(g, areas, test.threshold, test.flux),
    test.ids,
    test.dx,
    test.dy,
  )
  vclose(sol.coordinates, test.coordinates, 1e-8)
  for (const key of ['length', 'rmsM', 'condition'])
    close(sol[key], test[key], 1e-8)
  for (const [j, row] of sol.rows.entries()) {
    const a = test.checks[j]
    assert.equal(row.id, a.id)
    vclose(row.primary.center, a.primary)
    vclose(row.target, a.satellite)
    vclose(row.predicted, a.predicted, 2e-6)
    close(row.residualM, a.residualM, row.used ? 1e-7 : 2e-6)
    close(row.transverseKm, a.transverseKm, 1e-8)
  }
  assert.equal(st.fitCsv(sol, test).trim().split('\n').length, 10)
}
let groups = 0
const defaults = u.readLucy(g, '')
assert.deepEqual(u.idsFor(g), ids)
for (const bad of [
  '?section=constructor&ids=3607&t=0x22&axes=2',
  '?section=toString&mark=1024,8&threshold=-&x=NaN&frame=999999',
]) {
  assert.deepEqual(u.readLucy(g, bad), defaults)
}
for (const flux of [false, true]) {
  for (let threshold = 30; threshold <= 160; threshold++) {
    const rays = st.directions(g, areas, threshold, flux)
    const masks = [511, 63, 448]
    if ([30, 50, 160].includes(threshold))
      for (let i = 1; i < 511; i++) if (i & (i - 1)) masks.push(i)
    for (const mask of masks) {
      const set = ids.filter((_, i) => mask & (1 << i))
      for (const [x, y] of [
        [-1, -1],
        [-1, 1],
        [0, 0],
        [1, -1],
        [1, 1],
      ]) {
        const sol = st.triangulate(rays, set, x, y)
        assert.ok(sol.length > 0 && sol.condition < 1300)
        assert.ok(sol.rows.every((r) => r.predicted.every(Number.isFinite)))
        groups++
      }
      const view = {
        ...defaults,
        section: 'stereo',
        ids: set,
        flux,
        threshold,
        dx: 1,
        dy: -1,
        points: [
          [0, 0],
          [1023, 1023],
        ],
        lock: 'platform',
        t: flight.start,
        frame: 3607,
        axes: true,
        twice: true,
        flat: false,
        transfer: 35,
      }
      const link = u.lucyLink(view, '#/research?read=vehicle%2Flucy')
      assert.ok(link.includes('read=vehicle%2Flucy'))
      assert.deepEqual(u.readLucy(g, link), view)
    }
  }
}
// Inspect both rings of the published GLB, then apply the same platform pivot
// as in the WebGL viewer. Axis agreement is a registration check on a schematic.
const glb = fs.readFileSync('public/models/lucy.glb'),
  glen = glb.readUInt32LE(12),
  file = JSON.parse(glb.subarray(20, 20 + glen).toString())
const n = file.nodes.find((n) => n.name === 'llorri-aperture')
const prim = file.meshes[n.mesh].primitives[0],
  attr = file.accessors[prim.attributes.POSITION],
  view = file.bufferViews[attr.bufferView]
const ring = Array.from({ length: attr.count }, (_, i) =>
  [0, 1, 2].map((k) =>
    glb.readFloatLE(
      28 +
        glen +
        view.byteOffset +
        (attr.byteOffset ?? 0) +
        i * view.byteStride +
        k * 4,
    ),
  ),
)
const refPos = flight.sample(flight.anchor.time).actual,
  pivot = [0, -0.179, -3.224].map((x) => x * 0.42)

assert.equal(file.nodes.find((n) => n.name === 'llorri').matrix[0], 0.42)
assert.equal(ring.length, 74)
const framing = load('src/lucy/framing.ts')
let marked = 0,
  meshChecks = 0
for (const test of g.track.tests) {
  const sample = flight.sample(test.time)
  for (const lock of tr.locks) {
    const state = tr.getView(sample, lock)
    for (const [i, p] of ring.entries()) {
      const corner = im.add(
        pivot,
        im.matVec(state.attachment, im.sub(im.scale(p, 0.42), pivot)),
      )
      const z = im.scale(
        im.sub(im.matVec(state.core, corner), state.origin),
        1 / 0.42,
      )
      close(im.dot(z, state.axis), i < 37 ? 0.439 : 0.358, 2e-7)
      close(im.norm(st.orthogonal(state.axis, z)), 0.111072, 2e-7)
      meshChecks++
    }
  }
  if (!test.id) continue
  for (const crop of ['wide', 'focus', 'selam']) {
    const box = framing.framing(test.id, crop)
    const frame = u.findFrame(g, test.id)
    for (const width of [270, 310, 320, 375, 390, 526, 604]) {
      const rect = { width, height: width, left: 13.7, top: -21.3 }
      for (const nx of [0, 0.25, 0.9999, 1])
        for (const ny of [0, 0.5, 1]) {
          const a = framing.pixelAt(
            box,
            rect,
            rect.left + width * nx,
            rect.top + width * ny,
          )
          assert.ok(framing.visible(a, box))
          const b = framing.pixelAt(
            box,
            rect,
            rect.left + width,
            rect.top + width,
          )
          const metric = im.angularMeasure(frame, g.sip, a, b)
          assert.ok(metric.radians >= 0 && metric.radians < 0.0072)
          if (metric.pixels > 1)
            close(metric.radians / metric.pixels, tr.ifov, 2e-8)
          marked++
        }
    }
  }
}
assert.equal(u.readLucy(g, '?frame=3625&crop=selam').crop, 'focus')
assert.equal(u.readLucy(g, '?frame=3682&crop=selam').crop, 'selam')

console.log({
  meshChecks,
  marked,
  good,
  neg,
  lit,
  pairs: sum(c.tests.map((r) => r.signal.n)),
  seen,
  intercept,
  samples,
  groups,
  raw: cache > 0,
})
