import { buildVehicleModel } from './model-workshop.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import * as T from 'three'
import { loadTypeScript } from './load-typescript.mjs'
const { modelTours } = loadTypeScript('src/modelTours.ts')
const { initialModelView, partVisible } = loadTypeScript('src/modelView.ts')
const { modelLayers, meshAppearance, layerSettings } =
  loadTypeScript('src/modelLayers.ts')
const vehicles = JSON.parse(fs.readFileSync('research/vehicles.json'))
let tested = 0,
  mixed = 0,
  excluded = 0
for (const [id, story] of Object.entries(modelTours)) {
  const steps = story.steps.filter((step) => step.state.mode === 'internal')
  if (!steps.length) continue
  const b = buildVehicleModel(
    vehicles.find((v) => v.id === id),
    new T.Plane(),
  )
  const layers = modelLayers(b)
  for (const { state: s, label } of steps) {
    const state = { ...initialModelView, ...s }
    const visible = b.meshes.filter(
      (m) =>
        partVisible(m.userData.partId, state) &&
        meshAppearance(
          m.userData.partId,
          m.material.userData.external,
          state,
          layers,
        ).visible,
    )
    assert.ok(
      visible.some((m) => m.userData.partId === s.selected),
      id + ' ' + label,
    )
    assert.ok(
      visible.every((m) => !m.material.userData.external),
      id + ' ' + label + ' covered',
    )
    if (s.isolated) {
      assert.ok(
        visible.every((m) => m.userData.partId === s.selected),
        id + ' ' + label + ' not isolated',
      )
      if (layers.outer.includes(s.selected)) {
        const all = b.meshes.filter((m) => m.userData.partId === s.selected)
        assert.ok(visible.length < all.length)
        const xray = { ...state, mode: 'xray' }
        for (const m of all) {
          const appearance = meshAppearance(
            s.selected,
            m.material.userData.external,
            xray,
            layers,
          )
          assert.equal(appearance.visible, true)
          assert.equal(appearance.transparent, !!m.material.userData.external)
        }
        mixed++
        excluded += all.length - visible.length
      }
    }
    if (id === 'zhurong' && s.selected === 'roper-high') {
      assert.ok(visible.some((m) => m.name.includes('CH2-crossed-taper-a')))
      assert.ok(visible.some((m) => m.name.includes('CH2-crossed-taper-b')))
      assert.ok(!visible.some((m) => m.name.includes('shroud')))
    }
    if (id === 'zhurong' && s.selected === 'thermal')
      assert.ok(visible.some((m) => m.name.includes('embedded-PCM')))
    tested++
  }
  const onlyShell = layers.outer.find((p) => !layers.inner.includes(p))
  if (onlyShell) {
    const v = {
      ...initialModelView,
      selected: onlyShell,
      isolated: true,
      mode: 'internal',
    }
    assert.equal(layerSettings(v, layers).canReveal, false)
    assert.ok(meshAppearance(v.selected, true, v, layers).visible)
  }
}
assert.ok(tested >= 30)
assert.ok(mixed >= 6)
console.log('PASS: internal layers visible and exposed.', {
  tested,
  mixed,
  excluded,
})
