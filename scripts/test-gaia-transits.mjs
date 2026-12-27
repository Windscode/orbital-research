import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {loadTypeScript} from './load-typescript.mjs'
const m=loadTypeScript('src/gaia/transits.ts')
const det=loadTypeScript('src/gaia/instrument.ts')
const json=file=>JSON.parse(readFileSync(file,'utf8'))
const d=json('public/data/gaia/transits.json')
const pluto=json('public/data/pluto/index.json')
const near=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,`${a} vs ${b}`)

assert.equal(d.solution,'2888461026632663040')
assert.deepEqual(d.stars.map(star=>[star.dr3,star.mag]),pluto.frames['72p'].stars.map(s=>[s.id,s.mag]))
assert.equal(d.stars.length,9)
assert.equal(new Set(d.stars.map(s=>s.dr4)).size,9)
assert.equal(new URL(d.epochs).searchParams.get('ID'),d.stars.map(s=>s.dr4).join(','))
assert.equal(new URL(d.epochs).searchParams.get('DATA_STRUCTURE'),'DATAMODEL_GAIA')
assert.equal(new URL(d.epochs).searchParams.get('RETRIEVAL_TYPE'),'EPOCH_ASTROMETRY')
assert.ok(new URL(d.cross).searchParams.get('QUERY').includes('gaiadr4.dr3_neighbourhood'))
assert.ok(new URL(d.cross).searchParams.get('QUERY').includes(d.stars.map(s=>s.dr3).join(',')))
const changed=d.stars.filter(s=>s.dr4!==s.dr3)
assert.equal(changed.length,1)
assert.equal(changed[0].dr3,'4147049687477657088')
assert.equal(changed[0].dr4,'4147049691820796288')
near(changed[0].mas,.2957221)
assert.deepEqual(changed[0].rejected,[{id:'4147049691820796160',mas:742.1543,dg:3.620263}])
for(const s of d.stars){
  assert.ok(s.mas<60&&s.dg>=-.25&&s.dg<=.35)
  assert.ok(!s.rejected.some(x=>x.mas<60&&x.dg>=-.25&&x.dg<=.35))
}

const raw=d.stars.flatMap(s=>s.passes)
assert.equal(raw.length,517)
assert.equal(new Set(raw.map(r=>r[0])).size,517)
const stats=m.sample(d)
assert.deepEqual([stats.total,stats.ipd,stats.used,stats.fourth],[517,5087,4242,64])
assert.equal(stats.commonCount,3050)
near(stats.commonMedian,4.859918639)
const groups=[1,2].map(v=>stats.groups.filter(g=>g.view===v))
assert.deepEqual(groups.map(g=>g.length),[136,87])
near(m.median(groups[0].map(g=>g.seconds)),6394.2033933715)
near(m.median(groups[1].map(g=>g.seconds)),15220.011340893)
near(m.estimate(1,'nominal'),6390)
near(m.estimate(2,'nominal'),15210)
near(m.estimate(1,'flight'),6394.209521268168)
near(m.estimate(2,'flight'),15220.019846398878)
near(m.estimate(1,'aligned'),6394.231202208120)
near(m.estimate(2,'aligned'),15219.998165458925)
near(m.estimate(1,'aligned')+m.estimate(2,'aligned'),360*3600/59.9605)
assert.equal(m.calendar(0n,true),'2010-01-01 00:00:00.000')

