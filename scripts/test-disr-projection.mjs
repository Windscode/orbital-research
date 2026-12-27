import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadTypeScript as load } from './load-typescript.mjs'
const {
  disrBands,
  disrPixel,
  decodeDisr,
  titanRadiusKm: R,
} = load('src/cassini/disr.ts')
const {
  angleColumn,
  attitude,
  tiltMark,
  sameDirection,
  project,
  anchorComparison,
  sweepKm,
  trueDistance,
  surfaceDirection,
  inverseLens,
} = load('src/cassini/disrProjection.ts')
const { paintFootprint, sampler, tile, fitLevel, within } = load(
  'src/cassini/disrFootprint.ts',
)
const { readDisr, disrAddress, initialPixel, updateDisr } = load(
  'src/cassini/disrView.ts',
)
const file = (name) =>
  readFileSync(new URL('../public/data/huygens-disr/' + name, import.meta.url))
const manifest = JSON.parse(file('index.json'))
const close = (a, b, e = 1e-9) =>
  assert.ok(Number.isFinite(a) && Math.abs(a - b) < e, a + ' != ' + b)
const deg = Math.PI / 180
const poses = ['level', 'predicted', 'early']
let count = 0,
  sky = 0,
  roundtrip = 0,
  mapPoints = 0,
  angles = 0,
  views = 0,
  columns = 0,
  peak = 0
