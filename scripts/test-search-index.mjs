import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { build } from 'vite'
import { loadTypeScript } from './load-typescript.mjs'

const { directoryRows, openSearch } = loadTypeScript('src/search/engine.ts')
const { pageSize, bucketCount, bucket, prefix, encodeRows, rowSet } =
  loadTypeScript('src/search/shards.ts')
const { partitionText } = loadTypeScript('src/search/build.ts')
const { rankResearchSearch, searchExcerpt, excerptTerms, indexedAliases } =
  loadTypeScript('src/researchSearch.ts')
const ids = (rows) => rows.map((row) => row.id)
const compressed = (value) => gzipSync(value).length
const source = 'virtual:orbital-search-'

// Build the production virtual modules entirely in memory. Only the dynamic
// import callbacks are substituted: Node cannot resolve relative modules
// imported by a data: URL. The actual Rollup payloads supply all test data.
const { output } = await build({
  logLevel: 'silent',
  build: {
    write: false,
    manifest: false,
    copyPublicDir: false,
    modulePreload: false,
    rollupOptions: {
      input: ['headings', 'preview', 'text'].map((k) => source + k),
      preserveEntrySignatures: 'strict',
    },
  },
})
const chunk = (name) =>
  output.find((part) => part.facadeModuleId === '\0' + source + name)
const load = async (name) =>
  (
    await import(
      'data:text/javascript;base64,' +
        Buffer.from(chunk(name).code).toString('base64')
    )
  ).default
const preview = await load('preview'),
  headings = await load('headings'),
  manifest = await load('text')
assert.deepEqual(preview.ids, ids(headings))
assert.ok(preview.ids.length >= 752)
assert.deepEqual(preview.first, headings.slice(0, pageSize))
assert.equal(pageSize, 24)
for (const [label, n] of Object.entries(preview.counts))
  assert.equal(n, headings.filter((h) => h.label === label).length)
assert.equal(
  Object.values(preview.counts).reduce((s, n) => s + n, 0),
  headings.length,
)
assert.ok(compressed(chunk('preview').code) < 12000)
assert.equal(manifest.block.length, headings.length)
for (const positions of [
  [],
  [0, 1, 4, 39, 54, 755],
  [0, 1, 55291, 95224, 230001],
])
  assert.deepEqual([...rowSet(encodeRows(positions))], positions)
assert.equal(manifest.words.length, bucketCount)
assert.ok(manifest.bodies.length > 1)
const tables = await Promise.all(
  manifest.words.map((_, i) => load('words-' + i)),
)
const bodies = await Promise.all(
  manifest.bodies.map((_, i) => load('body-' + i)),
)
const pageNames = [
  ...tables.map((_, i) => 'words-' + i),
  ...bodies.map((_, i) => 'body-' + i),
]
assert.deepEqual(
  chunk('text').dynamicImports.slice().sort(),
  pageNames.map((k) => chunk(k).fileName).sort(),
)
for (const name of pageNames) {
  assert.equal(chunk(name).imports.length, 0)
  assert.ok(compressed(chunk(name).code) < 41000, name)
}
const rows = directoryRows(headings)
const full = rows.map((row) => ({
  ...row,
  searchText: bodies[manifest.block[row.ordinal]][row.id],
}))
assert.ok(full.every((r) => r.searchText?.length > 0))
const transport = (note = () => {}) => ({
  aliases: manifest.aliases,
  block: manifest.block,
  words: tables.map((value, i) => async () => {
    note('words-' + i)
    return value
  }),
  bodies: bodies.map((value, i) => async () => {
    note('body-' + i)
    return value
  }),
})

