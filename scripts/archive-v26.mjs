/**
 * node scripts/archive-v26.mjs                         Offline integrity + URL state.
 * node scripts/archive-v26.mjs --verify-originals      Also transcode from agency downloads in memory.
 * node scripts/archive-v26.mjs --originals=DIR         Same, using source filenames in a local directory.
 * Add --restore to recreate missing v26 WebPs only. Never replaces existing or shared files.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { loadTypeScript } from './load-typescript.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const get = async file => JSON.parse(await readFile(path.join(root, 'research', file), 'utf8'))
const editions = (await readdir(path.join(root, 'research'))).filter(f => /^media-[a-z0-9-]+\.json$/.test(f))
const manifest = await get('media-mission-archive-v26.json')
const flags = process.argv.slice(2)
const restore = flags.includes('--restore')
const sources = flags.find(f => f.startsWith('--originals='))?.slice('--originals='.length)
const verifyOriginals = Boolean(sources || flags.includes('--verify-originals'))
assert.ok(!restore || verifyOriginals, 'Supply --verify-originals or --originals=DIR for --restore')
const folder = '/images/mission-archive-v26/'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const option = { failOn: 'warning' }
const files = new Set()
let size = 0

// Read only EXIF DateTimeOriginal (0x9003). File modification dates do not date exposures.
function exifDay(exif) {
  assert.equal(exif.toString('ascii', 0, 4), 'Exif')
  const tiff = exif.subarray(6)
  const le = tiff.toString('ascii', 0, 2) === 'II'
  const word = offset => le ? tiff.readUInt16LE(offset) : tiff.readUInt16BE(offset)
  const pointer = offset => le ? tiff.readUInt32LE(offset) : tiff.readUInt32BE(offset)
  const field = (directory, tag) => {
    const count = word(directory)
    for (let n = 0; n < count; ++n) {
      const row = directory + 2 + 12 * n
      if (word(row) === tag) return pointer(row + 8)
    }
    throw new Error('Missing EXIF field ' + tag.toString(16))
  }
  const start = field(field(pointer(4), 0x8769), 0x9003)
  return tiff.toString('ascii', start, start + 10).replaceAll(':', '-')
}

async function original(row) {
  const url = new URL(row.assetUrl)
  assert.equal(url.protocol, 'https:')
  assert.ok(['assets.science.nasa.gov', 'www.nasa.gov', 'media.esa.int'].includes(url.hostname))
  let source
  if (sources) source = await readFile(path.join(sources, path.basename(url.pathname)))
  else {
    const response = await fetch(url, { signal: AbortSignal.timeout(120000) })
    if (!response.ok) throw new Error(String(response.status) + ' ' + url.href)
    source = Buffer.from(await response.arrayBuffer())
  }
  assert.equal(hash(source), row.sourceSha256, 'Recheck source before using changed bytes at ' + url.href)
  const { width, height, exif } = await sharp(source, option).metadata()
  assert.deepEqual([width, height], row.sourcePixels, row.id)
  if (row.captureExif) assert.equal(exifDay(exif), row.capturedOn, row.id + ' EXIF')
  return source
}

for (const row of manifest) {
  assert.match(row.id, /^[a-z0-9-]+$/)
  assert.match(row.sourceSha256, /^[a-f0-9]{64}$/)
  assert.match(row.publishedOn, /^\d{4}-\d{2}-\d{2}$/)
  assert.ok(row.publishedOn <= row.verifiedOn)
  if (row.capturedOn === null) assert.ok(row.captureNote)
  else {
    assert.match(row.capturedOn, /^\d{4}-\d{2}(-\d{2})?$/)
    assert.ok(row.capturedOn <= row.publishedOn)
  }
  if (row.credit.startsWith('ESA/')) {
    assert.equal(row.rightsUrl, 'https://creativecommons.org/licenses/by-sa/3.0/igo/')
    assert.ok(row.sourceTitle)
    assert.match(row.licenseNote, /CC BY-SA 3.0 IGO/)
  }
  const source = verifyOriginals ? await original(row) : null
  const [w, h] = row.sourcePixels
  const variants = [
    [row.src, row.sha256, w / h > 2.5 ? 2560 : 1920, 87],
    [row.thumbnail, row.thumbnailSha256, 248, 76],
  ]
  if (w > 1200) variants.push([row.screen, row.screenSha256, 960, 83])
  for (const [pathname, digest, edge, quality] of variants) {
    const shared = pathname === '/data/lageos-slr/lageos-1.webp'
    assert.ok(shared || (pathname.startsWith(folder) && /^[a-z0-9-]+\.webp$/.test(pathname.slice(folder.length))))
    const target = path.join(root, 'public', pathname)
    if (source && !shared) {
      const transcode = await sharp(source, option)
        .resize({ width: edge, height: edge, fit: 'inside', withoutEnlargement: true })
        .webp({ quality, effort: 5 }).toBuffer()
      assert.equal(hash(transcode), digest, 'Unexpected re-encode of ' + pathname)
      if (restore) {
        await mkdir(path.dirname(target), { recursive: true })
        await writeFile(target, transcode, { flag: 'wx' }).catch(e => {
          if (e.code !== 'EEXIST') throw e
        })
      }
    }
    const bytes = await readFile(target)
    assert.equal(hash(bytes), digest, pathname)
    const { width, height, format } = await sharp(bytes, option).metadata()
    assert.equal(format, 'webp')
    if (pathname === row.src) assert.deepEqual([width, height], [row.width, row.height])
    const scale = Math.min(1, edge / Math.max(w, h))
    assert.ok(Math.abs(width - w * scale) <= 1 && Math.abs(height - h * scale) <= 1, pathname)
    await sharp(bytes, option).raw().toBuffer()
    if (!shared) {
      files.add(path.basename(pathname))
      size += bytes.length
    }
  }
}
assert.deepEqual([...files].sort(), (await readdir(path.join(root, 'public', folder))).sort())
assert.ok(size < 3 * 1024 * 1024, 'New gallery renditions exceed 3 MiB')

const { archiveHash, archiveRoute, archiveOrder, archiveResults, collections, earthFrames, kindsList } =
  loadTypeScript(path.join(root, 'src/missionArchive/archive.ts'))
const { researchHash } = loadTypeScript(path.join(root, 'src/reading.ts'))
const { guideFor } = loadTypeScript(path.join(root, 'src/missionArchive/guide.ts'))
for (const row of manifest) {
  const guide = guideFor(row.id)
  assert.ok(guide.length >= 2, row.id)
  // Check 44px tap targets after object-fit: contain, including portrait
  // frames and the wide THEMIS limb plate on the narrowest supported phones.
  for (const board of [320 - 28, 375 - 40]) {
    const scale = Math.min(board / row.width, board * 9 / 16 / row.height)
    for (const [index, [x, y, title, detail]] of guide.entries()) {
      assert.ok(x > 0 && x < 100 && y > 0 && y < 100 && title && detail)
      for (const [xx, yy] of guide.slice(0, index)) {
        const dx = Math.abs(x - xx) * row.width * scale / 100
        const dy = Math.abs(y - yy) * row.height * scale / 100
        assert.ok(Math.max(dx, dy) >= 44, row.id + ' overlapping guide buttons')
      }
    }
  }
}
const media = archiveOrder((await Promise.all(editions.map(get))).flat())
const run = suffix => archiveResults(media, archiveRoute('#/images?' + suffix))
assert.equal(run('').item.id, 'lro-earthset')
assert.equal(run('collection=unknown&image=missing').item.id, 'lro-earthset')
assert.equal(run('collection=saturn').results.length, 5)
assert.ok(run('collection=esa').results.some(m => m.id === 'europe-huygens-shell'))
assert.ok(run('collection=bennu').results.some(m => m.id === 'bennu-samcam-before-contact'))
assert.ok(run('collection=engineering').results.every(m => m.kind === '实拍影像'))
assert.equal(run('collection=featured').results.length, 4)
assert.equal(run('q=THEMIS+盖尔').item.id, 'odyssey-final-triptych')
assert.equal(run('q=激光测距').item.id, 'lageos-1-reflectors')
assert.equal(run('q=月球勘测轨道器+广角').item.id, 'lro-earthset')
assert.equal(run('q=ＭｏｏｎＦａｌｌ+PIA26783').item.id, 'moonfall-field-test')
assert.equal(run('q=2026-12-08+MoonFall').item.id, 'moonfall-mockup')
assert.equal(run('kind=diagram&q=MoonFall').results.length, 0)
assert.equal(run('kind=__proto__').results.length, media.length)
assert.equal(run('q=%E0%A4%A').item, undefined)
assert.ok(archiveRoute('#/images?view=compare').compare)
for (const [id] of earthFrames) assert.equal(run('collection=moon&image=' + id).item.id, id)
for (const { id } of media) assert.equal(run('image=' + id).item.id, id)
for (const c of collections) {
  const all = run('collection=' + c.id).results
  assert.ok(all.length > 0)
  assert.ok(all.every(c.test))
  for (const kind of kindsList) {
    const route = { collection: c.id, kind, query: '声学  & → ＋ ? /', image: 'lro-earthset', compare: true }
    const url = archiveHash('#/images', route)
    assert.deepEqual(archiveRoute(url), route)
    const opened = researchHash('images', { kind: 'vehicle', item: { id: 'lro' } }, url)
    assert.deepEqual(archiveRoute(opened), route)
    assert.equal(researchHash('images', null, opened), url)
    const cleared = archiveHash(url, { collection: '', query: '', kind: '', image: '', compare: false })
    assert.equal(cleared, '#/images')
  }
}
console.log('PASS: ' + manifest.length + ' mission plates, ' + files.size + ' new WebPs (' + size +
  ' bytes), ' + media.length + ' image links, ' + collections.length + ' collections and reader URL round trips.' +
  (verifyOriginals ? ' Original digests, EXIF and re-encodes verified.' : ' Offline mode.'))
