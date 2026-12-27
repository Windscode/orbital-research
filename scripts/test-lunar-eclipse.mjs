import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import { loadTypeScript as load } from './load-typescript.mjs'
const G = load('src/eclipse/geometry.ts'),
  O = load('src/eclipse/optics.ts'),
  R = load('src/eclipse/view.ts')
const file = (name) => readFileSync('public/data/eclipse/' + name)
const get = (name) => JSON.parse(file(name + '.json'))
const d = G.checkSky(get('skies')),
  c = get('checks'),
  hor = get('horizons'),
  v = R.baseline
const check = (value, reference, limit, message = '') =>
  assert.ok(
    Number.isFinite(value) && Math.abs(value - reference) <= limit,
    message + ' | ' + value + ' vs ' + reference + ' > ' + limit,
  )
assert.throws(() => G.checkSky({ ...d, frame: 'J2000' }))
assert.throws(() => G.checkSky({ ...d, utc: '2025-03-15' }))
assert.throws(() =>
  G.checkSky({ ...d, series: { ...d.series, 'lander:CN+S': [] } }),
)
assert.throws(() => G.sample(d, v, 0))
assert.throws(() => O.expose(d, v, v.t, 0))
assert.throws(() => O.expose(d, v, v.t, 17))
assert.equal(d.bands.length, 2)
check(d.bands[0].ssi, 1.904883038920402, 1e-12)
check(d.bands[1].ssi, 1.5431601028543434, 1e-12)
assert.deepEqual(
  d.bands.map((b) => b.sourceIndex),
  [330, 554],
)
for (const [name, hash] of [
  [
    'region',
    '446e4a534f13573914268916caa924273c290e6eef1f0700f2852553a55d05b0',
  ],
  ['site', '723fee8f3281601fb24c5c4bc9ede7e44e3854a77d0cd09a7b15a8164a290449'],
]) {
  const img = file('m1495619099lr-' + name + '.png')
  assert.equal(createHash('sha256').update(img).digest('hex'), hash)
  const m = await sharp(img).metadata()
  assert.deepEqual([m.width, m.height, m.channels], [1100, 1100, 1])
}

// Recalculate published times before rounding, including station subtraction.
const report = readFileSync('docs/LUNAR_ECLIPSE_V28.md', 'utf8')
const published = [
  ['着陆点，CN+S，WGS 84', v],
  ['月心，CN+S，WGS 84', { ...v, station: 'center' }],
  ['着陆点，CN+S，赤道球', { ...v, shape: 'sphere' }],
  ['着陆点，NONE，WGS 84', { ...v, correction: 'NONE' }],
].map(([label, view]) => {
  const t = G.contacts(d, view)
  const row = [label, ...t.map((s) => R.formatTime(s, 3))].join(' | ')
  assert.ok(report.includes(row), row)
  return t
})
const delay = published[0][2] - published[1][2]
const seconds = Math.round(delay)
const decimal = delay.toLocaleString('en-US', {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
})
const short =
  Math.floor(seconds / 60) +
  ' 分 ' +
  String(seconds % 60).padStart(2, '0') +
  ' 秒'
assert.ok(report.includes('晚生光 ' + decimal + ' 秒，约 ' + short))
const maxVector = [0, 0, 0]
let np = 0
assert.equal(Object.keys(c.checkpoints).length, 4)
for (const [key, records] of Object.entries(c.checkpoints)) {
  const [station, correction] = key.split(':')
  for (const [t, ...expected] of records) {
    assert.notEqual((t - d.start) % d.step, 0)
    const s = G.sample(d, { ...v, station, correction }, t)
    for (let i = 0; i < 3; i++) {
      const diff = Math.hypot(
        ...expected.slice(i * 3, i * 3 + 3).map((a, j) => s[i * 3 + j] - a),
      )
      maxVector[i] = Math.max(maxVector[i], diff)
      check(
        diff,
        0,
        [0.0002, 0.000005, 2e-12][i],
        key + ' t=' + t + ' field ' + i,
      )
    }
    np++
  }
}
assert.equal(np, 152)
let maxContact = 0,
  rings = 0
