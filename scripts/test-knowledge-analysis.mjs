import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { material } from './observation-readings.mjs'

// Offline checks. Source availability and the scope of the manual review are in
// docs/KNOWLEDGE_REVIEW_V26.md and docs/KNOWLEDGE_REVIEW_V28.md. Never require a publisher to be online for CI.
const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8')
const local = name => read('public/data/' + name)
const rows = name => local(name).trim().split(/\r?\n/)
const notes = JSON.parse(read('research/learning.json'))
const graph = JSON.parse(read('research/knowledge-graph.json'))
const original = read('docs/KNOWLEDGE_REVIEW_V26.md')
const added = read('docs/KNOWLEDGE_REVIEW_V28.md')
const report = original + '\n' + added
const byId = new Map(notes.map(n => [n.id, n]))
const sources = new Set()
const seen = new Map()
assert.equal(notes.length, byId.size)
assert.deepEqual(new Set(byId.keys()), new Set(graph.nodes.map(n => n.id)))
assert.equal(notes.filter(l=>original.includes('['+l.id+']')).length, 71, 'The v26 review covers 71 notes')
assert.equal(notes.filter(l=>added.includes('['+l.id+']')).length, 4, 'Four new observation methods')
for (const note of notes) {
  const {id, summary, body, bodyHeadings} = note
  assert.equal(body.length, bodyHeadings.length, id)
  assert.equal(new Set(bodyHeadings).size, body.length, id)
  assert.equal(new Set(note.sources.map(s => s.url)).size, note.sources.length, id)
  const section = report.split('[' + id + ']')[1]?.split('\n### ')[0]
  assert.ok(section, 'Missing review for ' + id)
  for (const s of note.sources) {
    assert.equal(new URL(s.url).protocol, 'https:', s.title)
    assert.ok(section.includes('](' + s.url + ')'), id + ' unreviewed reference ' + s.url)
    sources.add(s.url)
  }
  for (const text of [summary, ...body]) {
    assert.ok(text.trim(), id)
    assert.ok(!seen.has(text), 'Identical prose in ' + seen.get(text) + ' and ' + id)
    seen.set(text, id)
  }
}
const tested = new Set()
let readings = 0
function printed(id, ...tokens) {
  const note = byId.get(id)
  assert.ok(note, id)
  const content = [note.summary, ...note.body, note.formula].join('\n').replaceAll('−', '-')
  const ungrouped = content.replace(/(\d)[, ](?=\d{3}\b)/g, '$1')
  for (const token of tokens) {
    assert.ok(content.includes(String(token)) || ungrouped.includes(String(token)), id + ' expected ' + token)
    readings++
  }
  tested.add(id)
}
const pi = Math.PI, rad = pi / 180, mu = 398600.4418, re = 6378.137
const period = a => 2 * pi * Math.sqrt(a ** 3 / mu)
const close = (x, y, tolerance) =>
  assert.ok(Math.abs(x - y) <= tolerance, [x, y, tolerance].join(', '))

