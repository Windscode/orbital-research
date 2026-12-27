import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { buildVehicleModel } from './model-workshop.mjs'
import { verifyExportedGeometry } from './verify-exported-geometry.mjs'
import { loadTypeScript } from './load-typescript.mjs'
import { measureFootprint } from './model-visibility-raster.mjs'

const id = 'landsat-1'
const read = file => JSON.parse(readFileSync(file, 'utf8'))
const row = name => read('research/' + name + '.json').find(v => v.id === id)
const ts = name => loadTypeScript('src/' + name + '.ts')
const vehicle = row('vehicles'), built = buildVehicleModel(vehicle)
const model = vehicle.model, review = model.review
verifyExportedGeometry(vehicle, built)
const companion = read('public/models/landsat-1.json')
assert.equal(companion.physicalScaleKnown, false)
assert.deepEqual(companion.parts, model.parts)
assert.deepEqual(companion.review, review)
for (const name of ['model-research-v8', 'model-research-spacecraft-v8'])
  assert.deepEqual(row(name), review)
for (const { url } of review.sources) assert(vehicle.sources.some(s => s.url === url))
const facts = [...vehicle.dimensions, ...vehicle.publicData]
for (const [metric, document] of [
  [/1\.5 m.*0\.3 m/, /0693\/report\.pdf/],
  [/4 m.*953 kg/, /19770079550/],
  [/3\.4 m/, /table4\.162/],
  [/941 kg/, /table4\.162/],
  [/815 kg/, /0693\/report\.pdf/],
  [/953 kg/, /usgs\.gov\/landsat-missions\/landsat-1/],
  [/肼/, /usgs\.gov\/landsat-missions\/landsat-1/],
  [/freon/, /science\.nasa\.gov/],
]) assert(facts.some(f => metric.test(f.value) && document.test(f.sourceUrl)), String(metric))
assert(review.features.some(f => f.partId === 'frame' && /19700025139/.test(f.sourceUrl) && /18/.test(f.detail)))
assert(review.uncertainties.some(s => /3\.4 m/.test(s) && /4 m/.test(s)))
assert(review.uncertainties.some(s => /示意|未按飞行安装图/.test(s)))

function meshes(name, count) {
  const selected = built.meshes.filter(m => m.name === name)
  assert.equal(selected.length, count, name)
  return selected
}
const extent = list => list.reduce((box, m) => box.expandByObject(m, true), new T.Box3())
const near = (x, y) => assert(Math.abs(x - y) < 1e-6, x + ' vs ' + y)
const size = box => box.getSize(new T.Vector3())
const whole = extent(built.meshes), rims = extent(meshes('instrument-ring-rim', 2))
const frames = meshes('array-frame', 2).map(m => extent([m])).sort((a, b) => a.min.x - b.min.x)
const panels = extent(meshes('array-frame', 2))
const housing = extent(meshes('acs-housing', 1))
near(size(whole).y, 3)
near(size(whole).x, 4)
near(size(panels).x, 4)
near(size(rims).x, 1.5)
near(size(rims).z, 1.5)
near(size(rims).y, 0.3)
near(size(panels).x / size(rims).x, 8 / 3)
near(frames[0].min.x, -2)
near(frames[1].max.x, 2)
assert(frames[0].max.x < housing.min.x && frames[1].min.x > housing.max.x)
for (const shaft of meshes('array-shaft', 2)) {
  const axis = new T.Vector3(0, 1, 0).transformDirection(shaft.matrixWorld)
  near(Math.abs(axis.x), 1)
  near(size(housing).y / 2 + housing.min.y, shaft.getWorldPosition(new T.Vector3()).y)
}
const truss = extent(meshes('truss-longeron', 4))
assert(truss.min.y <= rims.max.y && truss.max.y > housing.min.y - 0.05)
for (const m of meshes('equipment-bay', 18)) {
  const box = extent([m])
  assert(box.min.y > rims.min.y && box.max.y < rims.max.y)
}
for (const m of [...meshes('rbv-objective', 3), ...meshes('mss-scan-mirror', 1)])
  assert(extent([m]).max.y < rims.min.y)
for (const m of meshes('reaction-wheel', 4)) assert(housing.containsBox(extent([m])))
meshes('jet-bell', 3)
meshes('video-recorder', 2)
meshes('data-collection-receiver', 2)

// A generic check of the whole instrument group can pass with all the
// apertures blocked. Test each surface, including its own baffles.
const { modelTours } = ts('modelTours')
const { modelViewpoint, partViews, detailView } = ts('modelViewpoints')
const { initialModelView } = ts('modelView')
const { measureMeshes, fitGeometry } = ts('meshFraming')
const { meshAppearance, modelLayers } = ts('modelLayers')
const samples = measureMeshes(built), layers = modelLayers(built)
assert.deepEqual(Object.keys(partViews[id]).sort(), model.parts.map(p => p.id).sort())
assert.equal(modelTours[id].steps.length, 5)
const counts = {}
for (const [width, height] of [[320, 338], [930, 532]]) {
  for (const step of modelTours[id].steps) {
    const s = { ...initialModelView, ...step.state }, detail = detailView(id, s)
    const shown = samples.filter(({part, mesh}) =>
      meshAppearance(part.id, mesh.material.userData.external, s, layers).visible)
    const region = step.focus
      ? shown.filter(({part, mesh}) => part.id === step.focus && (!detail || mesh.name.startsWith(detail.prefix)))
      : shown
    const eye = new T.Vector3(...modelViewpoint(id, s))
    const f = fitGeometry(region, eye, width / height, 35, 1.16)
    const camera = new T.PerspectiveCamera(35, width / height, Math.max(0.002, 0.016 * f.distance), 500)
    camera.up.copy(f.up)
    camera.position.copy(f.center).addScaledVector(eye.normalize(), f.distance)
    camera.lookAt(f.center)
    camera.updateMatrixWorld()
    const { surfaces } = measureFootprint(shown, camera, width, height, () => false)
    const check = (name, n, threshold) => {
      const pixels = meshes(name, n).map(m => surfaces.get(m) ?? 0)
      counts[width + '/' + name] = Math.min(...pixels)
      assert(Math.min(...pixels) >= threshold, name + ': ' + pixels.join(','))
    }
    switch (s.selected) {
      case 'solar': check('array-face', 2, 1200); break
      case 'frame': check('truss-longeron', 4, 100); break
      case 'avionics': check('reaction-wheel', 4, 300); break
      case 'body': assert(meshes('equipment-bay', 18).filter(m => surfaces.has(m)).length >= 5); break
      case 'instruments':
        check('rbv-objective', 3, 300)
        check('mss-scan-mirror', 1, 500)
        break
    }
  }
}
console.log('PASS Landsat 1, ERTS-1 deployed envelope, equipment inventory, per-object exposure', counts)