const fixtures = {
  near: {
    sweep: 0.007338492948,
    arc: 1.82810865899,
    hSlant: 5.6070366776,
    shift: [0, 0.227682664411, 0.19271160087],
    az: 306.065,
    dn: [137708, 263365],
    boundary: [53, 54, 47],
  },
  high: {
    sweep: 0.019074900993,
    arc: 4.37165085434,
    hSlant: 13.40839169696,
    shift: [0, 0.440688502886, 0.715858081322],
    az: 265.235,
    dn: [138960, 264219],
    boundary: [62, 64, 53],
  },
}
const def = readDisr('')
assert.deepEqual(def, {
  ...initialPixel.MRI,
  pass: 'near',
  pose: 'level',
  stretch: 'percentile',
  zoom: 'close',
  anchor: 3,
})
assert.deepEqual(readDisr('?band=SLI&x=699&y=-1&pose=-1'), {
  ...def,
  band: 'SLI',
  zoom: 'swath',
  x: 127,
  y: 0,
})
for (const [id, ref] of Object.entries(fixtures)) {
  const t = await decodeDisr(
    manifest,
    id,
    Uint8Array.from(file(id + '.bin')).buffer,
  )
  const { SLI, MRI } = t.frames
  const base = attitude(t, 'level'),
    mark = tiltMark(MRI, base, 87, 228)
  close(base.az, ref.az)
  close(mark.hit.groundKm, ref.arc)
  close(mark.hit.slantKm, ref.hSlant)
  close(sweepKm(t, mark.hit.groundKm), ref.sweep)
  assert.deepEqual(
    sameDirection(t, MRI, 87, 228).map((s) => [s.band, s.x, s.y, s.dn]),
    [
      ['MRI', 87, 228, ref.dn[0]],
      ['HRI', 79, 44, ref.dn[1]],
    ],
  )
  assert.deepEqual(
    sameDirection(t, SLI, 63, 253).map((s) => [s.band, s.x, s.y]),
    [
      ['SLI', 63, 253],
      ['MRI', 87, 7],
    ],
  )
  for (const [i, pose] of poses.entries()) {
    const p = attitude(t, pose)
    const { hit: h } = tiltMark(MRI, p, 87, 228)
    close(trueDistance(mark.hit.point, h.point), ref.shift[i])
    const a = p.az * deg
    close(project(p, [0, 0, 1]).az, p.az)
    close(project(p, [0, 0, 1]).depression, p.pitch)
    close(p.right[2], -Math.sin(p.roll * deg) * Math.cos(p.pitch * deg))
    close(p.up[0] * Math.cos(a) - p.up[1] * Math.sin(a), Math.sin(p.roll * deg))
    for (const d of [p.right, p.up, p.front]) close(Math.hypot(...d), 1)
    for (const y of [ref.boundary[i] - 1, ref.boundary[i]])
      assert.equal(!!tiltMark(SLI, p, 64, y).hit.point, y === ref.boundary[i])
    assert.equal(
      surfaceDirection(p, { east: h.horizonKm + 1e-5, north: 0 }),
      null,
    )
    for (const band of disrBands) {
      const f = t.frames[band],
        lens = inverseLens(f)
      if (!i)
        for (const q of anchorComparison(f, t)) {
          assert.equal(
            q.distance == null,
            band === 'SLI' && q.id.startsWith('top'),
          )
          if (q.distance != null) assert.ok(q.distance > 0)
          angles++
        }
      const x = f.width / 2 - 1
      const rows = angleColumn(t, p, x, band)
        .trim()
        .split('\n')
        .map((r) => r.split(','))
      assert.equal(rows.length, 257)
      for (let y = 0; y < 256; y++) {
        const r = rows[y + 1]
        assert.equal(r.length, 23)
        assert.equal(+r[8], f.width - x)
        assert.equal(+r[9], 256 - y)
        assert.equal(+r[10], f.dn[y * f.width + x])
        assert.equal(+r[11], y > 0 && y < 255 ? 1 : 0)
        if (y === 0 || y === 255) assert.ok(r.slice(12).every((v) => !v))
        columns++
      }
      for (let y = 1; y < 255; y++)
        for (let x = 0; x < f.width; x++) {
          const { axis: v, dn } = disrPixel(f, x, y)
          const q = project(p, v),
            expected = lens(v)
          assert.equal(expected.x, x)
          assert.equal(expected.y, y)
          const [up, right, front] = v
          const [e, n, z] = [0, 1, 2].map(
            (j) => up * p.up[j] + right * p.right[j] + front * p.front[j],
          )
          const origin = R + p.height
          // Independent Cartesian line / sphere. Test both the limb decision and
          // the nearer intercept before going back through the camera.
          const d = R * R - origin * origin * (n * n + e * e)
          count++
          if (z >= 0 || d < 0) {
            assert.equal(q.point, null)
            sky++
            continue
          }
          const s = -origin * z - Math.sqrt(d)
          peak = Math.max(peak, Math.abs(s - q.slantKm))
          const arc = R * Math.asin((s * Math.hypot(e, n)) / R)
          close(q.groundKm, arc, 2e-7)
          close(q.point.east, (arc * e) / Math.hypot(e, n), 2e-7)
          close(q.point.north, (arc * n) / Math.hypot(e, n), 2e-7)
          const next = lens(surfaceDirection(p, q.point))
          assert.equal(next?.x, x)
          assert.equal(next?.y, y)
          assert.equal(next?.dn, dn)
          roundtrip++
        }
      for (const zoom of ['sample', 'close', 'swath', 'limb']) {
        const pick = initialPixel[band]
        const site = tiltMark(f, p, pick.x, pick.y).hit.point
        const g = tile(p, zoom, site)
        const map = sampler(t, g, band)
        const pos = g.screen(site)
        assert.ok(within(tile(p, fitLevel(p, site, zoom), site).screen(site)))
        if (within(pos))
          assert.deepEqual(map(pos.u, pos.v), {
            ...pick,
            dn: f.dn[pick.x + f.width * pick.y],
          })
        for (const stretch of ['shared', 'percentile']) {
          const state = {
            ...pick,
            pass: id,
            pose,
            zoom,
            stretch,
            anchor: views % 7,
          }
          const url = disrAddress(
            state,
            '#/research?view=disr&model=huygens&part=disr',
          )
          assert.ok(url.includes('model=huygens&part=disr'))
          assert.deepEqual(readDisr(url), state)
          const { w, h, rgba } = paintFootprint(t, g, band, stretch, 126)
          for (let row = 0; row < h; row += 3)
            for (let col = 0; col < w; col += 3) {
              const u = (col + 0.5) / w,
                v = (row + 0.5) / h
              const back = g.screen(g.point(u, v))
              close(back.u, u)
              close(back.v, v)
              const q = map(u, v)
              assert.equal(rgba[(row * w + col) * 4 + 3], q ? 255 : 0)
              if (q)
                assert.equal(
                  q.dn,
                  t.frames[q.band].dn[q.y * t.frames[q.band].width + q.x],
                )
              mapPoints++
            }
          assert.equal(
            updateDisr(t, state, { band: 'SLI', y: 20 }).zoom,
            zoom === 'sample' ? 'limb' : zoom,
          )
          views++
        }
      }
    }
  }
}
assert.equal(count, 707136)
assert.equal(roundtrip + sky, count)
assert.ok(peak < 2e-7)
console.log({
  count,
  roundtrip,
  sky,
  peakKm: peak,
  angles,
  views,
  mapPoints,
  columns,
})
