import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { loadTypeScript } from './load-typescript.mjs'

const kvn = loadTypeScript('src/oem/kvn.ts')
const core = loadTypeScript('src/oem/experiment.ts')
const ui = loadTypeScript('src/oem/view.ts')
const raw = core.makeKvn('shared')
const bytes = (t) => new TextEncoder().encode(t)
const near = (x,y,tol=1e-9) => assert.ok(Number.isFinite(x) && Math.abs(x-y) <= tol, x+' vs '+y)
const diff = (a,b) => Math.hypot(...a.map((n,i) => n-b[i]))
const fixture = (id,method='LINEAR') => core.fixture(id,method)
const imported = (text) => {
  const result = core.inspectBytes(bytes(text))
  assert.equal(result.ok, true, JSON.stringify(result.error))
  return result.model
}
const reject = (text, pattern, level) => {
  const parsed = core.inspectBytes(bytes(text))
  assert.equal(parsed.ok,false)
  assert.match(parsed.error.title,pattern)
  if (level) assert.equal(parsed.error.type,level)
  return parsed.error.lines[0]
}
const mu = 398600.4418, r = 7000
const n = Math.sqrt(mu/r)/r, v = Math.sqrt(mu/r)
const lesson = JSON.parse(readFileSync('research/learning.json','utf8')).find(row => row.id === 'orbit-data-messages')
assert.match(lesson.body.join(' '),/7000 km.*60 s.*398600\.4418.*3\.6603 km/)
assert.ok(readFileSync('src/oem/OemCheck.tsx','utf8').includes(lesson.sources[0].url))
near(core.RATE,n,1e-17)
near(core.SPEED,v,1e-14)
const shared = fixture('shared')
const [a,b] = shared.segments
assert.deepEqual([a.begin,a.end,b.begin,b.end],[0,180,180,360])
assert.deepEqual(a.samples.map(p => p.t),[0,60,120,180,240])
assert.deepEqual(b.samples.map(p => p.t),[120,180,240,300,360])
assert.deepEqual(core.query(shared,150).lines,[23,24])
assert.deepEqual(core.query(shared,210).lines,[41,42])
const chordMidpoint = r * 2 * Math.sin(n*15)**2
const degree3Midpoint = r * (1 - (9*Math.cos(30*n) - Math.cos(90*n))/8)
near(chordMidpoint,3.660297263089252)
near(core.query(shared,150).values[0].comparison.dr,chordMidpoint)
near(core.query(fixture('shared','LAGRANGE'),150).values[0].comparison.dr,degree3Midpoint)
near(degree3Midpoint*1000,2.87045161,1e-7)
assert.equal(core.query(shared,180).status,'shared')
assert.equal(core.query(shared,120).matches.length,2)
assert.equal(core.query(shared,120).values.length,1)
assert.equal(core.query(shared,240).values[0].segment.name,'B')
assert.deepEqual(core.query(shared,NaN).values,[])
assert.deepEqual(core.query(shared,Infinity).values,[])

const changed = core.query(fixture('tilt'),180)
assert.equal(changed.values.length,2)
const [before,after] = changed.values.map(o => o.state)
near(diff(before.slice(0,3),after.slice(0,3)),0)
near(diff(before.slice(3),after.slice(3)),2*v*Math.sin(Math.PI/360))
// A pair of 11-decimal km/s vectors may differ by sqrt(3) * 1e-8 m/s after serialization.
near(diff(before.slice(3),after.slice(3))*1000,131.70180381749,2e-8)
for(const [value,angle] of [[before,0],[after,Math.PI/180]]) {
  const [x,y,z,vx,vy,vz] = value
  near(Math.hypot(x,y,z),r)
  near(Math.hypot(vx,vy,vz),v)
  near((x*vx+y*vy+z*vz)/r,0)
  near(Math.atan2(Math.hypot(y*vz-z*vy,z*vx-x*vz),x*vy-y*vx),angle,2e-12)
}
const fault = fixture('units')
assert.equal(fault.notes[0].type,'physics')
assert.deepEqual(fault.notes[0].lines,[42])
const bad = core.query(fault,240).values[0]
near(bad.comparison.dr,0)
near(bad.comparison.dv,999*v)
assert.equal(core.query(fault,240).matches.length,2)
assert.equal(core.query(fault,240).lines[0],42)
assert.equal(fixture('gap').notes[0].type,'coverage')
assert.equal(fixture('overlap').notes[0].type,'standard')
assert.equal(fixture('order').notes[0].type,'profile')
assert.deepEqual(fixture('order').segments[0].samples.map(row=>row.t),[0,60,180,120,240])
assert.deepEqual(core.query(fixture('gap'),180).lines,[16,34])
assert.equal(core.query(fixture('gap'),180).matches.length,2)

