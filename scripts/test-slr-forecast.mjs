import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {loadTypeScript} from './load-typescript.mjs'

const {readStudy,testChange,choices}=loadTypeScript('src/slrForecast/analysis.ts')
const {conditions,coordinates,atmosphere,solve}=loadTypeScript('src/slrForecast/physics.ts')
const {scale,pick,address,decodeAddress,observationAddress,initial}=loadTypeScript('src/slrForecast/view.ts')
const {readSession,rangeKm,rmsMm,snapshotFile,checkedObservations}=loadTypeScript('src/slrObservations.ts')
const file=name=>readFileSync(name,'utf8').replaceAll('\r\n','\n')
const read=name=>file('public/data/slr-forecast/'+name)
const raw=JSON.parse(read('forecast.json'))
const program=file('public/repro/slr_forecast.py')
const {passes}=readStudy(raw)
const [simosato,tsukuba,greenbelt]=passes
const close=(actual,expected,tolerance=2e-7)=>{
  assert.ok(Number.isFinite(actual)&&Number.isFinite(expected)&&Math.abs(actual-expected)<tolerance,
    actual+' is outside '+expected+' ± '+tolerance)
}
const sum=values=>values.reduce((a,b)=>a+b,0)
const average=values=>sum(values)/values.length
const three=(values,expected,tolerance=1e-9)=>values.forEach((v,i)=>close(v,expected[i],tolerance))

// Independent anchors. ILRS CPF H1 daily*100+subdaily, H2 first valid date,
// CRD H5 case-insensitive provider. Never infer a file from residual size.
assert.deepEqual(passes.map(p=>p.id),['simosato','tsukuba','greenbelt'])
assert.deepEqual(passes.map(p=>p.confirmed),[true,false,false])
assert.deepEqual(passes.map(p=>p.primary.title),['HTS 33301','DGF 33402','SGF 33401'])
assert.deepEqual(passes.map(p=>p.primary.cpf.record),[466061,466282,466105])
assert.deepEqual(passes.map(p=>p.fields.filter(r=>!r.match).map(r=>[r.name,r.value,r.claimed])),
  [[],[['起点（月日时）','120112','113000']],[['序号','08341','33401']]])
assert.deepEqual(passes.map(p=>p.primary.issued),[-36*3600,-9*3600,-22*3600])
assert.deepEqual(passes.map(p=>p.primary.start),[-172800,-86400,-172800])
assert.deepEqual(passes.map(p=>p.s.solution),['A04','A02','A02'])
assert.deepEqual(passes.map(p=>p.s.in2023),[true,false,true])
assert.deepEqual(passes.map(p=>p.s.biasMm),[-11,-13.3,-3.5])
assert.deepEqual(passes.map(p=>p.s.comMm),[245.3,255.2,246])
assert.deepEqual(greenbelt.s.eccentricity,[.5252,-2.3878,1.9695])
assert.deepEqual(tsukuba.s.sigmas.slice(-3),[.5,.5,.5])
assert.equal(tsukuba.s.validFrom,'24:001:00000')
assert.equal(raw.mjd,Date.UTC(2026,11,1)/86400000+40587)
assert.equal(Date.UTC(2015,0,1)/86400000+40587,57023)

for(const [name,src] of Object.entries(raw.sources)){
  assert.ok(program.includes(src.sha256),name)
  assert.match(src.sha256,/^[a-f0-9]{64}$/)
  if(name.endsWith('.crd')){
    const body=file('public/data/lageos-slr/'+name)
    assert.equal(createHash('sha256').update(body).digest('hex'),src.sha256)
  }
}
const original=id=>file('public/data/lageos-slr/'+snapshotFile(id))
const normal=Object.fromEntries(passes.map(p=>[p.id,readSession(original(p.id))]))
const full=readSession(original('simosato-full'))
checkedObservations({normal,full})
function verifyCrd(id,record){
  const lines=original(id).split('\n')
  const search=k=>lines.find(s=>s.toLowerCase().startsWith(k+' ')).trim()
  for(const k of ['h2','h4','h5'])assert.equal(record[k],search(k))
  assert.equal(record.wavelengthNm,+search('c0').split(/\s+/)[2])
  const met=lines.filter(row=>row.startsWith('20 ')).map(row=>row.split(/\s+/).slice(1,5).map(Number))
  assert.deepEqual(met,record.met)
  record.events.forEach(event=>{
    const a=lines[event.line-1].trim().split(/\s+/)
    assert.equal(a[0],record.event)
    assert.equal(a[1],event.utcS)
    assert.equal(a[2],event.tofS)
    assert.equal(a[4],'2')
    if(a[0]==='11'){
      assert.equal(+a[5],120)
      assert.equal(+a[6],event.count)
      assert.equal(+a[7],event.rmsPs)
    }
  })
}
for(const pass of passes)verifyCrd(pass.id,pass.s.np)
verifyCrd('simosato-full',simosato.s.fr)

