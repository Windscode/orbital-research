import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { build } from 'vite'
import { loadTypeScript as load } from './load-typescript.mjs'
import { plate } from './render-thermal-plate.mjs'

const {
  receive,
  source,
  defaults,
  observations,
  temperatures,
  gains,
  fitPower,
  invert,
  fitAt,
  recordsCsv,
  conductances,
} = load('src/inference/thermal.ts')
const {
  parseThermal,
  experimentAddress,
  receptionAddress,
  inferenceRoute,
  canUpdate,
} = load('src/inference/address.ts')
const { siteSettings } = load('src/relay/address.ts')
const { recordSize } = load('src/relay/ground.ts')
const { studyAt } = load('src/studyCatalog.ts')
const control = JSON.parse(
  readFileSync('public/data/thermal-inference/control.json', 'utf8'),
)
const close = (a, b, epsilon = 1e-8) =>
  assert.ok(Math.abs(a - b) <= epsilon, a + ' vs ' + b)
const base = defaults.site
const rows = receive(base, 0.5)
assert.deepEqual(
  control.samples,
  rows.map((r) => r.sample),
)
assert.deepEqual(
  control.received,
  rows.map((r) => r.received),
)
assert.equal(control.cases.length, 60)
assert.equal(
  plate(),
  readFileSync(
    'public/images/thermal-inference/branches.svg',
    'utf8',
  ).replaceAll('\r\n', '\n'),
)
assert.deepEqual(source, {
  power: control.setup.powerW,
  g: control.setup.conductanceWPerK,
})
assert.equal(conductances.length, 791)
assert.equal(rows[7].values, null)
assert.equal(rows[7].sent, 25600)
assert.equal(control.truth.length, 18)
for (const [t, a, b] of control.truth) {
  const v = temperatures(t, source.g, source.power)
  close(v.A, a)
  close(v.B, b)
}
for (const { q, A, B } of control.readings) {
  const list = receive({ ...base, mast: 36 }, q)
  assert.deepEqual(
    A,
    list.map((d) => d.values.A),
  )
  assert.deepEqual(
    B,
    list.map((d) => d.values.B),
  )
}
let checks = 0,
  empty = 0
for (const controlCase of control.cases) {
  const {
    q,
    packets,
    clock,
    channels,
    count,
    gMin,
    gMax,
    pMin,
    pMax,
    minimax,
  } = controlCase
  const d = observations(receive(base, q), controlCase)
  const result = invert(d, q)
  assert.equal(d.length, packets.length * channels.length)
  assert.equal(result.count, count)
  assert.equal(result.bands[0]?.gMin ?? null, gMin)
  assert.equal(result.bands.at(-1)?.gMax ?? null, gMax)
  if (count) {
    close(Math.min(...result.bands.map((b) => b.pMin)), pMin)
    close(Math.max(...result.bands.map((b) => b.pMax)), pMax)
  } else {
    assert.equal(clock, 'received')
    assert.equal(pMin, null)
    assert.equal(pMax, null)
    empty++
  }
  close(result.best.error, minimax)
  for (const f of result.fits) {
    // Verify the minimax witness through the forward temperatures and, when
    // feasible, check both power endpoints against EVERY measurement.
    const errorAt = (p) =>
      Math.max(
        ...d.map((m) =>
          Math.abs(m.kelvin - temperatures(m.t, f.g, p)[m.sensor]),
        ),
      )
    close(f.error, errorAt(f.power), 1e-10)
    assert.equal(f.feasible, f.error <= q / 2)
    if (f.feasible) {
      assert.ok(f.low <= f.high && f.low >= 40 && f.high <= 120)
      assert.ok(
        errorAt(f.low) < q / 2 + 1e-10 && errorAt(f.high) < q / 2 + 1e-10,
      )
      assert.ok(f.power >= f.low - 1e-10 && f.power <= f.high + 1e-10)
    }
    if (clock === 'sample' && f.g === source.g)
      assert.ok(f.feasible && f.low <= source.power && f.high >= source.power)
    checks++
  }
}
assert.equal(empty, 18)
assert.throws(() => fitPower([], 1, 0.5))
assert.equal(invert([], 0.5), null)
const initial = invert(observations(rows, defaults), 0.5)
assert.deepEqual(
  initial.bands.map((b) => [b.gMin, b.gMax, b.part.length]),
  [
    [1.44, 3.68, 225],
    [5.35, 8, 266],
  ],
)
assert.equal(fitAt(initial, 4).feasible, false)
assert.equal(fitAt(initial, 2).feasible, true)
assert.equal(fitAt(initial, 6).feasible, true)
for (const g of [0.1, 0.4, 1.3, 2, 3.6, 8])
  for (let t = 0; t <= 36; t += 0.25) {
    const unit = gains(t, g)
    close(50 * (unit.A + unit.B), Math.min(18, t), 1e-11)
    assert.ok(unit.A >= unit.B && unit.B >= 0)
    if (t > 18) {
      const prior = gains(t - 0.25, g)
      close(
        (unit.A - unit.B) / (prior.A - prior.B),
        Math.exp((-2 * g * 0.25) / 50),
        1e-10,
      )
    }
  }

