import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createElement as h } from 'react'
import { renderToStaticMarkup as render } from 'react-dom/server'
import { loadTypeScript as load } from './load-typescript.mjs'

const {
  trajectoryKeys,
  correctedOdm,
  previousOdm,
  simulationPlatform,
  traceSchedule,
  clockCsv,
} = load('src/standards/checks.ts')
const json = (f) => JSON.parse(readFileSync('research/' + f + '.json', 'utf8'))
const rows = json('intelligence-sources-v9')
const refs = (id) =>
  rows.find((s) => s.id === id).verification.links.map((l) => l.url)
assert.deepEqual(
  refs('ecss'),
  simulationPlatform.map((e) => e.url),
)
assert.deepEqual(refs('ccsds-publications').slice(-2), [
  previousOdm,
  correctedOdm,
])
assert.equal(
  json('library').find((r) => r.id === 'ccsds-standards').docsUrl,
  correctedOdm,
)
// Independently enumerate both conditions. In row three, table 6-6 is
// triggered even though the number of trajectory histories is one.
for (const [n, m, state, covariance] of [
  [1, 0, false, null],
  [1, 1, false, false],
  [1, 2, false, true],
  [2, 0, false, null],
  [2, 1, true, true],
  [2, 2, true, true],
  [12, 30, true, true],
])
  assert.deepEqual(trajectoryKeys(n, m), { state, covariance })
for (const input of [
  [0, 0],
  [2, -1],
  [Infinity, 1],
  [1, 1.2],
])
  assert.throws(() => trajectoryKeys(...input), RangeError)
const states = []
let reads = 0
for (const hz of [30, 60, 120]) {
  for (const sampleFirst of [true, false]) {
    const { reference, gated, steps, frames } = traceSchedule(hz, sampleFirst)
    assert.deepEqual(
      [steps, frames, reference.reads.length, gated.reads.length],
      [200, hz, 20, 20],
    )
    assert.equal(reference.events.length, 50)
    assert.equal(gated.events.length, Math.min(hz, 50))
    for (const [i, x] of gated.events.entries()) {
      if (i > 0) assert(x.sample > gated.events[i - 1].sample)
      assert(x.sent >= x.sample && x.sent - x.sample < 20)
    }
    // Closed form in milliseconds. The renderer can transmit only the most
    // recent sampled value at its deadline. If control runs first, even a
    // coincident renderer deadline belongs to the next controller read.
    const csv = clockCsv(hz, sampleFirst).trim().split('\r\n')
    assert.equal(csv.length, 41)
    for (let j = 0; j < 20; j++) {
      const t = j * 50
      const eligible = (scale) =>
        sampleFirst
          ? Math.floor((t * scale) / 1000)
          : Math.ceil((t * scale) / 1000) - 1
      const frame = eligible(hz)
      const at = eligible(50)
      const sample = Math.floor((frame * 50) / hz)
      for (const [k, expected, lag] of [
        [0, at, reference],
        [1, sample, gated],
      ]) {
        const value = lag.reads[j]
        const sampleAt = expected < 0 ? undefined : expected * 20
        const publication =
          k === 0
            ? sampleAt
            : expected < 0
              ? undefined
              : (Math.ceil((expected * hz) / 50) * 1000) / hz
        assert.equal(value.instant, t)
        assert.equal(value.value?.sample, sampleAt)
        assert.equal(
          value.age,
          sampleAt === undefined ? undefined : t - sampleAt,
        )
        assert.equal(value.value?.sent, publication)
        const cells = csv[j + 1 + 20 * k].split(',')
        assert.equal(cells.length, 7)
        assert.equal(cells[2], k === 0 ? 'direct' : 'render')
        assert.equal(cells[3], String(t))
        assert.equal(cells[4], String(sampleAt ?? ''))
        assert.equal(cells[5], publication?.toFixed(6) ?? '')
        assert.equal(cells[6], String(value.age ?? ''))
        reads++
      }
    }
    assert.equal(reference.reads[2].value.sample, sampleFirst ? 100 : 80)
    if (hz === 30 && sampleFirst) assert.equal(gated.reads[3].age, 30)
    if (hz === 60 && sampleFirst) assert.equal(gated.reads[3].age, 10)
    states.push(reference.reads)
  }
}
assert.deepEqual(states[0], states[2])
assert.deepEqual(states[1], states[5])

const loader = createRequire(import.meta.url)
const prev = loader.extensions['.css']
try {
  loader.extensions['.css'] = () => {}
  const ui = load('src/standards/FieldChecks.tsx')
  const ocm = render(h(ui.MessageCheck))
  assert(
    ocm.includes('第 78 页') &&
      ocm.includes('表 6-4') &&
      ocm.includes('表 6-6'),
  )
  assert.equal((ocm.match(/必须给出/g) || []).length, 2)
  const clock = render(h(ui.ScheduleCheck))
  assert(clock.includes('100 ms') && clock.includes('clock-30hz-publish.csv'))
  const platform = render(h(ui.SimulationCheck))
  for (const r of simulationPlatform) assert(platform.includes(r.url))
} finally {
  if (prev) loader.extensions['.css'] = prev
  else delete loader.extensions['.css']
}
console.log('OCM conditions, source versions and chronological reads:', reads)
