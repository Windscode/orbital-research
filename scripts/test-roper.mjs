import { readFileSync } from 'node:fs'
import { loadTypeScript } from './load-typescript.mjs'
const lib = (s) => loadTypeScript('src/roper/' + s + '.ts')
const { decode, geometry, stepNs, width, start, stop } = lib('archive')
const { readRadar, radarAddress } = lib('view')
const { transform, stack, depthAt, sampleAt, palette, findTrace, windowAt } = lib('signal')
const base = 'public/data/roper/'
const bytes = (s) => Uint8Array.from(readFileSync(base + s)).buffer
const meta = JSON.parse(readFileSync(base + 'roper-v27.json'))
const prepare = (sol) =>
  decode(meta, sol, bytes(meta.sections[sol].file), bytes('reference-v27.bin'))

import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

const sha = (name) =>
  createHash('sha256')
    .update(readFileSync(base + name))
    .digest('hex')
const near = (x, y, t = 1e-8) => assert.ok(Math.abs(x - y) < t, x + ' != ' + y)
const rms = (a) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length)
assert.equal(meta.version, 27)
assert.equal(meta.source.doi, '10.6084/m9.figshare.29946872.v1')
assert.equal(meta.source.licence, 'https://creativecommons.org/licenses/by/4.0/')
assert.equal(meta.source.size, 254189415)
assert.equal(
  meta.source.sha256,
  'ab0124b12a4230b62cf7a3ccd0b707d0c1738ae832f0483605a0d8080c2ab750',
)
assert.equal(
  sha('reference-v27.bin'),
  '50eb6220af05c6739f221e5c26128088e7477979d15248a203fca0e2ae8c633f',
)
assert.equal(meta.reference.sha256, sha('reference-v27.bin'))
assert.equal(
  sha('roper-v27.json'),
  '8c2bfa6f625882bf6d622423da9e2636a26e3810e2eafd1866a52df5e684dbba',
)
assert.equal(new Set(meta.catalog.map((v) => v[0])).size, 109)
for (const [, n, self, bad, zero, one] of meta.catalog) assert.equal(n - self - bad, zero + one)
assert.deepEqual(
  meta.catalog.filter((r) => r[3]).map((r) => r[0]),
  [254, 280, 304, 325],
)
assert.deepEqual(
  meta.catalog.reduce((a, r) => a.map((v, i) => v + r[i + 1]), [0, 0, 0, 0, 0]),
  [5870, 144, 4, 3227, 2495],
)
assert.deepEqual([width, start, stop, stepNs], [768, 85, 565, 2.5])
assert.equal(windowAt(0, 'paper'), 0)
assert.equal(windowAt(103, 'code'), 0)
near(windowAt(60, 'code'), 1)
near(windowAt(60, 'paper'), 1)
near(windowAt(75, 'code'), 1)
assert.ok(windowAt(75, 'paper') < 0.91)

