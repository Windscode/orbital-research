import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {Vector3,Matrix3} from 'three'
import {loadTypeScript} from './load-typescript.mjs'

const parser=loadTypeScript('src/k2/archive.ts')
const m=loadTypeScript('src/k2/analysis.ts')
const ui=loadTypeScript('src/k2/controls.ts')
const file='public/data/k2/c05'
const h=JSON.parse(readFileSync(file+'.json','utf8'))
const blob=readFileSync(file+'.bin')
const sha=b=>createHash('sha256').update(b).digest('hex')
const unpack=b=>parser.inflate(h,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))
const close=(x,ref,tol=1e-8)=>assert.ok(Math.abs(x-ref)<=tol,x+' vs '+ref+' (tolerance '+tol+')')
const vclose=(x,y,tol)=>x.forEach((v,i)=>close(v,y[i],tol))
const sum=a=>a.reduce((n,x)=>n+x,0)
const real=a=>Array.from(a).filter(Number.isFinite)
const mean=a=>sum(a)/a.length
const table=t=>Object.fromEntries(t.bins)
assert.equal(sha(blob),h.sha256)
const raw=inflateSync(blob)
assert.equal(sha(raw),h.rawSha256)
assert.equal(h.rawSha256,'92811d9534776acc0bd7aa9370e2bff228928862203f76314a72260c4aa25234')
assert.equal(h.sources.length,7)
for(const s of h.sources) {
  assert.ok(s.url.startsWith('https://archive.stsci.edu/missions/k2/'))
  assert.ok(s.url.endsWith(s.name))
  assert.match(s.sha256,/^[a-f0-9]{64}$/)
  if (s.range) {
    assert.equal(s.range[0],s.headerBytes+s.rowBytes*s.firstRow)
    assert.equal(s.range[1]-s.range[0]+1,s.rowCount*s.rowBytes)
  } else assert.equal(s.hduChecksums.length,3)
}
const d=await unpack(blob)
await assert.rejects(unpack(blob.subarray(2)))
const corrupt=Buffer.from(blob);corrupt[120]^=1
await assert.rejects(unpack(corrupt))
assert.throws(()=>parser.unpack({...h,arrays:[...h.arrays,h.arrays[0]]},raw))
assert.equal(m.frames(d),196)
assert.deepEqual(h.boresight,[130.1576478,16.829614])
assert.deepEqual([h.first,h.last,h.shortFirst,h.start,h.stop],[107552,111214,3215020,108575,108770])
close(h.lcSeconds,1765.462885941888)
close(h.scSeconds,58.84876286472961)
close(h.lcSeconds/h.scSeconds,30)
assert.equal(h.channel,13)
assert.equal(h.release,31)
assert.deepEqual(d.stars.map(v=>v.meta.epic),[211414081,211412252])
assert.deepEqual([m.FIRE,m.MAYBE,m.DUMP,m.GAP],[2**20,2**19,2**5,2**16])
const q=d.stars[0].quality
assert.equal(q.length,3663)
assert.equal(d.scQuality.length,109890)
assert.equal(real(d.time).length,3657)
assert.deepEqual(m.readerMasks,{none:0,default:1130799,hard:1664431,hardest:2096639})
const holes=[108055,108056,108057,110167,110168,110169]
for(const star of [0,1]) {
  for(const [mask,pixel,curve,fire,possible,unload] of [
    ['none',3663,3657,199,2,37],['default',3446,3446,0,2,0],
    ['hard',star?3430:3419,star?3430:3419,0,0,0],
    ['hardest',star?3419:3412,star?3419:3412,0,0,0],
  ]) {
    assert.deepEqual(m.readerAudit(d,star,mask),{pixel,curve,fire,possible,unload,gaps:mask==='none'?holes:[]})
  }
  for (const lc of [108593,108605]) assert.notEqual(d.stars[star].quality[lc-h.first]&m.readerMasks.default,0)
}
assert.equal(d.scQuality.filter(q=>!(q&m.readerMasks.default)).length,108780)
assert.equal(d.scQuality.filter(q=>!(q&m.readerMasks.default)&&(q&m.MAYBE)).length,75)
close(m.lcStamp(d,0),57139.10618842)
close(m.lcStamp(d,1041),57160.37756972)
assert.equal(ui.clock(m.lcStamp(d,1041),true),'05-18 09:03:42')
for(let i=0;i<q.length;++i) {
  assert.equal(!Number.isFinite(m.lcStamp(d,i)),!!(q[i]&65536))
  assert.equal(q[i]&(32|524288|1048576),d.stars[1].quality[i]&(32|524288|1048576))
}
const stats=m.season(d)
assert.equal(stats.raw.slots.length,199)
assert.equal(stats.group.slots.length,185)
assert.deepEqual(stats.possible,[0,3662])
assert.equal(stats.confirmed.length,187)
assert.deepEqual(stats.uncertain,[862,958,1534,1726,2110,2302,2494,2553,2686,2925,3262,3358])
assert.equal(d.scQuality.filter(q=>q&1048576).length,365)
assert.equal(d.scQuality.filter(q=>q&524288).length,239)
assert.equal(stats.dump.slots.length,37)
assert.deepEqual(stats.dump.slots,Array.from({length:37},(_,i)=>93+96*i))
assert.ok(stats.dump.slots.every(i=>q[i]===1081376))
assert.ok(stats.group.slots.every(i=>(i+h.first)%12===5))
for (const mode of m.groups) {
  const normalized=mode==='group'?'intervals':mode==='dump'?'dumpIntervals':mode
  assert.deepEqual(table(stats[mode]),h.flags[normalized])
  assert.equal(stats[mode].omitted,2)
  assert.equal(stats[mode].spans.length,stats[mode].slots.length-3)
}
assert.deepEqual(table(stats.group),{12:105,24:56,36:10,48:9,84:1,96:1})
assert.deepEqual(table(stats.dump),{96:34})
assert.deepEqual(table(stats.raw),{1:14,11:4,12:101,23:7,24:49,35:2,36:8,48:9,84:1,95:1})
assert.deepEqual(m.intervals([1048576,1048576,524288,65536,1048576,1048576],'group'),
  {slots:[0,4],spans:[],omitted:1,bins:[]})
