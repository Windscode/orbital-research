import { buildVehicleModel } from './model-workshop.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import sharp from 'sharp'
import { loadTypeScript } from './load-typescript.mjs'
import { verifyExportedGeometry } from './verify-exported-geometry.mjs'
const {
  wings,
  presets,
  layout,
  scaleHash,
  readScale,
  coordinate,
  stepCursor,
  slide,
  fixed,
  pairWith,
} = loadTypeScript('src/wingScale.ts')
const read = (file) =>
  JSON.parse(readFileSync('research/' + file + '.json', 'utf8'))
const vehicles = read('vehicles')
const heights = read('fleet-views-v26')
const near = (x, y, e = 1e-6) => assert.ok(Math.abs(x - y) < e, x + ' vs ' + y)
const factors = {
  dawn: 0.4,
  'osiris-rex': 0.7,
  lucy: 0.42,
  insight: 0.85,
  rosetta: 0.55,
  'mars-express': 0.24,
  'venus-express': 0.55,
}
const refs = { mro: 'array-substrate', bepicolombo: 'mtm-solar-panel' }
const directions = {
  maven: [0, 0, 1],
  'tianwen-2': [0, Math.sin(0.28), Math.cos(0.28)],
  tianzhou: [0, 0, 1],
  'mars-express': [0, -1, 0],
  'tiangong-2': [0, 0, 1],
  bepicolombo: [0, -0.980717398645351, -0.195431276909037],
}
const vx = new T.Vector3(1, 0, 0),
  v = new T.Vector3()
assert.deepEqual(Object.keys(heights).sort(), wings.map((s) => s.id).sort())
assert.equal(wings.length, 15)
assert.deepEqual(
  wings
    .filter((w) => w.alternate)
    .map((w) => [w.id, w.span, w.alternate.span, !!w.alternate.located]),
  [
    ['landsat-1', 4, 3.4, false],
    ['maven', 11.43, 11.202, true],
    ['juice', 27.7, 27.1, false],
  ],
)
for (const w of wings) {
  const vehicle = vehicles.find((r) => r.id === w.id)
  assert(
    vehicle.sources.some((s) => s.url.split('#')[0] === w.url.split('#')[0]),
    w.id + ' sourcing',
  )
  if (w.alternate) {
    assert(
      vehicle.sources.some(
        (s) => s.url.split('#')[0] === w.alternate.url.split('#')[0],
      ),
      w.id + ' secondary source',
    )
    assert(!w.corners && w.alternate.span > 0 && w.alternate.span < w.span)
  }
  const model = buildVehicleModel(vehicle, new T.Plane())
  verifyExportedGeometry(vehicle, model)
  const aux = new T.Vector3(...(directions[w.id] ?? [0, 1, 0]))
  const vy = aux.cross(vx).normalize()
  let low = Infinity,
    high = -Infinity,
    left = Infinity,
    right = -Infinity
  // Measure the actual mesh positions, including children below rotated pivots.
  for (const m of model.meshes) {
    if (
      w.id === 'mars-express' &&
      ['marsis-dipole', 'marsis-monopole'].includes(m.userData.partId)
    )
      continue
    if (w.id === 'maven' && ['lpw', 'lpw-tip'].includes(m.userData.partId))
      continue
    const take =
      w.id === 'maven'
        ? ['mag-py-cover', 'mag-my-cover'].includes(m.name)
        : refs[w.id]
          ? m.name === refs[w.id]
          : /^(solar|array-)/.test(m.userData.partId)
    if (w.id === 'maven' && take) {
      const point = m.getWorldPosition(new T.Vector3()).sub(model.root.position)
      near(point.x, m.name === 'mag-py-cover' ? -5.601 : 5.601)
      near(point.z, 2.871)
    }
    const xyz = m.geometry.getAttribute('position')
    for (let i = 0; i < xyz.count; i++) {
      v.fromBufferAttribute(xyz, i).applyMatrix4(m.matrixWorld)
      const y = vy.dot(v)
      low = Math.min(low, y)
      high = Math.max(high, y)
      if (take) {
        left = Math.min(left, v.x)
        right = Math.max(right, v.x)
      }
    }
  }
  const span = right - left
  near(span, (w.corners?.span ?? w.span) * (factors[w.id] ?? 1), 1e-5)
  const {
    data,
    info: { height, width },
  } = await sharp('public/images/scale-v26/' + w.id + '.webp')
    .extractChannel('alpha')
    .raw()
    .toBuffer({ resolveWithObject: true })
  assert.equal(width, 1600)
  assert.equal(height, heights[w.id])
  const padding = height - (((high - low) / span) * width) / 1.04
  assert(padding >= 19.997 && padding <= 22.003, w.id + ' framing ' + padding)
  let x1 = width,
    x2 = -1,
    y1 = height,
    y2 = -1
  for (let i = 0; i < data.length; i++)
    if (data[i] >= 127) {
      const x = i % width,
        y = Math.floor(i / width)
      x1 = Math.min(x1, x)
      x2 = Math.max(x2, x)
      y1 = Math.min(y1, y)
      y2 = Math.max(y2, y)
    }
  assert(y1 >= 8 && y2 <= height - 9)
  const border = (width * 0.02) / 1.04
  // MRO and MTM have an outer skin beyond the structural datum.
  for (const margin of [x1, width - 1 - x2])
    near(margin, border, w.corners ? 3 : 1.1)
}
const params = (hash) => new URLSearchParams(hash.split('?')[1])
const empty = readScale(params(''))
for (const [pair] of presets)
  assert.deepEqual(readScale(params(scaleHash({ ...empty, pair }))).pair, pair)