assert.equal(Object.keys(c.contactsUtcSeconds).length, 12)
for (const [key, times] of Object.entries(c.contactsUtcSeconds)) {
  const [station, correction, shape] = key.split(':')
  const view = { ...v, station, correction, shape },
    roots = G.contacts(d, view)
  assert.equal(roots.length, 4)
  for (let i = 0; i < 4; i++) {
    check(roots[i], times[i], 0.00002, key + ' contact ' + i)
    maxContact = Math.max(maxContact, Math.abs(roots[i] - times[i]))
    assert.deepEqual(
      [-0.02, 0.02].map((dt) => G.frameAt(d, view, roots[i] + dt).phase),
      [
        ['clear', 'partial'],
        ['partial', 'umbra'],
        ['umbra', 'partial'],
        ['partial', 'clear'],
      ][i],
    )
  }
  // Check the unique-arc hypothesis and that the ellipse used for the
  // on-screen limb agrees with the ray intersection polynomial.
  for (let t = G.start; t <= G.end; t += 173) {
    const sky = G.frameAt(d, view, t),
      f = sky.f,
      e = G.ellipse(f)
    assert.ok(e.rx > 3 && e.ry > 3 && e.rx <= e.ry)
    const cp = Math.cos(e.phi),
      sp = Math.sin(e.phi)
    for (let i = 0; i < 8; i++) {
      const a = e.rx * Math.cos((i * Math.PI) / 4),
        b = e.ry * Math.sin((i * Math.PI) / 4)
      check(
        G.contour(f, e.x + a * cp - b * sp, e.y + a * sp + b * cp),
        0,
        1e-10,
      )
    }
    for (const r of [0.11, 0.52, 0.93, 1]) {
      const [start, end] = G.arc(f, r)
      const span = end - start
      assert.ok(span >= 0 && span <= G.turn + 1e-12)
      if (span > 0 && span < G.turn - 1e-11)
        for (const u of [start, end])
          check(G.contour(f, r * Math.cos(u), r * Math.sin(u)), 0, 1e-7, key)
      for (let k = 0; k < 23; k++) {
        const a = (k / 23) * G.turn
        const pos = G.contour(f, r * Math.cos(a), r * Math.sin(a))
        const angle = (a - start + 2 * G.turn) % G.turn
        if (Math.abs(pos) > 1e-7)
          assert.equal(angle < span, pos > 0, key + ' u=' + a)
      }
      rings++
    }
  }
}
assert.equal(hor.length, 23)
let horMax = 0
for (const [i, [t, angle, ds, de, as, ae, delta]] of hor.entries()) {
  assert.equal(t, 16200 + 900 * i)
  assert.ok(ds < 0.02 && de < 0.003 && as < 0.00002 && ae < 0.0012)
  const diff = (angle - G.frameAt(d, v, t).separation / G.deg) * 3600
  check(diff, delta, 0.000005)
  horMax = Math.max(horMax, Math.abs(diff))
}
assert.ok(horMax < 0.0011)

assert.equal(O.overlap(0), 1)
assert.equal(O.overlap(1), 1)
assert.equal(O.overlap(3.41), 0)
assert.equal(O.transmission(200, -0.1), 0)
let ratio = 1
for (let i = 0; i <= 3600; i++) {
  const a = O.overlap(i * 0.001)
  assert.ok(a >= 0 && a <= 1 && a <= ratio + 1e-12)
  ratio = a
}
let disk = 0,
  pupil = 0
