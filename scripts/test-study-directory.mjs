import assert from 'node:assert/strict'
import {loadTypeScript} from './load-typescript.mjs'
import {readFileSync,existsSync} from 'node:fs'
const {studySearchEntries,materialGroups,studies}=loadTypeScript('src/studyCatalog.ts')
const {readFilters,studyHash,studyList,counts,entryKey,groups,isFiltered}=loadTypeScript('src/research/directory.ts')
const {guides,byId,readingHref,guideHref}=loadTypeScript('src/research/guides.ts')
const {researchView}=loadTypeScript('src/research/routes.ts')
const unique=arr=>assert.equal(new Set(arr).size,arr.length)
const keySet=studies.map(s=>s.id)
const plain=readFilters('')
for(const [query,id] of [['JUICE 朗缪尔','rpwi'],['热导 反演','thermal-inference'],['OEM CCSDS','oem'],['CE3 LUT','change3'],['3I/ATLAS','hiric'],['蓝色幽灵号','lunar-eclipse'],['K2 飞轮','k2-drift'],['LAGEOS CPF','slr-forecast'],['祝融号','roper'],['CE6','nils'],['海盗一号','viking-stereo'],['Webb','webb'],['MIR','mir-power'],['International Space Station','iss-power'],['TW-1 磁强计','momag']]){
 assert.ok(studyList({...plain,query},[]).some(s=>s.id===id),query)
}
assert.equal(studyHash(plain),'#/research')
assert.equal(isFiltered(plain),false)
assert.equal(researchView('#/research?topic=thermal-power-coupling'),'routes')
assert.equal(researchView('#/research?view=data&case=galileo-asi&x=34'),'galileo')
assert.equal(researchView('#/research?view=missing'),'index')
assert.deepEqual(readFilters('#/research?type=X&show=X&material=X&layout=X&guide=X'),plain)
const saved=keySet.filter((_,i)=>i%4===0).map(entryKey)
unique(keySet);unique(studies.map(s=>s.href))
const from=studySearchEntries([])
unique(from.map(s=>s.page))
for(const s of studies){
 assert.ok(groups.includes(s.group)&&materialGroups.some(m=>m.items.includes(s.id)),s.id)
 assert.equal(from.find(v=>v.id===entryKey(s.id)).page,s.href.slice(2))
 if(s.href.startsWith('#/research?'))assert.notEqual(researchView(s.href),'index',s.id)
 assert.ok(studyList({...plain,query:s.title},[]).find(item=>item.id===s.id))
}
for(const m of materialGroups){
 unique(m.items)
 for(const id of m.items)assert.ok(byId.has(id),id)
}
let combos=0
for(const type of groups)for(const material of ['',...materialGroups.map(m=>m.id)])
 for(const query of ['','MRO','ＦＩＴＳ','STATION','SPICE Python','贝努','常数+搜索#?'])
  for(const only of [false,true])for(const detail of [true,false]){
    const f={...plain,type,material,query,saved:only,detail}
    const q=studyHash(f)
    assert.deepEqual(readFilters(q),f)
    assert.equal(researchView(q),'index')
    const matches=studyList(f,saved)
    const stats=counts(f,saved)
    assert.equal(stats.types.find(t=>t.type===type).n,matches.length)
    assert.equal(stats.materials.find(m=>m.id===material).n,matches.length)
    assert.equal(stats.types[0].n,stats.types.slice(1).reduce((n,k)=>n+k.n,0))
    if(only)assert.ok(matches.every(m=>saved.includes(entryKey(m.id))))
    if(query==='ＦＩＴＳ')assert.ok(matches.every(m=>JSON.stringify(m).toLowerCase().includes('fits')))
    if(query==='常数+搜索#?')assert.equal(matches.length,0)
    combos++
 }
unique(guides.map(g=>g.id))
let paths=0
for(const g of guides){
 assert.equal(readFilters(guideHref(g.id)).guide,g.id)
 assert.equal(researchView(guideHref(g.id)),'index')
 assert.equal(g.stages.length,3)
 unique(g.stages.map(([id])=>id))
 for(const [id,name,note] of g.stages){
   const s=byId.get(id)
   assert.ok(s&&name&&note.length>=22,id)
   const href=readingHref(id)
   assert.ok(href===s.href||href.startsWith(s.href+'&'))
   paths++
 }
}
const root=readFileSync('src/research/ReadingGuide.tsx','utf8')
for(const g of guides)assert.ok(root.includes('  '+g.id+': [' )||root.includes("  '"+g.id+"': ["),'Missing guide artwork '+g.id)
for(const path of root.matchAll(/'(\/(?:data|images)\/.+?\.(?:webp|svg|png))'/g))assert.ok(existsSync('public'+path[1]),path[1])
console.log({studies:studies.length,paths,combos,groups:groups.length-1,materials:materialGroups.length})
