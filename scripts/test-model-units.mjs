// Recheck the displayed coordinate system, independently of any generic
// height/diameter fields. Values here describe the default assembled GLB.
// Public dimensions can be rounded. Numerical tolerances test the chosen
// reconstruction, not uncertainty in the physical spacecraft.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { buildVehicleModel } from './model-workshop.mjs'
import { loadTypeScript } from './load-typescript.mjs'
import { verifyExportedGeometry } from './verify-exported-geometry.mjs'
import { modelUnitMetadata } from './model-unit-export.mjs'

const read = file => JSON.parse(readFileSync(file, 'utf8'))
const vehicles = read('research/vehicles.json').filter(v => v.model)
const rows = read('research/model-units-v29.json')
const { modelScale, scaleLabel } = loadTypeScript('src/modelUnits.ts')
const { default: VehicleModelRecord } = loadTypeScript('src/VehicleModelRecord.tsx')
const unknown = new Set([
  'sputnik-1', 'explorer-1', 'hayabusa2', 'mangalyaan',
  'change-5', 'slim', 'chandrayaan-3', 'venera-7', 'mariner-4', 'tess', 'ladee',
])
const local = new Set([
  'luna-9', 'tiros-1', 'telstar-1', 'pioneer-10', 'lro', 'queqiao-2', 'odyssey', 'kepler',
])
const rockets = {
  'falcon-9': 70, electron: 18, 'ariane-6': 62, 'sls-block-1': 98.3,
  'saturn-v': 110.6, starship: 124, 'falcon-heavy': 70, 'new-glenn': 98,
  'long-march-5': 56.97, h3: 63,
}

// Select a named feature with #, a whole component by id, or a combination
// of groups. A complete envelope is only used for a documented pair of ends.
const inch = 0.0254
const references = {
  'vostok-1': ['heatshield', 'y', 2.3],
  mercury: ['#MA6-heat-shield', 'x', 74.5 * inch],
  gemini: ['heatshield', 'x', 90 * inch],
  'apollo-csm': ['#CM-aft-shield', 'x', 154 * inch],
  'apollo-lm': ['#footpad', 'x', 37 * inch, 1e-5, true],
  soyuz: ['solar', 'x', 10.6],
  'space-shuttle': ['*', 'z', 37.04],
  mir: [['#docking-forward-face', '#body-aft-interface'], 'x', 13.13],
  iss: ['*', 'x', 108.5],
  hubble: ['#equipment-bulkhead-edges', 'x', 4.3],
  jwst: ['#frame-secondary-hub', 'x', 0.738],
  'voyager-1': ['#Voyager-HGA', 'x', 3.66],
  cassini: ['antenna', 'x', 4],
  galileo: ['payload', 'x', 1.27],
  'new-horizons': ['#HGA-reflector', 'x', 2.1],
  rosetta: ['solar', 'x', 32.574],
  bepicolombo: ['#mtm-solar-panel', 'x', 30.1336],
  juice: ['solar', 'x', 27.7],
  'parker-solar-probe': ['heatshield', 'y', 0.115],
  'dragon-2': ['heatshield', 'x', 4],
  starliner: ['crew', 'x', 4.56],
  orion: ['service', 'x', 5],
  shenzhou: ['*', 'z', 2.8],
  tianzhou: ['solar', 'x', 14.9],
  'tiangong-2': ['solar', 'x', 18.41],
  tiangong: ['#transition-skirt', 'x', 4.2],
  zhurong: ['wheels', 'y', 0.3, 3e-5],
  'change-3': ['#octagonal-lid', 'x', 2.5],
  'change-6': ['nils', 'x', 0.167],
  'landsat-1': ['solar', 'x', 4],
  'viking-1-lander': [['#scan-camera-fixed-body-1', '#scan-camera-fixed-body-2'], 'centre', 0.822],
  mro: ['#array-substrate', 'x', 13.5250773],
  euclid: ['!antenna', 'y', 4.70, 0.005],
  'osiris-rex': ['solar', 'x', 6.2],
  dawn: ['solar', 'x', 19.7],
  juno: ['#high-gain-reflector', 'x', 2.5],
  lucy: [['array-latched', 'array-seam'], 'x', 15.82],
  insight: ['solar', 'x', 6],
  huygens: ['front-shield', 'x', 2.7],
  'mars-express': ['solar', 'x', 11.98021, 2e-5],
  'venus-express': ['solar', 'x', 8],
  gaia: ['sunshield', 'x', 10],
  planck: ['*', 'x', 4.2],
  herschel: ['primary', 'x', 3.5],
  'lageos-1': ['#axis-stud', 'y', 0.472],
  'tianwen-2': [['solar-l', 'solar-r'], 'x', 15],
  maven: [['solar', 'mag', 'mag-my', 'mag-core'], 'x', 11.43],
  'luna-9': ['#luna-9-spherical-capsule', 'x', 0.58],
  'tiros-1': ['body', 'z', 42 * inch],
  'telstar-1': ['body', 'x', 34.5 * inch],
  'pioneer-10': ['#pioneer-high-gain-dish', 'x', 2.74],
  lro: [['#rigid-wing-1', '#rigid-wing-2', '#rigid-wing-3'], 'z', 168 * inch],
  kepler: ['#kepler-primary-mirror', 'x', 1.4],
}
for (const [id, metres] of Object.entries(rockets)) references[id] = ['*', 'y', metres]
function select(built, key) {
  if (Array.isArray(key)) return key.flatMap(k => select(built, k))
  const matches = built.meshes.filter(mesh => key === '*' ||
    (key.startsWith('#') ? mesh.name === key.slice(1)
      : key.startsWith('!') ? mesh.userData.partId !== key.slice(1)
        : mesh.userData.partId === key))
  assert(matches.length, 'missing geometry ' + key)
  return matches
}
// A named solar substrate can itself parent raised grid lines. Avoid
// Box3.expandByObject here: it would include those decorative children.
function box(meshes) {
  const out = new T.Box3(), point = new T.Vector3()
  for (const mesh of meshes) {
    const pos = mesh.geometry.getAttribute('position')
    for (let i = 0; i < pos.count; i++)
      out.expandByPoint(point.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld))
  }
  return out
}
const centre = mesh => box([mesh]).getCenter(new T.Vector3())
const nearly = (actual, expected, eps, where) =>
  assert(Math.abs(actual - expected) <= eps, where + ' ' + actual + ' vs ' + expected)