// A separate forward-difference evaluator for the uniformly spaced samples.
function reference(nodes,t,j) {
  let row = nodes.map(s => s.state[j]), total = 0, basis = 1
  for (let k=0; k<nodes.length; k++) {
    total += row[0]*basis
    row = row.slice(1).map((y,i) => y-row[i])
    basis *= ((t-nodes[0].t)/60-k)/(k+1)
  }
  return total
}
let checked = 0
for (const {id,at} of core.CASES) for(const method of ['LINEAR','LAGRANGE']) {
  const text = core.makeKvn(id,method)
  const model = imported(text)
  assert.ok(model.lines.every(line=>line.length<=254))
  assert.deepEqual(model.example,{id,method})
  assert.ok(text.endsWith('\n'))
  assert.match(text,/COMMENT Synthetic exercise/)
  assert.doesNotMatch(text,/1970-|NaN|Infinity|\[km/)
  for(const terminator of ['\r\n','\r','\n\r']) assert.deepEqual(imported(text.replaceAll('\n',terminator)),model)
  const view = {id,method,t:at}
  assert.deepEqual(ui.readSelection(ui.address(view)),view)
  for (let t=-30; t<=390; t++) {
    checked++
    const result = core.query(model,t)
    let verdict = t < 0 || t > 360 ? 'outside' :
      id === 'gap' && t > 150 && t < 210 ? 'gap' :
      id === 'overlap' && t >= 150 && t <= 210 ? 'overlap' :
      id === 'order' && t <= 180 ? 'blocked' :
      t === 180 ? 'shared' : t % 60 === 0 ? 'sample' : 'interpolated'
    assert.equal(result.status,verdict,id+' '+method+' at '+t)
    assert.equal(result.values.length,verdict==='shared' ? 2 : ['sample','interpolated'].includes(verdict) ? 1 : 0)
    for (const out of result.values) {
      assert.ok(out.segment.begin<=t && t<=out.segment.end)
      assert.equal(out.nodes.length,t%60===0 ? 1 : method==='LINEAR' ? 2:4)
      assert.ok(out.nodes[0].t<=t && out.nodes.at(-1).t>=t)
      for (const p of out.nodes) {
        assert.ok(out.segment.samples.includes(p))
        assert.ok(result.lines.includes(p.line))
        assert.ok(model.lines[p.line-1].startsWith(kvn.utc(model.epoch+p.t)))
        assert.equal(p.state.length,6)
      }
      out.state.forEach((x,i)=>near(x,reference(out.nodes,t,i)))
      if(t%60===0) near(out.comparison.dr,0)
      if(method==='LINEAR' && t%60===30) near(out.comparison.dr,chordMidpoint)
      if(t%60===0 && !(id==='units' && t===240)) near(out.comparison.dv,0)
    }
    if(t%5 === 0) {
      const curve = core.errorCurve(model,t,result)
      if (curve) {
        assert.ok(curve.lower <= t && t <= curve.upper && curve.peak > 0)
        assert.equal(curve.samples.length,61)
        curve.samples.forEach(y=>assert.ok(Number.isFinite(y) && y>=0 && y<=curve.peak))
      }
    }
  }
}
assert.equal(checked,5052)

// Integrate Newton's inverse-square law independently. For the second arc
// keep r fixed at handover and turn the tangent vector through one degree.
const derivative = ([x,y,z,vx,vy,vz]) => {
  const k = -mu/Math.hypot(x,y,z)**3
  return [vx,vy,vz,k*x,k*y,k*z]
}
const add = (x,y,k) => x.map((v,i) => v+y[i]*k)
const step = x => {
  const a = derivative(x), b = derivative(add(x,a,0.5))
  const c = derivative(add(x,b,0.5)), d = derivative(add(x,c,1))
  return x.map((v,i) => v+(a[i]+2*b[i]+2*c[i]+d[i])/6)
}
let vector = [r,0,0,0,v,0]
for(let sec=0; sec<=360; sec++) {
  if(sec===180) {
    vector[3]*=Math.cos(Math.PI/180)
    vector[4]*=Math.cos(Math.PI/180)
    vector[5]=v*Math.sin(Math.PI/180)
  }
  const expected = core.truth(sec,sec>=180)
  near(diff(vector.slice(0,3),expected.slice(0,3)),0,4e-10)
  near(diff(vector.slice(3),expected.slice(3)),0,4e-12)
  vector=step(vector)
}
const cubic = fixture('shared','LAGRANGE')
const atEdges = Array.from({length:361},(_,t) => core.query(cubic,t).values[0].comparison.dr)
near(Math.max(...atEdges)*1000,5.10262247,1e-7)
near(atEdges[30]*1000,4.78381913,1e-7)
assert.ok(atEdges[30] > atEdges[150])
assert.deepEqual(core.query(cubic,150).values[0].nodes.map(p=>p.t),[60,120,180,240])
assert.deepEqual(core.query(cubic,210).values[0].nodes.map(p=>p.t),[120,180,240,300])

const altered = imported(raw.replace('ORBITAL-TRAINING','UNLISTED'))
assert.equal(altered.example,undefined)
assert.equal(core.query(altered,150).values[0].comparison,undefined)
assert.equal(core.errorCurve(altered,150,core.query(altered,150)),undefined)
const single = raw.slice(0,raw.lastIndexOf('META_START'))
const noUsable = imported(single.replace(/^USEABLE_.*\n/gm,''))
assert.deepEqual([noUsable.segments[0].begin,noUsable.segments[0].end],[0,240])
assert.equal(core.query(imported(single),200).status,'excluded')
const uneven = imported(single.replace('12:01:00 ','12:00:45 '))
assert.equal(core.query(uneven,45).status,'sample')
near(core.query(uneven,75).values[0].state[0],0.6*a.samples[1].state[0]+0.4*a.samples[2].state[0])
const edited = imported(raw.replace('7000.00000000000','7100.00000000000'))
assert.equal(edited.example,undefined)
assert.equal(core.query(edited,0).values[0].state[0],7100)
const tooFew = imported(single.replace('LINEAR','LAGRANGE').replace('DEGREE = 1','DEGREE = 3').split('\n').slice(0,23).join('\n')+'\n')
assert.equal(tooFew.notes[0].type,'standard')
assert.equal(core.query(tooFew,60).status,'blocked')
const repeated = imported(single.replace('LINEAR','LAGRANGE').replace('DEGREE = 1','DEGREE = 3')
  .replace('12:02:00 694','12:01:00 694').replace('12:03:00 686','12:01:00 686'))
assert.equal(repeated.notes[0].type,'standard')
assert.equal(core.query(repeated,60).status,'blocked')
const duplicate = imported(raw.replace('12:02:00 694','12:01:00 694'))
assert.equal(duplicate.notes[0].type,'profile')
assert.equal(core.query(duplicate,120).status,'blocked')
assert.equal(imported(raw.replace('7000.00000000000','7.0e+3')).segments[0].samples[0].state[0],7000)
assert.equal(imported(raw.replace('12:00:00 7000','12:00:00.000Z 7000')).segments[0].samples[0].t,0)
assert.equal(imported('\n'+raw).segments[0].samples[0].line,22)
assert.equal(reject(raw.replace('2026-01-01','2026-02-30'),/日历/),5)
reject(raw.replace('2026-01-01T11:00:00','2026-01-01T11:00:60'),/时间/,'profile')
reject(raw.replace('CCSDS_OEM_VERS = 3.0','CCSDS_OEM_VERS = 2.0'),/版本/,'profile')
reject(raw.replace('EARTH','MOON'),/中心天体/,'profile')
reject(raw.replace('EME2000','TEME'),/参考系/,'profile')
reject(raw.replace('UTC','TAI'),/时间系统/,'profile')
const lastSystem = raw.lastIndexOf('TIME_SYSTEM = UTC')
reject(raw.slice(0,lastSystem)+raw.slice(lastSystem).replace('UTC','TT'),/时间系统改变/,'standard')
reject(raw.replace('OBJECT_ID = UNKNOWN','OBJECT_ID = OTHER'),/标识/,'profile')
reject(raw.replace('INTERPOLATION_DEGREE = 1\n',''),/没有插值次数/,'standard')
reject(raw.replace('LINEAR','HERMITE'),/插值方法/,'profile')
reject(raw.replace('USEABLE_STOP_TIME = 2026-01-01T12:03:00','USEABLE_STOP_TIME = 2026-01-01T12:05:00'),/时段边界/,'standard')
reject(raw.replace('7000.00000000000','NaN'),/十进制/,'standard')
reject(raw.replace('7000.00000000000','7000.00000000000000001'),/位数/,'standard')
reject(raw.replace('7000.00000000000','7.0E99999'),/分量超出/,'profile')
reject(raw.replace('7000.00000000000','7000 [km]'),/列数/,'standard')
reject(raw.replace('7000.00000000000','7000\t'),/ASCII/,'standard')
reject(raw.replace('7000.00000000000','7000 0 0 0'),/加速度/,'profile')
reject(raw.replace('\n2026-01-01T12:01:00 ','\nCOMMENT forbidden\n2026-01-01T12:01:00 '),/注释/,'standard')
reject(raw+'COVARIANCE_START\n',/协方差/,'profile')
reject(raw+'META_START\n',/超过两段/,'profile')
reject(raw.trimEnd(),/终止符/,'standard')
reject(' '.repeat(255)+'\n'+raw,/254/,'standard')
reject('\n'.repeat(257)+raw,/行数/,'profile')
reject(' '.repeat(32769),/读取范围/,'profile')
reject('\uFEFF'+raw,/读取范围/,'profile')
reject('',/文件为空/,'standard')
assert.deepEqual(ui.readSelection('#/research?view=oem&case=foo&t=75.5&method=hermite'),{id:'shared',method:'LINEAR',t:150})
assert.equal(ui.readSelection('#/research?view=oem&case=tilt&t=500').t,180)
assert.equal(ui.readSelection('#/research?view=oem&case=order&t=0').t,0)
assert.equal(ui.readSelection('#/research?view=oem&t=-30').t,-30)
assert.equal(ui.timeStops(fixture('gap')).find(x=>x.at===180).label,'缺口内')
assert.equal(ui.timeStops(fixture('overlap')).find(x=>x.at===180).label,'冲突区')
assert.equal(ui.timeStops(fixture('shared')).find(x=>x.at===180).label,'交接')

// Exercise both embeddings without a DOM or external network access.
const require = createRequire(import.meta.url)
const previous = require.extensions['.css']
require.extensions['.css'] = () => {}
const component = loadTypeScript('src/oem/OemCheck.tsx').default
if (previous) require.extensions['.css'] = previous
else delete require.extensions['.css']
const html = renderToStaticMarkup(createElement(component))
assert.match(html,/<h1>OEM 星历核验器<\/h1>/)
assert.match(html,/3\.6603 km/)
assert.match(html,/2\.8705 m/)
assert.match(html,/第 23、24 行/)
assert.match(html,/type="file"/)
assert.doesNotMatch(html,/undefined|Infinity|NaN/)
const reader = renderToStaticMarkup(createElement(component,{layout:'reader'}))
assert.doesNotMatch(reader,/type="file"|<h1>/)
assert.match(reader,/#\/research\?view=oem/)
const oldLocation = globalThis.location
try {
  for(const scenario of core.CASES) for (const method of ['LINEAR','LAGRANGE']) {
    const pos={id:scenario.id, t:scenario.at, method}
    globalThis.location={hash:ui.address(pos)}
    const text = renderToStaticMarkup(createElement(component))
    const expected = core.query(fixture(pos.id,pos.method),pos.t)
    assert.ok(text.includes(expected.title))
    assert.doesNotMatch(text,/undefined|Infinity|NaN/)
  }
} finally {
  if(oldLocation) globalThis.location = oldLocation
  else delete globalThis.location
}
console.log('OEM verified. 12 round trips, '+checked+' one-second queries, typed failures and both layouts.')