// Analyst-defined examples. Values are calculated before looking for them in
// the prose. The high-level archival checks below read the saved measurements.
printed('vectors-matrices', (1 / Math.sin(rad / 2)).toFixed(2), '5.991')
printed('differential-equations', '1 ms', '2 ms', '3 ms')
assert.deepEqual([0.5, 2, 3].map(h => 1 - h / 1), [0.5, -1, -2])
const phi = Math.exp(-1 / 100)
let variance = 0
for (let i = 0; i < 10; i++) variance = phi ** 2 * variance + 1e-4 * (1 - phi ** 2)
close(variance, 1e-4 * (1 - Math.exp(-0.2)), 1e-18)
printed('probability-processes', (0.002 * Math.sqrt(60) / rad).toFixed(6), (variance * 1e5).toFixed(9))
const event = t => (t - 0.4) * (t - 0.6)
assert.ok(event(0) > 0 && event(0.5) < 0 && event(1) > 0)
printed('numerical-integration', '0.4', '0.6', 't_eval', 'max_step')
const heater = i => 20 * i ** 2 / (1 - 0.2 * i ** 2)
printed('numerical-optimization', heater(1) + ' K', ((heater(1.00001) - heater(0.99999)) / 0.00002).toFixed(1))
printed('frames-and-time', (re * 1e3 * 7.292115e-5).toFixed(4))
const rp = re + 400, a = rp + 800
printed('orbit-propagation', Math.sqrt(mu * (2 / rp - 1 / a)).toFixed(5), period(a).toFixed(2))
const moon = r => 4902.800118e3 / (384400 - r) ** 2
printed('perturbed-orbits', ((moon(7000) - moon(0)) * 1e6).toFixed(4))
// The three components of H'W(d-Hx) should vanish at the displayed solution.
const H = [[1,0,1], [0,1,1], [-1,0,1], [0,-1,1], [0.6,0.8,1]]
const w = [1,1,0.25,0.25,1], d = [13,-1,-7,7,4]
const dot = (x,y) => x.reduce((s,t,i) => s + t * y[i], 0)
const fitted = [9.583700, -4.574890, 2.900881]
const residual = H.map((row,i) => w[i] * (d[i] - dot(row, fitted)))
for (let j = 0; j < 3; j++) close(dot(H.map(row => row[j]), residual), 0, 3e-6)
printed('orbit-determination', ...fitted.map(x => x.toFixed(6)), '5.7 mm')
const calendarDays = (Date.UTC(2018,10,26) - Date.UTC(2018,4,5)) / 86400000
printed('interplanetary-transfers', (365.25 * 1.26 ** 1.5 / 2).toFixed(1), calendarDays)
printed('relative-motion', (-0.003 * period(rp)).toFixed(3))
printed('cr3bp-libration', (3.123314392 * 382981.2891 / 86400).toFixed(5),
  (1.407614546 * 389703.2648 / 382981.2891).toFixed(5))
printed('mission-architecture', '321 天', '8 小时 52 分', '17 小时 44 分')

// Apollo 11 Mission Report table A-I. No fitting to the pre-separation value.
const mass = [14549.1, 12107.4], x = [896.1, 1040.4], z = [7.2, 6.0]
const total = mass[0] + mass[1]
printed('six-dof', total.toFixed(1), (dot(mass, x) / total).toFixed(2))
const iyy = 14540 + 5470 + dot(mass, x.map((v,i) =>
  ((v - 961.6) ** 2 + (z[i] - 6.7) ** 2) / (144 * 32.17405)))
printed('mass-properties', iyy.toFixed(1), (49739 - iyy).toFixed(1))
printed('attitude-kinematics', (90 - 2 * Math.atan(pi / 4) / rad).toFixed(6))
printed('attitude-control', (2 * Math.sqrt(10 * pi / 2 / 0.01)).toFixed(6),
  (40 + (pi / 2 - 0.4) / 0.02).toFixed(6))
printed('state-estimation', Math.sqrt(4 + 10 ** 2 + 0.1 * 10 ** 3 / 3).toFixed(6))
printed('observability', '0.00031653', '19.01', '0.549')
printed('sensors-navigation', (0.02 * 1.001 + 0.0002).toFixed(5),
  ((2 * 0.2 ** 2 - 0.03) * 0.999 - 0.0003).toFixed(5))
printed('aero-database', 'Viking', 0.2 * 500 * 2 * 0.8 + ' N·m')
const [fine, middle, coarse] = [0.97050, 0.96854, 0.96178]
const ratio = (coarse - middle) / (middle - fine)
printed('cfd-verification', Math.log2(ratio).toFixed(9),
  (125 * (fine - middle) / fine / (ratio - 1)).toFixed(9), 'VERIFY')
printed('rarefied-flow', (25.9 / 6.1).toFixed(2), 'H9', '300 sccm')
printed('entry-descent', ((25 / 21) ** 3).toFixed(3), '3000 K')
printed('propulsion-models', ((36965.7 - 26792.7) * 0.45359237).toFixed(1))
printed('chemical-equilibrium', (1 / (1 + 5.55157)).toFixed(6), '9.80665')
printed('electric-propulsion', (0.236 / (9.80665 * 4190) * 1e6).toFixed(6),
  (6.8 * 24 * 0.6).toFixed(2), '221 mN', '208 mN')