let valid=0,missing=0,adopted=0,unused=0,view1=0
const pairs=[]
for(const star of d.stars){
  const options=m.pairs(star)
  for(const v of [1,2])assert.ok(options.some(p=>p.view===v))
  for(const [i,t] of star.passes.entries()){
    assert.ok(typeof t[0]==='string' && typeof t[1]==='string')
    const n=BigInt(t[0])
    const {row,view,pixel,obmt}=m.decode(t[0])
    assert.equal(row,Number((n/4096n)%8n))
    assert.equal(view,Number(n/32768n%4n+1n))
    assert.equal(pixel,Number(n%4096n))
    assert.equal(obmt,n/131072n*204800n)
    if(view===1)view1++
    for(const values of t.slice(2,6)) assert.equal(values.length,10)
    assert.equal(t[2][0],0)
    assert.ok(t[2].every(Number.isSafeInteger))
    if(i){
      const a=star.passes[i-1]
      const delta=BigInt(t[1])+BigInt(t[2][1])-BigInt(a[1])-BigInt(a[2][1])
      assert.ok(delta>0n)
      const earlier=m.decode(a[0]).view
      const ref=earlier===1?6390n:15210n
      if(view!==earlier&&delta>=(ref-60n)*1000000000n&&delta<=(ref+60n)*1000000000n)
        pairs.push([a[0],t[0],Number(delta)/1e9])
    }
    const events=m.crossings(t)
    assert.equal(events.length,row===4?9:10)
    if(row===4){
      assert.equal(t[5][9],6)
      assert.equal(t[6]&512,0)
      assert.ok(t[2][9]>t[2][8]) // a numerical placeholder, never an AF9 event
      assert.equal(t[4][9],0)
    }
    for(const e of events){
      const k=e.slot
      assert.equal(e.name,(k?'AF'+k:'SM'+view)+'_'+row)
      assert.equal(e.lines,m.gateLines[t[4][k]&15])
      assert.equal(e.used,Boolean(t[6]&2**k))
      assert.equal(e.tcb,BigInt(t[1])+BigInt(t[2][k]))
      assert.equal(e.status,t[5][k]&15)
      if(e.status===0){
        assert.ok(e.valid)
        valid++
        if(e.used)adopted++
        else unused++
        assert.ok(e.mu>=13.5&&e.mu<=1979.5)
        assert.equal(det.chipAt(e.al,e.ac).name,e.name)
      }else{
        missing++
        assert.ok(!e.valid&&!e.used)
      }
      if(k>0)assert.ok(e.tcb>events[k-1].tcb)
      else assert.equal(e.gate,12)
    }
    const pos={transit:t[0],slot:events.length-1,pass:0,rule:'aligned'}
    const url=m.address(pos,'#/research?view=gaia&foo=1')
    assert.ok(url.includes('foo=1'))
    assert.deepEqual(m.readAddress(d,url),pos)
  }
}
assert.deepEqual([valid,missing,adopted,unused,view1],[5087,19,4242,845,266])
assert.deepEqual(pairs,stats.groups.map(p=>[p.a[0],p.b[0],p.seconds]))

// External reference records, ESA DataLink DATAMODEL_GAIA CSV.
const c=m.selection(d,m.first)
assert.equal(c.star.dr4,'4147049691820796288')
assert.equal(c.t[0],'70940329940620716')
assert.equal(m.stamp(c.t),231531553985733304n)
assert.equal(m.stamp(c.pair.b),231537948137628366n)
assert.equal(c.pair.b[0],'70944422197249717')
assert.equal(m.calendar(m.stamp(c.t),true),'2017-05-03 18:19:13.985')
assert.equal(c.focus.name,'AF3_1')
assert.equal(c.focus.tcb,231531563323901579n)
assert.equal(c.focus.mu,1447)
assert.equal(c.focus.gate,10)
near(c.focus.exposure,1.0063872)
near(c.pair.seconds,6394.151895062)
const test=m.interval(c.events[2],c.events[3])
near(test.shift,-.2515968)
near(test.centre,4.860047382)
assert.equal(m.interval(c.events[0],c.events[1]),undefined)
const other=m.selection(d,{...m.first,pass:1,slot:9})
assert.equal(other.focus.name,'AF8_4')
assert.equal(other.focus.tcb,231537982028776080n)
assert.deepEqual(m.readAddress(d,m.address(other.state)),other.state)
assert.deepEqual(m.readAddress(d,'#/research?view=gaia&transit=NaN&pass=5&ccd=9x&rate=weird'),m.first)
assert.equal(m.selection(d,{...m.first,transit:c.star.passes.at(-1)[0],pass:1}).state.pass,0)
assert.equal(m.crossings(raw.find(r=>r[0]==='118515056354272050'))[0].valid,false)
console.log('PASS Gaia DR4 | 9 DR3 stars, 10 neighbours, 517 transits, 136+87 adjacent pairs, 64 row-4 placeholders removed, 5087 successful fits, 4242 used AL')
