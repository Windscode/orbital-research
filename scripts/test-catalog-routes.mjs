import assert from 'node:assert/strict'
import { readFile, access } from 'node:fs/promises'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { build } from 'vite'
import { loadTypeScript } from './load-typescript.mjs'
import { checkDirectoryProjections } from './check-directory-projections.mjs'

const { pageCatalog, readerCatalog, requestedProfile, catalogRoutes, fleetRoom } = loadTypeScript('src/catalogRoutes.ts')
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
  ['knowledge?view=graph&display=chord', 'knowledgeGraph', ['KnowledgeDirectory','StudyArchive','ReadingWorkspace','KnowledgeMap']],
  ['resources', 'tools', ['ResearchHub','ResourceDirectory']],
  ['resources?view=compare&compare=freeflyer,ansys-odtk', 'tools', ['ResearchHub','ResourceDirectory','SoftwareComparison']],
  ['resources?bench=gaia-archive', 'bench', ['ResearchHub','SoftwareFieldDesk']],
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
for(const pair of [
 ['model=soyuz&assembly=descent-module','soyuz'],
 ['read=vehicle%2Fchange-6&model=juno','change-6'],
 ['read=lesson%2Fgravity&model=juno',null],
 ['read=vehicle%2Fx%2Fy',null],['read=about&model=juno',null],
 ['model=../crew',null],['model=%2f',null],['model=__proto__',null],['model=',null],
])assert.equal(requestedProfile(new URLSearchParams(pair[0])),pair[1],pair[0])
const kinds = {lesson:'learning',resource:'library',vehicle:'vehicles',briefing:'briefings'}
const readData = async file => JSON.parse(await readFile(new URL('../research/'+file+'.json',import.meta.url),'utf8'))
const records = {}
for (const [kind, file] of Object.entries(kinds)) {
  records[kind] = await readData(file)
  assert.equal(readerCatalog(new URLSearchParams('model=x&read='+kind+'%2Fexample')), kind)
  if(kind==='briefing')assert.ok(catalogRoutes[kind].includes('briefings'))
  assert.ok(catalogRoutes[kind].includes('references'))
}
assert.equal('search' in catalogRoutes,false,'Search must not hydrate full catalog slices')

