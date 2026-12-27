// Offline camera and occlusion regression. Use --full for every public part
// address and every applicable flight configuration of every guide stop.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { buildVehicleModel } from './model-workshop.mjs'
import { loadTypeScript } from './load-typescript.mjs'
import { measureFootprint } from './model-visibility-raster.mjs'

const source = name => loadTypeScript('src/' + name + '.ts')
const { partReveals, openingModelView } = source('modelPartReveal')
const { modelTours } = source('modelTours')
const { flightConfigurations, selectConfiguration } = source('flightConfigurations')
const { viewDirections, partVisible, partDisplacement, updateSectionPlane } = source('modelView')
const { modelViewpoint, detailView } = source('modelViewpoints')
const { modelLayers, layerSettings, meshAppearance } = source('modelLayers')
const { measureMeshes, refreshMeasures, measureVisible, fitGeometry } = source('meshFraming')
const { visibleHit, attachCallouts } = source('modelCallouts')
const { cabinCamera } = source('cabinPath')
const { setDragonNose } = source('crew/dragonHinge')
const vs = JSON.parse(readFileSync('research/vehicles.json', 'utf8'))
const full = process.argv.includes('--full')
const sizes = [[320, 338], [930, 532]]
const failures = []
let states = 0, markers = 0, models = 0

// Lower limits at both sizes, not reference images. A high fraction alone
// can be one pixel in a wide shot. An area alone may just be a thin rim.
const critical = {
  'electron/stage-3': [33000, 0.95],
  'starliner/cabin': [21000, 0.95],
  'apollo-lm/crew': [10000, 0.45],
  'apollo-csm/equipment': [28000, 0.55],
  'orion/cabin': [18000, 0.95],
  'orion/cameras/opnav': [30000, 0.8],
  'orion/cameras/wing-1': [10000, 0.27],
  'shenzhou/docking': [36000, 0.92],
  'mir/body': [20000, 0.9],
  'tiangong-2/polar': [30000, 0.95],
  'hubble/trackers': [9500, 0.42],
  'hubble/acs': [17000, 0.65],
  'jwst/instruments': [30000, 0.95],
  'jwst/nirspec': [30000, 0.95],
  'kepler/corrector': [30000, 0.95],
  'kepler/primary': [37000, 0.95],
  'kepler/focal-plane': [17000, 0.95],
  'euclid/dichroic': [8000, 0.92],
  'mars-express/tanks': [22000, 0.73],
  'zhurong/romag': [1600, 0.85],
  'change-6/antenna': [32000, 0.9],
  'slim/solar': [39000, 0.96],
  'insight/solar': [11000, 0.95],
  'hayabusa2/instruments': [12000, 0.90],
  'hayabusa2/payload': [20000, 0.78],
  'hayabusa2/propulsion': [29000, 0.67],
  'pioneer-10/instruments': [520, 0.88],
  'pioneer-10/service': [2050, 0.95],
  'pioneer-10/frame': [3850, 0.85],
}
const covered = new Set()
const shots = Object.keys(critical).map(key => key.split('/'))

// attachCallouts uses these attributes to publish its real layout. There
// is no DOM layout engine, no WebGL context and no browser state here.
function node() {
  return {
    children: [], style: {}, attrs: {},
    classList: { add() {}, toggle() {} },
    append(...nodes) { this.children.push(...nodes) },
    appendChild(child) { this.children.push(child) },
    setAttribute(k, v) { this.attrs[k] = v },
    addEventListener() {},
  }
}
function labels(host, vehicle, samples, plane) {
  const old = globalThis.document
  try {
    globalThis.document = { createElement: node, createElementNS: node }
    return attachCallouts(host, vehicle, samples, plane, () => {})
  } finally {
    if (old) globalThis.document = old
    else delete globalThis.document
  }
}