for (const x of [
  '#/home',
  '#/lab?experiment=relay',
  '#/project?section=reception',
  inferenceRoute + '&read=lesson%2Fthermal-control',
  inferenceRoute + '&model=lro',
])
  assert.equal(canUpdate(x), false)
assert.ok(canUpdate(inferenceRoute))
assert.deepEqual(
  parseThermal(
    inferenceRoute + '&packets=8,2&g=4.321&q=0&at=unsafe&sensor=X&bit=3',
  ),
  defaults,
)
assert.deepEqual(
  parseThermal(inferenceRoute + '&packets=8662').packets,
  [2, 6, 8],
)
assert.deepEqual(
  parseThermal(inferenceRoute + '&packets=8&packets=6').packets,
  defaults.packets,
)
let links = 0
for (const site of [
  base,
  { ...base, mast: 36 },
  { ...base, mask: 15, rate: 64 },
  { ...base, interrupt: true },
  { ...base, rate: 192, mask: 3, mast: 44 },
]) {
  const packets = receive(site, 0.5)
  for (const pick of [null, [], [4], [4, 6], [3, 5, 8]])
    for (const probe of [null, 0.1, 1.85, 2, 5.35, 8]) {
      const state = { ...defaults, site, packets: pick, probe }
      const url = experimentAddress(state)
      assert.ok(canUpdate(url))
      assert.deepEqual(parseThermal(url), state)
      assert.equal(studyAt(url)?.id, 'thermal-inference')
      const record = receptionAddress(state, 4, 22.1)
      assert.deepEqual(
        siteSettings(new URLSearchParams(record.split('?')[1]), base),
        site,
      )
      assert.ok(record.includes('&record=4&step=221'))
      const csv = recordsCsv(packets, state).trim().split('\r\n')
      assert.equal(csv.length, 9)
      for (const [i, r] of packets.entries()) {
        const cells = csv[i + 1].split(',')
        assert.equal(cells.length, 16)
        assert.equal(+cells[0], r.id)
        assert.equal(+cells[4], recordSize)
        if (r.received === null) {
          assert.equal(cells[2], '')
          for (const k of [6, 7, 9, 10, 11]) assert.equal(cells[k], '')
        } else {
          assert.equal(+cells[6], r.values.A)
          assert.equal(
            cells[9],
            pick === null || pick.includes(r.id) ? 'A' : '',
          )
        }
      }
      links++
    }
}

const { output } = await build({
  configFile: false,
  logLevel: 'silent',
  esbuild: { jsx: 'automatic' },
  base: '/orbital-research/',
  build: {
    ssr: 'src/inference/ThermalInference.tsx',
    write: false,
    rollupOptions: { output: { format: 'cjs', inlineDynamicImports: true } },
  },
})
const cjs = { exports: {} }
new Function(
  'module',
  'exports',
  'require',
  output.find((o) => o.type === 'chunk' && o.isEntry).code,
)(cjs, cjs.exports, createRequire(import.meta.url))
const previous = globalThis.location
const states = [
  ['', '1.44–3.68 W/K', '5.35–8.00 W/K', '25,600'],
  ['&at=received', '没有一组参数', '1.8589 K'],
  ['&packets=4&sensor=AB&at=received', '0.88–1.03 W/K', '1.85–2.20 W/K'],
  ['&packets=all&q=0.1&sensor=AB', '只剩一个可行点', '2.00 W/K'],
  ['&packets=8', '所选包里没有可用读数'],
  ['&packets=none', '未选读数'],
  ['&g=4', '超出分度允许范围'],
  ['&mast=36&packets=all', '地面收齐 8 / 8'],
  ['&off=1&packets=all', '地面收齐 6 / 8'],
  ['&rate=64&packets=all', '地面收齐 3 / 8'],
]
try {
  for (const [params, ...phrases] of states) {
    const hash = inferenceRoute + params
    globalThis.location = {
      hash,
      href: 'https://example.test/orbital-research/' + hash,
    }
    const html = renderToStaticMarkup(
      createElement(cjs.exports.default ?? cjs.exports),
    )
    assert.doesNotMatch(html, /NaN|undefined|Infinity|anonymous@/)
    for (const item of phrases)
      assert.ok(html.includes(item), hash + ' ' + item)
    assert.ok(html.includes('/orbital-research/repro/thermal_inference.py'))
    assert.ok(
      html.includes('/orbital-research/data/thermal-inference/control.json'),
    )
    assert.ok(html.includes('href="#/project?section=reception'))
  }
} finally {
  globalThis.location = previous
}
console.log('PASS thermal identification', {
  rk4: control.truth.length,
  sets: control.cases.length,
  checks,
  empty,
  links,
  renders: states.length,
})
