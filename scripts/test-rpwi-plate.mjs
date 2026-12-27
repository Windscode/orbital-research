import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import * as T from 'three'
import { loadTypeScript } from './load-typescript.mjs'
import { buildVehicleModel } from './model-workshop.mjs'
import { verifyExportedGeometry } from './verify-exported-geometry.mjs'
import { measureFootprint } from './model-visibility-raster.mjs'

const read = (name) => JSON.parse(readFileSync(name, 'utf8'))
const view = read('research/rpwi-view-v29.json')
const { juiceSensorsMm } = loadTypeScript('src/juice/reference.ts')
const { marks } = loadTypeScript('src/rpwi/plate.ts')
const craft = read('research/vehicles.json').find((v) => v.id === 'juice')
const model = buildVehicleModel(craft)
verifyExportedGeometry(craft, model)
model.root.position.set(0, 0, 0)
model.root.updateMatrixWorld(true)
const near = (x, y, t = 2e-6) => assert(Math.abs(x - y) < t, x + ' vs ' + y)
const vec = (a) => new T.Vector3().fromArray(a)
const {
  data,
  info: { width, height },
} = await sharp('public/images/rpwi-v29/juice.webp')
  .extractChannel('alpha')
  .raw()
  .toBuffer({ resolveWithObject: true })
assert.equal(width, 1520)
assert.equal(height, 1080)
const half = view.width / 2,
  vertical = (half * height) / width
const camera = new T.OrthographicCamera(
  -half,
  half,
  vertical,
  -vertical,
  0.01,
  100,
)
const eye = vec(view.eye),
  right = vec(view.right),
  center = vec(view.center)
near(eye.length(), 1)
near(right.length(), 1)
near(eye.dot(right), 0)
camera.up.crossVectors(eye, right)
camera.position.copy(center).addScaledVector(eye, view.width * 2.5)
camera.lookAt(center)
camera.updateMatrixWorld(true)
for (const [k, [x, y]] of marks.entries()) {
  const id = 'LP' + (k + 1)
  const o = model.meshes.find((m) => m.name === 'langmuir-' + id)
  assert.equal(o.userData.partId, 'langmuir')
  const box = new T.Box3().setFromObject(o, true)
  const p = box.getCenter(new T.Vector3())
  const [a, b, c] = juiceSensorsMm[id]
  near(p.distanceTo(new T.Vector3(b, -a, c).multiplyScalar(0.001)), 0)
  for (const s of box.getSize(new T.Vector3()).toArray()) near(s, 0.1)
  p.project(camera)
  near(((1 + p.x) * width) / 2, x * 2, 0.0001)
  near(((1 - p.y) * height) / 2, y * 2, 0.0001)
  assert(x > 95 && y > 90 && x < 665 && y < 450)
  for (let dx = -2; dx <= 2; dx++)
    for (let dy = -2; dy <= 2; dy++)
      assert(
        data[(Math.floor(2 * y) + dy) * width + Math.floor(2 * x) + dx] > 220,
        id + ' missing from plate',
      )
}
// Compare every pixel of the Cycles plate with a JS rasterization of the
// browser geometry. Ignore lighting and the antialiasing of subpixel edges.
const mask = new Uint8Array(width * height)
const { surfaces } = measureFootprint(
  model.meshes.map((mesh) => ({ mesh })),
  camera,
  width,
  height,
  () => true,
  mask,
)
let overlap = 0,
  union = 0
for (let i = 0; i < data.length; i++) {
  const hit = data[i] >= 128
  if (hit || mask[i]) union++
  if (hit && mask[i]) overlap++
}
const iou = overlap / union
const visible = model.meshes
  .filter((m) => m.name.startsWith('langmuir-LP'))
  .map((mesh) => surfaces.get(mesh) ?? 0)
console.log('RPWI GLB and plate', { overlap, union, iou, visible })
assert(union > 100000 && iou > 0.985)
assert.equal(visible.length, 4)
assert(visible.every((n) => n >= 40))
