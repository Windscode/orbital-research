import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {loadTypeScript} from './load-typescript.mjs'

const {order,modes,decode,papers,channelFor,intersects,yearCount}=loadTypeScript('src/issPower/analysis.ts')
const {address,decodeAddress,initial}=loadTypeScript('src/issPower/view.ts')
const {inlineTarget}=loadTypeScript('src/inlineTarget.ts')
const {modelAddress}=loadTypeScript('src/modelAddress.ts')
const {selectConfiguration}=loadTypeScript('src/flightConfigurations.ts')
const data=name=>readFileSync('public/data/iss-power/'+name,'utf8')
const raw=JSON.parse(data('strings.json'))
const s=decode(raw)
const close=(v,expected,eps=1e-9)=>assert.ok(Number.isFinite(v)&&Math.abs(v-expected)<=eps,
  String(v)+' is outside '+expected+' ± '+eps)
function csv(name,rows,columns){
  const dataRows=data(name+'.csv').trimEnd().split(/\r?\n/).map(line=>line.split(','))
  assert.equal(dataRows.length,rows+1,name)
  for(const row of dataRows)assert.equal(row.length,columns,name)
  return dataRows.slice(1)
}
const prog=readFileSync('public/repro/iss_power.py','utf8')
for(const r of Object.values(raw.sources)){
  assert.match(r.sha256,/^[0-9a-f]{64}$/)
  assert.ok(prog.includes(r.sha256))
  assert.equal(r.url,'https://ntrs.nasa.gov/api/citations/'+r.id+'/downloads/'+r.filename)
}
assert.deepEqual([s.currentSource,papers.spw25],[raw.sources.spw24.url,raw.sources.spw25.url])

// Independent convex clipping of a failure mark to a silhouette. The
// implementation in the site and in Python instead uses separating axes.
function clippedArea(poly,mask){
  for(const [i,[a,b]] of mask.entries()){
    const [c,d]=mask[(i+1)%4]
    const signed=([x,y])=>(c-a)*(y-b)-(d-b)*(x-a)
    const clipped=[]
    for(const [j,v] of poly.entries()){
      const w=poly[(j+1)%poly.length]
      const start=signed(v),end=signed(w)
      if(start>0)clipped.push(v)
      if((start>0)!==(end>0)){
        const t=start/(start-end)
        clipped.push([v[0]+t*(w[0]-v[0]),v[1]+t*(w[1]-v[1])])
      }
    }
    poly=clipped
  }
  return Math.abs(poly.reduce((sum,[x,y],i)=>{
    const [u,v]=poly[(i+1)%poly.length]
    return sum+x*v-y*u
  },0))/2
}
const square=[[0,0],[1,0],[1,1],[0,1]]
for(const [dx,dy,hit] of [[0,0,true],[1,0,false],[1,1,false],[.999,0,true],[0,-1,false],[.9,-.9,true]]){
  const shape=square.map(([x,y])=>[x+dx,y+dy])
  assert.equal(clippedArea(shape,square)>0,hit)
  assert.equal(intersects(square,shape),hit)
  assert.equal(intersects(shape.toReversed(),square),hit)
}
assert.equal(intersects(square,[[-1,.501],[.501,-1],[.7,-1],[-1,.7]]),false)
assert.deepEqual([s.legacy,s.changed,s.remaining],[45,23,22])
assert.deepEqual(s.wings.map(w=>[w.id,w.beam,w.count,w.changed,w.remaining,w.retrofit]),[
  ['4B','P6',2,1,1,2021],['2A','P4',3,0,3,null],['3A','S4',7,5,2,2022],['1B','S6',22,12,10,2023],
  ['2B','P6',3,2,1,2021],['4A','P4',2,0,2,2022],['1A','S4',4,3,1,2023],['3B','S6',2,0,2,null],
])
const markers=csv('markers',45,11)
let hits=0
for(const [index,q] of raw.legacy.entries()){
  const k=channelFor(q),w=s.wings.find(t=>t.id===k)
  const m=w.marks.find(t=>t.id===index+1)
  assert.deepEqual(q,m.shape)
  assert.deepEqual(markers[index].slice(0,3),[String(index+1),k,String(Number(m.changed))])
  assert.deepEqual(markers[index].slice(3).map(Number),q.flat())
  const match=raw.masks.filter(z=>clippedArea(q,z)>1e-8)
  assert.equal(match.length,m.changed?1:0)
  if(m.changed){assert.deepEqual(match[0],w.mask);hits++}
}
assert.equal(hits,23)

