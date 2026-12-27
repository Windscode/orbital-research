import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { loadTypeScript } from './load-typescript.mjs'

const { directoryStyleIndex } = loadTypeScript('scripts/directory-style-index.ts')
const { cachedResource } = loadTypeScript('src/cachedResource.ts')

// Use a synthetic Rollup bundle to exercise shared CSS, the cycle back to
// index.html, and a nested dynamic module that must remain deferred.
const chunk = (name, imports = [], css = [name]) => ({
  type: 'chunk', name, fileName: name, isDynamicEntry: true, imports,
  viteMetadata: { importedCss: new Set(css.map(v => 'assets/' + v + '-abc.css')) },
})
const bundle = {
  root: { ...chunk('root'), isEntry: true },
  shared: { ...chunk('shared', ['root']), isDynamicEntry: false },
  KnowledgeDirectory: { ...chunk('KnowledgeDirectory'), dynamicImports: ['KnowledgeMap'] },
  ReadingWorkspace: chunk('ReadingWorkspace'),
  StudyArchive: chunk('StudyArchive'),
  KnowledgeMap: chunk('KnowledgeMap', ['shared']),
  ResearchHub: chunk('ResearchHub', [], []),
  ResourceDirectory: chunk('ResourceDirectory', ['shared']),
  SoftwareFieldDesk: chunk('SoftwareFieldDesk', [], ['desk', 'examples']),
}
const [meta] = directoryStyleIndex().transformIndexHtml.handler('', { bundle })
const index = JSON.parse(meta.attrs.content)
const paths = (...names) => names.map(s => './assets/' + s + '-abc.css')
assert.deepEqual(index, {
  lessonIndex: paths('KnowledgeDirectory', 'ReadingWorkspace', 'StudyArchive'),
  graph: paths('shared', 'KnowledgeMap'),
  toolIndex: paths('shared', 'ResourceDirectory'),
  benchTools: paths('desk', 'examples'),
})

const code = ts.transpileModule(
  readFileSync(new URL('../src/directoryStyles.ts', import.meta.url), 'utf8'),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
).outputText
const run = new Function('exports', 'document', 'HTMLLinkElement', 'setTimeout', 'clearTimeout', code)
const baseURI = 'https://example.invalid/orbital-research/#/knowledge?view=graph'
const url = path => new URL(path, baseURI).href

// These are local EventTargets only. No requests, storage or real timers.
function fixture() {
  const links = [], timers = new Set(), replacements = []
  let capture
  class Link extends EventTarget {
    rel = 'stylesheet'
    nonce = 'keep'
    sheet = null
    cloneNode() { return Object.assign(new Link(), { href: this.href, nonce: '' }) }
    replaceWith(next) {
      links[links.indexOf(this)] = next
      replacements.push(next.href)
    }
    send(type) {
      if (type === 'load') this.sheet = {}
      if (type === 'error') capture({ target: this })
      this.dispatchEvent(new Event(type))
    }
  }
  const document = {
    baseURI,
    querySelector: q => q.includes(meta.attrs.name) ? meta.attrs : null,
    head: { querySelectorAll: () => links, appendChild: link => links.push(link) },
    createElement: () => new Link(),
    addEventListener(event, listener, capturing) {
      if (event === 'error' && capturing) capture = listener
    },
  }
  const api = {}
  run(api, document, Link, (fn, delay) => {
    assert(delay >= 10000 && delay <= 60000)
    timers.add(fn)
    return fn
  }, fn => timers.delete(fn))
  const link = path => links.find(l => l.href === url(path))
  function insert(path) {
    const l = Object.assign(new Link(), { href: url(path) })
    links.push(l)
    return l
  }
  // Once attempted, Vite does not reinsert a failed sheet on import retry.
  const slices = Object.fromEntries(Object.entries(index).map(([part, urls]) => [
    part, cachedResource(async () => {
      for (const path of urls) if (!link(path)) insert(path)
      await api.directoryStyles(part)
      return part
    }),
  ]))
  async function start(part) {
    const result = slices[part].load()
    await Promise.resolve()
    return { result }
  }
  return { link, insert, links, timers, replacements, start }
}

for (const [part, urls] of Object.entries(index)) {
  const f = fixture()
  const { result } = await f.start(part)
  assert.equal(f.replacements.length, 0)
  for (const path of urls) f.link(path).send('error')
  await assert.rejects(result, /failed/)
  const retry = await f.start(part)
  assert.deepEqual(f.replacements, urls.map(url))
  const [missing, ...ready] = urls
  f.link(missing).send('error')
  for (const path of ready) f.link(path).send('load')
  await assert.rejects(retry.result, /failed/)
  const last = await f.start(part)
  assert.deepEqual(f.replacements, [...urls, missing].map(url))
  f.link(missing).send('load')
  assert.equal(await last.result, part)
  assert.equal(await (await f.start(part)).result, part)
  assert.deepEqual(f.links.map(l => l.href), urls.map(url))
  assert(f.links.every(l => l.sheet && l.nonce === 'keep'))
  assert.equal(f.timers.size, 0)
}

// A shared failure can originate outside a directory. Unrelated routes still
// load and both consumers of one replacement wait for its actual load event.
{
  const f = fixture(), shared = index.graph[0]
  f.insert(shared).send('error')
  for (const path of index.benchTools) f.insert(path).sheet = {}
  assert.equal(await (await f.start('benchTools')).result, 'benchTools')
  assert.deepEqual(f.replacements, [])
  const tool = await f.start('toolIndex'), graph = await f.start('graph')
  f.link(index.toolIndex[1]).send('load')
  f.link(index.graph[1]).send('load')
  assert.equal(f.timers.size, 1)
  assert.deepEqual(f.replacements, [url(shared)])
  f.link(shared).send('load')
  assert.deepEqual(await Promise.all([tool.result, graph.result]), ['toolIndex', 'graph'])
  assert.equal(f.timers.size, 0)
}

// No native event. A late sheet is reused on manual retry, a missing one
// is replaced, and a timeout alone never issues another network request.
for (const late of [true, false]) {
  const f = fixture(), [slow, other] = index.graph
  const initial = await f.start('graph')
  f.link(other).send('load')
  for (const fn of f.timers) fn()
  await assert.rejects(initial.result, /stalled/)
  assert.deepEqual(f.replacements, [])
  if (late) f.link(slow).sheet = {}
  const retry = await f.start('graph')
  assert.deepEqual(f.replacements, late ? [] : [url(slow)])
  if (!late) f.link(slow).send('load')
  assert.equal(await retry.result, 'graph')
  assert.equal(f.timers.size, 0)
}

console.log('PASS directory CSS: scoped recovery, shared sheets, repeated errors and manual timeout retry.')
