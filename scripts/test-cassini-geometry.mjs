/** No kernels or network required. Full independent replay uses public/repro/cassini_rss_geometry.py. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { loadTypeScript } from './load-typescript.mjs'

const src = path => readFileSync(new URL('../' + path, import.meta.url))
const json = path => JSON.parse(src(path).toString())
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const close = (a, b, eps = 1e-8) => assert.ok(Math.abs(a - b) < eps, a + ' vs ' + b)
const saturn = json('research/saturn-rings-v25.json')
const q = json('public/data/saturn-rings-v25/samples.json')
const path = 'public/data/cassini-rss-geometry/'
const meta = json(path + 'profile.json'), payload = src(path + 'samples.bin')
const { decodeGeometry, sampleAt, KM_PER_SEC, timeStamp, intercept, offset, angle } =
  loadTypeScript('src/cassini/geometry.ts')
const buffer = Uint8Array.from(payload).buffer
assert.equal(hash(payload), meta.sha256)
assert.equal(meta.sha256, '815f1f63be37b162583c3a6a928e6cb754e293b31ae82885f34d46e89ed3dde1')
assert.equal(meta.count, 7129)
assert.equal(meta.count * meta.bytesPerRow, 384966)
assert.equal(meta.inputs.length, 12)
assert.equal(meta.inputs.slice(2).reduce((n,r) => n+r.bytes, 0), 22906110)
const python = src('public/repro/cassini_rss_geometry.py').toString()
for (const item of meta.inputs.slice(2)) {
  assert.ok(item.url.startsWith('https://naif.jpl.nasa.gov/pub/naif/'))
  assert.ok(python.includes(item.url.split('/pub/naif/')[1]))
  assert.ok(python.includes(item.sha256))
}
const data = await decodeGeometry(meta, buffer)
await assert.rejects(() => decodeGeometry(meta, buffer.slice(0,-1)))
const corrupt = buffer.slice(0)
new Uint8Array(corrupt).fill(0,0,54)
await assert.rejects(() => decodeGeometry(meta, corrupt))
for (const km of [NaN, Infinity, 73690, 107005, 144990]) assert.throws(() => sampleAt(data, km))
const axes = meta.boresights
assert.deepEqual(axes.X_compat.axis,axes.Ka.axis)
assert.notDeepEqual(axes.X.axis,axes.Ka.axis)
assert.equal(axes.X_compat.halfAngleDeg,axes.Ka.halfAngleDeg)
assert.equal(axes.X.halfAngleDeg, .279889885)
assert.equal(axes.S.halfAngleDeg, 1.0742959)
assert.equal(axes.X.frame, 'CASSINI_XBAND_TRUE')
assert.equal(axes.X.frameId, -82108)
assert.equal(axes.S.frameId, -82107)
assert.deepEqual(axes.S.axis,[0,0,-1])
assert.deepEqual(offset(axes.S.axis),[0,0])
close(angle([0,0,1], axes.S.axis),180)
close(angle(axes.X.axis,axes.X.axis),0)
assert.deepEqual(meta.fit7, {BODY6_CONSTANTS_JED_EPOCH:[2454467.0007544],
  BODY699_POLE_RA:[40.579425,-.03062,0], BODY699_POLE_DEC:[83.537202,-.00461,0]})

// Decode fixed-width PDS labels independently of the comma-separated Python path.
const raw = saturn.bands.map((band,i) => {
  const label = src('public' + band.labelFile.path).toString('ascii')
  const bytes = src('public' + band.table.path)
  assert.equal(hash(bytes), meta.inputs[i].sha256)
  assert.equal(hash(Buffer.from(label)), band.labelFile.sha256)
  assert.equal(meta.inputs[i].url,band.table.sourceUrl)
  const fields = Array.from(label.matchAll(/OBJECT\s+= COLUMN\s+([\s\S]*?)END_OBJECT\s+= COLUMN/g), m => {
    const start = Number(m[1].match(/START_BYTE\s+= (\d+)/)[1]) - 1
    return [start, start + Number(m[1].match(/BYTES\s+= (\d+)/)[1])]
  })
  assert.equal(fields.length,13)
  for (const [key, vals] of Object.entries(meta.fit7)) {
    const line = label.split(/\r?\n/).find(line => line.includes(key))
    assert.deepEqual(line.split('(')[1].split(')')[0].split(',').map(Number),vals)
  }
  const grid = new Map()
  for (const record of bytes.toString('ascii').trimEnd().split('\r\n')) {
    const val = j => Number(record.slice(...fields[j-1]))
    const km = val(1)
    if (km < meta.firstKm || km > meta.lastKm || km % 10) continue
    grid.set(km, [12,11,10,2,3].map(j => Math.round(val(j)*1e6)))
  }
  assert.equal(grid.size,meta.count)
  return grid
})
assert.equal(q.rows.length,meta.count)
const ranges = {}
function update(key, value) {
  const e = ranges[key] ||= [Infinity,-Infinity]
  e[0] = Math.min(e[0], value)
  e[1] = Math.max(e[1], value)
}
let previous = 0
for (const [i, row] of q.rows.entries()) {
  const km = row[0]
  assert.equal(km,meta.firstKm + meta.stepKm*i)
  const t = sampleAt(data,km)
  for (const product of raw) assert.deepEqual(product.get(km),[
    t.scet,t.ret,t.ert,Math.round(t.poleM*1000),Math.round(t.timingM*1000),
  ])
  assert.ok(t.scet > previous && t.scet < t.ret && t.ret < t.ert)
  previous = t.scet
  assert.ok(Math.abs((t.ert-t.scet)-t.lightTime*1e6) < 4)
  assert.ok(Math.abs((t.ret-t.scet)-t.ringTime*1e6) < 7)
  close(Math.hypot(...t.aim),1)
  close((t.computedKm - t.km) * 1e3,t.offsetM,2e-8)
  const {ring,ray,craft} = intercept(t)
  close(Math.hypot(...ring),t.computedKm)
  close(Math.hypot(...ray),1)
  assert.ok(ray[0] > 0 && ray[2] < 0 && craft[2] > 0 && ring[2] === 0)
  for(let k=0;k<3;k++) close(craft[k] + KM_PER_SEC*t.ringTime*ray[k],ring[k])
  for (const [name,axis] of Object.entries(axes)) {
    const distance = angle(t.aim,axis.axis)
    if (axis.halfAngleDeg) assert.ok(distance < axis.halfAngleDeg)
    else assert.ok(distance > 90 && distance < 90.04)
    update(name+'Deg',distance)
  }
  update('offsetM',t.offsetM)
  update('fit7MinusPckM',t.fitOffsetM - t.offsetM)
  update('fit7MinusPoleCorrectedM',t.fitResidualM)
}
for (const [key,range] of Object.entries(ranges)) {
  for(let i=0;i<2;i++) close(meta.extrema[key][i],range[i],key.endsWith('Deg') ? .000006 : .0011)
}
const mid = sampleAt(data,107000)
assert.deepEqual([mid.scet,mid.ret,mid.ert].map(timeStamp),
  ['07:56:21.336333','07:56:22.308791','09:14:25.665643'])
close(mid.computedKm,107000.236788)
close(mid.fitOffsetM,153.010)
close(mid.poleM,149.136)
close(mid.fitResidualM,3.874)
close(mid.timingM,1035.952)
close(mid.lightTime,4684.329310)
close(angle(mid.aim,axes.X.axis),.0106190458335,4e-8)
close(angle(mid.aim,axes.S.axis),.035759299661,4e-8)
close(angle(mid.aim,axes.NAC.axis),90.010686906,4e-8)
const view = src('src/RingObservatory.tsx').toString()
assert.ok(view.includes("lazy(() => import('./cassini/CassiniGeometry'))"))
assert.ok(view.includes("p.get('geometry') === '1'") && view.includes("p.set('geometry', '1')"))
console.log('PASS: Cassini Rev 007 — 7,129 dual-band samples, 21,387 UTC tags per band, two pole solutions, six pointing axes, fixed-width PDS labels, ray intersections and binary checks.')
