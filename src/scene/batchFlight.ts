import * as T from 'three'

/** The catalogue needs per-part materials for inspection. In flight, only a few
 * rigid frames move. Bake each vertex into the nearest one, retaining
 * front/back winding, smooth normals, linear colour and surface finish. */
export function batchFlight(root: T.Object3D, joints: T.Object3D[]) {
  type Layer = {
    pos: number[]
    norm: number[]
    color: number[]
    idx: number[]
    mat: T.MeshStandardMaterial
  }
  const batches = new Map<T.Object3D, Map<string, Layer>>()
  const objects: T.Mesh[] = [],
    materials = new Set<T.Material>(),
    geos = new Set<T.BufferGeometry>()
  const owners = [root, ...joints]
  const cat = (_m: T.Object3D) => owners.find((o) => o === _m)
  root.updateWorldMatrix(true, true)
  const point = new T.Vector3(),
    norm = new T.Vector3()
  root.traverse((node) => {
    const mesh = node as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
    if (!mesh.isMesh) return
    objects.push(mesh)
    const { geometry: g, material: m } = mesh
    materials.add(m)
    geos.add(g)
    let frame: T.Object3D = mesh.parent!
    while (!cat(frame)) frame = frame.parent!
    if (!batches.has(frame)) batches.set(frame, new Map())
    const layers = batches.get(frame)!
    const signature = [m.metalness, m.roughness, m.side].join()
    if (!layers.has(signature)) {
      const mat = new T.MeshStandardMaterial({
        vertexColors: true,
        side: m.side,
        roughness: m.roughness,
        metalness: m.metalness,
      })
      layers.set(signature, { pos: [], norm: [], color: [], idx: [], mat })
    }
    const { pos, norm: n, color, idx } = layers.get(signature)!
    const local = frame.matrixWorld.clone().invert().multiply(mesh.matrixWorld)
    const normals = new T.Matrix3().getNormalMatrix(local)
    if (local.determinant() <= 0) throw new Error('存在未处理的反向面')
    const base = pos.length / 3
    for (let i = 0; i < g.attributes.position.count; i++) {
      point.fromBufferAttribute(g.attributes.position, i).applyMatrix4(local)
      norm
        .fromBufferAttribute(g.attributes.normal, i)
        .applyNormalMatrix(normals)
      pos.push(point.x, point.y, point.z)
      n.push(norm.x, norm.y, norm.z)
      color.push(m.color.r, m.color.g, m.color.b)
    }
    const count = g.index ? g.index.count : g.attributes.position.count
    for (let i = 0; i < count; i++)
      idx.push(base + (g.index ? g.index.getX(i) : i))
  })
  for (const mesh of objects) mesh.removeFromParent()
  for (const mat of materials) mat.dispose()
  for (const g of geos) g.dispose()
  let calls = 0
  for (const [frame, layers] of batches) {
    for (const { pos, norm, color, idx, mat } of layers.values()) {
      const batch = new T.BufferGeometry()
      batch.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      batch.setAttribute('normal', new T.Float32BufferAttribute(norm, 3))
      batch.setAttribute('color', new T.Float32BufferAttribute(color, 3))
      batch.setIndex(idx)
      frame.add(new T.Mesh(batch, mat))
      calls++
    }
  }
  return calls
}