// Published atmospheric test case, IERS 2010 in Orekit MendesPavlisModelTest.
// The tiny difference in zenith terms depends on the vapour pressure model.
const air=atmosphere(30.67166667*Math.PI/180,2010.344,[798.4188,300.15,40],532)
close(air.dry,1.932992,5e-6)
close(air.wet,.00223375,1e-7)
close(air.along(Math.sin(38*Math.PI/180)),3.136995,8e-7)
close(air.along(1),air.dry+air.wet,1e-12)
const weather=[[2,1012,278,10],[4,1014,280,20]]
assert.deepEqual(conditions(weather,3),{met:[1013,279,15],held:false,at:3})
assert.deepEqual(conditions(weather,1),{met:[1012,278,10],held:true,at:2})
assert.deepEqual(conditions(weather,8),{met:[1014,280,20],held:true,at:4})
assert.equal(greenbelt.points.at(-1).main.meteo.held,true)
assert.equal(simosato.bins.at(-1).rows.at(-1).main.meteo.held,true)

// XYZ interpolation, exact nodes, true degree-nine polynomial and edge guards.
const polynomial=t=>[(t-4)**9-2*t,5*t*t+1,17-t]
const grid={interval:1,xyz:Array.from({length:12},(_,i)=>[i,...polynomial(i),100+i])}
three(coordinates(grid,4.33),polynomial(4.33))
assert.deepEqual(coordinates(grid,4),polynomial(4))
assert.throws(()=>coordinates(grid,3.9))
assert.throws(()=>coordinates(grid,7))
assert.throws(()=>coordinates(grid,NaN))
three(coordinates(grid,4.25,2),polynomial(4).map((v,i)=>v*.75+polynomial(5)[i]*.25))

const [columns,...csv]=read('events.csv').trimEnd().split('\n').map(row=>row.split(','))
assert.equal(columns.length,27)
assert.equal(csv.length,111)
const records=csv.map(row=>{
  assert.equal(row.length,columns.length)
  return Object.fromEntries(columns.map((key,i)=>[key,row[i]]))
})
const sensitivity=['linear_shift_m','lagrange8_shift_m','without_velocity_shift_m','without_ecc_shift_m','without_tide_shift_m']
const observedCases=new Set()
function compare(pass,session,row,index,bin,offset){
  const key=[pass.id,session.event,index].join('/')
  assert.ok(!observedCases.has(key))
  observedCases.add(key)
  const r=records.find(line=>line.station===pass.id&&line.crd_type===session.event&&+line.point===index)
  assert.ok(r,key)
  assert.deepEqual([r.transmit_utc_s,r.round_trip_s,+r.line],[row.event.utcS,row.event.tofS,row.event.line])
  assert.equal(r.cpf,pass.primary.title.replace(' ','-'))
  assert.equal(r.h5_all_fields,pass.confirmed?'True':'False')
  const q=row.main
  for(const [prop,col] of Object.entries({observed:'observed_m',instant:'instantaneous_m',geometry:'geometry_m',
    optical:'optical_m',gravity:'gravity_m',com:'com_m',bias:'site_bias_m',elevation:'transmit_elevation_deg',
    residual:'oc_m',up:'up_s',down:'down_s'}))close(q[prop],+r[col],col.endsWith('_s')?1e-12:2e-7)
  close(row.alternate.residual,+r.alternative_sgf33501_oc_m)
  close(q.observed,rangeKm(Number(row.event.tofS))*1000)
  close(q.residual,q.observed-(q.up+q.down)*299792458/2-q.bias)
  close(q.residual,q.observed-q.instant+(q.instant-q.geometry)-q.optical-q.gravity+q.com-q.bias)
  assert.ok(q.elevation>0&&q.elevation<90)
  assert.ok(q.optical>2&&q.optical<10&&q.gravity>0&&q.gravity<.02)
  for(const [i,k] of choices.entries()){
    const value=session.event==='11'?testChange(pass,row,k):
      solve(pass.s,session,row.event,pass.primary.cpf,k==='linear'?2:k==='eight'?8:10,i<2?undefined:k).residual-q.residual
    close(value,+r[sensitivity[i]])
  }
  if(bin?.removed){
    close(bin.slope,+r.bin_slope_mm_s,3e-6)
    close(bin.removed[offset],+r.detrended_mm,2e-4)
  }else{
    assert.equal(r.bin_slope_mm_s,'')
    assert.equal(r.detrended_mm,'')
  }
}

