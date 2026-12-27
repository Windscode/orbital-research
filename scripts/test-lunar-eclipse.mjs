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
check(predicted.sky.solarScale, 1.0062367835, 1e-10)
for (const [j, power] of [1.664406, 1.426253].entries()) {
  const band = d.bands[j]
  const ref =
    band.ssi *
    band.widthNm *
    Math.PI *
    1.2 ** 2 *
    (149597870.7 / predicted.sky.distance) ** 2
  check(predicted.now.reference[j], ref, 1e-12)
  check(predicted.now.power[j], power, 5e-7)
}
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
      ['weight_17_s', result.coarse[i]],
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

// The GL20 time grid is split at the actual contacts. Check the CSV on its
// own abscissae and compare against the independent Cartesian strip method.
const extra = get('contact-exposure')
assert.equal(extra.utc, d.utc)
assert.deepEqual(extra.site, d.site)
assert.deepEqual(
  extra.wavelengthsNm,
  d.bands.map((b) => b.centerNm),
)
assert.equal(extra.shape, v.shape)
assert.equal(extra.correction, v.correction)
assert.equal(extra.units, 'microjoules')
assert.equal(extra.timeOrder, 32)
assert.equal(extra.stripOrder, 128)
assert.equal(extra.checks.length, 8)
let maxSegmented = 0,
  maxFaintRelative = 0
