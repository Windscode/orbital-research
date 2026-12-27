import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const load = async name =>
  JSON.parse(await readFile(new URL(`../research/${name}.json`, import.meta.url), 'utf8'))
const [vehicles, audit] = await Promise.all([load('vehicles'), load('vehicle-audit-v26')])

// 固定本次审计范围。日后追加型号、调整展示顺序均不应改变这一批记录。
const reviewedIds = `
  falcon-9 electron ariane-6 sls-block-1 sputnik-1 explorer-1 vostok-1 mercury gemini
  apollo-csm apollo-lm saturn-v soyuz space-shuttle mir iss hubble jwst voyager-1
  cassini galileo new-horizons parker-solar-probe rosetta bepicolombo juice dragon-2
  starliner orion starship falcon-heavy new-glenn shenzhou tianzhou tiangong tianwen-1
  zhurong change-3 change-5 change-6 long-march-5 hayabusa2 slim h3 chandrayaan-3
  mangalyaan luna-9 venera-7 mariner-4 pioneer-10 tiros-1 telstar-1 landsat-1
  viking-1-lander mro euclid tess osiris-rex dawn juno kepler lucy insight huygens
  mars-express venus-express gaia planck herschel
`.trim().split(/\s+/)
const byId = new Map(vehicles.map(vehicle => [vehicle.id, vehicle]))
const notes = new Map(audit.entries.map(note => [note.id, note]))
assert.equal(byId.size, vehicles.length, 'Duplicate vehicle ID')
assert.equal(notes.size, audit.entries.length, 'Duplicate audit ID')
assert.equal(notes.size, 69)
assert.deepEqual([...notes.keys()].sort(), reviewedIds.sort())
assert.equal(audit.reviewedOn, '2026-12-26')
assert.match(audit.scope, /69/)
const urls = new Set()
const allowedFields = new Set(['status', 'dimensions', 'publicData', 'sources', 'systems', 'verifiedOn'])
for (const key of ['subject', 'finding', 'boundary']) {
  assert.equal(new Set(audit.entries.map(note => note[key])).size, notes.size, `Repeated ${key}`)
}

for (const [id, note] of notes) {
  const vehicle = byId.get(id)
  assert.ok(vehicle?.model?.review?.configuration, `${id} lacks configuration`)
  assert.equal(note.reviewedOn, audit.reviewedOn, id)
  for (const key of ['subject', 'finding', 'boundary']) {
    assert.match(note[key], /[\u4e00-\u9fff]/, `${id}.${key}`)
    assert.equal(note[key].trim(), note[key], `${id}.${key}`)
  }
  assert.match(note.finding, /\d/, `${id} lacks an identifiable measurement or date`)
  assert.equal(new Set(note.changed).size, note.changed.length, id)
  for (const key of note.changed) {
    assert.ok(allowedFields.has(key) && Object.hasOwn(vehicle, key), `${id} invalid changed field ${key}`)
  }
  // “无需改动”是有效结论，禁止只改核查日期。
  if (note.changed.includes('verifiedOn')) {
    assert.ok(note.changed.some(k => !['verifiedOn', 'sources'].includes(k)), id)
    assert.ok(vehicle.verifiedOn >= note.reviewedOn, id)
  }
  const listed = new Set(vehicle.sources.map(source => source.url))
  const documents = new Set([...listed, ...(vehicle.dataProducts ?? []).map(product => product.url)])
  const evidence = [...vehicle.dimensions, ...vehicle.publicData, ...vehicle.systems]
  for (const row of evidence) {
    assert.ok(documents.has(row.sourceUrl), `${id} unlisted evidence ${row.sourceUrl}`)
  }
  const cited = new Set()
  for (const { title, url } of note.sources) {
    const address = new URL(url)
    assert.equal(address.protocol, 'https:', url)
    assert.ok(!address.username && !address.password && address.hostname.includes('.'), url)
    assert.ok(title.includes('·') && !/官方任务 \/ 技术资料|官方历史 \/ 结构补充/.test(title), title)
    assert.ok(listed.has(url), `${id} missing audit source ${url}`)
    assert.ok(!cited.has(url), `${id} duplicate URL ${url}`)
    cited.add(url)
    urls.add(url)
  }
  assert.ok(evidence.some(row => cited.has(row.sourceUrl)), `${id} missing direct vehicle citation`)
}

// 对容易跨任务混用的参数，同时验证值、所属条目与原始文件。
function trace(id, value, source) {
  const vehicle = byId.get(id)
  const match = [...vehicle.dimensions, ...vehicle.publicData].find(row =>
    value.test(row.value) && source.test(row.sourceUrl))
  assert.ok(match, `${id}: expected ${value} in ${source}`)
}
trace('apollo-csm', /11 ft 5 in/, /A11_PressKit\.pdf/)
trace('apollo-lm', /31 ft/, /A11_PressKit\.pdf/)
trace('iss', /2026-11-05.*3B/, /install-final-roll-out-solar-array/)
trace('voyager-1', /2026-11-18.*259/, /reaching-one-light-day/)
trace('starship', /124\.4 m/, /content\.spacex\.com/)
trace('change-5', /约 1731 g/, /c6810939/)
trace('change-6', /1935\.3 g/, /c10567320/)
trace('hayabusa2', /744 m.*400 m/, /cosmos\.isas\.jaxa\.jp/)
trace('chandrayaan-3', /1752 kg/, /Chandrayaan3_Details\.html/)
trace('chandrayaan-3', /1749\.86 kg/, /Chandrayaan3_brochure\.pdf/)
trace('luna-9', /1538 kg.*99 kg/, /dlr\.de/)
trace('luna-9', /1583\.7 kg.*99\.8 kg/, /beyond-earth-tagged/)
trace('tess', /10\.5 cm/, /telescope_information/)
trace('gaia', /2026-12-02.*66.*2020-01-20/, /gaia-unveils/)
const [apogee, perigee] = [3503, 593].map(miles => Math.round(miles * 1.609344))
trace('telstar-1', new RegExp(`${apogee} × ${perigee} km`), /telstar-opened-era/)
assert.match(notes.get('juno').boundary, new RegExp(String((60 / 2) * 64)))
console.log(`PASS: ${notes.size} vehicle audits, ${urls.size} distinct cited URLs and cross-checked configuration boundaries.`)