function checkLength(id, built, factor) {
  const near = (actual, metres, eps = 1e-5) => nearly(actual / factor, metres, eps, id)
  if (id === 'tianwen-1') {
    // The HGA is truncated and oblique. Project relative to the feed axis,
    // never onto a bounding-box face.
    const [dish] = select(built, '#TW1-HGA-reflector')
    const [feed] = select(built, '#feed-shell')
    const axis = new T.Vector3(0, 1, 0).transformDirection(feed.matrixWorld)
    const origin = feed.getWorldPosition(new T.Vector3())
    const p = dish.geometry.getAttribute('position')
    let radius = 0
    for (let i = 0; i < p.count; i++) {
      const d = new T.Vector3().fromBufferAttribute(p, i).applyMatrix4(dish.matrixWorld).sub(origin)
      radius = Math.max(radius, d.addScaledVector(axis, -axis.dot(d)).length())
    }
    near(2 * radius, 2.5)
    return
  }
  if (id === 'queqiao-2' || id === 'odyssey') {
    const aperture = name => 2 * Math.max(...select(built, '#' + name)[0].geometry.parameters.points.map(p => p.x))
    if (id === 'queqiao-2') {
      near(aperture('lunar-link'), 4.2)
      near(aperture('earth-link'), 0.6)
    } else {
      near(aperture('parabolic-reflector'), 1.3)
      const spars = select(built, 'lattice').filter(m => m.geometry.parameters.height >= 5.9)
      assert.equal(spars.length, 3)
      for (const spar of spars) near(spar.geometry.parameters.height, 6)
    }
    return
  }
  assert(references[id], id + ' has no independent witness')
  const [key, axis, length, epsilon, individually] = references[id]
  const selected = select(built, key)
  if (individually) {
    assert.equal(selected.length, 4)
    for (const mesh of selected) near(box([mesh]).getSize(new T.Vector3())[axis], length, epsilon)
  } else if (axis === 'centre') {
    assert.equal(selected.length, 2)
    near(centre(selected[0]).distanceTo(centre(selected[1])), length, epsilon)
  } else near(box(selected).getSize(new T.Vector3())[axis], length, epsilon)
  if (id === 'kepler') near(2 * select(built, '#schmidt-aperture-stop')[0].geometry.parameters.innerRadius, 0.95)
  if (id === 'tiros-1') near(select(built, 'body')[0].geometry.parameters.height, 19 * inch)
  if (id === 'lro') near(box(selected).max.x - built.root.position.x - 0.66, 126 * inch)
}

