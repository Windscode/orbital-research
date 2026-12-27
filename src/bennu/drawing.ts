import * as T from 'three'
import {
  osirisAnchors,
  osirisToBennu,
  applyOsirisPose,
  type OsirisPose,
} from '../osirisPose'
import { OSIRIS_SCALE } from '../asteroids/osirisFrames'
import { batchFlight } from '../scene/batchFlight'
import { fieldEdge, type Sensor, type Site, type Pixel } from './site'

/** Units throughout: IAU_BENNU in metres. Remove the GLB's framing only.
 * A loaded arm is already in sampling configuration, with no spring motion. */
export function spacecraft(root: T.Object3D) {
  const shift = osirisAnchors().com.negate()
  root.position.copy(shift)
  const stages = ['py', 'ny'].flatMap((side) =>
    ['inner', 'outer'].map((g) => {
      const obj = root.getObjectByName('orx-' + side + '-' + g)
      if (!obj) throw Error('缺少太阳翼转轴')
      return obj
    }),
  )
  const batches = batchFlight(root, stages)
  root.traverse((m) => {
    if (m instanceof T.Mesh) {
      m.castShadow = true
      m.receiveShadow = true
    }
  })
  const group = new T.Group()
  group.add(root)
  group.scale.setScalar(1 / OSIRIS_SCALE)
  return {
    group,
    batches,
    update(pose: OsirisPose) {
      group.position.fromArray(pose.positionM)
      group.quaternion.copy(osirisToBennu(pose))
      applyOsirisPose(root, pose)
    },
    locate(vector: T.Vector3) {
      return root.localToWorld(vector.clone())
    },
  }
}

export function localSurface(site: Site) {
  const n = site.size,
    count = n * n
  const pos = new Float32Array(count * 3),
    index = new Uint32Array(6 * (n - 1) ** 2),
    colors = new Float32Array(count * 3)
  const p = new T.Vector3(),
    height = new Float32Array(count)
  let at = 0
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = i + j * n
      site.node(i, j, p).toArray(pos, 3 * k)
      height[k] = p.dot(site.axis)
      if (i < n - 1 && j < n - 1) {
        index[at++] = k
        index[at++] = k + n
        index[at++] = k + 1
        index[at++] = k + 1
        index[at++] = k + n
        index[at++] = k + n + 1
      }
    }
  // Relief shading from neighbouring geometry. No image intensities enter
  // this layer, so that the camera view remains an independent comparison.
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = i + j * n
      let concave = 0
      for (const r of [2, 6, 16]) {
        if (i < r || j < r || i >= n - r || j >= n - r) continue
        const h =
          (height[k + r] +
            height[k - r] +
            height[k + n * r] +
            height[k - n * r]) *
          0.25
        concave += (h - height[k]) / (r * 0.05)
      }
      const value = T.MathUtils.clamp(0.255 - concave * 0.164, 0.073, 0.41)
      colors[3 * k] = value * 0.98
      colors[3 * k + 1] = value
      colors[3 * k + 2] = value * 1.04
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(pos, 3))
  g.setIndex(new T.BufferAttribute(index, 1))
  g.setAttribute('color', new T.BufferAttribute(colors, 3))
  g.computeVertexNormals()
  const ground = new T.Mesh(
    g,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  )
  ground.receiveShadow = true
  return ground
}

export function rays() {
  const group = new T.Group()
  const make = (color: string, opacity: number, edgeCount: number) => {
    const geometry = new T.BufferGeometry()
    const points = new T.BufferAttribute(new Float32Array(edgeCount * 6), 3)
    geometry.setAttribute('position', points)
    const line = new T.LineSegments(
      geometry,
      new T.LineBasicMaterial({
        color,
        transparent: true,
        opacity,
        toneMapped: false,
        depthTest: false,
        depthWrite: false,
      }),
    )
    line.frustumCulled = false
    line.renderOrder = 10
    group.add(line)
    return (segments: [T.Vector3, T.Vector3][]) => {
      let i = 0
      for (const pair of segments)
        for (const p of pair) points.setXYZ(i++, p.x, p.y, p.z)
      points.needsUpdate = true
      geometry.setDrawRange(0, i)
    }
  }
  const setField = make('#87dfef', 0.69, 120)
  const setAxis = make('#ffad64', 0.96, 1)
  const dot = new T.Mesh(
    new T.SphereGeometry(0.027, 14, 8),
    new T.MeshBasicMaterial({
      color: 0xff9b48,
      toneMapped: false,
      depthTest: false,
      transparent: true,
      depthWrite: false,
    }),
  )
  dot.renderOrder = 11
  group.add(dot)
  function update(
    camera: Sensor,
    site: Site,
    pixel: Pixel,
    view: 'image' | 'outside',
  ) {
    const hit = site.hit(camera.ray(pixel))
    dot.visible = !!hit
    if (hit) dot.position.copy(hit.point)
    if (view === 'image') {
      setField([])
      setAxis([])
      dot.scale.setScalar((hit?.range ?? 3) * 0.092)
      return
    }
    dot.scale.setScalar(Math.max(1, (hit?.range ?? 3) * 0.39))
    setAxis(hit ? [[camera.origin, hit.point]] : [])
    const edges = fieldEdge(camera, site)
    const list: [T.Vector3, T.Vector3][] = []
    edges.forEach((p, i) => {
      const b = edges[(i + 1) % edges.length]
      if (p && b) list.push([p, b])
      if (i % 24 === 0 && p) list.push([camera.origin, p])
    })
    setField(list)
  }
  return { group, update }
}
