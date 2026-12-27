import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {loadTypeScript} from './load-typescript.mjs'
import c from '../public/data/themis/catalog.json' with {type:'json'}

const {address,settings,coordinates,pointSample,decode,compare,measure,profileCsv,pairs,extents,order}=loadTypeScript('src/themis/brightness.ts')
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' ≠ '+b)
const metadata=readFileSync(new URL('../public/repro/themis_pair.py',import.meta.url),'utf8')
const fields=c.scenes.map(s=>{
 const bytes=readFileSync(new URL('../public/data/themis/'+s.id+'.bin',import.meta.url))
 assert.ok(metadata.includes(s.sha256))
 assert.ok(s.url.endsWith(s.id+'.IMG')&&s.url.startsWith('https://static.mars.asu.edu/pds/ODTGEO_v2/'))
 assert.equal(sha(bytes),s.digest)
 const f=decode(c,s,bytes)
 assert.equal(sha(f.dn),s.projectedDigest)
 assert.equal(f.k.filter(Number.isNaN).length,s.missing)
 assert.throws(()=>decode(c,s,bytes.subarray(1)))
 assert.throws(()=>decode({...c,archive:'V2'},s,bytes))
 for(const [x,y,sample,line,dn,k] of s.checks){
   const read=pointSample(c,f,{x,y})
   assert.deepEqual([read.sample,read.line,read.dn],[sample,line,dn])
   if(!dn)assert.ok(k===null&&Number.isNaN(read.k))
   else near(read.k,k)
 }
 return f
})
const center={x:120,y:90}
assert.deepEqual(coordinates(c,center),{lon:350.54,lat:40.75})
assert.equal(fields.length,5)
const bad=settings('#/lab?experiment=themis&x=350&y=-3&pair=2&side=7&scale=fake')
assert.deepEqual(bad,{...center,pair:pairs[0],side:1,mode:'local'})
for(const [j,pair] of pairs.entries()){
 const m=compare(fields[pair.a],fields[pair.b])
 assert.equal(m.count,[36605,30902,42370][j])
 const n=c.width*c.height
 for(let i=0;i<n;i++){
   const v=m.delta[i]
   if(!m.a.dn[i]||!m.b.dn[i])assert.ok(Number.isNaN(v))
   else near(v,m.a.k[i]-m.b.k[i])
 }
 for(const side of extents){
  const s={pair,side,...center,mode:'delta'}
  for(const mode of order)assert.deepEqual(settings(address({...s,mode})),{...s,mode})
  const csv=profileCsv(c,m,s).trim().split('\r\n').map(row=>row.split(','))
  assert.equal(csv.length,242)
  assert.ok(!/NaN|Infinity|undefined/.test(csv.toString()))
  for(const [x,y] of [[0,0],[0,90],[1,179],[115,93],[125,85],[120,90],[240,180],[240,90],[165,74]]){
   const stat=measure(c,m,{x,y},side)
   let count=0,total=0,sumK=0
   for(let dy=-5;dy<=5;dy++)for(let dx=-5;dx<=5;dx++){
    if(x+dx<0||x+dx>=c.width||y+dy<0||y+dy>=c.height||Math.max(Math.abs(dx),Math.abs(dy))>=side/2)continue
    total++
    const i=(y+dy)*c.width+x+dx
    if(!m.a.dn[i]||!m.b.dn[i])continue
    count++;sumK+=m.delta[i]
   }
   assert.deepEqual([stat.count,stat.total],[count,total])
   if(!count)assert.ok(Number.isNaN(stat.delta))
   else near(stat.delta,sumK/count)
   if(y===90){
    assert.equal(csv[x+1].length,csv[0].length)
    assert.equal(csv[x+1].at(-1),count?(sumK/count).toFixed(6):'')
    assert.equal(+csv[x+1][9],m.a.dn[y*c.width+x])
    assert.equal(+csv[x+1][15],m.b.dn[y*c.width+x])
   }
  }
 }
 assert.throws(()=>measure(c,m,center,4))
 assert.throws(()=>measure(c,m,{x:-1,y:1},1))
}
const m=compare(fields[0],fields[1])
near(measure(c,m,center,1).delta,58.410742)
near(measure(c,m,{x:115,y:93},11).delta,64.4750767934)
near(measure(c,m,{x:125,y:85},11).delta,45.1155765455)
console.log('PASS THEMIS: 5 PDS subsets, 218,105 projected cells vs Python, 3 pair masks, 1/5/11-pixel windows, profile CSV and saved points.')
