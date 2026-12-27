import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { loadTypeScript } from './load-typescript.mjs'
import * as THREE from 'three'
const { clearsLeader, leaderPlacement } = loadTypeScript(
  'src/leaderPlacement.ts',
)
const { measureMeshes, measureVisible, fitGeometry } =
  loadTypeScript('src/meshFraming.ts')
const { modelTours } = loadTypeScript('src/modelTours.ts')
const { initialModelView, partDisplacement, partVisible, viewDirections } =
  loadTypeScript('src/modelView.ts')
const { buildVehicleModel } = loadTypeScript('src/modelGeometry.ts')
const vehicles = JSON.parse(await readFile('research/vehicles.json', 'utf8'))

let tests = 0,
  views = 0
for (const width of [217, 276, 310, 373, 420, 630, 760, 909, 1276]) {
  for (const height of [218, 276, 395, 512, 630]) {
    let previous
    for (let x = 6; x <= width - 6; x += 13)
      for (let y = 6; y <= height - 6; y += 11) {
        const result = leaderPlacement(x, y, width, height, previous)
        const { anchor, button, elbow } = result
        assert.deepEqual(anchor, [x, y])
        assert.ok(
          button[0] >= 20 &&
            button[0] <= width - 20 &&
            button[1] >= 20 &&
            button[1] <= height - 20,
        )
        assert.ok(Math.hypot(button[0] - x, button[1] - y) > 56)
        assert.equal(elbow[1], button[1])
        assert.ok((button[0] - elbow[0]) * (elbow[0] - x) > 0)
        for (const p of [elbow, button, anchor])
          assert.equal(clearsLeader(...p, result), false)
        for (const t of [0.1, 0.27, 0.61, 0.98])
          assert.equal(
            clearsLeader(
              x + t * (elbow[0] - x),
              y + t * (elbow[1] - y),
              result,
            ),
            false,
          )
        assert.deepEqual(leaderPlacement(x, y, width, height, result), result)
        previous = result
        tests++
      }
  }
}
for (const [id, tour] of Object.entries(modelTours)) {
  const v = vehicles.find((row) => row.id === id)
  assert.ok(v, id)
  const parts = v.model.parts.map((part) => part.id)
  for (const step of tour.steps) {
    const s = { ...initialModelView, ...step.state }
    for (const p of [s.selected, ...s.hidden, step.focus, s.explodeOnly].filter(
      Boolean,
    )) {
      assert.ok(parts.includes(p), id + '/' + p + ' ' + step.label)
    }
    assert.ok(partVisible(s.selected, s))
    if (step.focus) assert.ok(partVisible(step.focus, s))
  }
}
for (const [id, key, axis, margin] of [
  ['voyager-1', 'record', [-0.81, 0.42, 0.94], 2.95],
  ['galileo', 'engine', viewDirections.bottom, 1.16],
  ['rosetta', 'tank', viewDirections.right, 1.16],
  ['venus-express', 'tank', viewDirections.front, 1.16],
]) {
  const v = vehicles.find((row) => row.id === id),
    step = modelTours[id].steps.find((e) => e.state.selected === key)
  const built = buildVehicleModel(v, new THREE.Plane())
  const s = { ...initialModelView, ...step.state }
  for (const part of built.parts) {
    part.group.position
      .copy(part.base)
      .addScaledVector(part.direction, partDisplacement(part.id, s))
    part.group.visible = partVisible(part.id, s)
  }
  const ms = measureMeshes(built),
    target = ms.filter((m) => m.part.id === step.focus && measureVisible(m))
  assert.ok(target.length)
  for (const aspect of [0.64, 0.83, 1, 1.1, 1.4, 1.78, 2.04, 2.6]) {
    const vector = new THREE.Vector3(...axis).normalize()
    const fit = fitGeometry(
      target,
      vector,
      aspect,
      35,
      margin === 1.16 ? margin : margin / Math.min(1, aspect),
    )
    const p = new THREE.Vector3()
    for (const camera of [
      new THREE.PerspectiveCamera(35, aspect, 0.001, 500),
      new THREE.OrthographicCamera(
        -fit.halfWidth,
        fit.halfWidth,
        fit.halfHeight,
        -fit.halfHeight,
        0.001,
        500,
      ),
    ]) {
      camera.up.copy(fit.up)
      camera.position
        .copy(fit.center)
        .addScaledVector(
          vector,
          camera.isOrthographicCamera
            ? Math.max(fit.depth * 2 + 1, fit.distance)
            : fit.distance,
        )
      camera.lookAt(fit.center)
      camera.updateMatrixWorld(true)
      const bounds = new THREE.Box3()
      for (const m of ms.filter((m) =>
        [
          step.focus,
          key,
          ...(key === 'record' ? ['record-cover'] : []),
        ].includes(m.part.id),
      )) {
        for (let i = 0; i < m.coordinates.length; i += 3) {
          p.fromArray(m.coordinates, i)
            .add(m.part.group.position)
            .project(camera)
          assert.ok(
            Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z)) <= 1.0001,
            id +
              ' ' +
              m.part.id +
              ' ' +
              aspect +
              ' ' +
              camera.type +
              ' ' +
              p.toArray(),
          )
          if (m.part.id === key) bounds.expandByPoint(p)
        }
      }
      const dim = bounds.getSize(p)
      const fraction =
        (Math.max(dim.x * aspect, dim.y) * 0.5) / Math.min(1, aspect)
      assert.ok(
        fraction > 0.12,
        id + ' ' + camera.type + ' ' + aspect + ' ' + fraction,
      )
      views++
    }
  }
}
console.log(
  'Vehicle labels:',
  tests,
  'placements;',
  views,
  'focus frames checked including separated cover, main engine and tank access',
)

