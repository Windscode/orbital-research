import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { loadTypeScript } from './load-typescript.mjs'

const src = file => loadTypeScript('src/' + file + '.ts')
const bytes = path => readFileSync(new URL('../' + path, import.meta.url))
const json = path => JSON.parse(bytes(path))
const records = json('research/software-field-notes-v24.json')
const trial = src('field/benchAddress')
const { readTrial, trialKeys, shareTrialUrl, editTrialHash, changeBenchHash, movePixel } = trial
const { researchHash } = src('reading')
const root = 'https://example.invalid/orbital-research/'
const bench = id => '#/resources?bench=' + id
const values = hash => new URLSearchParams(hash.split('?')[1])
const q = 'q=private-search&task=telemetry-packets&area=data&view=compare&compare=a%2Cb' +
  '&depth=steps&access=free&evidence=application&plan=plan-id&packet=3&sheet=b&signal=x&day=4'
const sensitive = '&read=resource%2Fsecret&file=private.txt&note=private&model=private&draft=secret'
const expect = (id, hash, expected) => {
  const link = shareTrialUrl(id, root + '?secret=private' + hash)
  assert.equal(link, root + bench(id) + expected)
  assert.equal(shareTrialUrl(id, link), link)
  return new URL(link).hash
}

const trials = {
  'jpl-vicar': 'row=768&col=1&mode=dn&raw=1',
  'rms-opus': 'row=256&col=1024&mode=iof&raw=1',
  'gaia-archive': 'record=1&cut=0.5&raw=1',
  'cds-aladin': 'record=756&cut=2&raw=1',
  stilts: 'record=314&cut=1&raw=1',
  pynastran: 'thickness=3.7&raw=1', 'rebound-nbody': 'periods=5&raw=1',
  spiceypy: 'sample=7200&contact=2', cosmographia: 'sample=0',
  'lroc-quickmap': 'sample=125', 'moon-data-cn': 'sample=7199',
  jmars: 'scene=4&x=240&y=180', 'mars-ode': 'scene=0&x=0&y=0',
  'ilrs-edc': 'point=5', 'nasa-ion': 'capacity=0', 'ansys-stk': 'mast=60',
  'comsol-multiphysics': 'cycles=12',
}
assert.deepEqual(records.filter(r => trialKeys(r.id).length).map(r => r.id).sort(), Object.keys(trials).sort())
for (const { id } of records) {
  const selected = trials[id] ? '&' + trials[id] : ''
  for (const step of ['', '&step=operation', '&step=check']) {
    const hash = bench(id) + step + selected + '&' + q
    expect(id, hash + sensitive, step + selected)
    const entry = researchHash('resources', { kind: 'resource', item: { id } }, hash)
    assert.equal(researchHash('resources', null, entry), hash)
    expect(id, entry, step + selected)
  }
  const hash = bench(id) + '&step=check' + selected + '&' + q
  assert.equal(changeBenchHash(hash, id), hash)
  for (const { id: next } of records) {
    if (next !== id) assert.equal(changeBenchHash(hash, next), bench(next) + '&' + q)
  }
  const p = values(editTrialHash(hash, { step: 'input' }))
  assert.equal(p.has('step'), false)
  for (const [k, v] of new URLSearchParams(q)) assert.equal(p.get(k), v)
  const invalid = trialKeys(id).map(k => k + '=secret').join('&')
  assert.equal(shareTrialUrl(id, root + bench(id) + '&' + invalid), shareTrialUrl(id, root + bench(id)))
}
assert.equal(trial.benchPlateHash(bench('jmars') + '&x=42&step=check&q=abc&task=mission', 'su2-mach'),
  '#/resources?q=abc&task=mission&plate=su2-mach')
assert.equal(editTrialHash('#/lab?experiment=lro', { sample: 5 }), '#/lab?experiment=lro')
assert(!shareTrialUrl('jpl-vicar', 'file:///local/private/index.html' + bench('jpl-vicar')).includes('private'))
assert(!shareTrialUrl('__proto__', root + bench('__proto__')).includes('__proto__'))
const camera = bench('jpl-vicar')
assert.equal(editTrialHash('#resources?bench=jpl-vicar', { col: 511 }),
  camera + '&row=512&col=511&mode=iof')
