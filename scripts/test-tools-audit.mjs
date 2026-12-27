import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (file) => JSON.parse(readFileSync(new URL('../research/' + file + '.json', import.meta.url), 'utf8'))
const library = read('library')
const audit = read('tools-audit-v26')
const revisions = read('document-revisions-v29')
const evidence = read('intelligence-sources-v9')
assert.equal(new Set(revisions.map(r=>r.id)).size,revisions.length)
for(const update of revisions){
  const item=library.find(t=>t.id===update.id)
  const checked=evidence.find(t=>t.id===update.source)
  assert(checked&&item&&update.previous!==update.url)
  assert.equal(update.url,item.docsUrl)
  assert.equal(update.checkedOn,checked.reviewedOn)
  assert(update.checkedOn>audit.checkedOn&&item.verifiedOn>=update.checkedOn)
  for(const url of [update.url,update.previous]){
    checkUrl(url)
    assert(checked.verification.links.some(l=>l.url===url),url)
  }
}
const statuses = ['verified', 'blocked', 'pending', 'na']
const applications = new Set(['官方案例', '官方任务资料', '机构公开应用记录'])
const byId = new Map(audit.records.map((record) => [record.id, record]))
const contacts = new Map()
const catalog = new Set()
const expected = new Set()
const refs = (r) => [
  r.url, r.docsUrl,
  ...r.usageEvidence.map((item) => item.sourceUrl),
  ...(r.starterWorkflowSources ?? []).map((s) => s.url),
  ...(r.additionalSources ?? []).map((s) => s.url),
]
const counts = (items) => Object.fromEntries(statuses.map((status) => [
  status, items.filter((item) => item.status === status).length,
]))

function checkUrl(url) {
  const parsed = new URL(url)
  assert.equal(parsed.protocol, 'https:', url)
  assert.equal(parsed.username + parsed.password, '', url)
}
function checkLink(item) {
  checkUrl(item.url)
  assert.ok(statuses.slice(0, 3).includes(item.status), item.url)
  assert.ok(item.http === null || Number.isInteger(item.http) && item.http >= 100 && item.http < 600, item.url)
  assert.ok(item.reason?.trim().length >= 8, item.url)
  if (item.finalUrl) checkUrl(item.finalUrl)
  if (item.status === 'verified') {
    assert.equal(item.http, 200, item.url)
    assert.doesNotMatch(item.title ?? '', /recaptcha|checking your browser|just a moment|403 forbidden/i)
  }
  if (item.http == null || [401, 403, 429, 451].includes(item.http)) assert.equal(item.status, 'blocked', item.url)
  const old = contacts.get(item.url)
  if (old) {
    for (const field of ['status', 'http', 'finalUrl']) assert.equal(old[field], item[field], item.url)
  }
  contacts.set(item.url, item)
}

assert.equal(audit.version, 1)
assert.match(audit.checkedOn, /^\d{4}-\d{2}-\d{2}$/)
assert.ok(audit.method.length >= 3)
assert.equal(byId.size, audit.records.length)
assert.equal(byId.size, library.length)
for (const r of library) {
  const record = byId.get(r.id)
  assert.ok(record, r.id)
  assert.equal(record.homepage.url, r.url, r.id)
  const revision=revisions.find(t=>t.id===r.id)
  // Test the original HTTP inventory against its recorded URL. Later
  // document readings are checked against their own dated evidence above.
  assert.equal(record.docs.url, revision?.previous || r.docsUrl, r.id)
  assert.ok(record.note?.trim().length >= 8, r.id)
  for (const field of ['title', 'category', 'kind', 'license', 'language', 'inputs', 'outputs', 'limitations', 'sourceTitle']) {
    assert.ok(r[field]?.trim(), r.id + '.' + field)
  }
  assert.ok(r.workflow?.length && r.usageEvidence?.length, r.id)
  for (const url of refs(revision ? {...r,docsUrl:revision.previous} : r)) {
    checkUrl(url)
    expected.add(url)
    catalog.add(url)
  }
  checkLink(record.homepage)
  checkLink(record.docs)
  const claims = r.usageEvidence.filter((e) => applications.has(e.evidenceType)).map((e) => e.sourceUrl)
  assert.equal(record.application.status === 'na', claims.length === 0, r.id)
  assert.deepEqual(new Set(record.application.sources), new Set(claims), r.id)
  assert.notEqual(record.license.status, 'na', r.id)
  for (const field of ['license', 'application']) {
    const review = record[field]
    assert.ok(statuses.includes(review.status), r.id)
    assert.ok(review.reason?.trim().length >= 8, r.id)
    assert.equal(review.sources.length, new Set(review.sources).size, r.id)
    if (review.status !== 'na') assert.ok(review.sources.length, r.id)
    for (const url of review.sources) {
      checkUrl(url)
      expected.add(url)
    }
  }
}
for (const link of audit.linkChecks) {
  assert.ok(!contacts.has(link.url), 'duplicate URL ' + link.url)
  checkLink(link)
}
assert.deepEqual(new Set(contacts.keys()), expected)
assert.equal(audit.stats.tools, library.length)
assert.equal(audit.stats.catalogUrls, catalog.size)
assert.equal(audit.stats.totalUrls, expected.size)
assert.deepEqual(audit.stats.access, counts([...contacts.values()]))
for (const field of ['homepage', 'docs', 'license', 'application']) {
  assert.deepEqual(audit.stats[field], counts(audit.records.map((r) => r[field])), field)
}
assert.ok(byId.get('orekit').docs.url.includes('13.1.3'))
assert.match(library.find((r) => r.id === 'mathworks-satcom').license, /Communications Toolbox.*DSP System Toolbox.*Signal Processing Toolbox/)
assert.equal(library.find((r) => r.id === 'space-track').accessModel, 'restricted')
assert.equal(library.find((r) => r.id === 'spenvis').accessModel, 'restricted')
for (const [citation, ids] of [
  ['20230009593', ['ansys-fluent', 'star-ccm']],
  ['20250000839', ['ansys-mechanical']],
  ['19900012096', ['msc-nastran']],
  ['20230010613', ['nasa-nos3']],
]) {
  for (const id of ids) assert.ok(byId.get(id).application.sources.includes('https://ntrs.nasa.gov/citations/' + citation))
}
console.log('PASS: ' + library.length + ' tools, ' + catalog.size + ' catalog URLs, ' + expected.size +
  ' unique URLs including review sources. Local snapshot checks only.')

// Opt-in, read-only check for one record. A successful request alone cannot
// establish product identity, license, permitted usage or application scope.
const option = process.argv.find((arg) => arg.startsWith('--recheck='))
if (option) {
  const id = option.slice('--recheck='.length)
  const resource = library.find((r) => r.id === id)
  assert.ok(resource, 'Choose an existing tool ID, for example --recheck=orekit')
  const record = byId.get(id)
  const links = new Set([...refs(resource), ...record.license.sources])
  console.log('Read-only GET for ' + id + '. Inspect source content before revising any conclusion.')
  for (const url of links) {
    const saved = contacts.get(url)
    let current
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(15000) })
      current = String(response.status) + (response.url === url ? '' : ' → ' + response.url)
      await response.body?.cancel()
    } catch (error) {
      current = error.cause?.code ?? error.name
    }
    console.log(url + '\n  ' + (saved.http ?? 'no response') + ' (' + saved.status + ') → ' + current)
  }
}