// A separate, slow, scalar cosine series on one datum. It uses neither
// the shared FFT nor the JS window evaluator. Folding the negative bins
// into the positive-frequency sum is valid for a real zero-phase filter.
function inverseAt(p, index, t, knots) {
  const left = Math.max(0, Math.min(index - 15, p.n - 30)),
    N = 8192
  const [a, b, c, d] = knots.map((f) => Math.round((f * N) / 400))
  const input = new Float64Array(768)
  const unit = (i, j) => {
    const k = j - p.offsets[i],
      s = p.line.records[i].scale
    return (k < 0 ? 0 : p.raw[i * 768 + k] * s[2]) - s[1]
  }
  for (let j = 0; j < 768; j++) {
    input[j] = unit(index, j)
    for (let i = left; i < left + 30; i++) input[j] -= unit(i, j) / 30
  }
  let out = 0
  for (let k = a + 1; k < d; k++) {
    const f =
      k < b
        ? Math.sin((Math.PI * (k - a)) / (2 * (b - a))) ** 2
        : k > c
          ? Math.cos((Math.PI * (k - c)) / (2 * (d - c))) ** 2
          : 1
    let acc = 0
    for (let j = 0; j < 768; j++) acc += input[j] * Math.cos((2 * Math.PI * k * (t - j)) / N)
    out += (2 * f * acc) / N
  }
  return out
}
const expected = {
  94: {
    n: 74,
    len: 18.5916997,
    utc: '2021-08-18T10:02:56.013Z',
    record: 11,
    time: 232.5,
    depth: 16.6145019196,
    band: [4198.730337, 4106.953645],
    lag: 0,
    sha: 'b5bd59d21cb042896ef2f64057618d735ae81a133f6fa3c9a14f7a4c024e3817',
  },
  288: {
    n: 88,
    len: 22.0012455,
    utc: '2022-03-05T16:08:16.890Z',
    record: 64,
    time: 285,
    depth: 20.3661636434,
    band: [3203.224655, 3273.951684],
    lag: 1,
    sha: 'e9847c943a7f859d3df86ff5462347f144ba17b85feb283de79c2e89d862c2a4',
  },
}
for (const sol of [94, 288]) {
  const obs = expected[sol],
    p = prepare(sol)
  const v = readRadar('#/research?view=roper&sol=' + sol)
  const q = p.line.check
  const aligned = transform(p, true),
    values = stack(p, aligned, false, true)
  assert.equal(p.n, obs.n)
  assert.equal(geometry[sol].count, p.n)
  near(p.range, obs.len)
  assert.equal(sha(p.line.file), obs.sha)
  assert.equal(p.line.sha256, obs.sha)
  assert.ok(p.offsets.every((x) => x === obs.lag))
  assert.equal(q.record, obs.record)
  assert.equal(q.alignedSample, v.sample)
  const chosen = p.line.records[v.index]
  assert.equal(chosen.record, obs.record)
  assert.equal(chosen.utc, obs.utc)
  assert.deepEqual(
    p.line.records.slice(62, 64).map((v) => v.record),
    [64, 66],
  )
  const gap = (p.line.records[62].distance + p.line.records[63].distance) / (2 * p.range)
  assert.equal(findTrace(p, gap, true), -1)
  assert.equal(findTrace(p, 0), 0)
  assert.equal(findTrace(p, 1), p.n - 1)
  const { depth, t } = depthAt(v.sample, 4.4, 0)
  near(depth, obs.depth)
  near(t, obs.time)
  for (let i = 0; i < p.n; i++) {
    assert.equal(findTrace(p, p.line.records[i].distance / p.range), i)
    const r = p.raw.slice(i * 768, i * 768 + 768)
    assert.equal(r.indexOf(Math.max(...r)) + obs.lag, 86)
    const view = {
      ...v,
      index: i,
      sample: 85 + i,
      band: ['paper', 'code', 'diff', 'full'][i % 4],
      fixed: i % 2 === 0,
      epsilon: 2 + (i % 7),
      delay: (i % 17) - 8,
    }
    assert.deepEqual(readRadar(radarAddress(view)), view)
    assert.equal(
      new URLSearchParams(radarAddress(view, '#/research?view=roper&pair=1').split('?')[1]).get(
        'pair',
      ),
      '1',
    )
  }
  ;['paper', 'code'].forEach((band, j) => {
    const at = sampleAt(values[band], v.index, v.sample)
    near(at, inverseAt(p, v.index, v.sample, j ? [20, 50, 80, 100] : [15, 50, 70, 95]), 5e-13)
    near(at * 1e6, q.sampleMicro[j], 1e-6)
    near(at * 1e6, obs.band[j], 1e-6)
    near(at * 1e6, q.sampleMicro[j + 2], 1.5e-4)
    near(rms(values[band]) * 1e6, q.rmsMicro[j], 1e-6)
  })
  for (const [i, m] of values.metrics.entries()) {
    const [e1, e2, ratio, flip] = q.rmsRatio[i]
    near(m.relative, ratio, 1e-7)
    assert.ok(e1 < 2e-6 && e2 < 2e-6 && flip < 1e-3)
  }
  for (const projection of [false, true])
    for (const background of [false, true]) {
      const altered = stack(p, aligned, projection, background)
      for (const mode of ['code', 'paper', 'diff', 'full']) {
        assert.ok(altered[mode].every(Number.isFinite))
        const scale = palette(altered, mode, false)
        assert.ok(scale.signed.every((x) => Number.isFinite(x) && Math.abs(x) <= 1))
        const fixed = palette(altered, mode, true)
        assert.equal(new Set(fixed.gain).size, 1)
      }
      for (let i = 0; i < altered.diff.length; i++)
        near(altered.diff[i] + altered.paper[i], altered.code[i], 1e-12)
      if (!background)
        near(
          sampleAt(altered.full, v.index, v.sample),
          (p.raw[v.index * 768 + v.sample - obs.lag] * chosen.scale[2] - chosen.scale[1]) *
            (projection ? chosen.scale[4] : 1),
          1e-12,
        )
    }
  const before = transform(p, false)
  near(
    sampleAt(before.full, v.index, 86 - obs.lag) + chosen.scale[0],
    (sampleAt(aligned.full, v.index, 86) + chosen.scale[1]) / chosen.scale[2],
  )
  if (sol === 94) assert.deepEqual(before.full, aligned.full)
  else assert.notEqual(before.full[1], aligned.full[1])
  const corrupt = structuredClone(meta)
  corrupt.sections[sol].records[2].xyz[2] += 0.1
  const check = (m, d = bytes(p.line.file)) => decode(m, sol, d, bytes('reference-v27.bin'))
  assert.throws(() => check(corrupt))
  assert.throws(() => check(meta, new ArrayBuffer(256)))
  const bad = bytes(p.line.file)
  new DataView(bad).setFloat32(0, NaN, true)
  assert.throws(() => check(meta, bad))
}
const invalid = readRadar(
  '#/research?view=roper&sol=0&sample=-10&record=999&shift=21&eps=9.0&band=no',
)
assert.deepEqual(
  [invalid.sol, invalid.sample, invalid.index, invalid.delay, invalid.epsilon, invalid.band],
  [288, 85, 87, 8, 8, 'code'],
)
assert.equal(depthAt(85, 4.4, 0).depth, null)
assert.equal(depthAt(89, 4.4, 6).depth, null)
near(depthAt(199, 4.4, 0).depth - depthAt(199, 4.4, 1).depth, 0.17865055828)
console.log(
  'PASS: Zhurong RoPeR CH1 • 109 acquisition files, 5,722 retained traces, 162 directly re-aligned. NumPy + independent cosine sum, links, distance mask, gain, depth and both frequency windows.',
)