for (const invalid of ['x', 'dawn,x', 'mro,mro', 'dawn,insight,lucy']) {
  const v = readScale(
    new URLSearchParams({
      pair: invalid,
      pin: '-1',
      pos: '1e1234',
      basis: 'corners',
    }),
  )
  assert.deepEqual(v, empty)
}
let layouts = 0,
  measurements = 0
for (const a of wings)
  for (const b of wings) {
    if (a.id === b.id) continue
    const pair = [a.id, b.id]
    assert.deepEqual(pairWith(pair, 0, b.id), [b.id, a.id])
    for (const align of ['left', 'mid'])
      for (const corners of [false, true]) {
        if (corners && !(a.corners || b.corners)) continue
        const view = { ...empty, pair, align, corners }
        const { plates, stops, ticks, zero, axis, small, big } = layout(view)
        assert.equal(ticks.at(-1), axis)
        assert(ticks.includes(zero) && big.width >= small.width)
        for (const p of plates) {
          assert(p.start >= 0 && p.end <= axis)
          near(p.end - p.start, p.width)
          if (align === 'mid') near((p.start + p.end) / 2, axis / 2)
          else assert.equal(p.start, 0)
          for (const pixels of [241, 320, 730, 1024]) {
            const hit = (pos) =>
              slide(axis, stops, (pixels * pos) / axis, pixels)
            if (p.reference) {
              const r = p.reference
              if (r.located) near(r.start + r.end, p.start + p.end)
              else near(r.start, p.start)
              near(r.end - r.start, r.span)
              near(r.fraction, (100 * r.difference) / p.width)
              const capture = {
                ...view,
                anchor: hit(r.start),
                cursor: hit(r.end),
              }
              near(capture.cursor - capture.anchor, r.span)
              assert.deepEqual(readScale(params(scaleHash(capture))), capture)
            }
            const measured = {
              ...view,
              anchor: hit(p.start),
              cursor: hit(p.end),
            }
            assert.equal(
              fixed(measured.cursor - measured.anchor),
              fixed(p.width),
            )
            assert.equal(measured.cursor, coordinate(p.end))
            const q = params(
              scaleHash(measured, new URLSearchParams('model=iss&part=arm')),
            )
            assert.equal(q.get('part'), 'arm')
            assert.deepEqual(readScale(q), measured)
            measurements++
          }
        }
        assert.equal(stepCursor(axis, axis, 'ArrowRight', false), axis)
        assert.equal(stepCursor(axis, 0, 'ArrowLeft', false), 0)
        assert.equal(stepCursor(axis, 0, 'ArrowRight', true), 0.01)
        near(stepCursor(axis, 1.2, 'PageDown', false), 0.2)
        layouts++
      }
  }
console.log(
  'PASS wing scale: ' +
    wings.length +
    ' GLB poses, panel baselines and alpha bounds, ' +
    layouts +
    ' pair layouts, ' +
    measurements +
    ' pointer measurements and URL round trips.',
)
