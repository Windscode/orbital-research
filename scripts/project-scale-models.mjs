import { mkdir, readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { fileURLToPath } from 'node:url'
import { Color, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
const destination = new URL('../public/images/scale-v24/', import.meta.url)
const specs = JSON.parse(
  await readFile(new URL('../research/fleet-scale-v24.json', import.meta.url), 'utf8'),
)
await mkdir(destination, { recursive: true })
for (const spec of specs) {
  const input = await readFile(new URL('../public/models/' + spec.id + '.glb', import.meta.url))
  const { scene } = await new GLTFLoader().parseAsync(
    input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength),
    '',
  )
  scene.updateMatrixWorld(true)
  const faces = []
  let left = Infinity,
    right = -Infinity,
    near = Infinity,
    far = -Infinity
  const light = new Vector3(-0.35, 0.9, -0.25).normalize()
  scene.traverse((mesh) => {
    if (!mesh.isMesh || mesh.userData.layer === 'internal') return
    const g = mesh.geometry,
      positions = g.attributes.position,
      index = g.index
    const pts = Array.from({ length: positions.count }, (_, i) =>
      new Vector3().fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld),
    )
    for (const p of pts) {
      left = Math.min(left, p.x)
      right = Math.max(right, p.x)
      near = Math.min(near, p.z)
      far = Math.max(far, p.z)
    }
    const color = mesh.material?.color || new Color(0x9ea4a5)
    for (let i = 0; i < (index?.count ?? pts.length); i += 3) {
      const v = [0, 1, 2].map((k) => pts[index ? index.getX(i + k) : i + k])
      const normal = new Vector3()
        .subVectors(v[1], v[0])
        .cross(new Vector3().subVectors(v[2], v[0]))
      if (Math.abs(normal.y) < 1e-10) continue
      const shade = 0.69 + 0.31 * Math.abs(normal.normalize().dot(light))
      faces.push({
        v,
        depth: (v[0].y + v[1].y + v[2].y) / 3,
        fill: color.clone().multiplyScalar(shade).getHexString(),
      })
    }
  })
  if (!Number.isFinite(left) || right <= left || far <= near || !faces.length)
    throw new Error('Empty projection ' + spec.id)
  const width = 1024,
    scale = width / (right - left),
    height = Math.max(1, Math.ceil((far - near) * scale))
  const paint = faces
    .sort((a, b) => a.depth - b.depth)
    .map(({ v, fill }) => {
      const coords = v
        .map((p) => ((p.x - left) * scale).toFixed(2) + ',' + ((p.z - near) * scale).toFixed(2))
        .join(' ')
      return (
        '<polygon points="' +
        coords +
        '" fill="#' +
        fill +
        '" stroke="#' +
        fill +
        '" stroke-width=".38" stroke-linejoin="round"/>'
      )
    })
    .join('')
  const image =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    width +
    '" height="' +
    height +
    '">' +
    paint +
    '</svg>'
  await sharp(Buffer.from(image))
    .webp({ quality: 91, alphaQuality: 100 })
    .toFile(fileURLToPath(new URL(spec.id + '.webp', destination)))
  console.log(
    spec.id,
    width + ' × ' + height,
    'outer model X span',
    (right - left).toFixed(4),
    'calibrated to',
    spec.span,
    'm',
  )
}