// The two 22 counts are different quantities. Preserve the discrepancy
// between the 2018 recap and the 2018 point of the later annual series.
assert.equal(s.historical,22)
assert.equal(s.annual[18].count,20)
assert.deepEqual(s.annual.map(t=>t.count),[0,1,1,1,1,1,1,1,1,1,5,6,9,12,13,13,16,17,20,22,23,25,45,45,45])
assert.deepEqual(s.annual.slice(21).map(t=>[t.remaining,t.changed]),[[22,3],[37,8],[22,23],[22,23]])
assert.equal(yearCount(445),0)
assert.equal(yearCount(13),50)
assert.throws(()=>yearCount(445-432/100),/ISS/)
for(const [index,row] of csv('annual',25,7).entries()){
  const t=s.annual[index],a=raw.years[index]
  assert.deepEqual(row.map(Number),[...a,t.count,t.remaining,t.changed])
  close(a[1],43+index*1040/24,.5)
  for(const [y,n] of [[a[2],t.count],[a[3],t.remaining]]){
    for(const shift of [-2,2])assert.equal(Math.abs(Math.round((445-y-shift)*50/432)),n)
  }
  assert.equal(t.count-t.remaining,t.changed)
}

// Compare the spatial 1B blanket rows, the five availability states and
// the final page-14 mask. These are not electrical shunt sequence IDs.
assert.deepEqual(raw.rows,{
  right:[27,38],damage:[14,15,18,19,22,23,26,27,30,31,34,35],
  isolated:[2,3,6,7,10,11,38,39],rerouted:[2,3,6,7,10,11,14,15,18,19,22,23],
})
for(const [i,row] of csv('wiring',41,5).entries()){
  const flags=['right','damage','isolated','rerouted'].map(k=>Number(raw.rows[k].includes(i+1)))
  assert.deepEqual(row.map(Number),[i+1,...flags])
  const [old,failed,cut,rerouted]=flags
  s.rows.forEach((rows,j)=>assert.deepEqual(rows[40-i],{
    row:i+1,right:old?'prior':'normal',
    left:j===4&&rerouted?'rerouted':j>=3&&cut?'isolated':j>=1&&failed?'damage':'normal',
  }))
}
const affected=rows=>rows.flatMap(r=>[r.left,r.right]).filter(k=>k!=='rerouted'&&k!=='normal').length
assert.deepEqual(s.rows.map(affected),[2,14,14,22,10])
assert.equal(affected(s.rows[4]),s.wings.find(v=>v.id==='1B').remaining)

assert.deepEqual(raw.axes,{after:[85.5,451,50,120],unplug:[85.5,451.5,50,120],damage:[86,451,80,112]})
assert.deepEqual(s.current.map(t=>t.checks.length),[2,2,1,1,0])
assert.deepEqual(s.current.map(t=>[t.left.toFixed(1),t.right.toFixed(1)]),[
  ['107.4','104.7'],['83.8','104.0'],['82.7','102.8'],['58.1','101.5'],['87.7','103.0'],
])
close(s.maxGap,.169410,1e-6)
close(s.current[4].left-s.current[3].left,29.5178,.0001)
close(s.current[4].right-s.current[3].right,1.4364,.0001)
const seen=new Set()
for(const [key,n,...cells] of csv('shunt',11,8)){
  const sample=s.current[Number(n)-1],pair=[sample,...sample.checks].find(q=>q.key===key)
  seen.add(key+n)
  assert.deepEqual(cells.slice(0,4).map(Number),pair.pixels)
  const [top,bottom,min,max]=raw.axes[key]
  for(const [j,amp] of [pair.left,pair.right].entries()){
    close(Number(cells[4+j]),amp,.00005)
    close(amp,min+(bottom-pair.pixels[1+2*j])*(max-min)/(bottom-top))
    assert.ok(Math.abs(amp-[sample.left,sample.right][j])<.17)
  }
}
assert.equal(seen.size,11)

