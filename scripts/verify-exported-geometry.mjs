import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'

const near = (a, b) => {
  if (!(Math.abs(a - b) < 1e-5)) assert.fail(a + ' vs ' + b)
}
export function verifyExportedGeometry(v, model) {
  model.root.updateMatrixWorld(true)
  // The downloadable GLB must represent this same pose. Compare the local
  // transforms and vertices in tree order, including subassemblies that share
  // repeated names, without relying on an export timestamp or file size.
  const file = readFileSync(
    new URL('../public/models/' + v.id + '.glb', import.meta.url),
  )
  const jsonEnd = 20 + file.readUInt32LE(12)
  assert.equal(file.readUInt32LE(8), file.length)
  const gltf = JSON.parse(file.subarray(20, jsonEnd).toString('utf8'))
  const bin = jsonEnd + 8
  assert.equal(file.toString('ascii', 0, 4), 'glTF')
  assert.equal(file.toString('ascii', jsonEnd + 4, bin), 'BIN\0')
  const rootIndex = gltf.scenes[gltf.scene].nodes[0]
  assert.equal(gltf.nodes[rootIndex].extras.physicalScaleKnown, false)
  assert.deepEqual(gltf.nodes[rootIndex].extras.modelMetadata, v.model)
  function compareNode(object, nodeIndex) {
    const node = gltf.nodes[nodeIndex]
    if (object !== model.root) assert.equal(node.name ?? '', object.name)
    const matrix = node.matrix ?? new THREE.Matrix4().elements
    object.matrix.elements.forEach((val, i) => near(val, matrix[i]))
    if (object.isMesh) {
      assert.equal(node.extras.partId, object.userData.partId)
      const prim = gltf.meshes[node.mesh].primitives[0]
      const attr = gltf.accessors[prim.attributes.POSITION]
      const view = gltf.bufferViews[attr.bufferView]
      assert.equal(attr.componentType, 5126)
      assert.equal(attr.type, 'VEC3')
      if (prim.indices != null) {
        const seq = gltf.accessors[prim.indices],
          buf = gltf.bufferViews[seq.bufferView],
          idx = object.geometry.index
        assert.ok(idx)
        assert.equal(seq.count, idx.count)
        assert.ok([5121, 5123, 5125].includes(seq.componentType))
        const bytes = { 5121: 1, 5123: 2, 5125: 4 }[seq.componentType],
          data = bin + (buf.byteOffset || 0) + (seq.byteOffset || 0)
        for (let j = 0; j < idx.count; j++)
          assert.equal(
            file.readUIntLE(data + j * (buf.byteStride ?? bytes), bytes),
            idx.getX(j),
          )
      } else assert.equal(object.geometry.index, null)
      const vertices = object.geometry.getAttribute('position')
      assert.equal(attr.count, vertices.count)
      const offset = bin + (view.byteOffset ?? 0) + (attr.byteOffset ?? 0)
      for (let j = 0; j < vertices.count; j++) {
        const p = offset + (view.byteStride ?? 12) * j
        for (let k = 0; k < 3; k++)
          near(file.readFloatLE(p + 4 * k), vertices.array[3 * j + k])
      }
    }
    assert.equal(node.children?.length ?? 0, object.children.length)
    object.children.forEach((child, i) => compareNode(child, node.children[i]))
  }
  compareNode(model.root, rootIndex)
}