async function snippets(engine, hits, query, n) {
  return Promise.all(
    hits
      .slice(0, n)
      .map(async (row) =>
        searchExcerpt(
          !row.searchText && excerptTerms(row, query)
            ? await engine.read(row)
            : row,
          query,
        ),
      ),
  )
}
const engine = openSearch(transport())
const check = async (
  query,
  entries = rows,
  reference = full,
  store = engine,
  details = false,
) => {
  const actual = await store.search(entries, query)
  const expected = rankResearchSearch(reference, query)
  assert.deepEqual(ids(actual), ids(expected), 'Order differs: ' + query)
  if (details)
    assert.deepEqual(
      await snippets(store, actual, query, pageSize),
      expected.slice(0, pageSize).map((r) => searchExcerpt(r, query)),
      'Excerpt differs: ' + query,
    )
}
const examples = [
  '',
  '  ',
  '木星 自旋',
  'ISS',
  '月',
  '一',
  '轨道',
  'C++',
  'Ｗｅｂｂ 主镜',
  '太阳翼',
  'CE-6 NILS',
  '韦伯 波前',
  'SPICE 轨道',
  'ISS 电源',
  '天问一号',
  '嫦娥６号',
  'ＴＥＳＳ',
  'Viking 1',
  '阿波罗',
  '地球 磁场',
  '镜面',
  'LAGEOS-1',
  '国际空间站',
  'AerospaceSimUE',
  'NACA0012',
  'NGC',
  'GMAT',
  'NASA',
  '火星',
  '暗物质',
  '探测器',
  '微分方程',
  'Dormand Prince',
  '轨道 确定',
  '里程碑',
  '3d',
  'https://',
  'dynamics',
  '辐射热交换',
  '单向',
  '离子推力',
  'Δv',
  'C#',
  '30 轨道',
  '镜面 反射',
  'GMAT Python NASA 轨道 SPICE 时间 地球 压力',
  'mission',
  'mirror',
  'issue',
  'constructor',
  '__proto__',
  '📂',
  '不存在的长短语abc',
  '波前 网站',
  '轨道研究月球轨道',
  'σ',
  '角速度',
  'Chang’e 6',
]
for (const q of examples) await check(q, rows, full, engine, true)
for (const q of indexedAliases()) await check(q)
for (const row of rows) await check(row.id)
for (let i = 0; i < full.length; i += 5) {
  const text = full[i].searchText
  const at = Math.floor(text.length * 0.4)
  await check(text.slice(at, at + 7))
}
const saved = (row) => row.ordinal % 7 === 1
for (const q of examples.slice(0, 24))
  await check(q, rows.filter(saved), full.filter(saved), engine, true)

// A bounded mission token must not suppress unbounded prefixes in longer
// words. Multi-token fallback must still match the full text and stable order.
const synthetic = [
  'issue',
  'mission',
  'dismiss',
  'mirror',
  'mir',
  'webbsite',
  'tessellation',
  'voyager-10',
  '前景 三微米 轨道 alpha beta gamma delta epsilon zeta eta',
  '轨道中间控制',
  '轨道控制',
  '轨道控制',
  '㎜ µm ㎡ 一 𝚾',
  'rocket spacecraft model',
].map((searchText, i) => ({
  id: 'case-' + i,
  title: 'Example',
  label: 'Test',
  summary: 'Record',
  ordinal: i,
  searchText,
}))
const split = partitionText(synthetic)
const synth = openSearch({
  ...split,
  words: split.words.map((m) => async () => m),
  bodies: split.bodies.map((b) => async () => b),
})
const sparse = synthetic.map((r) => ({ ...r, searchText: '' }))
for (const q of [
  'iss',
  'issue',
  'mission',
  'dismiss',
  'mirror',
  'mir',
  'webb',
  'webbsite',
  'tess',
  'tessellation',
  'voyager-10',
  'voyager-1',
  '轨道控制',
  'mm',
  'μm',
  '𝚾',
  'alpha beta gamma delta epsilon zeta eta',
  '前景 三微米 轨道 alpha beta gamma delta epsilon zeta eta',
])
  await check(q, sparse, synthetic, synth, true)

// Ranking does not need to read the snippets of off-screen results.
for (const q of [
  '一',
  '月',
  '轨',
  '轨道',
  'NASA',
  'Ｗｅｂｂ',
  'SPICE',
  'CE-6',
  'C++',
  'ISS',
  '火星',
  'SPICE 轨道',
]) {
  const called = []
  const fast = openSearch(transport((name) => called.push(name)))
  await Promise.all([fast.search(rows, q), fast.search(rows, q)])
  assert.ok(
    called.every((k) => k.startsWith('words-')),
    q,
  )
  assert.equal(called.length, new Set(called).size, q)
  assert.ok(called.length <= 2, q)
}
const staleCalls = []
const stale = openSearch(transport((k) => staleCalls.push(k)))
assert.deepEqual(await stale.search(rows, '辐射热交换', () => false), [])
assert.ok(staleCalls.every((name) => name.startsWith('words-')))
for (const chain of [
  ['sp', 'spi', 'spic', 'spice'],
  ['py', 'pyt', 'pyth', 'pytho', 'python'],
  ['轨道', '轨道确', '轨道确定'],
]) {
  const requests = []
  const local = openSearch(transport((k) => requests.push(k)))
  for (const q of chain) await check(q, rows, full, local)
  assert.equal(
    requests.length,
    1,
    'One table for consecutive prefixes: ' + chain.join(' → '),
  )
}
let fail = true
const flaky = openSearch(
  transport(() => {
    if (fail) {
      fail = false
      throw Error('interrupted')
    }
  }),
)
await assert.rejects(flaky.search(rows, '轨道'))
await check('轨道', rows, full, flaky)
const broken = transport()
broken.bodies[0] = async () => ({})
await assert.rejects(openSearch(broken).read(rows[0]))
assert.equal(bucket(prefix('火星')), bucket('火星'))
console.log(
  'Full-text parity:',
  rows.length,
  'destinations,',
  indexedAliases().length,
  'aliases,',
  tables.length,
  'posting tables,',
  bodies.length,
  'body pages.',
)