// Exercise the real Vite transform without writing a build or touching the dev server.
const virtual = [
  'references','fleet','route-links','directory','fleet-terms','search-headings','search-text','profiles',
  'lesson-index','lesson-terms','lesson-pages','tool-index','tool-terms','tool-pages','field-index','bench-tools',
]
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
await checkDirectoryProjections({records, index, output})
const headings=await index('search-headings')
const searchPages=output.filter(item=>item.facadeModuleId?.startsWith('\0virtual:orbital-search-body-'))
assert.ok(searchPages.length>1,'Full text must be loaded in independent pages')
const text={}
for(const page of searchPages){
  const records=await index(page.facadeModuleId.slice('\0virtual:orbital-'.length))
  for(const [id,body] of Object.entries(records)){
    assert.ok(!Object.hasOwn(text,id),'Duplicate paged text: '+id)
    text[id]=body
  }
}
const rowsById=new Map(headings.map(row=>[row.id,row]))
assert.equal(rowsById.size,headings.length)
assert.deepEqual(Object.keys(text).sort(),[...rowsById.keys()].sort())
for(const row of headings){
  assert.ok(row.title&&row.summary&&row.label&&!('searchText' in row),row.id)
  assert.equal(['page','plan','image','kind'].filter(key=>row[key]).length,1,row.id)
  assert.ok(typeof text[row.id]==='string'&&text[row.id].length>0,row.id)
}
for (const [id,ref] of Object.entries(references)){
  const row=rowsById.get(id)
  assert.equal(row.kind,ref.kind,id)
  assert.equal(row.title,ref.title,id)
  assert.equal(readerCatalog(new URLSearchParams({read:row.kind+'/'+id})),row.kind)
}
for(const row of headings.filter(row=>row.image)){
  assert.match(row.image,/^\/(images|data)\//,row.id)
  await access(new URL('../public'+row.image,import.meta.url))
}
assert.ok(headings.filter(row=>row.image).length>=105)
assert.equal(rowsById.get('study-webb').page,'lab?experiment=webb')
assert.match(text['study-webb'],/MAST/)
assert.match(text['aerospace-sim-ue-project'],/Dormand Prince/)
assert.equal(rowsById.get('ground-replay').plan,'ground-replay')
assert.ok(headings.some(h=>h.label==='工程图版'))
assert.ok(gzipSync(JSON.stringify(headings)).length<97000,'Quick search headings should fit under 97 kB over gzip')
console.log('Search destinations',headings.length,'kinds',new Set(headings.map(row=>row.label)).size)
const registry=output.find(chunk=>chunk.facadeModuleId==='\0virtual:orbital-profiles')
assert.equal(registry.dynamicImports.length,records.vehicle.length)
let biggest=0
for (const v of records.vehicle){
  const key='profile-'+v.id
  const part=output.find(chunk=>chunk.facadeModuleId==='\0virtual:orbital-'+key)
  assert.ok(part&&registry.dynamicImports.includes(part.fileName),key+' missing')
  const item=await index(key)
  assert.deepEqual(item,v,key+' must preserve complete record')
  assert.equal(requestedProfile(new URLSearchParams({read:'vehicle/'+v.id})),v.id)
  biggest=Math.max(biggest,Buffer.byteLength(part.code))
}
assert.ok(biggest<85000,'Current record should be small enough to open on mobile')
console.log('Vehicle profiles',records.vehicle.length,'largest in bytes',biggest)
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
assert.equal(pageCatalog('resources',new URLSearchParams({plan:workflows[0].id,bench:'gaia-archive'}),workflows),'bench')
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
    lessons:'virtual:orbital-lesson-pages', resources:'virtual:orbital-tool-pages', vehicles:'virtual:orbital-profiles',
    lessonIndex:'virtual:orbital-lesson-index', toolIndex:'virtual:orbital-tool-index', benchTools:'virtual:orbital-bench-tools',
    lessonTerms:'virtual:orbital-lesson-terms', toolTerms:'virtual:orbital-tool-terms',
    briefings:'research/briefings.json', graph:'research/knowledge-graph.json', workflows:'research/workflows.json',
    dossiers:'research/research-dossiers-v10.json', references:'virtual:orbital-references',
    routeLinks:'virtual:orbital-route-links', searchUI:named('SearchPanel'),searchText:'virtual:orbital-search-text', mediaItems:named('media'),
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
  assert.ok(!manifest['research/vehicles.json'],'No page may fetch all unabridged aircraft records')
  assert.ok(!manifest['research/learning.json']&&!manifest['research/library.json'],'No reader should load an entire lesson or tool catalog')
  assert.equal(manifest[chunks.vehicles].dynamicImports?.length,records.vehicle.length)
  const quickSearch = closure([chunks.searchUI])
  for (const key of Object.values(chunks).filter(key=>key!==chunks.searchUI)) assert.ok(!quickSearch.has(key),'Loaded with search headings: '+key)
  const fullText = Object.keys(kinds).map(kind=>kind+'s')
  const requiredText = {intelligence:'briefings'}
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
    assert.ok(!loaded.has(chunks.searchUI) && !loaded.has(chunks.searchText),href+' must not load global search')
    assert.ok(!loaded.has(chunks.lessonTerms) && !loaded.has(chunks.toolTerms),href+' defer local full text')
    assert.ok(![...loaded].some(k=>/^virtual:orbital-(lesson|tool)-page-/.test(k)),href+' defer article pages')
    assert.equal(loaded.has(chunks.graph),route==='knowledgeGraph',href+' graph data')
    assert.equal(loaded.has(chunks.lessonIndex),route==='knowledge'||route==='knowledgeGraph',href+' lesson cards')
    assert.equal(loaded.has(chunks.toolIndex),route==='tools',href+' tool cards')
    assert.equal(loaded.has(chunks.benchTools),route==='bench',href+' example lookup')
    if (route==='knowledge'||route==='knowledgeGraph') assert.ok(!loaded.has(chunks.mediaItems),'No photo archive for thumbnails')
    if (route==='tools'||route==='plan') assert.ok(!loaded.has(named('SoftwareFieldDesk')),'No case archive for directory/plan')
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
    if(href==='knowledge')assert.ok(bytes<175000&&compressed<70000,'Knowledge directory budget')
    if(href==='resources')assert.ok(bytes<350000&&compressed<145000,'Software directory budget')
    console.log(`${href}  JS +${bytes} B, gzip +${compressed} B`)
  }
}
