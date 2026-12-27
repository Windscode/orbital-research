import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {loadTypeScript} from './load-typescript.mjs'
import catalog from '../public/data/themis/catalog.json' with {type:'json'}
import packet from '../public/data/themis/terrain.json' with {type:'json'}

const {decodeTerrain,terrainAt,elevationAt,horizonProfile,sunAt}=loadTypeScript('src/themis/terrain.ts')
const meta=readFileSync(new URL('../public/repro/themis_terrain.py',import.meta.url),'utf8')
const near=(actual,expected,tol=1e-7)=>assert.ok(Number.isFinite(actual)&&Math.abs(actual-expected)<tol,
  actual+' differs from '+expected+' by '+Math.abs(actual-expected))
const sha=v=>createHash('sha256').update(v).digest('hex')
const t=await decodeTerrain(packet)
const raw=Buffer.from(packet.cells,'base64')
assert.equal(packet.sha256,sha(raw))
assert.equal(raw.length,5*154*108+4*176*128)
assert.equal(packet.query,catalog.query)
assert.equal(packet.sources.length,5)
let byte=0
for(const [i,source] of packet.sources.entries()){
  const g=i<3?t.near:t.far,bytes=i===2?1:2
  const last=byte+bytes*g.width*g.height
  assert.ok(source.image.startsWith('https://pds-geosciences.wustl.edu/mgs/mgs-m-mola-5-megdr-l3-v1/'))
  assert.equal(source.label,source.image.replace('.img','.lbl'))
  assert.ok(meta.includes(source.labelSha256)&&meta.includes(source.rowsSha256))
  assert.equal(source.firstByte,11520*g.top*bytes)
  assert.equal(source.lastByte+1,11520*(g.top+g.height)*bytes)
  assert.equal(sha(raw.subarray(byte,last)),source.cropSha256)
  byte=last
}
assert.equal(byte,raw.length)
for(const hash of Object.values(packet.files))assert.ok(meta.includes(hash))
assert.ok(meta.includes(packet.control.rowsSha256))
assert.equal(t.near.counts.filter(Boolean).length,5972)
assert.equal(t.far.counts.filter(Boolean).length,18590)
assert.equal(Math.min(...t.near.elevations),-4503)
assert.equal(Math.max(...t.near.elevations),-3315)

// Aggregate measured fine bins by geographic coordinates using the source
// projection offsets. Empty bins must not enter the count-weighted radius.
const bins=new Map()
for(let i=0;i<t.near.counts.length;i++){
  const sample=t.near.left+i%154+1,line=t.near.top+Math.floor(i/154)+1
  const lon=180+(sample+11519.5)/128,lat=(5632.5-line)/128
  const u=Math.round(5760.5+32*(lon-180))-t.far.left-1
  const v=Math.round(2880.5-32*lat)-t.far.top-1
  const index=v*t.far.width+u,count=t.near.counts[i]
  const row=bins.get(index)??{n:0,shots:0,weighted:0}
  row.n++;row.shots+=count;row.weighted+=count*t.near.offsets[i]
  bins.set(index,row)
}
let match=0,shots=0,measured=0,delta=0
for(const [index,bin] of bins){
  if(bin.n!==16)continue
  match++
  assert.equal(bin.shots,t.far.counts[index])
  shots+=bin.shots
  if(bin.shots){
    measured++
    delta=Math.max(delta,Math.abs(bin.weighted/bin.shots-t.far.offsets[index]))
  }
}
assert.deepEqual([match,shots,measured],[988,9901,879])
assert.deepEqual(packet.overlap,{bins:match,shots,measured,maxRadiusDeltaM:0.76923077})
near(delta,packet.overlap.maxRadiusDeltaM)
assert.ok(delta<=1)

