import * as THREE from 'three'
import sharp from 'sharp'

const viewpoints = {
  'osiris-rex': [1.65, 1.72, 1.18],
  dawn: [0.48, 1.28, 1.82],
  juno: [0.44, 2.8, 1.4],
  kepler: [1.12, 1.23, 2.54],
  lucy: [0.54, 2.1, 1.35],
  insight: [0.68, 1.68, 2.03],
}

// Drawing from the exported mesh keeps the thumbnail, internal assemblies
// and part picker in register. A depth buffer resolves PV cells above their
// supporting honeycomb instead of relying on triangle centroid ordering.
export async function writeScienceFlightPortrait(built, id, filename) {
  const view = viewpoints[id]
  if (!view) return false

  const width = 1120,
    height = 896
  const eye = new THREE.Vector3(...view).normalize()
  const horizontal = new THREE.Vector3(0, 1, 0).cross(eye).normalize()
  const vertical = eye.clone().cross(horizontal).normalize()
  const key = new THREE.Vector3(-0.44, 0.88, 0.64).normalize()
  const fill = new THREE.Vector3(0.72, 0.26, -0.88).normalize()
  const rim = new THREE.Vector3(-0.65, 0.58, -0.68).normalize()
  const halfVector = key.clone().add(eye).normalize()
  const world = new THREE.Vector3(),
    normal = new THREE.Vector3()
  const xminmax = [Infinity, -Infinity],
    yminmax = [Infinity, -Infinity]
  built.root.updateMatrixWorld(true)

  const meshes = built.meshes
    .filter((m) => m.userData.layer !== 'internal')
    .map((mesh) => {
      const geometry = mesh.geometry,
        position = geometry.getAttribute('position')
      const normals = geometry.getAttribute('normal'),
        normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld)
      const points = new Float32Array(position.count * 3),
        worldNormals = new Float32Array(position.count * 3)
      for (let i = 0; i < position.count; i++) {
        world.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld)
        const x = world.dot(horizontal),
          y = world.dot(vertical)
        points.set([x, y, world.dot(eye)], i * 3)
        xminmax[0] = Math.min(xminmax[0], x)
        xminmax[1] = Math.max(xminmax[1], x)
        yminmax[0] = Math.min(yminmax[0], y)
        yminmax[1] = Math.max(yminmax[1], y)
        normal.fromBufferAttribute(normals, i).applyNormalMatrix(normalMatrix)
        worldNormals.set(normal.toArray(), i * 3)
      }
      return { mesh, points, normals: worldNormals }
    })
  const scale = Math.min(
    (width * 0.89) / (xminmax[1] - xminmax[0]),
    (height * 0.81) / (yminmax[1] - yminmax[0]),
  )
  const cx = (xminmax[1] + xminmax[0]) / 2,
    cy = (yminmax[1] + yminmax[0]) / 2
  const rgb = Buffer.alloc(width * height * 3),
    depth = new Float32Array(width * height).fill(-Infinity)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const falloff = Math.max(0, 1 - 1.55 * ((x / width - 0.51) ** 2 + (y / height - 0.44) ** 2))
      const l = Math.round(7 * falloff),
        p = (y * width + x) * 3
      rgb[p] = 7 + l
      rgb[p + 1] = 17 + l
      rgb[p + 2] = 31 + l * 2
    }

  const shade = new THREE.Color()
  for (const { mesh, points, normals } of meshes) {
    for (let i = 0; i < points.length; i += 3) {
      points[i] = width / 2 + (points[i] - cx) * scale
      points[i + 1] = height / 2 - (points[i + 1] - cy) * scale
    }
    const index = mesh.geometry.index?.array,
      faces = index?.length ?? points.length / 3
    for (let f = 0; f < faces; f += 3) {
      const a = (index ? index[f] : f) * 3,
        b = (index ? index[f + 1] : f + 1) * 3,
        c = (index ? index[f + 2] : f + 2) * 3
      const ax = points[a],
        ay = points[a + 1],
        az = points[a + 2]
      const bx = points[b],
        by = points[b + 1],
        bz = points[b + 2]
      const dx = points[c],
        dy = points[c + 1],
        dz = points[c + 2]
      const area = (by - dy) * (ax - dx) + (dx - bx) * (ay - dy)
      if (Math.abs(area) < 1e-5) continue
      normal
        .set(
          normals[a] + normals[b] + normals[c],
          normals[a + 1] + normals[b + 1] + normals[c + 1],
          normals[a + 2] + normals[b + 2] + normals[c + 2],
        )
        .normalize()
      if (normal.dot(eye) < 0) normal.negate()
      const diffuse = 0.42 + 0.75 * Math.max(0, normal.dot(key)) + 0.19 * Math.max(0, normal.dot(fill))
      const spec = 0.13 * Math.max(0, normal.dot(halfVector)) ** 18 * mesh.material.metalness
      const edge = 0.16 * Math.max(0, normal.dot(rim)) * (1 - Math.max(0, normal.dot(eye))) ** 2
      shade.copy(mesh.material.color).multiplyScalar(diffuse)
      shade.r += spec + 0.26 * edge
      shade.g += spec + 0.54 * edge
      shade.b += spec + edge
      const color = shade.getHex(),
        red = (color >> 16) & 255,
        green = (color >> 8) & 255,
        blue = color & 255
      const left = Math.max(0, Math.floor(Math.min(ax, bx, dx))),
        right = Math.min(width - 1, Math.ceil(Math.max(ax, bx, dx)))
      const top = Math.max(0, Math.floor(Math.min(ay, by, dy))),
        bottom = Math.min(height - 1, Math.ceil(Math.max(ay, by, dy)))
      for (let y = top; y <= bottom; y++)
        for (let x = left; x <= right; x++) {
          const u = ((by - dy) * (x + 0.5 - dx) + (dx - bx) * (y + 0.5 - dy)) / area
          const v = ((dy - ay) * (x + 0.5 - dx) + (ax - dx) * (y + 0.5 - dy)) / area
          if (u < -0.00001 || v < -0.00001 || u + v > 1.00001) continue
          const z = dz + u * (az - dz) + v * (bz - dz),
            n = y * width + x
          if (z < depth[n]) continue
          depth[n] = z
          rgb[n * 3] = red
          rgb[n * 3 + 1] = green
          rgb[n * 3 + 2] = blue
        }
    }
  }
  await sharp(rgb, { raw: { width, height, channels: 3 } })
    .resize(800, 640)
    .webp({ quality: 91 })
    .toFile(filename)
  return true
}