assert.deepEqual(m.intervals([0,32,0,32,1048576],'dump').bins,[[2,1]])
close(stats.dumpHours,47.0790252,1e-7)
vclose(stats.medianJump,[1707.64998,-1699.31998],1e-5)
const primary=d.stars[0]
assert.equal(d.wheelTime.length,26939)
assert.equal(d.roll.length,86505)
for(const prefix of ['roll','wheel']) {
  const first=prefix==='roll'?h.start:h.first
  const starts=d[prefix+'Start'], time=d[prefix+'Time']
  assert.equal(starts.at(-1),time.length)
  for(let j=0;j<starts.length-1;++j){
    for(let k=starts[j];k<starts[j+1];++k){
      if(k)assert.ok(time[k]>time[k-1])
      assert.equal(Math.floor((time[k]-56728.01285243)*48.9390076863+87434.0011),first+j)
    }
  }
}
for(const n of stats.dump.slots) {
  const j=m.wheelJump(d,n)
  assert.ok(j.a<d.wheelStart[n]&&j.b>=d.wheelStart[n+1])
  assert.ok(j.delta[0]>1200&&j.delta[1]<-1200)
  assert.ok(j.seconds>h.lcSeconds)
}
assert.equal(m.wheelJump(d,0),null)
assert.equal(m.wheelJump(d,q.length-1),null)
const roll=m.rollData(d)
assert.equal(roll.clean.filter(Boolean).length,188)
assert.equal(roll.mean.length,196)
let collisions=0, maxAlignment=0
for(let j=0;j<196;++j) {
  const n=m.index(d,j)
  const time=m.lcStamp(d,n)
  assert.ok(time>=57160&&time<57164)
  const z=m.zoom(d,j)
  assert.equal(z.start,h.shortFirst+30*n)
  assert.equal(z.ticks.length,30)
  assert.equal(sum(z.ticks.map(t=>t.samples.length))+z.outside,z.size)
  assert.equal(z.outside,j===92?1:0)
  collisions+=z.outside
  maxAlignment=Math.max(maxAlignment,Math.abs(mean(z.ticks.map(t=>t.time))-time)*86400)
  const expected=mean(Array.from(d.roll.slice(d.rollStart[j],d.rollStart[j+1])))*180*3600/Math.PI
  close(roll.mean[j],expected)
}
assert.equal(collisions,1)
close(maxAlignment,h.maxReplayAlignmentSecs,1e-6)
assert.deepEqual(m.zoom(d,18).known,{known:[3],possible:[]})
assert.deepEqual(m.zoom(d,114).known.known,[3,5])
assert.deepEqual(m.zoom(d,30).known,{known:[0,1,3,11,13,15,17,19],possible:[6,7,9,10,20,21,22,23]})
assert.equal(m.zoom(d,18).start,3246250)
close(m.zoom(d,18).min,-14.19345893)
close(m.zoom(d,30).min,-3200.370320875)
close(m.zoom(d,126).min,-512.27611390)
vclose(m.zoom(d,30).wheel.delta,[1924.22998238,-1699.31998444])
vclose(m.zoom(d,18).wheel.delta,[-8.329999924,0])
assert.equal(m.zoom(d,18).ticks[3].samples.length,15)
assert.equal(m.zoom(d,18).ticks[3].q,1048576)
assert.equal(m.zoom(d,18).ticks[3].sap,135928.578125)
assert.equal(d.stars[1].quality[1185],1048576+8192)

