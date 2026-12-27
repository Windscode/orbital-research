/** Offline checks. Add --cache <directory> to compare all raw PDS columns. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { loadTypeScript } from './load-typescript.mjs'

const file = p => readFileSync(new URL('../'+p,import.meta.url))
const base = 'public/data/huygens-disr/'
const meta = JSON.parse(file(base+'index.json'))
const hash = b => createHash('sha256').update(b).digest('hex')
const near = (x,y,eps=1e-9) => assert.ok(Math.abs(x-y)<eps, x+' ≠ '+y)
const { decodeDisr, disrGround, disrDirection, disrPixel, disrBands, titanRadiusKm, disrCalibration } =
  loadTypeScript('src/cassini/disr.ts')
const cache = process.argv[2] === '--cache' ? process.argv[3] : null
const input = url => readFileSync(join(cache,new URL(url).pathname.split('/').at(-1)))
assert.equal(meta.doi,'10.17189/rx1a-ek51')
assert.equal(meta.frame,'HUYGENS_PROBE')
assert.equal(meta.sphereRadiusKm,titanRadiusKm)
near(meta.titanRadiiKm.reduce((s,t) => s+t,0)/3,titanRadiusKm)
assert.equal(meta.inputs.length,21)
const script=file('public/repro/huygens_disr.py').toString()
for(const f of meta.inputs) {
  assert.ok(script.includes(f.sha256))
  if(cache) {
    assert.equal(input(f.url).length,f.bytes)
    assert.equal(hash(input(f.url)),f.sha256)
  }
}
const aims = {
  SLI:[128,19.5,12.8,25.5],
  MRI:[176,59.0,10.55,15],
  HRI:[160,76.0,4.8,7.6],
}
const fixtures = {
  near: {
    sha256:'9209f2a8f902b09443b667d10529eca59851cd9465269b3a7a90f8f13103690a',
    stamp:'11:19:41.960', ms:34.5, height:5.300, predicted:5.960, az:[305.95,306.18],
    ids:[620,619,621], first:[2500,3144,303550], last:[147914,126448,274366],
    dip:3.6730908228, ground:[15.09172233,3.18574629,1.32152303],
  },
  high: {
    sha256:'b0d6f2c9fd0eaf3c507f6992e63f3b30a79aa04ba4009043a11162d0e936a772',
    stamp:'10:57:16.380', ms:26, height:12.672, predicted:13.949, az:[265.11,265.36],
    ids:[467,466,468], first:[1968,3272,329120], last:[137700,120043,271947],
    dip:5.67283023049, ground:[36.51709329,7.62089349,3.15996871],
  },
}
let total=0, used=0
for(const [id,f] of Object.entries(fixtures)) {
  const bytes=file(base+id+'.bin'), raw=Uint8Array.from(bytes).buffer
  assert.equal(bytes.length,356352)
  assert.equal(hash(bytes),f.sha256)
  const t=await decodeDisr(meta,id,raw)
  assert.equal(t.id,id)
  assert.equal(t.startUtc,'2005-01-14T'+f.stamp+'Z')
  assert.equal(t.exposureMs,f.ms)
  assert.equal(t.altitudeKm,f.height)
  assert.equal(t.predictedKm,f.predicted)
  assert.deepEqual(t.azimuthDeg,f.az)
  assert.equal(t.lampState,'0000')
  near((t.nativeSeconds[1]-t.nativeSeconds[0])*1e3,f.ms,1e-8)
  const bad=raw.slice(0)
  new Uint8Array(bad).fill(255,0,3)
  await assert.rejects(() => decodeDisr(meta,id,bad))
  await assert.rejects(() => decodeDisr(meta,id,raw.slice(1)))
  const limb = disrGround(t.altitudeKm,0)
  near(limb.horizonDipDeg,f.dip)
  assert.equal(limb.slantKm,null)
  assert.equal(limb.groundKm,null)
  near(disrGround(t.altitudeKm,90).slantKm,t.altitudeKm)
  near(disrGround(t.altitudeKm,90).groundKm,0)
  near(disrGround(t.altitudeKm,limb.horizonDipDeg).groundKm,limb.horizonKm,2e-4)
  for(const [i,name] of disrBands.entries()){
    const frame=t.frames[name], { width, height, dn }=frame
    const [w,depression,h,v]=aims[name]
    assert.deepEqual([width, height, frame.number],[w, 256, f.ids[i]])
    assert.deepEqual([frame.depressionDeg,frame.halfWidthDeg,frame.halfHeightDeg],[depression,h,v])
    assert.equal(frame.band,name)
    assert.equal(frame.missing,0)
    assert.equal(frame.saturated,0)
    for(const href of [frame.tableUrl,frame.labelUrl,frame.xmlUrl])
      assert.ok(meta.inputs.some(item=>item.url===href))
    assert.equal(hash(bytes.subarray(frame.offsetBytes,frame.offsetBytes+dn.length*3)),frame.sha256)
    const sorted=dn.slice().sort()
    assert.equal(sorted[0],frame.min)
    assert.equal(sorted.at(-1),frame.max)
    const inner = dn.slice(w,-w).sort()
    assert.deepEqual(frame.excludedRows,[1,256])
    assert.equal(inner[Math.round((inner.length-1)*.01)],frame.p01)
    assert.equal(inner[Math.round((inner.length-1)*.99)],frame.p99)
    const cal=disrCalibration[name]
    assert.equal(cal.center.depressionDeg,[19.15,58.71,75.5][i])
    assert.ok(cal.top.depressionDeg < cal.center.depressionDeg && cal.center.depressionDeg < cal.bottom.depressionDeg)
    for(const corner of ['top','bottom']) {
      assert.ok(cal[corner+'Left'].yawDeg < cal[corner].yawDeg)
      assert.ok(cal[corner+'Right'].yawDeg > cal[corner].yawDeg)
    }
    assert.equal(disrPixel(frame,0,0).dn,f.last[i])
    assert.equal(disrPixel(frame,w-1,255).dn,f.first[i])
    for(const [x,y] of [[-1,0],[w,0],[0,256],[.1,0]]) assert.throws(()=>disrPixel(frame,x,y))
    near(disrDirection(frame,.5,.5).depressionDeg,depression)
    near(disrDirection(frame,.5,0).depressionDeg,depression-v)
    near(disrDirection(frame,.5,1).depressionDeg,depression+v)
    const central=disrGround(t.altitudeKm,depression)
    near(central.groundKm,f.ground[i],1e-8)
    for(const u of [0,1]) for(const v of [0,1]) {
      const {axis}=disrDirection(frame,u,v)
      assert.ok(frame.corners.some(a=>a.every((v,k)=>Math.abs(v-axis[k])<1e-11)))
    }
    // The optional source pass splits the actual rows into whitespace-separated
    // fields. This is independent of the XML field offsets used by the converter.
    const lines=cache?input(frame.tableUrl).toString('ascii').trimEnd().split('\r\n').slice(3):null
    if(lines) assert.equal(lines.length,256)
    for(let y=0;y<height;y++){
      const source=lines?.[height-1-y].trim().split(/\s+/).map(Number)
      if(source) {
        assert.equal(source[0],height-y)
        assert.equal(source.length,w+1)
      }
      for(let x=0;x<w;x++){
        const r=disrPixel(frame,x,y)
        assert.equal(r.rawRow,height-y)
        assert.equal(r.rawColumn,w-x)
        const k=(height-1-y)*w+(w-1-x)
        assert.equal(r.dn,bytes.readUIntLE(frame.offsetBytes+3*k,3))
        if(source) assert.equal(r.dn,source[r.rawColumn])
        assert.ok(r.dn>0 && r.dn<519168)
        assert.equal(r.edgeRow,y===0||y===255)
        assert.equal(r.usable,!r.edgeRow)
        total++
        if(!r.usable) continue
        used++
        near(Math.hypot(...r.axis),1)
        const ground=disrGround(t.altitudeKm,r.depressionDeg)
        if(ground.groundKm===null){
          assert.equal(name,'SLI')
          assert.ok(r.depressionDeg<ground.horizonDipDeg)
        } else {
          assert.ok(ground.groundKm>0 && ground.groundKm<=ground.horizonKm)
          const [a,b,c]=r.axis.map(a=>a*ground.slantKm)
          near(Math.hypot(titanRadiusKm+t.altitudeKm+a,b,c),titanRadiusKm)
        }
      }
    }
  }
}
assert.throws(()=>disrGround(-1,16))
assert.throws(()=>disrGround(10,91))
assert.equal(total,237568)
assert.equal(used,235712)
console.log('PASS: Huygens DISR — 2 simultaneous triplets, 237,568 DN, 235,712 active pixels, archive orientation, 12 SPICE FOV corners per triplet, Titan ray intersections' + (cache?' and every original PDS row.':'.'))