for(const p of passes){
  assert.equal(p.alternate.title,'SGF 33501')
  assert.equal(p.alternate.issued,7200)
  assert.equal(p.alternate.cpf.record,466319)
  for(const forecast of [p.primary,p.alternate]){
    assert.ok(forecast.issued<p.points[0].t)
    assert.ok(forecast.start<=p.points[0].t&&forecast.end>p.points.at(-1).t)
  }
  p.points.forEach((row,i)=>compare(p,p.s.np,row,i+1))
}
assert.deepEqual(simosato.bins.map(b=>b.rows.length),[2,4,18,29,36])
assert.equal(simosato.bins[0].removed,null)
assert.equal(simosato.bins[0].detrended,null)
let fullCount=0
for(const [i,bin] of simosato.bins.entries()){
  close(bin.reported,rmsMm(normal.simosato.points[i].rmsPs),1e-10)
  if(bin.removed){
    close(average(bin.removed),0,1e-5)
    close(average(bin.removed.map((y,j)=>y*(bin.rows[j].t-bin.epoch))),0,1e-4)
    assert.ok(bin.detrended<bin.scatter)
  }
  bin.rows.forEach((row,j)=>compare(simosato,simosato.s.fr,row,++fullCount,bin,j))
}
assert.equal(observedCases.size,111)
close(simosato.points[2].main.residual,4.68658753)
close(simosato.points[2].alternate.residual,.100126,1e-6)
close(simosato.bins[2].scatter,103.459,1e-3)
close(simosato.bins[2].detrended,17.470,1e-3)
close(simosato.bins[2].reported,18.587,1e-3)
close(testChange(simosato,simosato.points[2],'linear'),30484.081264,1e-6)
close(testChange(greenbelt,greenbelt.points[2],'eccentricity'),-1.695877)
for(const [i,expected] of [[0,4.53938864],[1,.07236486],[2,-.07579661]])close(passes[i].mean,expected)
three(passes.map(p=>p.otherMean),[.10038562,.17344773,-.05950741],1e-7)

// Accessibility and routes. The selector tracks actual epochs, not indices.
const layers='#/research?view=slr-forecast&station=tsukuba&point=4&model=iss&part=wing&read=x&spot=y&assembly=test'
assert.deepEqual(decodeAddress('#/research?view=slr-forecast'),initial)
assert.equal(address(initial),'#/research?view=slr-forecast&station=simosato&point=3')
for(const pass of passes){
  const times=pass.points.map(p=>p.t)
  const values=pass.points.flatMap(r=>[r.main.residual,r.alternate.residual])
  const axis=scale(values)
  for(const v of [...axis.ticks,...values])assert.ok(axis.position(v)>=-1e-9&&axis.position(v)<=100+1e-9)
  for(const [i,t] of times.entries()){
    assert.equal(pick(times,(t-times[0])/(times.at(-1)-times[0])),i+1)
    for(const test of choices){
      const view={station:pass.id,point:i+1,test,detrend:pass.id==='simosato'}
      const labLink=observationAddress(view)
      assert.equal(labLink,'#/lab?experiment=laser-ranging&station='+pass.id+'&point='+(i+1))
      assert.deepEqual([decodeAddress(labLink).station,decodeAddress(labLink).point],[pass.id,i+1])
      const newHash=address(view,layers),q=new URLSearchParams(newHash.split('?')[1])
      assert.deepEqual(decodeAddress(newHash),view)
      for(const field of ['model','part','spot','read','assembly'])assert.equal(q.get(field),
        new URLSearchParams(layers.split('?')[1]).get(field))
      assert.ok(!address(view).includes('model'))
    }
  }
}
assert.deepEqual(decodeAddress('#/research?station=unknown&point=9&test=bad'),initial)
assert.equal(decodeAddress('#/research?station=tsukuba&point=7').point,4)
assert.equal(decodeAddress('#/research?station=greenbelt&point=-1&trend=removed').detrend,false)
assert.equal(decodeAddress('#/research?station=simosato&point=3e0').point,3)
assert.throws(()=>scale([]))
assert.throws(()=>scale([NaN]))

const reject=mutate=>{
  const broken=structuredClone(raw)
  mutate(broken)
  assert.throws(()=>readStudy(broken))
}
reject(b=>b.mjd++)
reject(b=>b.sources['hts.http'].url='https://example.com/orbit')
reject(b=>b.predictions.hts.xyz[0][0]++)
reject(b=>b.predictions.alternate.h1=b.predictions.alternate.h1.replace(' 2  335','22  335'))
reject(b=>b.predictions.hts.h2=b.predictions.hts.h2.trim().replace(/0 0 0 1$/,'0 0 1 1'))
reject(b=>b.predictions.hts.xyz.splice(-6))
reject(b=>b.stations.tsukuba.np.h5=b.stations.tsukuba.np.h5.replace('120112','113000'))
reject(b=>b.stations.greenbelt.np.h5=b.stations.greenbelt.np.h5.replace('08341','33401'))
reject(b=>b.stations.simosato.fr.events.pop())
reject(b=>b.stations.simosato.np.events[0].count++)
reject(b=>b.stations.simosato.np.events[0].bodies[0]=[0,0,0])
reject(b=>b.stations.simosato.np.h4=b.stations.simosato.np.h4.replace('1 0 2 0','0 0 2 0'))
reject(b=>b.stations.greenbelt.np.met[0][3]=120)
reject(b=>b.stations.tsukuba.np.events[0].tofS='0')
reject(b=>b.stations.tsukuba.np.wavelengthNm=1064)
reject(b=>b.stations.tsukuba.velocity[0]=null)

console.log('LAGEOS-1 forecast check passed: 22 normal points, 89 full-rate events, 4 CPF files, 3 sites and 5 diagnostics.')
