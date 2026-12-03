import { readFile, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
const data = JSON.parse(
  await readFile(
    new URL('../public/data/software-v25/gaia-field.json', import.meta.url),
    'utf8',
  ),
)
const out = new URL('../public/images/software-v25/', import.meta.url)
await mkdir(out, { recursive: true })
const radius = 286,
  x0 = 380,
  y0 = 300
const circles = data.stars
  .map((s) => {
    const x =
      x0 -
      (((s.ra - data.center.ra) * Math.cos((data.center.dec * Math.PI) / 180)) /
        data.center.radiusDeg) *
        radius
    const y = y0 - ((s.dec - data.center.dec) / data.center.radiusDeg) * radius
    const r = Math.max(1.1, (19.5 - s.g) * 0.55)
    const near =
      s.pmra != null &&
      s.pmdec != null &&
      Math.hypot(
        s.pmra - data.motionCenter.pmra,
        s.pmdec - data.motionCenter.pmdec,
      ) <= 1
    return (
      '<circle cx="' +
      x.toFixed(2) +
      '" cy="' +
      y.toFixed(2) +
      '" r="' +
      r.toFixed(2) +
      '" fill="' +
      (near ? '#ffbe87' : '#9dbec9') +
      '"/>'
    )
  })
  .join('')
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="760" height="600"><rect width="760" height="600" fill="#142331"/><g stroke="#3b5260" fill="none"><circle cx="380" cy="300" r="286"/><path d="M94 300H666 M380 14V586" stroke-dasharray="4 7"/></g>' +
  circles +
  '</svg>'
await sharp(Buffer.from(svg))
  .webp({ quality: 91 })
  .toFile(fileURLToPath(new URL('m67-field.webp', out)))
