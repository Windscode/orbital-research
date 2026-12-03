import { readFile, writeFile } from 'node:fs/promises'
import sharp from 'sharp'
import { fileURLToPath } from 'node:url'
const root = new URL('../', import.meta.url)
const { rows } = JSON.parse(
  await readFile(
    new URL('public/data/saturn-rings-v25/samples.json', root),
    'utf8',
  ),
)
const width = 1426,
  rgba = Buffer.alloc(width * 3)
for (let i = 0; i < width; i++) {
  const block = rows.slice(i * 5, i * 5 + 5)
  const average = block.reduce((sum, row) => sum + row[3], 0) / block.length
  const tone = Math.min(1, Math.max(0, average))
  for (let c = 0; c < 3; c++)
    rgba[i * 3 + c] = Math.round([21, 30, 41][c] + tone * [215, 172, 115][c])
}
await sharp(rgba, { raw: { width, height: 1, channels: 3 } })
  .resize(width, 70, { kernel: 'nearest', fit: 'fill' })
  .webp({ lossless: true })
  .toFile(
    fileURLToPath(new URL('public/images/saturn-v25/rss-x-strip.webp', root)),
  )
const positions = [80000, 107000, 120000, 125000, 133600]
const points = rows.filter(
  (r, i) => i % 35 === 0 || i === rows.length - 1 || positions.includes(r[0]),
)
await writeFile(
  new URL('research/ring-foundation-v25.json', root),
  JSON.stringify({ limits: [rows[0][0], rows.at(-1)[0]], points }, null, 0) +
    '\n',
)
