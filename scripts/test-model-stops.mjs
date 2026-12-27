import { buildVehicleModel } from './model-workshop.mjs'
import fs from 'node:fs'
import * as THREE from 'three'
import assert from 'node:assert/strict'
import { loadTypeScript } from './load-typescript.mjs'
const { modelTours, openingStop, matchesStop } =
  loadTypeScript('src/modelTours.ts')
const { modelAddress } = loadTypeScript('src/modelAddress.ts')
const { cabinAddress, readCabin } = loadTypeScript('src/cabinPath.ts')
const { exteriorViews, partViews, closeups, detailView, modelViewpoint } =
  loadTypeScript('src/modelViewpoints.ts')
const { initialModelView, partVisible, viewDirections } =
  loadTypeScript('src/modelView.ts')
const { flightConfigurations, selectConfiguration } = loadTypeScript(
  'src/flightConfigurations.ts',
)
const { measureMeshes, fitGeometry } = loadTypeScript('src/meshFraming.ts')
const vs = JSON.parse(fs.readFileSync('research/vehicles.json'))
let n = 0,
  configs = 0,
  frames = 0,
  projections = 0,
  high = 0
function valid(direction) {
  assert.equal(direction.length, 3)
  assert.ok(direction.every(Number.isFinite))
  assert.ok(Math.hypot(...direction) > 0.1)
}
for (const [id, eye] of Object.entries(exteriorViews)) {
  assert.ok(
    vs.some((v) => v.id === id),
    id,
  )
  valid(eye)
}
for (const [id, views] of Object.entries(partViews)) {
  const ids = vs.find((v) => v.id === id).model.parts.map((p) => p.id)
  for (const [part, dir] of Object.entries(views)) {
    assert.ok(ids.includes(part), id + '/' + part)
    valid(dir)
  }
}
for (const [id, story] of Object.entries(modelTours)) {
  const v = vs.find((v) => v.id === id)
  const parts = v.model.parts.map((p) => p.id)
  const choices = flightConfigurations[id]?.modes ?? [{ key: '', removed: [] }]
  for (const stop of story.steps) {
    n++
    const s = stop.state
    assert.ok(parts.includes(s.selected), id + ' ' + s.selected)
    if (stop.focus) assert.ok(parts.includes(stop.focus), id + ' ' + stop.focus)
    assert.deepEqual(
      story.steps.filter((o) => matchesStop(o, s)),
      [stop],
    )
    assert.ok(!s.hidden?.includes(s.selected))
    for (const key of s.hidden ?? [])
      assert.ok(parts.includes(key), id + ' hidden ' + key)
    if (stop.direction) valid(viewDirections[stop.direction])
    valid(modelViewpoint(id, { ...initialModelView, ...s }))
    for (const mode of choices) {
      const route = modelAddress(
        '#/vehicles?mode=3d',
        id,
        s.selected,
        mode.key,
        s.cabin ? cabinAddress(s.cabin) : undefined,
        s.spot,
      )
      const query = new URLSearchParams(route.split('?')[1])
      const selected = query.get('part')
      const assembly = selectConfiguration(id, query.get('assembly'), selected)
      const cabin = readCabin(id, selected, query.get('cabin'))
      const restored = openingStop(story, selected, !!cabin, query.get('spot'))
      assert.equal(restored, stop, id + ' ' + route)
      assert.ok(
        !assembly?.removed.includes(selected),
        'stale ' + id + ' ' + mode.key + ' ' + selected,
      )
      if (!mode.removed.includes(selected)) {
        assert.equal(assembly?.key ?? '', mode.key)
        const hidden = [...(s.hidden ?? []), ...mode.removed]
        const state = { ...initialModelView, ...s, hidden }
        assert.ok(partVisible(selected, state), id + ' ' + route)
        if (stop.focus)
          assert.ok(
            partVisible(stop.focus, state),
            id + ' ' + route + ' occluded ' + stop.focus,
          )
      }
      assert.equal(modelAddress(route), '#/vehicles?mode=3d')
      configs++
    }
  }
  assert.equal(openingStop(story, '__unknown__', false), undefined)
}
for (const [id, spots] of Object.entries(closeups)) {
  const vehicle = vs.find((v) => v.id === id)
  const built = buildVehicleModel(vehicle, new THREE.Plane())
  const all = measureMeshes(built)
  for (const [code, spec] of Object.entries(spots)) {
    const target = openingStop(modelTours[id], spec.part, false, code)
    const state = { ...initialModelView, ...target.state }
    assert.equal(detailView(id, state), spec)
    const picked = all.filter(
      (s) => s.part.id === spec.part && s.mesh.name.startsWith(spec.prefix),
    )
    assert.ok(picked.length > 0 && picked.length < all.length, code)
    const look = new THREE.Vector3(...modelViewpoint(id, state))
    for (const ratio of [0.7, 1, 2.3]) {
      const f = fitGeometry(picked, look, ratio, 35, 1.16)
      const camera = new THREE.PerspectiveCamera(35, ratio, 0.01, 500)
      camera.position
        .copy(f.center)
        .addScaledVector(look.clone().normalize(), f.distance)
      camera.up.copy(f.up)
      camera.lookAt(f.center)
      camera.updateMatrixWorld(true)
      const p = new THREE.Vector3()
      let size = 0
      for (const { part, coordinates: coords } of picked) {
        for (let k = 0; k < coords.length; k += 3) {
          p.fromArray(coords, k).add(part.group.position).project(camera)
          assert.ok(p.z >= -1 && p.z <= 1)
          size = Math.max(size, Math.abs(p.x), Math.abs(p.y))
          projections++
        }
      }
      assert.ok(size > 0.7 && size < 0.9, code + ' ' + size)
      high = Math.max(high, size)
      frames++
    }
  }
}
console.log('PASS model tours:', {
  tours: Object.keys(modelTours).length,
  stops: n,
  configs,
  frames,
  projections,
  high,
})
