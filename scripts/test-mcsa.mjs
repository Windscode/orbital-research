import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {loadTypeScript} from './load-typescript.mjs'

const {decodeFlight,calibrate,windowEnergy,dates,bases,busV,currentTolerance,rtdTolerance,limit,reports} =
  loadTypeScript('src/mcsa/analysis.ts')
const {defaults,fromAddress,mcsaAddress}=loadTypeScript('src/mcsa/view.ts')
const {MCSA_GROUPS,MCSA_FIRST}=loadTypeScript('src/crew/mirArrays.ts')
const {modelAddress}=loadTypeScript('src/modelAddress.ts')
const {inlineTarget}=loadTypeScript('src/inlineTarget.ts')
const data=name=>readFileSync('public/data/mcsa/'+name,'utf8')
const raw=JSON.parse(data('flight.json'))
const {table,current,temperature,gap,annual}=decodeFlight(raw)
const close=(n,want,eps=1e-9)=>assert.ok(Number.isFinite(n)&&Math.abs(n-want)<=eps,
  String(n)+' is outside '+want+' ± '+eps)
function csv(name,rows,columns){
  const lines=data(name+'.csv').trimEnd().split(/\r?\n/).map(line=>line.split(','))
  assert.equal(lines.length,rows+1,name)
  for(const cells of lines)assert.equal(cells.length,columns,name)
  return lines.slice(1)
}

const repro=readFileSync('public/repro/mcsa.py','utf8')
for(const [key,s] of Object.entries(raw.sources)){
  assert.equal(reports[key],'https://ntrs.nasa.gov/api/citations/'+s.ntrs+'/downloads/'+s.ntrs+'.pdf')
  assert.match(s.sha256,/^[0-9a-f]{64}$/)
  assert.ok(repro.includes(s.sha256))
}

// TM-107502 p.2 and fig.4. The same panel numbers appear on the Mir model.
assert.deepEqual(raw.panelCounts,[3,4,4,4,4,4,4,3,3,3,3,3])
assert.deepEqual(raw.firstConnected,[1,2,9,10,11,12])
assert.deepEqual(raw.panelCounts,MCSA_GROUPS)
assert.deepEqual(raw.firstConnected,MCSA_FIRST)
assert.deepEqual(dates,['1996-06-20','1996-12-19','1997-11-20','1998-12-01'])
assert.deepEqual([busV,limit,currentTolerance,rtdTolerance],[28.5,12,1.5,3.5])
assert.deepEqual(table.map(r=>r.ppm),[38,84,84,84])
assert.deepEqual(table[0].groups.map(g=>g.end),[3,7,11,15,19,23,27,30,33,36,39,42])
assert.deepEqual(table[0].groups[2],{id:3,start:8,end:11,ppm:8,wired:false,rms:null})
assert.deepEqual(table[3].groups[5],{id:6,start:20,end:23,ppm:8,wired:true,rms:21.4})

// NASA/TM-1999-209287 Tables 1–3. Preserve nd and retain the reported
// average alongside the mean recomputed from the rounded entries.
assert.deepEqual(table.map(r=>[r.altitudeKm,r.periodMin,r.sunMin,r.eclipseMin,r.betaDeg,r.insolation,r.pointingDeg]),
  [[394,92.4,57.5,34.9,26.3,.968,3.8],[389,92.3,56.4,35.9,-10.8,1.033,1.6],
   [393,92.4,56.6,35.8,13.7,1.024,7.6],[358,91.7,56.2,35.5,-22.4,1.029,4.8]])
assert.deepEqual(table.map(r=>[r.ppmKW,r.baseKW,r.busKW,r.reportedKW]),
  [[2.84,2.45,2.19,5],[6.31,5.42,5.06,4.9],[6.15,5.29,4.82,4.71],[5.92,5.12,4.67,4.54]])
assert.deepEqual(table.map(r=>r.rmsPct),[
  [6.8,3.4,null,null,null,null,null,null,7.3,4.5,null,null],
  [4.3,3,5.2,2,6.1,5.5,3.3,6.2,8.9,null,null,null],
  [15.2,4.1,7.5,4.4,8.4,8.5,4,6.2,3.4,null,null,null],
  [16.8,4.9,8.7,5.1,8.9,21.4,3.4,7,4.9,null,null,null]])