const verifySegments = (scene, s, r) => {
  const [head, ...body] = R.contactTable(scene, s, d).trim().split('\r\n')
  const keys = head.split(',')
  assert.equal(keys.length, new Set(keys).size)
  const rows = body.map((line) => {
    const fields = line.split(',')
    assert.equal(fields.length, keys.length)
    return Object.fromEntries(keys.map((k, i) => [k, fields[i]]))
  })
  assert.equal(rows.length, s.nodes.length)
  assert.ok(rows.length <= 40)
  let previous = r.slices[0].t
  for (const [k, z] of rows.entries()) {
    const t = Number(z.t_utc_s)
    check(t, s.nodes[k].t, 1e-10)
    assert.ok(
      t > previous && t > Number(z.begin_utc_s) && t < Number(z.end_utc_s),
    )
    previous = t
    assert.ok(z.utc.startsWith(d.utc + 'T') && z.utc.endsWith('Z'))
    check(
      Date.parse(z.utc) / 1000 - Date.parse(d.utc + 'T00:00:00Z') / 1000,
      t,
      0.00101,
    )
    assert.equal(z.tracking, scene.mount)
    assert.equal(z.station, scene.station)
    assert.equal(z.earth, scene.shape)
    assert.equal(z.aberration, scene.correction)
    assert.equal(z.phase, G.frameAt(d, scene, t).phase)
    assert.ok(Number(z.weight_s) > 0)
    assert.equal(z.rule, z.phase === 'umbra' ? 'totality' : 'GL20_sin2')
    if (z.phase === 'umbra')
      assert.ok(z.input_445_uW === '0' && z.input_669_uW === '0')
  }
  for (const [i, segment] of s.segments.entries()) {
    const block = rows.filter((row) => Number(row.segment) === i + 1)
    assert.equal(block.length, segment.dark ? 1 : 20)
    check(
      block.reduce((a, row) => a + Number(row.weight_s), 0),
      segment.span,
      1e-9,
    )
  }
  check(
    rows.reduce((a, row) => a + Number(row.weight_s), 0),
    scene.shutter,
    1e-9,
  )
  for (const [j, channel] of ['445', '669'].entries()) {
    const E = rows.reduce(
      (a, row) => a + row.weight_s * row['input_' + channel + '_uW'],
      0,
    )
    check(E, s.energy[j], Math.max(1e-24, 1e-13 * Math.abs(E)))
    check(Number(rows[0]['energy_' + channel + '_uJ']), E, 1e-11)
  }
}
for (const q of [...c.shutters, ...extra.checks]) {
  const scene = { ...v, ...q, mode: 'shutter' }
  const raw = O.expose(d, scene, q.t)
  const split = O.contactExposure(d, scene, raw, published[0])
  verifySegments(scene, split, raw)
  const breaks = [split.segments[0].begin, ...split.segments.map((s) => s.stop)]
  assert.equal(breaks.length, q.utcBreaks.length)
  breaks.forEach((t, i) => check(t, q.utcBreaks[i], 0.00001))
  for (const [i, E] of q.energy.entries()) {
    const error = Math.abs(E - split.energy[i])
    if (E === 0) assert.equal(split.energy[i], 0)
    else if (E < 0.01) {
      check(split.energy[i] / E, 1, 0.00005, 'near-contact energy')
      maxFaintRelative = Math.max(maxFaintRelative, error / E)
    } else {
      check(split.energy[i], E, 0.0002, 'contact energy')
    }
    maxSegmented = Math.max(maxSegmented, error)
  }
}
const brief = R.lastLight
assert.deepEqual(R.parseView(R.viewHref(brief)), brief)
assert.deepEqual(R.parseView(R.viewHref(R.recovery)), R.recovery)
assert.equal(brief.shutter, 1200)
assert.equal(brief.t, 30280)
const raw = O.expose(d, brief, brief.t)
const split = O.contactExposure(d, brief, raw, published[0])
const truth = extra.checks.find((q) => q.t === brief.t && q.mount === 'fixed')
for (const [label, values] of [
  ['3 点辛普森', raw.three],
  ['17 点复合辛普森', raw.coarse],
  ['33 点复合辛普森', raw.energy],
  ['浏览器按接触分段', split.energy],
  ['按接触分段的 Python 积分', truth.energy],
]) {
  const row = [label, ...values.map((x) => x.toFixed(9))].join(' | ')
  assert.ok(report.includes(row), row)
}
assert.ok(report.includes(R.viewHref(brief)))
check(split.sunlit, 15.714282, 0.00001)
assert.equal(split.litSamples, 1)
assert.equal(split.step, 37.5)
check(raw.energy[0], 0.007886482, 1e-8)
check(raw.energy[1], 0.011462241, 1e-8)
assert.deepEqual(
  split.energy.map((v, j) => R.energyBias(raw.energy[j], v)),
  ['+124.4%', '+114.4%'],
)
assert.equal(R.energyBias(0, 0), '—')
assert.equal(R.energyBias(0, 1), '−100.0%')
assert.equal(R.uJ(0), '0')
assert.equal(R.uJ(split.energy[0]), '0.003514')
assert.equal(R.peakPower(0), '采样点均为零')
assert.match(R.peakPower(4.8191e-6), /4\.82e-6/)
const tail = R.shutterWindow(raw, split)
assert.ok(tail.zoom)
check(tail.begin, published[0][2], 1e-6)
assert.equal(tail.end, 30880)
assert.equal(tail.curve[0].power[0], 0)
assert.equal(tail.marks.length, 1)
assert.ok(tail.marks[0].t === tail.end && tail.peak > 0)
for (const station of ['lander', 'center'])
  for (const shape of ['wgs84', 'polar', 'sphere'])
    for (const correction of ['CN+S', 'NONE']) {
      const scene = { ...brief, station, shape, correction }
      const roots = G.contacts(d, scene)
      for (const [i, t] of roots.entries()) {
        const duration = 91
        const test = { ...scene, t: Math.round(t), shutter: duration }
        const result = O.expose(d, test, test.t)
        const parts = O.contactExposure(d, test, result, roots)
        assert.equal(parts.segments.length, 2)
        check(parts.segments[0].stop, t, 1e-10)
        check(parts.segments[1].begin, t, 1e-10)
        check(
          parts.sunlit,
          i === 1
            ? t - result.slices[0].t
            : i === 2
              ? result.slices.at(-1).t - t
              : duration,
          1e-8,
        )
        if (station === 'center' && i === 2) verifySegments(test, parts, result)
      }
    }
const dark = O.expose(d, v, 25800)
assert.deepEqual(dark.energy, [0, 0])
const far = O.expose(d, { ...v, x: 75, y: 75, length: 450 }, 35800)
assert.deepEqual(far.energy, [0, 0])
const blocked = O.contactExposure(
  d,
  { ...v, x: 75, y: 75, length: 450 },
  far,
  published[0],
)
assert.equal(blocked.sunlit, v.shutter)
assert.deepEqual(blocked.energy, [0, 0])
assert.equal(R.shutterWindow(far, blocked).peak, 0)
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
  maxSegmented,
  maxFaintRelative,
  roundTrips,
})
