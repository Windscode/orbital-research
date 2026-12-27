import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { build } from 'vite'
import { loadTypeScript as load } from './load-typescript.mjs'

const { defaultTrial, solve, product, matrix, norm, dot, sub } =
  load('src/rpwi/field.ts')
const { addressing, activeStudy, csv, parse, rpwiPage } = load(
  'src/rpwi/address.ts',
)
const { researchView } = load('src/research/routes.ts')
const { studyAt } = load('src/studyCatalog.ts')
const python =
  process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3')
const reference = ['-B', 'public/repro/rpwi_geometry.py']
const run = (...args) =>
  execFileSync(python, [...reference, ...args], { encoding: 'utf8' })
const cases = JSON.parse(run('--suite'))
const near = (x, y = 0, tol = 3e-10) =>
  assert(Math.abs(x - y) < tol, x + ' vs ' + y)
const same = (a, b) => near(norm(sub(a, b)))
assert.equal(cases.length, 216)
const vec = new Set()
for (const test of cases) {
  const { mode, bias, offset, truth, rank } = test
  const settings = { ...defaultTrial, mode, bias, offset, truth }
  const r = solve(settings)
  assert.equal(r.rank, rank)
  assert.deepEqual(r.rows, test.rows)
  for (const key of ['measured', 'field', 'residual']) same(test[key], r[key])
  near(norm(r.residual), test.voltage_norm)
  near(r.error, test.error)
  const c = csv(settings)
  assert.equal(c.trim().split('\r\n').length, 4)
  assert(!/undefined|NaN|Infinity/.test(c))
  vec.add(JSON.stringify(truth))
}
let links = 0
for (let mode = 0; mode < 4; mode++) {
  const rows = matrix(mode)
  for (let n = 0; n < 240; n++) {
    const trial = {
      ...defaultTrial,
      mode,
      truth: [0, 1, 2].map((k) => ((((n + 3) * (17 + k * 8)) % 33) - 16) / 4),
      bias: ['none', 'lp1', 'channel'][n % 3],
      offset: (((n + 2) % 41) - 20) / 10,
      hidden: [((n % 33) - 16) / 4, (((n * 2) % 33) - 16) / 4],
      channel: (n + 1) % 3,
      probe: n % 5 === 4 ? null : n % 5,
    }
    const r = solve(trial)
    assert.equal(r.rank, [3, 2, 2, 1][mode])
    assert.equal(r.blind.length + r.rank, 3)
    for (const a of r.blind) {
      near(norm(a), 1)
      near(dot(a, r.field))
      near(norm(product(rows, a)))
    }
    if (r.blind.length === 2) near(dot(...r.blind))
    near(norm(r.alternative))
    near(
      norm(r.invisible),
      Math.hypot(...trial.hidden.slice(0, r.blind.length)),
    )
    near(dot(r.field, r.invisible))
    for (let k = 0; k < 3; k++)
      near(
        dot(
          r.residual,
          rows.map((row) => row[k]),
        ),
      )
    near(
      norm(r.residual),
      trial.bias === 'channel'
        ? [0, 1 / Math.sqrt(3), 1 / Math.sqrt(3), Math.sqrt(2 / 3)][mode] *
            Math.abs(trial.offset)
        : 0,
    )
    if (mode === 0 && trial.bias === 'none') same(trial.truth, r.field)
    const address = addressing(trial)
    assert(activeStudy(address))
    assert.equal(researchView(address), 'rpwi')
    assert.equal(studyAt(address)?.id, 'rpwi')
    assert.deepEqual(parse(address), trial)
    for (const key of ['read', 'model', 'topic'])
      assert(!activeStudy(address + '&' + key + '=x'))
    assert.deepEqual(parse(address + '&model=juice'), trial)
    links++
  }
}
assert.deepEqual(
  parse(
    rpwiPage +
      '&mode=3&mode=0&field=4,20,-1&mv=0.25&free=1,2,3&bias=a&channel=4',
  ),
  defaultTrial,
)
assert.deepEqual(
  parse(rpwiPage + '&mode=-1&free=NaN&field=-4e0,0,0&bias=lp&mv=-3'),
  defaultTrial,
)
assert.deepEqual(matrix(0), [
  [1.029, 6.133, -0.926],
  [0, 0, 7.152],
  [4.223, -5.924, -6.281],
])
near(solve(defaultTrial).representation, 0.0015)
near(solve({ ...defaultTrial, mode: 1 }).loss, 1.83388, 0.0001)
const temp = mkdtempSync(join(tmpdir(), 'orbital-rpwi-'))
const out = join(temp, 'voltages.csv')
try {
  for (let mode = 0; mode < 4; mode++) {
    for (const bias of ['none', 'lp1', 'channel']) {
      writeFileSync(
        out,
        csv({
          ...defaultTrial,
          mode,
          bias,
          hidden: [1.75, -0.5],
          offset: -1.7,
        }),
      )
      assert.match(run('--csv', out), /PASS independent/)
    }
  }
  writeFileSync(out, readFileSync(out, 'utf8').replace('10.2125', '10.4125'))
  assert.notEqual(spawnSync(python, [...reference, '--csv', out]).status, 0)
} finally {
  rmSync(temp, { recursive: true, force: true })
}

const { output } = await build({
  configFile: false,
  logLevel: 'silent',
  esbuild: { jsx: 'automatic' },
  base: '/orbital-research/',
  build: {
    ssr: 'src/rpwi/ProbeStudy.tsx',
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
const prev = globalThis.location
const views = [
  ['&lp=2', '未接入差分测量', '1.455，−3.238，5.303'],
  ['&mode=3&lp=4', '接入 CH 1、CH 2、CH 3'],
  ['', '换一个电场', '1.8339', '10.2125'],
  ['&mode=0', '没有多余读数', '10.7280'],
  ['&mode=0&bias=lp1', '0.2274', '查不出'],
  ['&mode=1&bias=lp1', '查不出', '11.2125', '6.2640'],
  ['&mode=1&bias=channel', '0.5774', '相互矛盾', '11.2125', '5.2640'],
  ['&mode=2&channel=3', '前两路电压之和', '15.6765'],
  ['&mode=3&bias=channel', '0.8165', '自由量 2'],
  ['&mode=3&free=3,4&field=0,0,0', '5.0000 mV/m', '无法确定'],
]
try {
  for (const [p, ...phrases] of views) {
    const hash = rpwiPage + p
    globalThis.location = {
      hash,
      href: 'https://example.test/orbital-research/' + hash,
    }
    const html = renderToStaticMarkup(
      createElement(cjs.exports.default ?? cjs.exports),
    )
    for (const phrase of phrases)
      assert(html.includes(phrase), p + ' ' + phrase)
    assert(!/undefined|NaN|Infinity/.test(html))
    assert(html.includes('/orbital-research/images/rpwi-v29/juice.webp'))
    assert(html.includes('/orbital-research/repro/rpwi_geometry.py'))
    assert(html.includes('model=juice&amp;part=langmuir'))
    assert(html.includes('rpwi-synthetic.csv'))
  }
} finally {
  globalThis.location = prev
}
console.log('PASS RPWI differential modes', {
  reference: cases.length,
  fields: vec.size,
  links,
  csv: 12,
  views: views.length,
})
