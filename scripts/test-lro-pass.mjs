import assert from 'node:assert/strict'
import {loadTypeScript} from './load-typescript.mjs'
import o from '../public/data/lro/orbit.json' with {type:'json'}
import c from '../public/data/lro/control.json' with {type:'json'}
const {stateAt,observation,groundHeight,passage,clockText,project,coverCamera,cameraAxes,dot,norm,residualAt}=loadTypeScript('src/lunar/geometry.ts')
const {energyAt,energyBudget,passCsv}=loadTypeScript('src/lunar/systems.ts')
assert.equal(o.frame,'MOON_ME_DE421')
assert.equal(o.correction,'NONE')
assert.equal(o.samples.length,241)
assert.equal(o.radii.moon[0],1737.4)
assert.equal(o.step,30)
assert.equal(o.span,7200)
assert.equal(c.control.length,o.samples.length-1)
assert.equal(c.terrain.values.length,o.span+1)
assert.equal(Object.keys(c.source).length,7)
for(const digest of Object.values(c.source))assert.match(digest,/^[0-9a-f]{64}$/)
const times=passage(o)
let peak=0,velocity=0,eventMax=0
for(const [i,actual] of o.samples.entries()){
  const sample=stateAt(o,i*o.step)
  assert.equal(actual.length,12)
  assert.deepEqual([...sample.r,...sample.v,...sample.earth,...sample.sun],actual)
  if(i===o.samples.length-1)break
  const middle=stateAt(o,i*o.step+c.controlStep)
  const control=c.control[i]
  peak=Math.max(peak,norm(middle.r.map((v,j)=>v-control[j]))*1e3)
  velocity=Math.max(velocity,norm(middle.v.map((v,j)=>v-control[j+3]))*1e6)
}
assert(peak<.0033,'Position interpolation at 240 held-out epochs, metres')
assert(velocity<.009,'Velocity interpolation, mm/s')
// Python evaluates all 7,201 integer-second offsets. The browser rechecks the
// two sampled extrema without shipping 7,201 extra SPICE vectors.
const check=c.interpolation
assert.equal(check.epochUtc,o.utc)
assert.equal(check.epochEt,841581069.1826108)
assert.equal(check.timeScale,'ET (TDB seconds past J2000)')
assert.deepEqual([check.firstSecond,check.lastSecond,check.stepSeconds,check.count,check.knots],[0,7200,1,7201,241])
assert.equal(check.count-check.knots,6960)
for (const [key,t,expected,rms] of [
  ['positionMm',1515,3.21631353,1.60073561],
  ['velocityMmPerS',1524,.33067172,.184672311],
]){
  const sample=check[key]
  assert.equal(sample.peakSecond,t)
  assert.equal(sample.spiceState.length,6)
  assert(sample.spiceState.every(Number.isFinite))
  assert.equal(sample.peakUtc.slice(11,19),clockText(o,t))
  assert(Math.abs(sample.peak-expected)<1e-6)
  assert(Math.abs(sample.rms-rms)<1e-6)
  assert(Math.abs(residualAt(o,sample)[key]-sample.peak)<1e-6)
}
assert(Math.abs(peak*1000-check.positionMm.midpointPeak)<.001)
assert(Math.abs(velocity-check.velocityMmPerS.midpointPeak)<.001)
assert(check.velocityMmPerS.peak>40*check.velocityMmPerS.midpointPeak)
assert.notEqual(check.velocityMmPerS.peakSecond%o.step,c.controlStep)
for(const key of ['sun','earth']){
  const ref=c.reference[key]
  for (const [i,side] of ['ingress','egress'].entries()){
    eventMax=Math.max(eventMax,Math.abs(times[key][side]-ref.center[i]))
    const geometry=observation(o,ref.center[i])
    assert(Math.abs(geometry[key+'Angle'])<.00001)
    if(key==='sun'){
      const first=observation(o,ref.any[i]),last=observation(o,ref.full[i])
      assert(Math.abs(first.sunAngle-first.sunlightRadius)<.00001)
      assert(Math.abs(last.sunAngle+last.sunlightRadius)<.00001)
    }
    assert.equal(Math.sign(observation(o,times[key][side]-1)[key+'Angle']),i? -1:1)
    assert.equal(Math.sign(observation(o,times[key][side]+1)[key+'Angle']),i? 1:-1)
  }
}
assert(eventMax<.0001)
assert(Math.abs(times.delay-455.7035)<.0001)
assert.equal(clockText(o,times.sun.ingress,1),'01:34:31.4')
assert.equal(clockText(o,times.earth.egress,1),'02:22:56.9')
assert.equal(clockText(o,0),'00:30:00')
assert.equal(clockText(o,o.span),'02:30:00')
assert.equal(observation(o,times.perilune).height.toFixed(2),'69.15')
assert.equal(observation(o,times.apolune).height.toFixed(2),'111.44')
assert.equal(stateAt(o,-100).t,0)
assert.equal(stateAt(o,1e9).t,o.span)
assert.equal(Math.min(...c.terrain.values),-5363)
assert.equal(Math.max(...c.terrain.values),6163)
for(let t=0;t<=o.span;t++){
  const p=observation(o,t),h=groundHeight(c,t)
  assert.equal(h,c.terrain.values[t]/1000)
  assert(p.height-h>=60&&p.height-h<=120)
  assert(p.earthAngle>-60&&p.earthAngle<120)
}
let previous=passage(o,-5.1)
for(let n=-50;n<=50;n++){
  const s=passage(o,n/10)
  for(const body of ['sun','earth']){
    assert(s[body].ingress<previous[body].ingress && s[body].egress>previous[body].egress)
  }
  previous=s
  for(const power of [500,1850,2400]){
    const budget=energyBudget(o.span,s,1000,power)
    assert(Math.abs(budget.end-energyAt(o.span,s,1000,power))<1e-9)
    assert(Math.abs(energyAt(o.span,s,budget.threshold,power))<1e-8)
    assert(Math.abs(energyAt(s.sun.ingress,s,1000,power)-energyAt(s.sun.egress,s,1000,power)-budget.eclipse)<1e-9)
  }
}
const rows=passCsv(o,c,0,850,1850).trim().split('\r\n')
assert.equal(rows.length,722)
for(const row of rows)assert.equal(row.split(',').length,22)
assert(!rows.join('').match(/NaN|undefined/))
const basis=cameraAxes(coverCamera)
for(const axis of Object.values(basis))assert(Math.abs(norm(axis)-1)<1e-12)
assert(Math.abs(dot(basis.right,basis.up))<1e-12)
assert(Math.abs(dot(basis.right,basis.out))<1e-12)
assert(Math.abs(dot(basis.up,basis.out))<1e-12)
assert.equal(project(basis.out.map(n=>-1900*n),basis,1737.4).hidden,true)
console.log('LRO: 241 states, 240 held-out SPICE midpoints, two integer-grid peaks, 7,201 LOLA elevations, 4 geometric contacts, disk contacts, 101 limb offsets, power and CSV verified.',{midpointPosition_m:peak,midpointVelocity_mm_s:velocity,gridPosition_mm:check.positionMm.peak,gridVelocity_mm_s:check.velocityMmPerS.peak,event_s:eventMax})
