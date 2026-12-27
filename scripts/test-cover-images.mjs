import assert from 'node:assert/strict'
import fs from 'node:fs'
import sharp from 'sharp'
import { createHash } from 'node:crypto'
const path = 'public/images/plates/'
const checks = 'research/cover-images.json'
const write = process.argv.includes('--write')
const hashes = {}
const sha = (b) => createHash('sha256').update(b).digest('hex')
let original = 0,
  small = 0,
  thumbs = 0
for (const stage of ['cruise', 'capture', 'mio', 'separated']) {
  const data = fs.readFileSync(path + stage + '.webp')
  const meta = await sharp(data).metadata()
  assert.equal(meta.width, 1536)
  assert.equal(meta.height, 1024)
  original += data.length
  hashes[stage] = sha(data)
  for (const width of [192, 672]) {
    const file = stage + '-' + width + '.webp'
    if (write)
      await sharp(data)
        .resize({ width })
        .webp({ quality: width === 192 ? 71 : 87, alphaQuality: 92, effort: 6 })
        .toFile(path + file)
    const copy = fs.readFileSync(path + file)
    const m = await sharp(copy).metadata()
    assert.equal(m.width, width)
    assert.equal(m.height, (width * 2) / 3)
    assert.equal(m.hasAlpha, meta.hasAlpha)
    if (width === 192) {
      assert.ok(copy.length < 12000)
      thumbs += copy.length
    } else {
      assert.ok(copy.length < data.length)
      small += copy.length
    }
    hashes[file] = sha(copy)
  }
}
if (write) fs.writeFileSync(checks, JSON.stringify(hashes, null, 2) + '\n')
else assert.deepEqual(hashes, JSON.parse(fs.readFileSync(checks, 'utf8')))
console.log('PASS Mercury configuration plates', { original, small, thumbs })