// Independent ODE scene centres and times. No pixel timing claim is made.
const degrees=180/Math.PI
assert.deepEqual(t.scenes.map(s=>s.id),catalog.scenes.map(s=>s.id))
for(const [idx,s] of packet.scenes.entries()){
  const c=catalog.scenes[idx]
  assert.equal(s.observed,c.observed)
  assert.ok(Math.abs(Date.parse(s.observed)-(Date.parse(s.start)+Date.parse(s.stop))/2)<=.5)
  const q=s.centre
  assert.equal(q.incidence,c.incidence)
  assert.equal(q.solar,c.solar)
  const [x,y,z]=s.sunKm[1],lat=q.lat/degrees,lon=q.lon/degrees
  const unit=[Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)]
  const angle=Math.acos((unit[0]*x+unit[1]*y+unit[2]*z)/Math.hypot(x,y,z))*degrees
  const hour=(12+(q.lon-Math.atan2(y,x)*degrees)/15)%24
  near(angle,q.spiceIncidence);near(hour,q.spiceSolar)
  near(angle,q.incidence,.006);near(hour,q.solar,.001)
}
const center={x:120,y:90}
const allLights=[]
for(const p of packet.checks){
  const site=terrainAt(t,catalog,p)
  for(const k of ['sample','line','shots'])assert.equal(site[k],p[k])
  for(const k of ['elevationM','radiusM','measuredWeight'])near(site[k],p[k],1e-6)
  for(const k of ['fine','wide']){
    assert.equal(site[k].side,p[k].side)
    assert.equal(site[k].measured,p[k].measured)
    for(const prop of ['slope','aspect','rmsM'])near(site[k][prop],p[k][prop])
    near(Math.hypot(...site[k].normal),1,1e-14)
  }
  assert.ok(p.maxObserverDelta<.000024)
  for(const l of p.lights){
    const sun=sunAt(t,site,l.id)
    // Python uses Cartesian directions and an SVD fit. Browser uses the
    // spherical direct problem and centred 2-variable least squares.
    for(const k of ['solarHour','semiDiameter','startAltitude','altitude','stopAltitude','azimuth',
      'incidence','wideIncidence','horizon','blockerKm','blockerWeight','localHorizon',
      'localBlockerKm','startMargin','stopMargin'])near(sun[k],l[k])
    near(sun.altitude-sun.horizon,sun.margin)
    assert.ok(sun.horizon>=sun.localHorizon)
    const ray=horizonProfile(t,site,sun.azimuth)
    assert.equal(ray.length,236)
    near(ray[0].km,.2);near(ray[59].km,12);near(ray[60].km,12.5);near(ray.at(-1).km,100)
    const peak=ray.reduce((a,b)=>a.angle>b.angle?a:b)
    near(peak.km,l.blockerKm);near(peak.angle,l.horizon)
    allLights.push(l)
  }
}
assert.equal(allLights.length,25)
assert.equal(packet.control.rays,allLights.length)
assert.equal(packet.control.resolution,128)
assert.equal(packet.control.stepM,1)
near(Math.max(...allLights.map(s=>Math.abs(s.horizon-s.horizon128))),packet.control.maxAbsDelta)
near(packet.control.maxAbsDelta,.12445971)
near(Math.max(...allLights.map(s=>s.stepDelta)),packet.control.maxStepDelta)
assert.ok(packet.control.maxStepDelta<.003)
const flips=allLights.filter(s=>(s.altitude-s.horizon)*(s.altitude-s.horizon128)<0)
assert.equal(flips.length,1)
assert.equal(packet.control.centreSignChanges,flips.length)
assert.equal(flips[0].id,'I04975002PBT')
assert.ok(Math.abs(flips[0].altitude-flips[0].horizon)<flips[0].semiDiameter)
assert.ok(Math.abs(flips[0].altitude-flips[0].horizon128)<flips[0].semiDiameter)

// Check every thermal point against the archive's 1-based PDS equations.
// All boundary rays must remain inside both cropped grids.
let visited=0
for(let y=0;y<catalog.height;y++)for(let x=0;x<catalog.width;x++){
  const p={x,y},s=terrainAt(t,catalog,p)
  const u=-11519.5+128*(s.lon-180),v=5632.5-128*s.lat
  assert.equal(s.sample,Math.round(u));assert.equal(s.line,Math.round(v))
  const i=Math.floor(u),j=Math.floor(v)
  const at=(col,row)=>raw.readInt16BE(((row-363)*154+col-10233)*2)
  const a=u-i,b=v-j
  const z=(1-a)*((1-b)*at(i,j)+b*at(i,j+1))+a*((1-b)*at(i+1,j)+b*at(i+1,j+1))
  near(s.elevationM,z);near(elevationAt(t,catalog,p),z)
  assert.ok(s.measuredWeight>=0&&s.measuredWeight<=1)
  assert.ok(s.eastM>348&&s.eastM<351&&s.northM>461&&s.northM<462)
  assert.ok(s.fine.measured<=9&&s.wide.measured<=25)
  if(x===0||x===240||y===0||y===180){
    for(const scene of t.scenes){
      const sun=sunAt(t,s,scene.id)
      assert.ok(Object.values(sun).every(Number.isFinite))
      assert.ok(sun.blockerKm>=.2&&sun.blockerKm<=100)
    }
  }
  visited++
}
assert.equal(visited,43621)
const sw=terrainAt(t,catalog,{x:115,y:93}),ne=terrainAt(t,catalog,{x:125,y:85})
assert.deepEqual([sw.shots,ne.shots,sw.fine.measured,ne.fine.measured],[0,0,3,2])
near(sw.measuredWeight,.19475109);near(ne.measuredWeight,0)
near(sw.elevationM-ne.elevationM,141.761886,1e-6)
assert.ok(sw.fine.slope>2*sw.wide.slope&&sw.fine.aspect>260&&ne.fine.aspect<45)
const dawn=sunAt(t,ne,'I04975002PBT')
assert.ok(dawn.altitude>dawn.localHorizon&&dawn.margin<0)
assert.ok(dawn.startMargin<0&&dawn.stopMargin>0)
assert.equal(dawn.blockerKm,28)
assert.ok(sunAt(t,sw,'I35393009PBT').incidence<sunAt(t,ne,'I35393009PBT').incidence)
const noShots=terrainAt(t,catalog,{x:91,y:81})
assert.equal(noShots.fine.measured,0)
assert.ok(Number.isFinite(noShots.fine.slope))