assert.deepEqual(Object.keys(rows).sort(), vehicles.map(v => v.id).sort())
const totals = { metre: 0, scaled: 0, reference: 0, unknown: 0 }
const failures = []
for (const v of vehicles) {
  const { id } = v
  const s = rows[id]
  const file = readFileSync('public/models/' + id + '.glb')
  const doc = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)))
  const root = doc.nodes[doc.scenes[doc.scene].nodes[0]].extras
  const side = read('public/models/' + id + '.json')
  const { units, coordinateScale } = modelUnitMetadata(v)
  assert.deepEqual(s, modelScale(id))
  assert.deepEqual(coordinateScale, { ...s, configuration: v.model.review.configuration })
  for (const record of [root, side]) {
    assert.equal(record.units, units, id)
    assert.equal(record.physicalScaleKnown, false, id)
    assert.deepEqual(record.coordinateScale, coordinateScale, id)
    assert.doesNotMatch(record.units, /normalized display object/)
  }
  assert(v.sources.some(src => src.url === s.sourceUrl && src.title === s.sourceTitle), id)
  assert(v.dimensions.some(d => d.sourceUrl === s.sourceUrl), id)
  assert.equal(new URL(s.sourceUrl).protocol, 'https:')
  assert.match(s.builder, /^src\/(?:[a-z0-9]+\/)*[a-z0-9]+\.ts$/i)
  assert(readFileSync(s.builder).length > 0)
  for (const key of ['basis', 'limit']) assert(s[key].length > 9, id + ' ' + key)
  assert.equal(s.scope, unknown.has(id) ? 'unknown' : local.has(id) ? 'reference' : 'model', id)
  if (s.scope !== 'model') assert.equal(s.unitsPerMetre, null, id)
  if (s.scope !== 'reference') assert.equal(s.local, undefined, id)
  if (s.scope === 'reference') assert(s.local.reference.length >= 3)
  const article = renderToStaticMarkup(createElement(VehicleModelRecord, { vehicle: v }))
  assert(article.includes('模型量尺 · ' + scaleLabel(s)), id)
  assert(article.includes(s.basis) && article.includes(s.limit), id)
  assert(article.includes('查看器会自动取景'), id)
  assert(article.includes('初始装配'), id)
  if (s.scope === 'model') {
    assert.notEqual(s.unitsPerMetre, null)
    if (s.unitsPerMetre === 1) {
      totals.metre++
      assert.doesNotMatch(v.model.disclaimer, /使用归一化展示单位/, id)
    } else totals.scaled++
  } else totals[s.scope]++
  const factor = s.unitsPerMetre ?? s.local?.unitsPerMetre
  if (rockets[id]) nearly(factor, 8 / rockets[id], 1e-12, id)
  if (id === 'juno') assert.match(s.limit, /12 倍/)
  const built = buildVehicleModel(v)
  try {
    verifyExportedGeometry(v, built)
    if (!unknown.has(id)) {
      assert(Number.isFinite(factor) && factor > 0)
      checkLength(id, built, factor)
    }
  } catch (e) {
    failures.push(id + ' ' + e.message.slice(0, 240))
  } finally {
    built.meshes.forEach(m => m.geometry.dispose())
    built.materials.forEach(m => m.dispose())
  }
}
assert.deepEqual(failures, [])
assert.notEqual(rows.huygens.unitsPerMetre, rows.cassini.unitsPerMetre)
assert.equal(rows['tianwen-1'].unitsPerMetre, 1)
assert.equal(rows['lageos-1'].unitsPerMetre, 1000 / 300)
assert.equal(rows['landsat-1'].unitsPerMetre, 1)
console.log('PASS model coordinate provenance, GLB geometry and independent length witnesses', totals)
