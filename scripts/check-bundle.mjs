import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
const base = new URL('../dist/', import.meta.url),
  manifest = JSON.parse(
    await readFile(new URL('.vite/manifest.json', base), 'utf8'),
  )
const entry = Object.keys(manifest).find((k) => manifest[k].isEntry)
assert.ok(entry)
function staticDependencies(entryKey) {
  const found = new Set()
  function visit(key) {
    if (found.has(key)) return
    found.add(key)
    for (const dependency of manifest[key].imports || []) visit(dependency)
  }
  visit(entryKey)
  return found
}
const initial = staticDependencies(entry)
const cssFiles = new Set([...initial].flatMap((key) => manifest[key].css || []))
assert.ok(cssFiles.size, 'Initial route has no CSS')
let cssBytes = 0,
  cssGzip = 0
for (const name of cssFiles) {
  const css = await readFile(new URL(name, base))
  cssBytes += css.byteLength
  cssGzip += gzipSync(css).byteLength
}
assert.ok(
  cssBytes < 235000 && cssGzip < 48000,
  'Initial CSS exceeds 235 kB or 48 kB gzip: ' + cssBytes + ' / ' + cssGzip,
)
// The first paint uses one tiny projection derived from the LRO globe.
// Large assets remain independently cacheable, including responsive sources.
const firstMoon = await readFile(new URL('../src/lunar/globe-first.webp', base))
assert(firstMoon.byteLength <= 2048, 'LRO first paint exceeds 2 KiB')
const openingCode = (
  await Promise.all(
    [...initial].map((k) => readFile(new URL(manifest[k].file, base), 'utf8')),
  )
).join('\n')
assert(
  openingCode.includes(firstMoon.toString('base64')),
  'Missing LRO preview',
)
for (const width of [688, 1440]) {
  const name = 'images/lro/globe-' + width + '.webp'
  const globe = await readFile(new URL(name, base))
  assert(openingCode.includes(name), 'Missing LRO asset ' + name)
  assert(!openingCode.includes(globe.subarray(0, 300).toString('base64')))
}
// The intelligence landing image only enters the deferred journal.
const preview = (
  await readFile(new URL('images/plates/separated-192.webp', base))
).toString('base64')
const hubKey = Object.keys(manifest).find(
  (key) => manifest[key].name === 'IntelligenceHub',
)
assert.ok(hubKey)
let includesPreview = false
for (const key of staticDependencies(hubKey)) {
  if (
    (await readFile(new URL(manifest[key].file, base), 'utf8')).includes(
      preview,
    )
  ) {
    assert(!initial.has(key), 'Deferred instrument preview in startup JS')
    includesPreview = true
  }
}
assert.ok(includesPreview, 'Missing Mercury preview')
for (const route of [
  'src/search/SearchPanel.tsx',
  'virtual:orbital-search-text',
  'src/KnowledgeMap.tsx',
  'src/VehicleAtlas.tsx',
  'src/ResearchHub.tsx',
  'src/ResearchDossiers.tsx',
  'src/OrbitLab.tsx',
  'src/IntelligenceHub.tsx',
  'src/VehicleExplorer.tsx',
  'src/ProjectShowcase.tsx',
]) {
  // Rollup may emit a shared dynamic facade without its original source key.
  const name = route
      .split('/')
      .at(-1)
      .replace(/\.tsx?$/, ''),
    matches = Object.keys(manifest).filter(
      (k) =>
        k === route ||
        (manifest[k].name === name && manifest[k].isDynamicEntry),
    )
  assert.equal(matches.length, 1, `${route} must resolve to one deferred entry`)
  const key = matches[0]
  assert.ok(manifest[key]?.isDynamicEntry, `${route} must be a deferred entry`)
  assert.ok(
    !initial.has(key),
    `${route} must not be a static dependency of the initial page`,
  )
  assert.ok(
    Object.values(manifest).some((chunk) =>
      chunk.dynamicImports?.includes(key),
    ),
    `${route} must have a dynamic import caller`,
  )
}
// A visitor opening a spacecraft should never download the builders for the
// entire gallery or photo metadata for unrelated missions.
const viewerKey = Object.keys(manifest).find(
  (key) => manifest[key].name === 'VehicleExplorer',
)
const viewer = staticDependencies(viewerKey)
const { loadTypeScript } = await import('./load-typescript.mjs')
const { assemblyFor, registeredModels } = loadTypeScript('src/modelRegistry.ts')
const builderCount = new Set(registeredModels.map(assemblyFor)).size
const builders = manifest[viewerKey].dynamicImports.filter(
  (k) => k.startsWith('src/') && k.endsWith('.ts') && k !== 'src/media.ts',
)
assert.equal(
  builders.length,
  builderCount,
  'One deferred module per assembly family',
)
assert.ok(
  !viewer.has('src/media.ts'),
  'Load photo metadata only for a plate with photos',
)
const viewerBytes = (await readFile(new URL(manifest[viewerKey].file, base)))
  .length
assert.ok(
  viewerBytes < 160000,
  'Viewer code before selecting a build: ' + viewerBytes,
)
const extra = []
for (const key of builders) {
  assert.ok(!viewer.has(key) && manifest[key].isDynamicEntry, key)
  let bytes = 0
  for (const part of staticDependencies(key)) {
    if (viewer.has(part)) continue
    assert.ok(
      part === key || !builders.includes(part),
      'Unrelated model import ' + part + ' via ' + key,
    )
    bytes += (await readFile(new URL(manifest[part].file, base))).length
  }
  assert.ok(bytes < 100000, key + ' extra model code: ' + bytes)
  extra.push(bytes)
}
extra.sort((a, b) => a - b)
console.log({
  viewerBytes,
  builders: builderCount,
  medianBuilderBytes: extra[Math.floor(extra.length / 2)],
  largestBuilderBytes: extra.at(-1),
})
const labKey = Object.keys(manifest).find(
  (key) => manifest[key].name === 'OrbitLab',
)
const sceneKey = Object.keys(manifest).find(
  (key) => manifest[key].name === 'OrbitScene' && manifest[key].isDynamicEntry,
)
assert.ok(
  labKey && sceneKey,
  'Lab and 3D rendering must have independent entries',
)
const labImports = staticDependencies(labKey)
assert.ok(
  !labImports.has(sceneKey),
  'Experiment selection must be available before the 3D scene loads',
)
assert.ok(
  ![...labImports].some((key) => manifest[key].name === 'OrbitControls'),
  'Opening the lab controls must not preload the shared 3D engine',
)
let bytes = 0,
  gzipBytes = 0
for (const k of initial) {
  const b = await readFile(new URL(manifest[k].file, base))
  bytes += b.byteLength
  gzipBytes += gzipSync(b).byteLength
}
assert.ok(bytes < 450000, `Initial JS budget exceeded: ${bytes}`)
console.log(
  JSON.stringify(
    {
      check:
        'Initial script dependency closure excludes full catalogs and deferred routes',
      initialJsBytes: bytes,
      initialGzipBytes: gzipBytes,
      initialCssBytes: cssBytes,
      initialCssGzipBytes: cssGzip,
      budgetBytes: 450000,
      initialModules: [...initial],
    },
    null,
    2,
  ),
)