assert.deepEqual(table.map(r=>r.reportedMeanPct),[5.5,4.9,6.8,9])
assert.deepEqual(table.map(r=>r.computedMean.toFixed(2)),['5.50','4.94','6.86','9.01'])
const groups=table.flatMap(r=>r.groups)
assert.equal(groups.filter(g=>!g.wired).length,6)
assert.equal(groups.filter(g=>g.wired&&g.rms===null).length,11)
assert.equal(groups.filter(g=>g.rms!==null).length,31)
assert.deepEqual(groups.filter(g=>g.rms>limit).map(g=>[g.id,g.rms]),[[1,15.2],[1,16.8],[6,21.4]])
close(annual,3.68)
const power=csv('power',4,25)
for(const [i,r] of table.entries()){
  close(r.values.bus,r.busKW)
  close(r.values.all * r.ppm,r.busKW*84)
  close(r.values.sun*r.insolation,r.values.all)
  close(r.values.sun,r.reportedKW,.005)
  close(r.values.orbit,r.busKW*(r.periodMin-r.eclipseMin)/60)
  close(r.values.orbit,[2.09875,4.7564,4.546866667,4.374233333][i])
  close(r.harnessKW,[.39,.89,.86,.80][i])
  close(r.downstreamKW,[.26,.36,.47,.45][i])
  close(r.effectiveA*28.5,r.busKW*1000)
  assert.equal(power[i][0],r.date)
  const fields=[r.ppm,r.insolation,r.sunMin,r.ppmKW,r.baseKW,r.busKW,r.reportedKW,
    r.values.sun,r.values.orbit,r.effectiveA,r.computedMean,r.reportedMeanPct,...r.rmsPct]
  fields.forEach((v,j)=>{
    const cell=power[i][j+1]
    if(v===null)assert.equal(cell,'')
    else close(Number(cell),v,.00005)
  })
}
assert.ok(table[1].values.bus>2*table[0].values.bus)
assert.ok(table[1].values.sun<table[0].values.sun)

// Check all three calibration ticks and the stated sensitivity to a
// ±5 native pixel displacement in each coordinate, including scan skew.
const sensitivity={fig4:[.37494,.13718],fig6:[.53129,.28856],fig8:[.53046,1.83717]}
for(const [key,axes] of Object.entries(raw.axes)){
  const [origin,x,y,[a,b],[lo,hi]]=axes
  for(const [pixel,t,val] of [[origin,a,lo],[x,b,lo],[y,a,hi]]){
    const result=calibrate(axes,pixel)
    close(result.t,t)
    close(result.value,val)
  }
  const [px,py]=raw.pixels[key][12],p=calibrate(axes,[px,py])
  const corners=[-5,5].flatMap(dx=>[-5,5].map(dy=>calibrate(axes,[px+dx,py+dy])))
  close(Math.max(...corners.map(q=>Math.abs(q.t-p.t))),sensitivity[key][0],.000005)
  close(Math.max(...corners.map(q=>Math.abs(q.value-p.value))),sensitivity[key][1],.000005)
}

const gs6=csv('gs6',38,9)
assert.equal(current.length,38)
assert.equal(current[0].repeat,null)
assert.deepEqual(gs6[0].slice(5),['','','',''])
close(current[0].t,36.66650,.000005)
close(current[37].t,88.75797,.000005)
close(current[37].wh,311.834545059)
close(gap.min,.149437331)
close(gap.amps,.074997757)
for(const [i,p] of current.entries()){
  assert.equal(Boolean(p.repeat),i!==0)
  const fields=[...p.px,p.t,p.value,p.wh,...(p.repeat?[...p.repeat.px,p.repeat.t,p.repeat.value]:[])]
  fields.forEach((v,j)=>close(Number(gs6[i][j]),v,.000005))
  if(i>0){
    const dt=p.t-current[i-1].t
    assert.ok(dt>1.2&&dt<1.6)
    assert.ok(Math.abs(p.t-p.repeat.t)<.16 && Math.abs(p.value-p.repeat.value)<.08)
  }
  assert.ok(9.5<p.value-1.5 && p.value+1.5<18.5)
  assert.ok(p.t>table[3].eclipseMin && p.t<table[3].periodMin)
}
// Independent end-weight calculation for every cursor index and offset.
for(const offset of [-1.5,0,1.5]){
  for(let end=0;end<current.length;end++){
    let ampSeconds=0
    for(let i=0;i<=end;i++){
      const before=current[Math.max(i-1,0)],after=current[Math.min(i+1,end)]
      ampSeconds+=(current[i].value+offset)*(after.t-before.t)*30
    }
    const w=windowEnergy(current,end,offset)
    close(w.dt,current[end].t-current[0].t)
    close(w.raw,current[end].wh)
    close(w.wh,28.5*ampSeconds/3600)
    close(w.wh-w.raw,w.change)
  }
}
assert.equal(windowEnergy(current,36,1.5).wh.toFixed(1),'339.7')
assert.ok(windowEnergy(current,37,0).dt<table[3].sunMin)
for(const [i,b] of [[-1,0],[1.4,0],[38,0],[37,1.5001],[37,-Infinity],[0,NaN]]){
  assert.throws(()=>windowEnergy(current,i,b),/MCSA/)
}
const rtd=csv('rtd',36,5)
assert.equal(temperature.length,36)
assert.equal(temperature.filter(t=>t.manual).length,10)
close(Math.min(...temperature.map(p=>p.value)),-68.464123817)
close(Math.max(...temperature.map(p=>p.value)),72.121233868)
close(temperature[defaults.thermal].value,72.121233868)
for(const [i,p] of temperature.entries()){
  assert.equal(rtd[i][4],p.manual?'manual':'component')
  const fields=[...p.px,p.t,p.value]
  fields.forEach((v,j)=>close(Number(rtd[i][j]),v,j===3?.00005:.000005))
  if(i)assert.ok(p.t>temperature[i-1].t)
  assert.ok(0<p.t && p.t<table[0].periodMin && p.value-3.5>-80 && p.value+3.5<80)
}

