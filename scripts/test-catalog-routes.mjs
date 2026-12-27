import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { build } from 'vite'
import { loadTypeScript } from './load-typescript.mjs'

const { pageCatalog, readerCatalog, catalogRoutes, fleetRoom } = loadTypeScript('src/catalogRoutes.ts')
const { missionIndex } = loadTypeScript('src/missionIndexData.ts')
const pages = [
  ['home', 'none', []],
  ['lab?experiment=numerical', 'none', ['OrbitLab']],
  ['project', 'none', ['ProjectShowcase']],
  ['research?view=data', 'none', ['ResearchWorkspace']],
  ['images', 'none', ['MediaLibrary']],
  ['vehicles', 'none', ['VehicleAtlas','MissionIndex']],
  ['vehicles?exhibit=index&find=hubble', 'none', ['VehicleAtlas','MissionIndex']],
  ['vehicles?exhibit=external', 'none', ['VehicleAtlas','AgencyModelRoom']],
  ['vehicles?exhibit=single', 'none', ['VehicleAtlas','VehicleDirectory']],
  ['vehicles?exhibit=scale', 'none', ['VehicleAtlas','FleetScale']],
  ['vehicles?exhibit=scale&axis=height','none',['VehicleAtlas','LauncherScale']],
  ['vehicles?pair=tianzhou,tiangong-2', 'none', ['VehicleAtlas','FleetScale']],
  ['vehicles?media=photos', 'none', ['VehicleAtlas','VehicleDirectory']],
  ['intelligence', 'intelligence', ['IntelligenceHub']],
  ['knowledge', 'knowledge', ['KnowledgeDirectory','StudyArchive','ReadingWorkspace']],
  ['resources', 'tools', ['ResearchHub']],
  ['resources?bench=gaia-archive', 'tools', ['ResearchHub']],
  ['resources?plan=ground-replay', 'plan', ['ResearchHub']],
  ['research?view=routes', 'routes', ['ResearchWorkspace','ResearchDossiers']],
  ['research?topic=thermal-power-coupling', 'routes', ['ResearchWorkspace','ResearchDossiers']],
]
for (const [href, expected] of pages) {
  const [page, query] = href.split('?')
  const params = new URLSearchParams(query)
  assert.equal(pageCatalog(page,params), expected, href)
  params.set('read','briefing/example')
  assert.equal(pageCatalog(page,params), expected, 'A reader must not change the underlying page')
  assert.equal(readerCatalog(params), 'briefing')
}
for (const key of ['family','region','era','q','media']) {
  const params=new URLSearchParams({[key]:'x'})
  assert.equal(fleetRoom(params), 'single')
  assert.equal(pageCatalog('vehicles',params), 'none')
}
for (const read of ['about','missing','lesson','vehicle/','resource/x/y','other/unknown']) {
  assert.equal(readerCatalog(new URLSearchParams({read})), 'none')
}
assert.equal(readerCatalog(new URLSearchParams('model=voyager-1&part=dish')), 'vehicles')
const kinds = {lesson:'learning',resource:'library',vehicle:'vehicles',briefing:'briefings'}
const readData = async file => JSON.parse(await readFile(new URL('../research/'+file+'.json',import.meta.url),'utf8'))
const records = {}
for (const [kind, file] of Object.entries(kinds)) {
  records[kind] = await readData(file)
  assert.equal(readerCatalog(new URLSearchParams('model=x&read='+kind+'%2Fexample')), kind)
  assert.ok(catalogRoutes[kind].includes(kind+'s'))
  assert.ok(catalogRoutes[kind].includes('references'))
  assert.ok(catalogRoutes[kind].every(slice=>catalogRoutes.search.includes(slice)), 'Search results must open without a second catalog request')
}
assert.ok(catalogRoutes.search.includes('searchExtras'))