// Independent central difference: ±2 arcsec around the nominal unit axis,
// projected through the two-dimensional local TAN transform.
function vector([ra,dec]){
  return new Vector3().setFromSphericalCoords(1,Math.PI/2-dec*Math.PI/180,Math.PI/2-ra*Math.PI/180)
}
const rotate=coord=>{const q=vector(coord);return new Vector3(q.x,q.z,q.y)}
const bore=rotate(h.boresight)
const unitArc=Math.PI/(180*3600)
const [a,b]=d.stars
close(rotate(a.meta.sky).angleTo(rotate(b.meta.sky))/unitArc,103.515,0.02)
for (const source of d.stars){
  const f=source.meta
  const projection=m.projection(h.boresight,f)
  const position=rotate(f.sky)
  const east=new Vector3(0,0,1).cross(position).normalize()
  const north=position.clone().cross(east).normalize()
  const [aa,bb,cc,dd]=f.pc
  const [sx,sy]=f.cdelt.map(s=>s*3600)
  const inv=new Matrix3().set(aa*sx,bb*sx,0,cc*sy,dd*sy,0,0,0,1).invert()
  const map=delta=>{
    const v=position.clone().applyAxisAngle(bore,delta*unitArc)
    return new Vector3(v.dot(east),v.dot(north),0).divideScalar(unitArc*v.dot(position)).applyMatrix3(inv)
  }
  const numeric=map(2).sub(map(-2)).multiplyScalar(.25)
  vclose(projection.factor,[numeric.x,numeric.y],1e-10)
  close(projection.radius,position.angleTo(bore)*180/Math.PI)
  vclose(projection.factor,f.reference.expected,1e-10)
  ;[source.col,source.row].forEach((y,j)=>{
    const check=m.againstRoll(roll,y,projection.factor[j])
    assert.equal(check.n,188)
    close(check.fit,f.reference.measured[j],1e-10)
    close(check.rms,f.reference.rms[j],1e-10)
    assert.ok(Math.abs(check.r)>.999)
    assert.ok(Math.abs(check.fit-projection.factor[j])>.0002)
  })
}
close(m.projection(a.meta.sky,a.meta).factor[0],0,1e-15)