expect('jpl-vicar', camera + '&row=511&col=1&col=3&mode=DN&step=private&raw=2', '&row=512&col=512&mode=iof')
for (const [key, invalid] of Object.entries({
  row: ['1', '255', '769'], col: ['0', '1025', '-1', '1e2', '0x42', '2.5', '%2B1'],
  cut: ['1.1', '3'], record: ['0', '757'], thickness: ['1.05', '5.1', '-1.1'],
  periods: ['4', '500'], sample: ['7201'], contact: ['3'], x: ['241'], y: ['181'],
  scene: ['5'], point: ['6'], mast: ['5', '61'], capacity: ['501', '601'], cycles: ['13'],
})) for (const bad of [...invalid, '', 'NaN', 'Infinity', '%20', '%00', '9'.repeat(300)]) {
  assert.equal(readTrial(camera + '&' + key + '=' + bad, key), readTrial(camera, key), key + ' ' + bad)
}

const folder = 'public/data/software-v25/'
const frame = json(folder + 'cassini-frame.json')
const { imageFiles, layouts, pixelOffset, sampleImage, openVicar } = src('field/vicar')
const files = Object.fromEntries(Object.entries(imageFiles).map(([key, file]) =>
  [key, sampleImage(key, bytes(folder + file))]))
const rows = frame.profiles.map(p => p.row)
const at = key => movePixel(key, 512, 511, rows, frame.width)
assert.deepEqual(at('ArrowLeft'), { col: 510 })
assert.deepEqual(at('ArrowUp'), { row: 256 })
assert.deepEqual(at('ArrowDown'), { row: 768 })
assert.deepEqual(at('ArrowRight'), { col: 512 })
assert.deepEqual(at('Home'), { col: 1 })
assert.deepEqual(at('End'), { col: 1024 })
assert.deepEqual(movePixel('ArrowLeft', 256, 1, rows, 1024), { col: 1 })
assert.deepEqual(movePixel('ArrowDown', 768, 1, rows, 1024), { row: 768 })
assert.equal(at('Tab'), undefined)
assert.equal(pixelOffset(layouts.dn, 512, 511), 540254)
assert.equal(pixelOffset(layouts.iof, 512, 511), 2103288)
assert.equal(files.dn.pixel(512, 511).value, 255)
assert.equal(files.iof.pixel(512, 511).hex, 'D7 DC 9A 3E')
for (const p of frame.profiles) for (let col = 1; col <= frame.width; col++) {
  const address = editTrialHash(camera, { row: p.row, col, mode: 'dn' })
  assert.equal(address, camera + '&row=' + p.row + '&col=' + col + '&mode=dn')
  const row = readTrial(address, 'row'), x = readTrial(address, 'col')
  assert.equal(files.dn.pixel(row, x).value, p.dn[col - 1])
  assert.equal(files.iof.pixel(row, x).value.toFixed(9), p.iof[col - 1].toFixed(9))
}
assert.throws(() => files.dn.pixel(0, 1))
assert.throws(() => files.iof.pixel(1, 1025))
const cut = bytes(folder + imageFiles.dn).subarray(0, -1)
assert.throws(() => openVicar(cut))
assert.throws(() => sampleImage('iof', bytes(folder + imageFiles.dn)))
const fixture = Buffer.alloc(256 + 8 + 8)
fixture.write("LBLSIZE=256 FORMAT='REAL' REALFMT='IEEE' TYPE='IMAGE' ORG='BSQ' " +
  "NB=1 NS=1 NL=1 NBB=4 NLB=1 RECSIZE=8 COMPRESS='NONE' EOL=0 ")
fixture.writeFloatBE(1.25, 268)
assert.equal(openVicar(fixture).pixel(1, 1).value, 1.25)

const sky = json(folder + 'gaia-field.json')
const csv = bytes(folder + 'gaia-m67-dr3.csv').toString().trim().split(/\r?\n/)
const gaia = bench('gaia-archive')
const brightest = sky.stars.reduce((i, s, j) => s.g < sky.stars[i].g ? j : i, 0)
assert.equal(readTrial(gaia, 'record'), brightest + 1)
for (const [i, star] of sky.stars.entries()) {
  const hash = editTrialHash(gaia, { record: i + 1 })
  assert.equal(csv[readTrial(hash, 'record')].split(',')[0], star.id)
}
for (const { radius, count } of sky.cuts) {
  const r = readTrial(editTrialHash(gaia, { cut: radius }), 'cut')
  assert.equal(r, radius)
  assert.equal(sky.stars.filter(s => s.pmra != null && s.pmdec != null &&
    Math.hypot(s.pmra - sky.motionCenter.pmra, s.pmdec - sky.motionCenter.pmdec) <= r).length, count)
}
const orbit = bytes('public/data/software-cases/orbit-comparison.csv').toString().trim().split(/\r?\n/).slice(1)
for (const period of new Set(orbit.map(line => Number(line.split(',')[1]))))
  assert.equal(readTrial(editTrialHash(bench('rebound-nbody'), { periods: period }), 'periods'), period)
