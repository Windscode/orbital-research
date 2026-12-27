import { loadTypeScript } from './load-typescript.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const { continueStudy } = loadTypeScript('src/research/continuations.ts')
const { studies, studyAt } = loadTypeScript('src/studyCatalog.ts')
const reach = new Map()
let count = 0,
  max = 0,
  largest = 0
for (const s of studies) {
  const links = continueStudy(s.id)
  assert.equal(links.length, 2, s.id)
  assert.equal(new Set(links.map((t) => t.id)).size, 2)
  assert.equal(studyAt(s.href).id, s.id)
  const [path, query] = s.href.split('?')
  const rev = new URLSearchParams(
    Array.from(new URLSearchParams(query)).reverse(),
  )
  assert.equal(studyAt(path + '?plot=3&' + rev + '&model=iss').id, s.id)
  for (const t of links) {
    assert.ok(t.id !== s.id)
    assert.equal(studyAt(t.href)?.id, t.id, s.id + ' -> ' + t.id)
    assert.ok(t.reason.length > 12)
    const bytes = fs.statSync('public' + t.img).size
    assert.ok(bytes > 40 && bytes < 80000, t.img + ' ' + bytes)
    largest = Math.max(largest, bytes)
    count++
  }
  reach.set(
    s.id,
    links.map((t) => t.id),
  )
}
for (const s of studies) {
  const traversed = new Set()
  const q = [[s.id, 0]]
  for (const [k, d] of q) {
    if (traversed.has(k)) continue
    traversed.add(k)
    max = Math.max(max, d)
    for (const t of reach.get(k)) q.push([t, d + 1])
  }
  assert.equal(traversed.size, studies.length, 'unreachable from ' + s.id)
}
assert.equal(studyAt('#/research?filter=text'), undefined)
assert.equal(
  studyAt('#/vehicles?read=vehicle/viking-1-lander')?.id,
  'viking-camera',
)
assert.equal(
  studyAt('#/lab?case=pass&plot=data&experiment=relay')?.id,
  'station-receipt',
)
assert.equal(studyAt('#/research?case=landsat7&view=data')?.id, 'landsat7')
assert.deepEqual(continueStudy('unknown'), [])
console.log('PASS reading connections', {
  studies: studies.length,
  count,
  max,
  largest,
})