// Exercise the real Vite transform without writing a build or touching the dev server.
const virtual = ['references','fleet','route-links','directory','fleet-terms']
const {output} = await build({
  logLevel:'silent',
  build:{write:false,manifest:false,copyPublicDir:false,rollupOptions:{
    input:virtual.map(key=>'virtual:orbital-'+key),preserveEntrySignatures:'strict',
  }},
})
async function index(key) {
  const chunk = output.find(item => item.facadeModuleId === '\0virtual:orbital-'+key)
  assert.ok(chunk, key)
  return (await import('data:text/javascript;base64,'+Buffer.from(chunk.code).toString('base64'))).default
}
const references = await index('references'), fleet = await index('fleet'), links = await index('route-links')
assert.equal(links.resourceCount, records.resource.length)
let count = 0
for (const [kind, items] of Object.entries(records)) {
  for (const item of items) {
    assert.deepEqual(references[item.id], {kind,id:item.id,title:item.title??item.name})
    count++
  }
}
assert.equal(Object.keys(references).length,count)
const missionRows = vehicles => missionIndex(vehicles).map(({vehicle,...row})=>({...row,local:vehicle?.id,year:vehicle?.year,organization:vehicle?.organization}))
assert.deepEqual(missionRows(fleet),missionRows(records.vehicle),'Mission search, ordering and local model links')
assert.ok(!fleet.some(v=>v.model||v.publicData||v.inference))
const directory = await index('directory')
const terms = await index('fleet-terms')
assert.deepEqual(directory.map(v=>v.id),records.vehicle.map(v=>v.id))
assert.deepEqual(Object.keys(terms).sort(),records.vehicle.map(v=>v.id).sort())
for(const [i,entry] of directory.entries()) {
  const v=records.vehicle[i]
  for(const field of ['name','year','family','country','mission','type','summary'])assert.equal(entry[field],v[field])
  assert.deepEqual(entry.dimensions,v.dimensions.map(({label,value})=>({label,value})))
  assert.equal(entry.model?.review?.configuration,v.model?.review?.configuration)
  assert.deepEqual(entry.model?.review?.features.map(f=>f.title),v.model?.review?.features.map(f=>f.title))
  assert.equal(entry.model?.disclaimer||entry.limitations[0], v.model?.disclaimer||v.limitations[0])
  assert.ok(!entry.sources&&!entry.systems&&!entry.publicData&&!entry.model?.parts)
  for (const field of [v.name,v.organization,...v.publicData.map(d=>d.parameter),...(v.systems||[]).map(d=>d.name),...(v.dataProducts||[]).map(d=>d.name),...(v.model?.review?.features||[]).map(d=>d.detail)].filter(Boolean)){
    assert.ok(terms[v.id].includes(field),v.id+' missing search term '+field.slice(0,30))
  }
}
assert.ok(Buffer.byteLength(JSON.stringify(directory)) < Buffer.byteLength(JSON.stringify(records.vehicle))*.16)
const workflows = await readData('workflows')
assert.equal(pageCatalog('resources',new URLSearchParams('plan=unknown'),workflows),'tools')
assert.equal(pageCatalog('resources',new URLSearchParams({plan:workflows[0].id}),workflows),'plan')
assert.equal(pageCatalog('resources',new URLSearchParams({plan:workflows[0].id,bench:'gaia-archive'}),workflows),'tools')
const plans = [...workflows, ...(await readData('research-dossiers-v10')).dossiers]
records.briefing.sort((a,b)=>b.date.localeCompare(a.date))
const fields = {
  lesson:['id','title','sources'], vehicle:['id','name','sources'],
  resource:['id','title','url','docsUrl','license','verifiedOn'], briefing:['id','title','source','publishedOn','date'],
}
for (const [kind, keys] of Object.entries(fields)) {
  const ids = new Set(plans.flatMap(plan=>plan[kind+'Ids']||[]))
  const rows = records[kind].filter(item=>ids.has(item.id))
  assert.equal(rows.length,ids.size,'Unknown '+kind+' in research references')
  const expected = rows.map(item=>Object.fromEntries(keys.filter(key=>Object.hasOwn(item,key)).map(key=>[key,item[key]])))
  assert.deepEqual(links[kind+'s'],expected,'Research downloads must preserve '+kind+' references and ordering')
}
console.log(`PASS: ${pages.length} page variants, ${count} reader targets, ${fleet.length} local mission records and ${plans.length} complete research reference lists.`)

// Optional production check. Follow static imports from route entries and requested data only.
const flag = process.argv.indexOf('--dist')
if (flag !== -1) {
  const base = process.argv[flag+1] || 'dist'
  const manifest = JSON.parse(await readFile(join(base,'.vite/manifest.json'),'utf8'))
  const named = name => {
    const key = Object.keys(manifest).find(k=>manifest[k].name===name && manifest[k].isDynamicEntry)
    assert.ok(key, 'Missing dynamic entry '+name)
    return key
  }
  const chunks = {
    lessons:'research/learning.json', resources:'research/library.json', vehicles:'research/vehicles.json',
    briefings:'research/briefings.json', graph:'research/knowledge-graph.json', workflows:'research/workflows.json',
    dossiers:'research/research-dossiers-v10.json', references:'virtual:orbital-references',
    routeLinks:'virtual:orbital-route-links', searchExtras:'src/catalogData.ts', mediaItems:named('media'),
  }
  function closure(roots) {
    const result = new Set(roots)
    for (const key of result) for (const child of manifest[key].imports || []) result.add(child)
    return result
  }
  const entry = Object.keys(manifest).find(k=>manifest[k].isEntry)
  const initial = closure([entry])
  for (const key of Object.values(chunks)) {
    assert.ok(manifest[key]?.isDynamicEntry && !initial.has(key),'Expected deferred '+key)
  }
  const fullText = Object.keys(kinds).map(kind=>kind+'s')
  const requiredText = {knowledge:'lessons', intelligence:'briefings', tools:'resources', vehicles:'vehicles'}
  const seen = new Set()
  console.log('Static JS for each route and its data, excluding startup and subsequent dynamic imports')
  for (const [href,route,components] of pages) {
    const variant = [route,...components].join('/')
    if (seen.has(variant)) continue
    seen.add(variant)
    const parts = catalogRoutes[route]
    const loaded = closure([...components.map(named),...parts.map(part=>chunks[part])])
    for (const part of fullText) {
      assert.equal(loaded.has(chunks[part]),part===requiredText[route],href+' '+part)
    }
    assert.ok(!loaded.has(chunks.searchExtras),href+' must not load global search')
    let bytes=0, compressed=0
    for (const key of loaded) if (!initial.has(key)) {
      const file = await readFile(join(base,manifest[key].file))
      bytes+=file.length
      compressed+=gzipSync(file).length
    }
    if (href === 'vehicles?exhibit=single') {
      for (const key of [chunks.mediaItems,'virtual:orbital-fleet-terms',chunks.vehicles]) {
        assert.ok(manifest[key]?.isDynamicEntry&&!loaded.has(key),'Load on request only: '+key)
      }
      assert.ok(bytes<280000,'Directory and comparison controls must stay under 280 kB before search/photo data')
    }
    console.log(`${href}  JS +${bytes} B, gzip +${compressed} B`)
  }
}