const beamI = 0.02 * 0.04 ** 3 / 12
printed('finite-elements', (100e3 / (3 * 70e9 * beamI)).toFixed(6), (100 * 0.02 / beamI / 1e6).toFixed(2))
printed('structural-dynamics', (10 * Math.sqrt(1 - 2 * 0.02 ** 2)).toFixed(3))
printed('thermal-control', 1 / (2 * (1 / 100 + 1 / 300)), '270 K')
const cycle = 21 * 5 / 6 * 0.9 - (35 / 2 + 34 / 6) / 0.95
printed('power-systems', (60 + cycle).toFixed(6), ((60 + 3 * cycle - 16) * 0.95 * 60 / 35).toFixed(2))
const c = 299792458, db = x => 10 * Math.log10(x)
const eb = db(20) - 2 + 35 + 65 - 2 - 2 * db(4 * pi * 1e11 * 8.4e9 / c) - db(1.380649e-23 * 100 * 1000)
printed('communications-link', eb.toFixed(4), (eb - 3 * db(2)).toFixed(4), 'DSS')

const xrs = rows('space-weather/2024-05-14-paired.csv')[1012].split(',')
assert.deepEqual([xrs[0], xrs[4], xrs[6]], ['2024-05-14T16:51:00Z', '0', '60'])
printed('space-environment', xrs[2], xrs[11])
printed('systems-engineering', '36 路', '2 J')
printed('verification-uncertainty', (100 * (7 / 6.1 - 1)).toFixed(1), '练习设定')
printed('uncertainty-quantification', (100 * (1 - 0.05 ** 0.001)).toFixed(4))
const orbit = rows('mro-2024/states.csv').slice(1)
const gm = Number(local('mro-2024/gm_de440.tpc').match(/BODY499_GM\s*=\s*\(\s*(\S+)/)[1])
const state = orbit[0].split(',').slice(3).map(Number)
const r = Math.hypot(...state.slice(0,3)), v = Math.hypot(...state.slice(3))
printed('data-provenance', orbit.length + ' 行', r.toFixed(6), v.toFixed(6), (v*v/2 - gm/r).toFixed(6))
printed('simulation-software', '100 ms', '80 ms', '[0,1 s)')
const s = Math.sqrt(26.61) - 0.1
printed('multiphysics-coupling', (s*s).toFixed(6), (s + 7).toFixed(6))
printed('fdir', '05:17 EDT', '45 分钟')
printed('ground-operations', '05:48 EDT', '09:48 UTC', '18.5 小时')

// Poisson mixture of central chi-squared CDFs, with two degrees of freedom.
for (const sigma of [5, 15, 50]) {
  const a = (20 / sigma) ** 2 / 2, b = (5 / sigma) ** 2 / 2
  let w = Math.exp(-a), term = Math.exp(-b), sf = term, p = 0
  for (let k = 1; k <= 64; k++) {
    p += w * (1 - sf)
    w *= a / k
    term *= b / k
    sf += term
  }
  printed('conjunction-risk', (100 * p).toFixed(4) + '%')
}
const bond = g => 1000 * g * 0.1 ** 2 / 0.072
printed('liquid-sloshing', bond(9.81).toFixed(1), bond(1e-4).toFixed(4))
printed('flexible-multibody', Math.sqrt(12 / (1 + 2 - 2 * 2 ** 2 / 20)).toFixed(3))
printed('powered-descent', 12 ** 2 / (2 * 3) + ' m', '0.1341', '2.2038')
printed('fmi-cosimulation', (20 / Math.E).toFixed(5), (20 * (2 * Math.exp(-0.01) - 1) ** 50).toFixed(5))
printed('real-time-hil', 'HOTH', '20–25 ms', '10 ms')
printed('terrain-relative-navigation', 'LVS', '40 m', '60 m', '5 m')
// Numerically integrate the clipped optimal acceleration against the remaining
// flight time. An identity using the same expression as in the text is weaker.
const b = Math.sqrt(3.75), dt = 5 / 100000
let distance = 0, deltaV = 0, cost = 0
for (let k = 0; k < 100000; k++) {
  const t = dt * (k + 0.5)
  const u = Math.min(2, Math.max(-2, 2 * (2.5 - t) / b))
  distance += (5 - t) * u * dt
  deltaV += u * dt
  cost += u*u * dt
}
close(distance, 10, 1e-8)
close(deltaV, 0, 1e-8)
printed('trajectory-transcription', (2.5 - b).toFixed(6), (2.5 + b).toFixed(6), cost.toFixed(6))
const speed = Math.sqrt(2 * 100000 * 0.01 / (1000 * 0.02 * 25))
printed('feed-system-transients', (speed * 1000 * pi * 0.01 ** 2 / 4).toFixed(3), '0.050 s')
printed('radiation-transport', (1.602176634e-13 / 0.001 * 1e10).toFixed(5) + '×10⁻¹⁰ Gy')
printed('geometry-reconstruction', (42 * 0.0254).toFixed(4), (420 * 19 / 42) + ' px')
printed('mesh-validity', '12 个三角形', '18 条无向边', '3 条邻接三个面的边')
printed('spherical-harmonic-gravity', (1.5 * mu * (re / 7000) ** 2 / 7000 ** 2).toFixed(7))

// GFZ Kp_ap_Ap_SN_F107_since_1932.txt, 2024-05-08 to 05-11 UTC.
// These are ap, not the similarly named Kp values saved for the plots.
const ap = [
  4,6,6,6,6,7,3,4, 3,5,3,5,4,4,9,7,
  12,12,9,7,22,179,300,300, 400,236,236,400,300,236,179,179,
]
const mean8 = start => ap.slice(start, start+8).reduce((s,v) => s + v) / 8
const drivers = [Math.round(mean8(24)), ...ap.slice(21,25).reverse(), mean8(13), mean8(5)]
assert.deepEqual(drivers, [271,400,300,300,179,10.25,4.25])
printed('thermosphere-drag', JSON.stringify(drivers), '223.4 sfu', '177.09 sfu')
printed('orbit-data-messages', (7000 * (1 - Math.cos(30 * Math.sqrt(mu / 7000 ** 3)))).toFixed(4), 'USEABLE_START_TIME')
const beta = Math.asin(6378/6878)
printed('eclipse-illumination', (beta/rad).toFixed(5),
  (period(6878) / pi * Math.acos(Math.cos(beta) / Math.cos(68 * rad))).toFixed(2))
const q = 0.25 ** 2 + 0.40 ** 2 + 0.30 ** 2
const exchangeArea = pi / 2 * (q - Math.sqrt(q*q - 4 * 0.25 ** 2 * 0.40 ** 2))
printed('radiative-view-factors', exchangeArea.toFixed(5),
  (exchangeArea * 5.670374419e-8 * (300 ** 4 - 250 ** 4)).toFixed(2))
const pair = 0.002 + 0.998 * 0.01 ** 2
printed('fault-tree-reliability', pair.toFixed(7), (pair / (0.002 + 0.998 * 0.01) ** 2).toFixed(2))
printed('earth-observation-quality', (8478 * 0.0000275 - 0.2).toFixed(6),
  (100 * 58716 / 384 ** 2).toFixed(2) + '%')

// Read observations independently of the site's display logic.
const vo = rows('voyager-light-day/samples.csv').find(s => s.startsWith('2026-11-18 10:16,')).split(',')
const frames = JSON.parse(read('research/bennu-contact-v24.json')).frames.map(f => Date.parse(f.utc))
const t0 = Date.parse('2020-10-20T21:49:48.852Z')
const k = frames.indexOf(t0)
assert.ok(k >= 0)
printed('event-time-reconstruction', (vo[2] - 60 * vo[3]).toFixed(2), (frames[k+1] - t0) / 1000, '102:42:18')
const tess = JSON.parse(local('tess-photometry/sample.json'))
function windowMedian(select, count) {
  const flux = tess.time.flatMap((t,i) => tess.quality[i] === 0 && select(Math.abs(t - tess.center))
    ? [tess.mask.reduce((sum,j) => sum + tess.pixels[i][j], 0)] : [])
  flux.sort((a,b) => a - b)
  assert.equal(flux.length, count)
  return (flux[count / 2 - 1] + flux[count / 2]) / 2
}
const inner = windowMedian(x => x <= 0.025, 36), outer = windowMedian(x => x >= 0.08, 108)
printed('aperture-photometry', inner.toFixed(3), outer.toFixed(3), (100 * (1 - inner/outer)).toFixed(4))
const eit = JSON.parse(local('soho-recovery/frames.json')).find(f => f.id === '42089365')
printed('flight-configuration', eit.time, eit.exposure, (100 * eit.zeros / 1024 ** 2).toFixed(3))
for (const band of ['X', 'S']) {
  const tab = rows('saturn-rings-v25/RSS_2005_123_' + band + '43_E_TAU_10KM.TAB')
  const findRadius = r => tab.find(s => s.trim().startsWith(r + '.')).split(',').map(Number)
  const aRing = findRadius(125000), bRing = findRadius(107000)
  const normal = -Math.log(aRing[5]) * Math.abs(Math.sin(rad * aRing[12]))
  close(normal, aRing[6], 2e-7)
  assert.ok(bRing[6] > bRing[8])
  printed('radio-occultation', normal.toFixed(4), (bRing[9] - bRing[10]).toFixed(6))
}
const gaia = rows('software-v25/gaia-m67-dr3.csv').slice(1).map(s => s.split(','))
const radii = gaia.filter(g => g[5] && g[6]).map(g => Math.hypot(+g[5]+10.94, +g[6]+2.95))
assert.equal(radii.length, 745)
printed('catalogue-crossmatch', gaia[0][0], radii[0].toFixed(4),
  ...[0.5, 1, 2].map(r => radii.filter(d => d <= r).length))

const {reference, interpolation, control} = JSON.parse(local('lro/control.json'))
const {samples, step} = JSON.parse(local('lro/orbit.json'))
const {sun, earth} = reference
printed('lunar-limb', (earth.center[1] - sun.center[1]).toFixed(2))
const linear = (samples[0][0] + samples[1][0]) / 2
const cubic = linear + step * (samples[0][3] - samples[1][3]) / 8
printed('state-interpolation', (1e6 * (cubic - control[0][0])).toFixed(3),
  interpolation.velocityMmPerS.peak.toFixed(5), interpolation.velocityMmPerS.peakSecond)
const incoming = 12 * 60 * 4 / 8
printed('relay-storage', incoming + ' MB', (incoming - 300) + ' MB', 300 * 8 / 24 + ' s')
const records = (name, code) => rows('lageos-slr/simosato' + name + '-20261201.crd')
  .filter(line => line.startsWith(code + ' ')).map(line => line.split(/\s+/))
const np = records('', '11')[0]
const shots = records('-full', '10').filter(line => +line[1] >= 45720 && +line[1] < 45840)
assert.equal(np[4], '2')
assert.equal(shots.length, +np[6])
assert.equal(shots[0][1], np[1])
printed('laser-epochs', (c * np[2] / 2000).toFixed(6),
  (c * (shots[0][2] - shots[1][2]) / 2000).toFixed(3), Math.round((shots[0][2] - np[2]) * 1e12) + ' ps')
printed('wheel-authority', (6 * Math.sqrt(3)).toFixed(2), (8 / Math.sqrt(3)).toFixed(2), '2012', '2013')
const dark = sun.center[1] - sun.center[0]
printed('energy-envelope', (dark * 850 / 3600 / 0.9).toFixed(2), (dark - 600 * 3600 * 0.9 / 850).toFixed(0))
const {figures, checkProse} = material()
assert.deepEqual(figures, JSON.parse(read('research/observation-readings-v28.json')))
checkProse(printed)
assert.deepEqual(tested, new Set(byId.keys()))
console.log('PASS knowledge review: %d notes, %d referenced URLs, %d numeric and textual checks.',
  tested.size, sources.size, readings)