const masks={sap:[17,14],core:[9,9],wide:[49,49],all:[121,106]}
for(const key of m.masks) {
  const pair=[0,1].map(k=>m.photometry(d,k,key))
  assert.deepEqual(pair.map(l=>l.n),masks[key])
  for(const l of pair) {
    const invalid=l.series.flatMap((p,i)=>Number.isFinite(p.flux)?[]:[i])
    assert.deepEqual(invalid,[30,126])
    assert.equal(l.clean.filter(Boolean).length,188)
    assert.equal(m.crossing(l,0),null)
    assert.equal(m.crossing(l,195),null)
    assert.equal(m.crossing(l,29),null)
    assert.ok(m.crossing(l,30))
    const diff=[]
    for (const [i,p] of l.series.entries()){
      if(!Number.isFinite(p.flux))continue
      diff.push(p.flux-l.sensor.sap[i])
      if(key==='sap') {
        let sum=0,x=0,y=0
        for (let k=0;k<l.mask.length;k++) {
          if(!(l.sensor.meta.mask[k]&2))continue
          const v=l.sensor.pixels[i*l.mask.length+k]
          sum+=v
          x+=v*(k%11)
          y+=v*Math.floor(k/11)
        }
        vclose([p.flux,p.x,p.y],[sum,x/sum,y/sum],1e-10)
      }
    }
    if(key==='sap') close(Math.max(...diff.map(Math.abs)),l.sensor.meta.maxDifference,1e-10)
  }
  if(key==='wide')close(m.commonShift(...pair,1).r,-.8656057097436938)
  const csv=m.toCSV(d,...pair,key).trim().split('\r\n')
  assert.equal(csv.length,197)
  assert.ok(csv.every(r=>r.split(',').length===22&&!/NaN|undefined|Infinity/.test(r)))
  assert.equal(csv[31].split(',')[6],'')
}
const p=m.photometry(d,0,'sap'),p2=m.photometry(d,1,'sap')
close(m.commonShift(p,p2,0).r,.999564344508)
close(m.commonShift(p,p2,1).r,.999636258979)
vclose([p.rms,p2.rms],[6.1874696662,11.6869880933])
vclose([p.pdcRms,p2.pdcRms],[.1403777466,.1792547256])
close(m.crossing(p,18).x,-.6550457886)
close(m.crossing(p2,18).x,-.5912470739)
close(p.series[18].flux,137853.60247802734)
assert.ok(!Number.isFinite(m.measure(primary,20,[]).x))
assert.ok(!Number.isFinite(m.measure(primary,196,p.mask).flux))
assert.ok(!Number.isFinite(m.measure(b,20,new Array(110).fill(true)).x))
assert.deepEqual(ui.readState('#/research?view=k2-drift'),ui.defaultState)
assert.equal(ui.readState('#/research?view=k2-drift&lc=108701').unload,108701)
assert.deepEqual(ui.readState('#/research?view=k2-drift&lc=-1&aperture=something&sc=31&unload=108606'),ui.defaultState)
for(const mask of m.masks)for(const mode of m.groups)for(const slot of stats.dump.slots){
  const state={...ui.defaultState,mask,mode,lc:108701,shot:30,row:1,star:1,compare:true,unload:h.first+slot}
  assert.deepEqual(ui.readState(ui.address(state)),state)
}
assert.match(ui.address(ui.defaultState,'#/research?view=k2-drift&read=lesson%2Fwheel-authority&axis=row'),/read=lesson%2Fwheel-authority/)
assert.equal(ui.shotIndex(d,ui.defaultState),3)
assert.equal(ui.shotIndex(d,{...ui.defaultState,shot:1}),0)
assert.equal(ui.format(-.0000001,4,true),'0.0000')
console.log('PASS K2 DR31 | 3663 LC → 109890 SC | 199 windows, 185 groups, 37 unloads | 86505 X samples, 26939 wheel rows | 2 × 196 frames, 4 apertures, TAN slopes checked.')