// Analytic controls independent of the real Mars sites. On a uniform sphere
// the depression to a surface point at central angle theta is theta/2.
const sphere=structuredClone(t)
sphere.near.offsets.fill(0);sphere.far.offsets.fill(0)
sphere.near.elevations.fill(-1234)
const flat=terrainAt(sphere,catalog,center)
assert.equal(flat.radiusM,3396000);near(flat.elevationM,-1234)
assert.equal(flat.fine.aspect,null);near(flat.wide.slope,0)
for(const az of [0,45,137,180,221,270,359.98]){
  for(const sample of horizonProfile(sphere,flat,az)){
    near(sample.angle,-sample.km/3396/2*degrees,1e-10)
  }
}
for(const scene of sphere.scenes){
  const result=sunAt(sphere,flat,scene.id)
  near(result.incidence,90-result.altitude)
  near(result.wideIncidence,result.incidence)
  assert.equal(result.blockerKm,.2)
}
// A uniform eastward rise should face west. A northward rise should face south.
const ramp=structuredClone(sphere)
for(let i=0;i<ramp.near.offsets.length;i++)ramp.near.offsets[i]=35*(i%154-77)
let slope=terrainAt(ramp,catalog,center).fine
near(slope.slope,Math.atan(35/flat.eastM)*degrees,.005)
near(slope.aspect,270,.01)
for(let i=0;i<ramp.near.offsets.length;i++)ramp.near.offsets[i]=-46*(Math.floor(i/154)-54)
slope=terrainAt(ramp,catalog,center).fine
near(slope.slope,Math.atan(46/flat.northM)*degrees,.005)
near(slope.aspect,180,.01)
// An isolated ridge north of the selected point cannot occult a ray due south.
const ridge=structuredClone(sphere)
ridge.near.offsets.fill(500,44*154,45*154)
const peak=horizonProfile(ridge,flat,0).reduce((a,b)=>a.angle>b.angle?a:b)
assert.ok(peak.angle>5&&peak.km>4&&peak.km<5)
assert.ok(horizonProfile(ridge,flat,180).every(q=>q.angle<0))

await assert.rejects(decodeTerrain({...packet,cells:packet.cells.slice(4)}))
await assert.rejects(decodeTerrain({...packet,frame:'J2000'}))
await assert.rejects(decodeTerrain({...packet,near:{...packet.near,top:363}}))
await assert.rejects(decodeTerrain({...packet,scenes:packet.scenes.slice(1)}))
if(globalThis.crypto?.subtle){
  const altered=Buffer.from(raw);altered[1]^=1
  await assert.rejects(decodeTerrain({...packet,cells:altered.toString('base64')}))
}
for(const p of [{x:-1,y:0},{x:.5,y:1},{x:241,y:180},{x:12,y:181}])assert.throws(()=>terrainAt(t,catalog,p))
assert.throws(()=>elevationAt(t,{...catalog,lat:0},center))
assert.throws(()=>sunAt(t,sw,'UNKNOWN'))
assert.throws(()=>horizonProfile(t,sw,NaN))

console.log('THEMIS terrain: 43,621 map positions, 9,901 binned shots, 25 reference rays, 4,200 boundary rays and analytic controls passed.')