const panel = bytes('public/data/software-cases/instrument-panel.bdf').toString().split(/\r?\n/)
const original = Number(panel.find(row => row.startsWith('PSHELL,')).split(',')[3]) * 1000
assert.equal(readTrial(bench('pynastran'), 'thickness'), original)
for (let tick = 10; tick <= 50; tick++)
  assert.equal(readTrial(editTrialHash(bench('pynastran'), { thickness: tick / 10 }), 'thickness'), tick / 10)
const map = json('public/data/themis/catalog.json')
assert.deepEqual([map.width, map.height, map.scenes.length], [241, 181, 5])
assert.equal(json('public/data/lro/orbit.json').span, 7200)
const slr = src('slrObservations')
assert.equal(slr.readSession(bytes('public/data/lageos-slr/' + slr.snapshotFile('simosato')).toString()).points.length, 5)

// Simulate the public fragment and a session history entry only. No browser
// data, clipboard, files supplied by the reader, or external endpoints.
const compiled = ts.transpileModule(bytes('src/field/state.ts').toString(), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText
const tab = new EventTarget()
const address = new URL(root + camera + '&' + q)
const session = { fieldFilter: 'private-filter', orbitalPosition: { top: 283 } }
let replacements = 0
const memory = {
  state: session,
  replaceState(next, _title, href) {
    assert.equal(next, session)
    address.hash = href
    replacements++
  },
}
const live = []
const react = {
  useSyncExternalStore(subscribe, get) {
    const entry = { value: get() }
    entry.stop = subscribe(() => { entry.value = get() })
    live.push(entry)
    return entry.value
  },
}
const api = {}
new Function('exports', 'require', 'window', 'location', 'history', compiled)(
  api, name => name === 'react' ? react : trial, tab, address, memory,
)
const [, setCol] = api.useFieldNumber('col')
api.useField('mode')
api.useField('step')
const disclosure = api.useRawDisclosure()
api.useTrialHash()
setCol(511)
api.updateField({ mode: 'dn', row: 512 })
api.updateField({ step: 'operation' })
disclosure.onToggle({ currentTarget: { open: true } })
assert.equal(replacements, 4)
const chosen = camera + '&step=operation&row=512&col=511&mode=dn&raw=1'
assert.equal(address.hash, chosen + '&' + q)
assert.deepEqual(live.map(v => v.value), [511, 'dn', 'operation', 1, address.hash])
assert.equal(shareTrialUrl('jpl-vicar', address.href), root + chosen)
const returnTo = address.hash
address.hash = researchHash('resources', { kind: 'resource', item: { id: 'jpl-vicar' } }, returnTo)
assert.equal(shareTrialUrl('jpl-vicar', address.href), root + chosen)
address.hash = returnTo
tab.dispatchEvent(new Event('popstate'))
assert.equal(live[4].value, returnTo)
address.hash = camera + '&mode=iof&col=32'
tab.dispatchEvent(new Event('hashchange'))
assert.deepEqual(live.map(v => v.value), [32, 'iof', 'input', 0, address.hash])
address.hash = returnTo
tab.dispatchEvent(new Event('popstate'))
assert.deepEqual(live.map(v => v.value), [511, 'dn', 'operation', 1, returnTo])
assert.equal(replacements, 4)
for (const v of live) v.stop()
tab.dispatchEvent(new Event('hashchange'))
assert.deepEqual(memory.state, { fieldFilter: 'private-filter', orbitalPosition: { top: 283 } })

console.log('PASS workbench links', {
  cases: records.length, trials: Object.keys(trials).length,
  pixels: frame.profiles.length * frame.width, stars: sky.stars.length,
  history: 'replace, restore, archive roundtrip and clean copy',
})