// Fail closed if a malformed or mismatched response arrives.
for(const corrupt of [
  r=>r.schema++,r=>r.sources.spw24.url='https://example.org',r=>r.sources.spw25.url='',
  r=>r.legacy.pop(),r=>r.early.shift(),r=>r.masks.pop(),r=>r.masks[0]=r.masks[1],r=>r.legacy[9]=r.legacy[8],
  r=>r.legacy[0][1][0]=NaN,r=>r.masks[0].reverse().splice(1,1),r=>r.masks[3][1]=r.masks[3][0],
  r=>r.years.reverse(),r=>r.years[11][2]+=4,r=>r.years[13][1]+=2,r=>r.years[23][3]+=9,
  r=>r.current.after.pop(),r=>r.current.unplug[1][3]+=8,r=>r.current.damage[0][1]=0,
  r=>r.current.after[4][1]='257',r=>r.current.after[4][0]=r.current.after[4][2]=703,
  r=>r.axes.damage[1]=NaN,r=>r.years[11][2]=r.years[11][3]=445,
  r=>r.current.after[4][2]-=1.5,r=>r.rows.right[0]=42,r=>r.rows.damage[3]=r.rows.damage[2],
  r=>r.rows.isolated[2]=r.rows.damage[5],r=>r.rows.rerouted[2]=41,
]){
  const bad=structuredClone(raw)
  corrupt(bad)
  assert.throws(()=>decode(bad),/ISS/)
}

const url='#/research?view=iss-power&channel=1B'
assert.equal(address(initial),url)
for(const channel of order)for(const mode of modes)for(const sample of [1,2,3,4,5]){
  for(const {year} of s.annual){
    const v={channel,mode,sample,year}
    assert.deepEqual(decodeAddress(address(v)),v)
  }
}
for(const bad of ['','0','-2','05','1b','9A','6','1.5','1e3','2000.0','1999','2025','null','NaN']){
  const query=['year','display','sample','channel'].map(k=>k+'='+bad).join('&')
  assert.deepEqual(decodeAddress('#/research?view=iss-power&'+query),initial)
}
const next={channel:'3B',mode:'remain',sample:2,year:2007}
const reader=address(next,url+'&read=vehicle/iss&scope=x&scope=y')
const params=new URLSearchParams(reader.split('?')[1])
assert.equal(params.get('read'),'vehicle/iss')
assert.deepEqual(params.getAll('scope'),['x','y'])
assert.deepEqual(decodeAddress(reader),next)
for(const year of [2021,2023,2026]){
  const assembly='power-'+year,part='irosa-'+year
  assert.equal(selectConfiguration('iss',assembly,part).key,assembly)
  const link='#/vehicles?model=iss&part='+part+'&assembly='+assembly
  const target=inlineTarget(link)
  assert.deepEqual([target.type,target.id,target.part,target.assembly],['model','iss',part,assembly])
  const overlay=address(next,modelAddress(url,'iss',part,assembly))
  assert.deepEqual(decodeAddress(overlay),next)
  assert.equal(modelAddress(overlay),address(next))
}
const spot=modelAddress(url,'iss','irosa-2023','power-2023',undefined,'wing-1b')
const closeUp='#/vehicles?model=iss&part=irosa-2023&assembly=power-2023&spot=wing-1b'
assert.deepEqual(inlineTarget(closeUp),{type:'model',id:'iss',part:'irosa-2023',assembly:'power-2023',spot:'wing-1b'})
assert.equal(new URLSearchParams(address(next,spot).split('?')[1]).get('spot'),'wing-1b')
assert.equal(modelAddress(address(next,spot)),address(next))
console.log('ISS power · 45 clipped marks, 25 annual pairs, 82 spatial rows × 5 states, 11 current pairs, CSVs and links passed')