function workshop(vehicle) {
  const { id } = vehicle
  // The archive link and the named part must lead to the hardware whose
  // pixels are tested below. A readable close-up of the wrong group fails.
  const partName = part => vehicle.model.parts.find(p => p.id === part)?.name
  const linkedPart = title =>
    vehicle.model.review.features.find(f => f.title === title)?.partId
  if (id === 'pioneer-10') {
    assert.equal(linkedPart('独立磁强计臂'), 'instruments')
    assert.equal(linkedPart('四台 RTG'), 'service')
    assert.match(partName('instruments'), /磁强计.*光偏振计/)
    assert.match(partName('frame'), /接口环/)
  } else if (id === 'hayabusa2') {
    for (const [title, part] of [
      ['采样喇叭', 'instruments'],
      ['样品返回舱', 'payload'],
      ['离子发动机组', 'propulsion'],
    ]) {
      assert.equal(linkedPart(title), part)
      assert(partName(part).includes(title), id + ' ' + title)
    }
  }
  const model = buildVehicleModel(vehicle)
  const samples = measureMeshes(model), layers = modelLayers(model)
  const plane = new T.Plane(), host = node()
  const callouts = labels(host, vehicle, samples, plane)
  const [leader, ...buttons] = host.children[0].children
  let hinge = 105
  return (part, width, height, stop, assembly) => {
    const { view, ortho, direction, focus } = openingModelView(
      id, part, vehicle.model.kind === 'rocket', assembly, stop?.state.cabin, stop?.state.spot,
    )
    if (stop) {
      assert.equal(view.spot, stop.state.spot)
      assert.equal(view.selected, stop.state.selected)
    }
    const s = { ...view, hidden: [...view.hidden, ...(assembly?.removed ?? [])] }
    const key = [id, part, s.spot].filter(Boolean).join('/')
    const where = [key, assembly?.key, width + 'x' + height].filter(Boolean).join(' ')
    assert(partVisible(part, s), where)
    for (const p of model.parts) {
      p.group.position.copy(p.base).addScaledVector(p.direction, partDisplacement(p.id, s))
      p.group.visible = partVisible(p.id, s)
    }
    model.root.updateMatrixWorld(true)
    const angle = assembly?.noseDegrees ?? 105
    if (id === 'dragon-2' && hinge !== angle) {
      assert(setDragonNose(model.root, angle / 105))
      refreshMeasures(samples.filter(m => m.part.id === 'nose'))
      hinge = angle
    }
    const settings = layerSettings(s, layers)
    for (const { mesh, part } of samples) {
      const mat = mesh.material
      const skin = meshAppearance(part.id, !!mat.userData.external, s, layers, settings)
      mesh.visible = skin.visible
      mat.transparent = skin.transparent
      mat.opacity = skin.transparent ? 0.16 : 1
      mat.depthWrite = !skin.transparent
      mat.clippingPlanes = []
    }

    const target = s.isolated ? s.selected : focus
    const detail = target && detailView(id, s)
    const shown = samples.filter(measureVisible)
    const matches = mesh => !detail || mesh.name.startsWith(detail.prefix)
    const owns = mesh => mesh.userData.partId === part && matches(mesh)
    const region = target
      ? shown.filter(m => m.part.id === target && matches(m.mesh))
      : shown
    assert(region.length, 'No focus ' + where)
    const look = direction === 'iso' ? modelViewpoint(id, s)
      : id === 'rosetta' && direction === 'rear-quarter'
        ? [0.55, -0.96, -2.48] : viewDirections[direction]
    const eye = new T.Vector3(...look)
    const aspect = width / height
    const pad = target === 'record' && id === 'voyager-1' && !s.isolated
      ? 2.95 / Math.min(1, aspect) : 1.16
    const f = fitGeometry(region, eye, aspect, 35, pad)
    const distance = ortho ? Math.max(f.depth * 2 + 1, f.distance) : Math.max(0.065, f.distance)
    const camera = s.cabin ? new T.PerspectiveCamera(72, aspect, 0.005, 40)
      : ortho ? new T.OrthographicCamera(-f.halfWidth, f.halfWidth, f.halfHeight, -f.halfHeight, 0.01, 500)
        : new T.PerspectiveCamera(35, aspect, Math.max(0.002, distance * 0.016), 500)
    if (s.cabin) cabinCamera(camera, id, s.cabin, model.root, aspect)
    else {
      camera.up.copy(f.up)
      camera.position.copy(f.center).addScaledVector(eye.normalize(), distance)
      camera.lookAt(f.center)
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
    host.clientWidth = width
    host.clientHeight = height

    const ray = new T.Raycaster()
    const selected = buttons[vehicle.model.parts.findIndex(p => p.id === part)]
    function checkLeader(state) {
      callouts.refresh(camera, state, true)
      const { cx, cy } = leader.children[1].attrs
      if (selected.hidden) {
        failures.push(where + ' no selected marker')
        return
      }
      assert(leader.style.display !== 'none')
      assert(+cx >= 6 && +cx <= width - 6 && +cy >= 6 && +cy <= height - 6, where)
      ray.setFromCamera(new T.Vector2(2 * cx / width - 1, 1 - 2 * cy / height), camera)
      const hit = ray.intersectObjects(model.meshes, false).find(h => visibleHit(h, plane, true))
      assert(hit && owns(hit.object), where + ' wrong callout target')
      assert(Math.abs(hit.point.clone().project(camera).z) <= 1, where + ' clipped callout')
      markers++
    }

    states++
    if (!s.cabin && s.labels) checkLeader(s)
    const { visiblePixels, projectedPixels, surfaces } = measureFootprint(
      shown, camera, width, height, owns,
    )
    const [area, ratio] = critical[key] ?? [1, 0]
    if (visiblePixels < area || visiblePixels < projectedPixels * ratio)
      failures.push(where + ' visible ' + visiblePixels + '/' + projectedPixels)
    if (!critical[key]) return
    covered.add(key)
    if (process.argv.includes('--report'))
      console.log(where, visiblePixels + '/' + projectedPixels)
    const visible = (name, minimum) =>
      [...surfaces].filter(([m, px]) => m.name === name && px >= minimum).length
    // Reject a tempting false positive: a close-up can appear clear because
    // the camera itself has passed through an intact opaque shell.
    if (!s.isolated) {
      const away = camera.getWorldDirection(new T.Vector3()).negate()
      ray.set(camera.position, away)
      const rear = ray.intersectObjects(model.meshes, false).find(h => visibleHit(h, plane, true))
      assert(!rear, where + ' check camera position against ' + rear?.object.name)
    }
    if (key === 'hayabusa2/instruments') {
      // The first two cylinders form the horn. The other three are
      // camera placeholders on the same assembly. Both must be visible.
      const group = model.meshes.filter(owns)
      assert.equal(group.length, 5)
      for (const [i, m] of group.entries())
        assert((surfaces.get(m) ?? 0) > (i < 2 ? 4500 : 800), where)
    } else if (key === 'hayabusa2/payload') {
      const capsule = model.meshes.find(m => owns(m) && m.geometry.type === 'SphereGeometry')
      assert((surfaces.get(capsule) ?? 0) > 20000, where)
    } else if (key === 'hayabusa2/propulsion') {
      // A tank alone passes a naive internal-layer test. Check all four thrusters.
      const engines = model.meshes.filter(m => owns(m) && m.geometry.type === 'CylinderGeometry')
      assert.equal(engines.length, 4)
      for (const m of engines) assert((surfaces.get(m) ?? 0) > 7000, where)
    } else if (key === 'pioneer-10/instruments') {
      assert(visible('pioneer-independent-magnetometer-boom', 280), where)
      assert(visible('pioneer-imaging-photopolarimeter', 90), where)
      const mag = model.meshes.find(m => owns(m) && m.geometry.type === 'CylinderGeometry' && !m.name)
      assert((surfaces.get(mag) ?? 0) > 50, where)
    } else if (key === 'pioneer-10/service') {
      for (let n = 1; n <= 4; n++)
        assert(visible('pioneer-SNAP-19-' + n, 110), where)
    } else if (key === 'pioneer-10/frame') {
      const ring = model.meshes.find(m => owns(m) && m.geometry.type === 'TorusGeometry')
      assert((surfaces.get(ring) ?? 0) > 3000, where)
    } else if (key === 'kepler/focal-plane') {
      assert.equal(visible('science-ccd', 30), 42, where)
      assert.equal(visible('fine-guidance-ccd', 30), 4, where)
    } else if (key === 'jwst/instruments') {
      for (let i = 1; i <= 18; i++) {
        const name = 'primary-mirror-segment-' + String(i).padStart(2, '0')
        assert(visible(name, 2000), where + ' lost ' + name)
      }
    } else if (key === 'mars-express/tanks') {
      assert(visible('adcs-four-reaction-wheels', 500), where + ' lost wheel group')
      // One merged mesh. Probe the four hub faces in model coordinates
      // (Yb, Zb, Xb) rather than counting scene nodes as separate wheels.
      const hub = model.meshes.find(m => m.name === 'adcs-wheel-hubs')
      for (const x of [-0.205, 0.205]) for (const z of [-0.214, 0.214]) {
        const face = new T.Vector3(x, 1.218 + 0.082, z).applyMatrix4(hub.matrixWorld)
        const projected = face.project(camera)
        assert(Math.max(Math.abs(projected.x), Math.abs(projected.y)) < 1, where)
        ray.setFromCamera(new T.Vector2(projected.x, projected.y), camera)
        const first = ray.intersectObjects(model.meshes, false).find(h => visibleHit(h, plane, true))
        assert(first?.object === hub, where + ' occluded hub at ' + x + ',' + z)
      }
    } else if (key === 'euclid/dichroic') {
      assert(visible('dichroic-117mm', 5000), where + ' only the mount is visible')
    } else if (key === 'zhurong/romag') {
      assert.equal(visible('RoMAG-case', 300), 2, where)
    } else if (key === 'orion/cabin') {
      assert.equal(visible('crew-couch', 150), 4, where)
      assert.equal(visible('display-unit', 8), 3, where)
    } else if (key === 'orion/cameras/wing-1') {
      assert(visible('SAW-camera-optic', 4000), where + ' lost lens')
    } else if (key === 'orion/cameras/opnav') {
      assert(visible('OpNav-optic', 5000), where + ' lost lens')
    } else if (key === 'kepler/corrector') {
      // Both sides of a real annulus. A probe through its centre cannot
      // identify the stop. The accepted ray must also survive clipping.
      const bounds = new T.Box3().setFromObject(model.root)
      for (const flipped of [false, true]) {
        updateSectionPlane(plane, bounds, 'x', 0, flipped)
        for (const { mesh } of shown) mesh.material.clippingPlanes = [plane]
        checkLeader({ ...s, mode: 'cutaway', axis: 'x', section: 0, flipped })
      }
    }
  }
}

for (const [id, choices] of Object.entries(partReveals)) {
  const parts = vs.find(v => v.id === id)?.model.parts.map(p => p.id)
  const selected = Object.values(choices).flat()
  assert.equal(selected.length, new Set(selected).size, 'Conflicting layers for ' + id)
  for (const part of selected) assert(parts?.includes(part), id + '/' + part)
}
for (const vehicle of vs) {
  const { id } = vehicle
  const subset = shots.filter(([v]) => v === id)
  if (!full && !subset.length) continue
  const inspect = workshop(vehicle)
  models++
  const tour = modelTours[id]?.steps ?? []
  for (const [width, height] of sizes) {
    if (!full) {
      for (const [, part, spot] of subset) {
        const stop = spot && tour.find(s => s.state.spot === spot)
        inspect(part, width, height, stop, selectConfiguration(id, null, part))
      }
      continue
    }
    for (const { id: part } of vehicle.model.parts)
      inspect(part, width, height, undefined, selectConfiguration(id, null, part))
    for (const assembly of flightConfigurations[id]?.modes ?? [undefined])
      for (const stop of tour)
        if (!assembly?.removed.includes(stop.state.selected))
          inspect(stop.state.selected, width, height, stop, assembly)
  }
}
assert.deepEqual([...covered].sort(), Object.keys(critical).sort())
assert.deepEqual(failures, [])
console.log('PASS model visibility', { models, states, markers, critical: covered.size })