// Optional production audit. Includes only JS bytes newly transferred after
// opening the empty panel, with up to seven snippets near the list viewport.
const folder =
  process.argv[2] === '--dist' ? process.argv[3] || 'dist' : process.argv[2]
if (folder) {
  const m = JSON.parse(
    readFileSync(join(folder, '.vite/manifest.json'), 'utf8'),
  )
  const entry = Object.keys(m).find((k) => m[k].isEntry)
  const panel = Object.keys(m).find((k) => m[k].name === 'SearchPanel')
  const route = (k) => m[k] ?? m[Object.keys(m).find((id) => m[id].name === k)]
  const staticGraph = (key, seen = new Set()) => {
    if (!seen.has(key)) {
      seen.add(key)
      for (const id of route(key).imports ?? []) staticGraph(id, seen)
    }
    return seen
  }
  const sizes = new Map()
  const cost = (key) => {
    if (!sizes.has(key)) {
      const code = readFileSync(join(folder, route(key).file))
      sizes.set(key, [code.length, compressed(code)])
    }
    return sizes.get(key)
  }
  const total = (keys) =>
    keys.reduce(([a, b], k) => [a + cost(k)[0], b + cost(k)[1]], [0, 0])
  const home = staticGraph(entry)
  const ui = [...staticGraph(panel)].filter((k) => !home.has(k))
  for (const id of Object.keys(m).filter((id) => id.startsWith(source))) {
    assert.ok(!home.has(id) && !ui.includes(id), id)
    assert.ok(m[id].isDynamicEntry, id)
  }
  assert.ok(total(ui)[1] < 29000)
  assert.ok(route(panel).dynamicImports.includes(source + 'text'))
  assert.ok(route(panel).dynamicImports.includes(source + 'headings'))
  assert.equal(route(source + 'text').dynamicImports.length, pageNames.length)
  console.log(
    'raw / gzip bytes: home',
    total([...home]),
    'panel',
    total(ui),
    'heading and map',
    total(['headings', 'text'].map((n) => source + n)),
  )
  async function replay(queries) {
    const calls = new Set()
    const client = openSearch(transport((k) => calls.add(source + k)))
    for (const q of queries) {
      const start = new Set(calls)
      calls.add(source + 'headings')
      calls.add(source + 'text')
      const hits = await client.search(rows, q)
      const needed = () => [...calls].filter((k) => !start.has(k))
      const lookup = total(needed())[1]
      await snippets(client, hits, q, 7)
      console.log(
        [
          q,
          hits.length,
          lookup,
          total(needed())[1],
          needed().length,
          total([...calls])[1],
        ].join('\t'),
      )
    }
  }
  console.log(
    'query | hits | rank gzip | rank + seven visible gzip | imports | cumulative gzip',
  )
  for (const q of [
    '月',
    '轨道',
    '太阳翼',
    'NASA',
    'ISS',
    'SPICE',
    'GMAT',
    'LAGEOS-1',
    'CE-6 NILS',
    '韦伯 波前',
    '木星 自旋',
    '微分方程',
    '辐射热交换',
    '轨道 确定',
    'C++',
    '里程碑',
    '未知aaaaaaaa',
  ])
    await replay([q])
  console.log('Repeated searches in the same session')
  await replay(['火', '火星', 'MRO', 'MRO 轨道', '轨道', '火星'])
  await replay(['s', 'sp', 'spi', 'spic', 'spice', 'SPICE 轨道', 'SPICE', 'sp'])
}
