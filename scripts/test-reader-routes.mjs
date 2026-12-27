import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {loadTypeScript} from './load-typescript.mjs'

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8')
const data = name => JSON.parse(read('research/'+name+'.json'))
const {readingRoutes,routesFor,articleHref}=loadTypeScript('src/articleLinks.ts')
const {readExperiment}=loadTypeScript('src/lab/catalog.ts')
const {inlineTarget}=loadTypeScript('src/inlineTarget.ts')
const {modelAddress}=loadTypeScript('src/modelAddress.ts')
const {missions}=loadTypeScript('src/missionChronology.ts')
const {findResearchDetail,parseResearchHash,researchHash,sharedArticleHash}=loadTypeScript('src/reading.ts')
const entries={lessons:data('learning'),vehicles:data('vehicles'),resources:data('library'),briefings:data('briefings')}
assert.equal(sharedArticleHash({kind:'about'}),'#/home?read=about')
for (const home of ['', '#/home', '#/']) {
  const opened=modelAddress(home,'lro')
  assert.equal(parseResearchHash(opened).page,'home')
  assert.equal(opened,(home||'#/home')+'?model=lro')
  assert.equal(modelAddress(opened),home||'#/home')
}
const refs=new Map()
for(const [table,items] of Object.entries(entries))for(const item of items){
  const kind=table.slice(0,-1),id=item.id
  assert(!refs.has(id))
  const target={kind,item:{id}},ref={kind,id}
  refs.set(id,ref)
  const link=articleHref(ref)
  assert.equal(sharedArticleHash(target),link)
  assert.equal(findResearchDetail(link,entries).item.id,item.id)
  assert.deepEqual(inlineTarget(link),{type:'read',reader:target})
  // A source page can already hold an instrument, a mission clock or a model.
  for(const ctx of ['#/knowledge?view=graph&q=local&libraryQuery=private&extra=secret','#/lab?experiment=lro&t=6313&plot=terrain','#/intelligence?sequence=capture','#/images?image=lro-earthset','#/resources?view=compare&compare=freeflyer%2Cansys-odtk']){
    const page=parseResearchHash(ctx).page
    const opened=researchHash(page,target,ctx)
    assert.equal(sharedArticleHash(findResearchDetail(opened,entries)),link)
    assert.equal(researchHash(page,null,opened),ctx)
    const overlay=modelAddress(opened,'bepicolombo','heatshield','separated')
    assert.equal(modelAddress(overlay),ctx)
    assert.equal(researchHash(page,target,overlay),opened)
  }
}
for(const path of ['#/research?read=lesson%2Flunar-limb','#/vehicles?read=lesson%2Flunar-limb','#/knowledge?read=lesson%2Flunar-limb&node=2','#/knowledge?read=lesson%2Flunar-limb%2Fno','#/vehicles?pair=2&model=lro','#/vehicles?model=../not-a-model','https://example.com/#/vehicles?model=lro'])assert.equal(inlineTarget(path),undefined)
assert.deepEqual(inlineTarget('#/vehicles?model=bepicolombo&part=heatshield&assembly=separated'),{type:'model',id:'bepicolombo',part:'heatshield',assembly:'separated'})
const contextual='#/research?view=iss-power&channel=1B&sample=5&display=remain'
for(const link of ['#/vehicles?model=iss&part=irosa-2023&assembly=power-2023&spot=wing-1b','#/vehicles?model=soyuz&part=cabin&cabin=50%2C0%2C24.05&assembly=descent-module']){
 const d=inlineTarget(link)
 assert.equal(d.type,'model')
 const over=modelAddress(contextual,d.id,d.part,d.assembly,d.cabin,d.spot)
 assert.equal(modelAddress(over),contextual)
 assert.equal(researchHash('research',{kind:'vehicle',item:{id:d.id}},over),contextual+'&read=vehicle%2F'+d.id)
}
for(const suffix of ['spot=ida2','part=crew&spot=a&spot=b','part=crew&spot=a&cabin=0,1,2','part=crew&spot=../x','part=crew&model=mir'])assert.equal(inlineTarget('#/vehicles?model=iss&'+suffix),undefined)
const tasks=data('tool-tasks-v16'),desks=data('software-field-notes-v24')
assert.equal(new Set(readingRoutes.map(r=>r.id)).size,readingRoutes.length)
const linked=new Set()
for(const row of readingRoutes){
  assert.equal(row.records.length,new Set(row.records).size)
  assert(row.action&&row.title)
  const kinds=new Set()
  for(const id of row.records){
    linked.add(id)
    assert(refs.has(id),id)
    kinds.add(refs.get(id).kind)
    assert(routesFor(id).includes(row))
  }
  assert(kinds.size>=2,row.id)
  const [route,q]=row.href.split('?'),p=new URLSearchParams(q)
  assert(['#/lab','#/resources','#/research','#/images','#/project','#/intelligence'].includes(route))
  if(route==='#/lab')assert.equal(readExperiment(row.href)?.id,p.get('experiment'),row.href)
  if(p.get('mission'))assert(missions.find(m=>m.id===p.get('mission')),row.href)
  if(p.get('task'))assert(tasks.some(e=>e.id===p.get('task')),row.href)
  if(p.get('bench'))assert(desks.some(e=>e.id===p.get('bench')),row.href)
  if(p.get('compare'))for(const id of p.get('compare').split(','))assert.equal(refs.get(id).kind,'resource')
  if(route==='#/research')assert(read('src/studyCatalog.ts').includes('#/research?view='+p.get('view')),row.href)
}
assert.equal(readingRoutes.find(r=>r.id==='shadow').href.includes('plot=power'),true)
console.log('PASS reader navigation:',refs.size,'articles,',readingRoutes.length,'questions,',linked.size,'linked articles. Context and overlay round trips verified.')
