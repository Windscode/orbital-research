import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { loadTypeScript } from './load-typescript.mjs'

const {codes,channelY,angle,position,readTiming,pick,nearest,reconstruct,clock,
  readView,address,photos,productUrl}=loadTypeScript('src/hrsc/scan.ts')
const dir='public/data/hrsc/'
const data=JSON.parse(readFileSync(dir+'pass.json','utf8'))
const src=JSON.parse(readFileSync(dir+'sources.json','utf8'))
const {cos,sin,hypot,acos,PI,abs}=Math
const near=(a,b,tol=1e-9)=>assert.ok(abs(a-b)<=tol,`${a} vs ${b}, tolerance ${tol}`)
const dot=(a,b)=>a.reduce((v,x,j)=>v+x*b[j],0)
const deg=d=>d*PI/180
const vectorAngle=(a,b)=>acos(dot(a,b)/(hypot(...a)*hypot(...b)))*180/PI
const anchor=Date.parse('2000-01-01T12:00:00Z')
const elapsed=(iso,utc)=>(Date.parse(iso)-Date.parse(utc))/1000
assert.deepEqual(data.location,[269,13])
assert.deepEqual(data.passes.map(p=>p.orbit),[28331,17050,17444])
assert.deepEqual(data.samples.c,[0,1,0,2])
near(data.samples.t.reduce((a,b)=>a+b,0)/4,7008)
near(3396+data.samples.r.reduce((a,b)=>a+b,0)/4000,data.molaRadius)
const [lon,lat]=data.location.map(deg)
const dirToSite=[cos(lon)*cos(lat),sin(lon)*cos(lat),sin(lat)]
const normal=dirToSite.map((x,i)=>x/data.axes[i]**2)
near(1/hypot(...dirToSite.map((x,i)=>x/data.axes[i])),data.ellipsoidRadius,1e-7)
near(data.molaRadius-data.ellipsoidRadius,7.72059535,1e-7)
assert.deepEqual(data.sensors.map(s=>s.key),codes)
assert.deepEqual(data.sensors.map(s=>s.ik),Array.from({length:9},(_,i)=>-41211-i))
for(const sensor of data.sensors) {
  const [[right],,[left]]=sensor.points
  assert.ok(right>18 && left< -18)
  near(right-left,5184*.007,.1)
  for(const [x,y] of sensor.points) near(channelY(sensor,x),y)
}
const ordered=[...data.sensors].map(s=>angle(s.points[1][1]))
for(let i=1;i<ordered.length;i++) {
  // Chart row hitboxes cannot overlap at either responsive height.
  assert.ok((ordered[i]-ordered[i-1])*360/52>16)
  assert.ok((ordered[i]-ordered[i-1])*424/52>23)
}
const expected={
  28331:[81.999706,42.960732,434.68231,17.38339],
  17050:[254.863780,1.7705877,9332.408423,478.01665],
  17444:[244.192452,1.8081997,10690.257001,464.91723],
}
let maxUs=0, n=0, records=0, gaps=0
for(const p of data.passes) {
  const [duration,intersection,slant,step]=expected[p.orbit]
  const historic=p.orbit!==28331
  const order=p.orbit===17050?[...codes]:[...codes].reverse()
  near(p.et-(Date.parse(p.utc)-anchor)/1000,69.184,.0018)
  near(p.mola.duration,duration)
  near(p.mola.convergence,intersection)
  near(p.mola.events[4].slant,slant)
  near(p.mola.events[4].step,step)
  assert.equal(Object.keys(p.labels).length,historic?9:0)
  for(const [key,label] of Object.entries(p.labels)) {
    assert.equal(label.orbit,p.orbit)
    assert.equal(label.detector,data.sensors.find(s=>s.key===key).sensor)
    assert.equal(label.file,`HH${String(p.orbit).slice(2)}_0000_${key}3.IMG`)
    assert.match(label.labelHash,/^[0-9a-f]{64}$/)
    assert.equal(label.recordBytes,68+label.samples*2)
    assert.equal(label.macro,/^[SP]/.test(key)?4:2)
    assert.ok(label.nread<label.lines)
    near(label.firstEt-p.et,elapsed(label.start,p.utc),.00051)
    for(const gap of label.intervals){
      const [,a,b]=readTiming(gap)
      near((b.startEt-a.startEt)*1e3-a.exposureMs,gap.delayMs,.00001)
      assert.ok(gap.delayMs>10*a.exposureMs/2 && gap.line<label.nread)
      assert.ok(p.orbit===17050&&key==='GR'&&gap.line===6160 ||
        p.orbit===17444&&key==='RE'&&gap.line===15504)
      gaps++
    }
  }
  for(const body of ['ellipsoid','mola']){
    const scan=p[body]
    assert.deepEqual(scan.events.map(e=>e.key),order)
    const first=scan.events[0],last=scan.events.at(-1)
    near(last.sec-first.sec,scan.duration,1e-6)
    near(vectorAngle(first.direction,last.direction),scan.convergence,1e-6)
    const baseline=hypot(...first.direction.map((d,i)=>d*first.slant-last.direction[i]*last.slant))
    near(baseline,Math.sqrt(first.slant**2+last.slant**2-2*first.slant*last.slant*cos(deg(scan.convergence))),.00005)
    assert.equal(scan.path.length,1+2*p.half/p.step)
    for(let j=0;j<scan.path.length;j++){
      const [x,y]=position(p,body,-p.half+j*p.step)
      near(x,scan.path[j][0]);near(y,scan.path[j][1])
      assert.ok(abs(angle(y))<26)
      if(j)assert.equal(y>scan.path[j-1][1],p.orbit===17050)
    }
    for(const event of scan.events){
      n++
      assert.equal(nearest(scan,event.sec).key,event.key)
      assert.equal(pick(scan,event.key),event)
      const sensor=data.sensors.find(s=>s.key===event.key)
      near(hypot(...event.direction),1,1e-9)
      near(vectorAngle(event.direction,normal),event.emission,.000001)
      near(channelY(sensor,event.xy[0]),event.xy[1],.0000003)
      const t=reconstruct(p,body,sensor)
      assert.notEqual(t,null)
      maxUs=Math.max(maxUs,1e6*abs(t-event.sec))
      near(t,event.sec,.000001)
      const [x,y]=position(p,body,t)
      near(x,event.xy[0],.000001);near(y,event.xy[1],.000001)
      if(!historic) {assert.equal(event.record,undefined);continue}
      const rec=event.record,label=p.labels[event.key]
      assert.ok(rec.line>1&&rec.line<label.nread)
      assert.ok(event.sec>elapsed(label.start,p.utc)&&event.sec<elapsed(label.stop,p.utc))
      assert.equal(rec.timing.length,72)
      const rows=readTiming(rec)
      for(const [j,row] of rows.entries()){
        assert.equal(row.line,rec.line-1+j)
        assert.ok(row.exposureMs>0 && row.exposureMs<20)
        if(j)assert.ok(rows[j-1].midpoint<row.midpoint)
      }
      const et=p.et+event.sec
      const ms=rows.map(row=>(row.midpoint-et)*1e3)
      assert.ok(Math.min(...ms.map(abs))===abs(ms[1]))
      near(ms[1],rec.deltaMs,.0002)
      near(rows[1].midpoint-p.et,elapsed(rec.midpoint,p.utc),.00101)
      records++
    }
  }
}
assert.equal(n,54)
assert.equal(records,36)
assert.equal(gaps,2)
assert.equal(data.passes[1].mola.events[4].record.line,5379)
assert.equal(data.passes[2].mola.events[4].record.line,12021)
assert.equal(clock(data.passes[0],data.passes[0].mola.events[4].sec),'08:24:57.269')
near(data.passes[0].ellipsoid.duration-data.passes[0].mola.duration,1.670598,.000001)
near(data.passes[0].ellipsoid.events[4].step,17.69241)
assert.equal(src.check.hs331Rows,0)
assert.equal(src.psa,productUrl)
assert.equal(Object.keys(src.kernelSha256).length,10)
assert.ok(Object.keys(src.kernelSha256).includes('pck/PCK00010.TPC'))
assert.equal(src.credit,'ESA/DLR/FU Berlin')
assert.equal(src.licence,'https://creativecommons.org/licenses/by-sa/3.0/igo/')
for(const slug of photos) {
  const buf=readFileSync(dir+slug+'.jpg')
  assert.equal(createHash('sha256').update(buf).digest('hex'),src.unmodified[slug].sha256)
}
assert.equal(readFileSync(dir+'pass.json').length<42000,true)
const fallback=readView(data,'#/research?view=hrsc')
assert.equal(fallback.orbit,28331)
assert.deepEqual(readView(data,'#/research?view=hrsc&orbit=1&body=wrong&at=1e4&ccd=rgb&image=error'),fallback)
for(const q of ['orbit=17444&ccd=ND&body=ellipsoid&image=perspective','orbit=17050&ccd=GR&body=mola&image=relief','orbit=28331&ccd=IR','orbit=17050&at=-87.2']) {
  const hash='#/research?view=hrsc&'+q
  const v=readView(data,hash)
  assert.deepEqual(readView(data,address(v,hash)),v)
}
console.log(`HRSC · ${n} crossings, ${records} line-time checks and ${gaps} exposure gaps, max interpolation difference ${maxUs.toFixed(3)} µs`)
