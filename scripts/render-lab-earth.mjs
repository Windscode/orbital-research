/**
 * Orthographic Earth for the coplanar transfer figure.
 * node scripts/render-lab-earth.mjs [CPC.webm] [out.webp]
 * Optional FFMPEG environment variable. The 1 MiB prefix of NASA SVS #4439's
 * WebM contains the complete first frame. Save only the rendered globe.
 */
import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const url =
  'https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004400/a004439/flat_cpc_clouds_2048x1024_p30.webm'
async function prefix() {
  const len = 1024 * 1024
  if (process.argv[2]) return (await readFile(process.argv[2])).subarray(0, len)
  const r = await fetch(url, { headers: { Range: 'bytes=0-' + (len - 1) } })
  if (!r.ok) throw Error(r.status)
  const chunks = []
  let bytes = 0
  for await (const part of r.body) {
    chunks.push(part)
    bytes += part.length
    if (bytes >= len) break
  }
  return Buffer.concat(chunks).subarray(0, len)
}
const hash = (b) => createHash('sha256').update(b).digest('hex')
const cpc = await prefix(),
  map = await readFile('public/images/lab/earth-blue-marble-2004-07.webp')
assert.equal(
  hash(cpc),
  'b3cd9d4e1aee43f28f1d66a475c008ee62aa2c12a2d093154a23fd9bfef605c3',
)
assert.equal(
  hash(map),
  'c35e7cbf1d87b383ed9844a92de9ba0dbaac7a66e7630136ca65211094fe1cbf',
)
const cloud = spawnSync(
  process.env.FFMPEG || 'ffmpeg',
  [
    '-v',
    'error',
    '-i',
    'pipe:0',
    '-frames:v',
    '1',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'gray',
    'pipe:1',
  ],
  { input: cpc, maxBuffer: 4 * 1024 * 1024 },
)
// FFmpeg stops reading as soon as frame 1 is available. The Windows
// writer can receive EOF for the unused tail of the input pipe.
if (
  cloud.status !== 0 ||
  (cloud.error && !['EPIPE', 'EOF'].includes(cloud.error.code))
)
  throw cloud.error ?? Error(cloud.stderr.toString())
const mask = cloud.stdout
assert.equal(mask.length, 2048 * 1024)
const terrain = await sharp(map).removeAlpha().raw().toBuffer()
assert.equal(terrain.length, 4096 * 2048 * 3)
const pi = Math.PI,
  d = pi / 180
const c = Math.cos(18 * d),
  s = Math.sin(18 * d),
  cb = Math.cos(38 * d),
  sb = Math.sin(38 * d)
const N = 1000,
  R = 480
const out = Buffer.alloc(4 * N * N)
const clamp = (x) => Math.min(1, Math.max(0, x))
const tint = [0.2, 0.47, 0.9],
  air = [0.19, 0.4, 0.76],
  light = [0.98, 0.994, 1]
const rgb = (x) => Math.round(255 * clamp(x))
const sun = [-0.78857, 0.53985, 0.25]
const sunLen = Math.hypot(...sun)
const sunDot = (x, y, z) => (x * sun[0] + y * sun[1] + z * sun[2]) / sunLen

function uv(x, y, z) {
  const east = x * c + y * s,
    north = -x * s + y * c
  const lon = 126 * d + Math.atan2(east, z * cb - north * sb)
  const lat = Math.asin(Math.min(1, Math.max(-1, z * sb + north * cb)))
  return [(0.5 + lon / (2 * pi) + 1) % 1, 0.5 - lat / pi]
}
function sample(b, u, v, w, channel = 0, n = 1) {
  const h = w / 2,
    p = u * w - 0.5,
    q = Math.min(h - 1, Math.max(0, v * h - 0.5))
  const x = Math.floor(p),
    y = Math.floor(q),
    fx = p - x,
    fy = q - y
  const a = n * ((x + w) % w) + channel,
    f = n * ((x + w + 1) % w) + channel
  const l = n * w * y,
    m = n * w * Math.min(h - 1, y + 1)
  return (
    (((1 - fx) * b[l + a] + fx * b[l + f]) * (1 - fy) +
      ((1 - fx) * b[m + a] + fx * b[m + f]) * fy) /
    255
  )
}
// A teaching illustration. Luminance stands in for cloud opacity. The apparent
// thickness of the limb, diffuse light and ocean tint are tuned for small screens.
for (let j = 0; j < N; j++)
  for (let i = 0; i < N; i++) {
    const x = (i + 0.5 - N / 2) / R,
      y = -(j + 0.5 - N / 2) / R,
      p = 4 * (i + N * j),
      r = Math.hypot(x, y)
    if (r >= 1) {
      const day = clamp((sunDot(x / r, y / r, 0) + 0.21) * 1.25)
      const alpha =
        (0.15 + 0.8 * day) *
        (0.74 * Math.exp((1 - r) * 260) + 0.25 * Math.exp((1 - r) * 90))
      for (let k = 0; k < 3; k++) out[p + k] = rgb(tint[k] + 0.1)
      out[p + 3] = rgb(alpha)
      continue
    }
    const z = Math.sqrt(1 - r * r)
    const [u, v] = uv(x, y, z)
    const color = Array.from({ length: 3 }, (_, k) =>
      sample(terrain, u, v, 4096, k, 3),
    )
    const sea = clamp(8 * (color[2] - color[0])) * clamp(1.4 - 2 * color[1])
    const fade = clamp((Math.abs(v - 0.5) - 0.21) * 8.35)
    const noMask = fade * fade * (3 - 2 * fade)
    const layer = sample(mask, u, v, 2048)
    const shade = sample(mask, (u + 0.00065) % 1, v + 0.0006, 2048)
    const cloudMix = clamp((layer - 0.022) * 1.87) ** 1.13 * (1 - noMask)
    const shadow = clamp((shade - 0.018) * 1.4) * (1 - noMask)
    const cos = sunDot(x, y, z)
    const sunlight = clamp((cos + 0.085) / 0.18)
    const twilight = sunlight * sunlight * (3 - 2 * sunlight)
    const lambert = Math.sqrt(Math.max(0, cos) + 0.04) * twilight
    const haze = 1 - Math.exp(-0.13 / (z + 0.045))
    const limb = Math.pow(1 - z, 6)
    const day = clamp((cos + 0.19) * 1.42)
    const specular = sea * Math.pow(clamp(2 * z * cos - sun[2] / sunLen), 19)
    for (let k = 0; k < 3; k++) {
      const reflect =
        color[k] * (1.375 - 0.37 * shadow) +
        sea * air[k] * 0.245 +
        specular * 0.33
      const surface =
        (1 - cloudMix) * reflect +
        cloudMix * light[k] * (1.19 + 0.28 * (layer - shade))
      const value =
        surface * (0.037 + lambert) * (1 - 0.53 * haze) +
        air[k] * haze * (0.05 + 0.93 * day) +
        (0.15 + day) * limb * tint[k] * 0.76 +
        [0.015, 0.029, 0.048][k]
      out[p + k] = rgb(value)
    }
    out[p + 3] = 255
  }
const webp = await sharp(out, { raw: { width: N, height: N, channels: 4 } })
  .webp({ quality: 94, alphaQuality: 96, effort: 6 })
  .toBuffer()
await writeFile(
  process.argv[3] || 'public/images/lab/transfer-earth.webp',
  webp,
)
console.log('Earth · 0.48 of frame width per radius,', webp.length, 'bytes')