assert.equal(c.radiometry.length, 14)
for (const [t, length, x, y, ...expected] of c.radiometry) {
  const s = G.frameAt(d, v, t),
    r = O.readLight(d, s, { ...v, length, x, y })
  for (let j = 0; j < 3; j++) {
    check(r.plain[j], expected[j], 5e-8, 'geometric ' + t + ' band ' + j)
    check(r.instrument[j], expected[3 + j], 6e-7, 'pupil ' + t + ' band ' + j)
    disk = Math.max(disk, Math.abs(r.plain[j] - expected[j]))
    pupil = Math.max(pupil, Math.abs(r.instrument[j] - expected[j + 3]))
  }
}
const curve = O.trace(d, v, G.start, G.end, 30)
assert.equal(curve.length, 721)
for (const [i, z] of curve.entries()) {
  assert.ok(z.values.every((a) => a >= -1e-12 && a <= 1.000001))
  if (i)
    for (const [k, n] of z.values.entries()) {
      assert.ok((n - curve[i - 1].values[k]) * (z.t < 26000 ? -1 : 1) >= -1e-9)
    }
}
const predicted = O.expose(d, v, 32100)
check(predicted.now.plain[0], 0.22232092, 1e-6)
check(predicted.now.plain[1], 0.19194567, 1e-6)
check(predicted.now.plain[2], 0.20303606, 1e-6)
let max3 = 0,
  max33 = 0
assert.equal(c.shutters.length, 5)
for (const q of c.shutters) {
  const s = { ...v, ...q }
  const result = O.expose(d, s, s.t)
  const [header, ...lines] = R.table(s, result, d).trim().split('\r\n')
  assert.equal(lines.length, 33)
  const fields = header.split(',')
  assert.equal(fields.length, new Set(fields).size)
  const rows = lines.map((line) => {
    const values = line.split(',')
    assert.equal(values.length, fields.length)
    return Object.fromEntries(fields.map((name, i) => [name, values[i]]))
  })
  for (const [i, m] of rows.entries()) {
    const epoch =
      Date.parse(m.utc) / 1e3 - Date.parse(d.utc + 'T00:00:00Z') / 1e3
    check(epoch, result.slices[i].t, 0.001)
    assert.equal(m.mount ?? m.tracking, q.mount)
    assert.equal(m.earth, v.shape)
  }
  for (const [i, wl] of ['445', '669'].entries()) {
    check(result.energy[i], q.energy[i], 0.002, 'exposure')
    check(result.three[i], q.three[i], 0.00025, 'three')
    max3 = Math.max(max3, Math.abs(result.three[i] - q.three[i]))
    max33 = Math.max(max33, Math.abs(result.energy[i] - q.energy[i]))
    for (const [col, ref] of [
      ['weight_s', result.energy[i]],
      ['weight_three_s', result.three[i]],
    ]) {
      check(
        rows.reduce((sum, r) => sum + Number(r[col]), 0),
        s.shutter,
        1e-9,
      )
      check(
        rows.reduce((sum, r) => sum + r[col] * r['input_' + wl + '_uW'], 0),
        ref,
        1e-9,
      )
    }
  }
}
const dark = O.expose(d, v, 25800)
assert.deepEqual(dark.energy, [0, 0])
const far = O.expose(d, { ...v, x: 75, y: 75, length: 450 }, 35800)
assert.deepEqual(far.energy, [0, 0])
let roundTrips = 0
assert.equal(R.viewHref(v), R.href)
for (const station of ['center', 'lander'])
  for (const correction of ['NONE', 'CN+S'])
    for (const shape of ['wgs84', 'sphere', 'polar'])
      for (const mode of ['shutter', 'stop', 'disk']) {
        const state = {
          ...v,
          station,
          correction,
          shape,
          mode,
          t: 30864,
          x: -75,
          y: 17,
          length: 225,
          shutter: 1200,
          zoom: 'pair',
          mount: 'follow',
          band: 'red',
        }
        assert.deepEqual(R.parseView(R.viewHref(state)), state)
        roundTrips++
      }
const bad = R.parseView(
  R.href +
    '&t=-9999&length=NaN&mode=none&shape=ellipsoid&shutter=99999&x=100&y=word&station=../../',
)
assert.deepEqual(bad, { ...v, t: G.start, x: 75, shutter: 1200 })
assert.equal(R.formatTime(30864.2857, 1), '08:34:24.3')
assert.equal(R.formatTime(35999.9996, 1), '10:00:00.0')
console.log('PASS lunar eclipse', {
  contacts: 48,
  maxContact,
  np,
  maxVector,
  horMax,
  rings,
  disk,
  pupil,
  max3,
  max33,
  roundTrips,
})
