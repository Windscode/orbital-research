import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
import { loadTypeScript as load } from './load-typescript.mjs'
const L = load('src/eclipse/landing.ts'),
  R = load('src/eclipse/view.ts')
const { archiveRoute, archiveResults, archiveOrder } = load(
  'src/missionArchive/archive.ts',
)
const { guideFor } = load('src/missionArchive/guide.ts')
const catalogue = JSON.parse(readFileSync('research/media-lroc-v28.json'))
const plates = archiveOrder(catalogue)
const d = L.readSite(
  JSON.parse(readFileSync('public/data/eclipse/landing.json')),
)
const map = []
for (const item of plates) {
  const route = archiveRoute(
    '#/images?collection=moon&image=' + item.id + '&q=M1495619099LR',
  )
  assert.equal(archiveResults(plates, route).item?.id, item.id)
  const view = R.parseView(item.studyHref)
  assert.equal(R.viewHref(view), item.studyHref)
  assert.equal(item.capturedOn, '2025-03-03')
  assert.equal(item.publishedOn, '2025-03-07')
  assert.ok(item.credit.includes('NASA/GSFC/Intuitive Machines'))
  assert.ok(item.rightsUrl.startsWith('https://www.lroc.im-ldi.com/'))
  const thumb = readFileSync('public' + item.thumbnail)
  const im = await sharp(thumb).metadata()
  assert.equal(im.width, im.height)
  assert.equal(im.format, 'webp')
  assert.ok(thumb.length < 24000)
  const img = await sharp('public' + item.src)
    .greyscale()
    .raw()
    .toBuffer()
  assert.equal(img.length, 1100 * 1100)
  map.push(img)
  const points = guideFor(item.id)
  assert.equal(points.length, 3)
  for (const [i, [x, y, title, text]] of points.entries()) {
    assert.ok(x > 0 && x < 100 && y > 0 && y < 100 && title && text)
    for (const [a, b] of points.slice(0, i))
      assert.ok(
        (Math.max(Math.abs(a - x), Math.abs(b - y)) * 280 * 9) / 1600 >= 44,
      )
  }
}
const [overview, local] = map
for (const camera of d.frames) {
  assert.deepEqual(camera.times, [
    '2025-03-03T05:30:32.316000Z',
    '2025-03-03T05:30:59.427000Z',
  ])
  assert.ok(
    camera.url.endsWith(
      camera.id.includes('9099rc') ? '9099RC.xml' : '9099LC.xml',
    ),
  )
}
assert.equal(d.solar[1].utc, '2025-03-03T05:30:45.871500Z')
const predicted = L.poleShade(d, 20)
assert.equal(predicted.az.toFixed(3), '95.081')
assert.equal(predicted.alt.toFixed(3), '13.508')
assert.equal(predicted.bearing.toFixed(3), '275.081')
assert.equal(predicted.metres.toFixed(3), '8.325')
for (let h = 5; h <= 40; h++) {
  const p = L.poleShade(d, h)
  assert.ok(p.tx > 0 && p.ty > 0 && p.tx < p.sx && p.ty < p.sy)
  const limit = (h * 0.1) / Math.tan((p.alt * Math.PI) / 180)
  assert.ok(
    Math.abs((Math.hypot(p.sx - p.tx, p.sy - p.ty) * 1040) / 1100 - limit) <
      1e-9,
  )
}
assert.equal(L.sampleAt(d, 550, 550), 253)
assert.equal(L.sampleAt(d, 543, 549), 0)
for (let x = L.lo; x <= L.hi; x++)
  for (let y = L.lo; y <= L.hi; y++) {
    assert.equal(L.sampleAt(d, x, y), local[y * 1100 + x])
  }
for (const look of ['region', 'site', 'shadow']) {
  const st = { ...R.baseline, look, line: 549, column: 543, mast: 24 }
  assert.deepEqual(R.parseView(R.viewHref(st)), st)
}
assert.deepEqual(R.parseView(R.href + '&look=../&column=9000&line=-7&mast=0'), {
  ...R.baseline,
  column: L.hi,
  line: L.lo,
  mast: 5,
})
assert.deepEqual(L.locationOnPlate(0, 0, d), [128, -3])
assert.deepEqual(L.locationOnPlate(1100, 1100, d), [403, 272])
// Local verification independent of the full-image FFT. Recompute the
// unpadded box means and normalized sums at each peak and its 8 neighbours.
function ncc(x, y, n, dx, dy) {
  let sx = 0,
    sy = 0,
    sxx = 0,
    syy = 0,
    sxy = 0
  for (let j = y; j < y + n; j++)
    for (let i = x; i < x + n; i++) {
      const a = overview[(j + dy) * 1100 + i + dx]
      let b = 0
      for (let dj = 0; dj < 4; dj++)
        for (let di = 0; di < 4; di++)
          b += local[(4 * j + dj) * 1100 + 4 * i + di]
      sx += a
      sy += b
      sxx += a * a
      syy += b * b
      sxy += a * b
    }
  const N = n * n
  return (
    (N * sxy - sx * sy) / Math.sqrt((N * sxx - sx * sx) * (N * syy - sy * sy))
  )
}
for (const [x, y, n, dx, dy, score] of d.fits) {
  const measured = ncc(x, y, n, dx, dy)
  assert.ok(Math.abs(score - measured) < 5e-8)
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++)
      if (i || j) assert.ok(measured > ncc(x, y, n, dx + i, dy + j))
}
console.log(
  'PASS LROC landing · 2 labels, 2 gallery views, 4 correlation peaks, 4,096 pixel values, 36 pole heights and three address round trips',
)