// Rigid caches serve most spacecraft. The Dragon hinge must refresh the
// same samples used by section planes, zoom targets, and annotation leaders.
{
  const { setDragonNose } = loadTypeScript('src/crew/dragon.ts')
  const { selectConfiguration, dragonPosition } = loadTypeScript(
    'src/flightConfigurations.ts',
  )
  const { refreshMeasures } = loadTypeScript('src/meshFraming.ts')
  const { modelAddress } = loadTypeScript('src/modelAddress.ts')
  const id = 'dragon-2',
    model = buildVehicleModel(
      vehicles.find((v) => v.id === id),
      new THREE.Plane(),
    )
  const cap = measureMeshes(model).filter((m) => m.part.id === 'nose')
  assert.ok(cap.length > 10)
  const refs = cap.map((v) => v.coordinates),
    p = new THREE.Vector3(),
    box = new THREE.Box3()
  let checks = 0,
    links = 0
  for (const separated of [true, false]) {
    for (let angle = 0; angle <= 105; angle++) {
      const a = dragonPosition(angle, separated)
      const route = modelAddress('#/vehicles?exhibit=single', id, 'nose', a.key)
      const params = new URLSearchParams(route.split('?')[1])
      assert.equal(params.get('part'), 'nose')
      assert.equal(params.get('exhibit'), 'single')
      assert.deepEqual(
        selectConfiguration(id, params.get('assembly'), 'nose'),
        a,
      )
      assert.equal(a.removed.includes('service'), separated)
      assert.equal(a.noseDegrees, angle)
      if (separated)
        assert.equal(selectConfiguration(id, a.key, 'service').key, 'approach')
      assert.equal(modelAddress(route), '#/vehicles?exhibit=single')
      links++
      const group = cap[0].part
      group.group.position
        .copy(group.base)
        .addScaledVector(group.direction, angle / 110)
      model.root.updateMatrixWorld(true)
      assert.equal(setDragonNose(model.root, angle / 105), true)
      refreshMeasures(cap)
      for (const [j, m] of cap.entries()) {
        assert.equal(m.coordinates, refs[j])
        const xyz = m.mesh.geometry.getAttribute('position')
        box.makeEmpty()
        for (let k = 0; k < xyz.count; k++) {
          p.fromBufferAttribute(xyz, k).applyMatrix4(m.mesh.matrixWorld)
          box.expandByPoint(p)
          const a = m.coordinates,
            t = group.group.position
          if (
            Math.max(
              Math.abs(p.x - a[3 * k] - t.x),
              Math.abs(p.y - a[3 * k + 1] - t.y),
              Math.abs(p.z - a[3 * k + 2] - t.z),
            ) > 1e-6
          )
            assert.fail('Stale articulated vertex')
          checks++
        }
        const predicted = m.bounds.clone().translate(group.group.position)
        assert.ok(
          predicted.min.distanceTo(box.min) < 1e-9 &&
            predicted.max.distanceTo(box.max) < 1e-9,
        )
      }
    }
  }
  for (const key of [
    'cone--8',
    'cone-106',
    'capsule-999',
    'capsule-.1',
    '__proto__',
    'constructor',
  ])
    assert.equal(selectConfiguration(id, key).key, 'approach')
  console.log({ dragonPoseLinks: links, articulatedVertexChecks: checks })
}