// Keep malformed or incompatible payloads out of the exercise.
for(const corrupt of [
  r=>r.schema++,r=>r.busV=29,r=>r.sources.hardware.url='',
  r=>r.tests[1].date=dates[0],r=>r.tests[1].sunMin=56.6,
  r=>r.tests[0].rmsPct[3]=0,r=>r.tests[1].rmsPct[0]=-1,
  r=>r.tests[2].insolation=0,r=>r.tests[3].reportedKW=4.5,
  r=>r.tests[2].baseKW=0,r=>r.panelCounts[2]--,r=>r.firstConnected.pop(),
  r=>r.axes.fig4[1]=r.axes.fig4[0],r=>r.pixels.fig8Manual.pop(),
  r=>r.pixels.fig4.reverse(),r=>r.pixels.fig6[0][1]+=9,r=>r.pixels.fig8[0]=[0,0],
]){
  const bad=structuredClone(raw)
  corrupt(bad)
  assert.throws(()=>decodeFlight(bad),/MCSA/)
}

// Shared links are standalone. In-place edits retain the current overlay
// and any independent context through open, part change and back.
const june='#/research?view=mcsa&date=1996-06-20&group=6'
assert.deepEqual(fromAddress(june),{...defaults,date:dates[0]})
assert.equal(mcsaAddress(fromAddress(june)),june)
for(const date of dates)for(const basis of bases)for(const bias of [-1.5,0,1.5]){
  for(let i=0;i<38;i++){
    const v={date,basis,current:i,thermal:i%36,group:i%12+1,bias}
    assert.deepEqual(fromAddress(mcsaAddress(v)),v)
  }
}
const opened=modelAddress(june,'mir','mcsa','handover')
const changed={...defaults,group:3,date:dates[2],thermal:2,bias:-1.5}
const overlay=mcsaAddress(changed,opened)
const q=new URLSearchParams(overlay.split('?')[1])
assert.deepEqual([q.get('model'),q.get('part'),q.get('assembly')],['mir','mcsa','handover'])
assert.equal(modelAddress(overlay),mcsaAddress(changed))
assert.deepEqual(fromAddress(overlay),changed)
const reader=mcsaAddress(changed,june+'&read=vehicle/mir&other=one&other=two')
const s=new URLSearchParams(reader.split('?')[1])
assert.equal(s.get('read'),'vehicle/mir')
assert.deepEqual(s.getAll('other'),['one','two'])
assert.equal(mcsaAddress(defaults,mcsaAddress(changed)),mcsaAddress(defaults))
assert.deepEqual(inlineTarget('#/vehicles?model=mir&part=mcsa&assembly=handover'),
  {type:'model',id:'mir',part:'mcsa',assembly:'handover'})
assert.deepEqual(inlineTarget('#/vehicles?read=vehicle/mir'),{type:'read',reader:{kind:'vehicle',item:{id:'mir'}}})
for(const arg of ['','0','-1','01','99','1.4','1e1','NaN','undefined','any']){
  const hash='#/research?view=mcsa&'+['date','group','basis','amp','rtd','bias'].map(k=>k+'='+arg).join('&')
  assert.deepEqual(fromAddress(hash),defaults)
}
assert.deepEqual(fromAddress('#/research?view=mcsa&group=13&amp=39&rtd=37&bias=1.51'),defaults)
console.log('MCSA · 4 trials, 42 panels, 31 RMS entries, 38 currents / 37 checks, 36 temperatures, CSV and route checks passed')
