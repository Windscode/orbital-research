import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {loadTypeScript} from './load-typescript.mjs'

const m=loadTypeScript('src/submm/beams.ts')
assert.equal(m.reading(-1e-7,5,true),'0.00000')
assert.equal(m.reading(0,5,true),'0.00000')
assert.equal(m.reading(1e-7,5,true),'0.00000')
assert.equal(m.reading(-1e-5,5,true),'−0.00001')
assert.equal(m.minutes(m.native),'0.415')
assert.equal(m.minutes(m.match),'4.64')
const {hfi857}=JSON.parse(readFileSync('src/submm/rimo.json','utf8'))
const near=(a,b,e=1e-9)=>assert(Math.abs(a-b)<e,`${a} vs ${b}`)
const pi=Math.PI,rad=pi/180
// Independent nested HEALPix centre reconstruction from face and interlaced
// coordinates. https://healpix.sourceforge.io/pdf/intro.pdf §3
function galactic(id){
  const n=2048,face=Math.floor(id/(n*n))
  let x=0,y=0
  for(let bit=0;bit<11;bit++){
    x|=((id>>(2*bit))&1)<<bit
    y|=((id>>(2*bit+1))&1)<<bit
  }
  const jr=(2+Math.floor(face/4))*n-x-y-1
  const nr=Math.min(jr,n,4*n-jr)
  const z=jr<n?1-nr**2/(3*n*n):jr>3*n?nr**2/(3*n*n)-1:(2*n-jr)*2/(3*n)
  const phi=(2*(face%4)+Number(face<4||face>=8)+(x-y)/nr)*pi/4
  const r=Math.sqrt(1-z*z)
  return [r*Math.cos(phi),r*Math.sin(phi),z]
}
// Standard J2000 rotation to Galactic axes, allowing for the ICRS/FK5
// frame bias and float32 reprojection rounding in the published binary.
function skyError(point,p){
  const a=point.ra*rad,d=point.dec*rad
  const u=[Math.cos(d)*Math.cos(a),Math.cos(d)*Math.sin(a),Math.sin(d)]
  const axis=galactic(p.id)
  const rotation=[
    [-.0548755604,-.8734370902,-.4838350155],
    [ .4941094279,-.4448296300, .7469822445],
    [-.8676661490,-.1980763734, .4559837762],
  ]
  return Math.hypot(...rotation.map((row,i)=>row.reduce((t,x,j)=>t+x*u[j],0)-axis[i]))*3600/rad
}

assert.deepEqual(m.state('#/research?view=submm'),{field:'aquila',target:278.4,offset:true,id:0})
assert.deepEqual(m.state('#/research?view=submm&field=polaris&offset=1&hp=999999999&fwhm=NaN'),
  {field:'polaris',offset:false,id:0,target:278.4})
for(const target of [24.9,25,60,123.5,278.4,360]){
  const {sigma,radius,weights}=m.kernel(target)
  near(Math.hypot(sigma*Math.sqrt(8*Math.LN2)*10,24.9),target)
  assert(radius<=62)
  near(weights.reduce((a,b)=>a+b,0),1)
  assert(weights.every((a,i)=>a===weights[2*radius-i]&&a>=0))
}
const targets=[['aquila',1301,18282064,.9202743056,.9980204977,-78.87066304],
               ['polaris',1288,4964514,.8903987942,.9985379298,-8.22479214]]
for(const [field,n,bright,r0,r1,bias] of targets){
  const path='public/data/submm/'+field,meta=JSON.parse(readFileSync(path+'.json','utf8'))
  const bytes=readFileSync(path+'.bin')
  assert.equal(meta.sha256,createHash('sha256').update(bytes).digest('hex'))
  assert.equal(meta.field,field)
  assert.equal(meta.spire.offset,field==='aquila'?94.4:null)
  assert.equal(meta.spire.obs.length,field==='aquila'?2:4)
  assert(bytes.byteLength<560000)
  const buf=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)
  assert.throws(()=>m.unpack(meta,buf.slice(0,-1)))
  const data=m.unpack(meta,buf)
  assert.equal(data.pixels.length,n)
  assert.equal(data.centres.length,1219)
  assert.equal(new Set(data.cells).size,n)
  const errors=data.pixels.map(p=>skyError(m.equatorial(meta,p),p))
  const max=Math.max(...errors)
  assert(max<.1,'NESTED / TAN mismatch '+max)
  for(const p of data.pixels){
    const a=8640+12*p.id
    assert(meta.hfi.spans.some(([start,stop])=>start<=a&&a+12<=stop))
  }
  const raw=m.compare(data,24.9),matched=m.compare(data,278.4),over=m.compare(data,360)
  const radii=[hfi857.FWHM,hfi857.FWHMGAUS].map(v=>Math.round(600*v)/10)
  assert.deepEqual(radii,[278.3,253])
  const [area,fit]=radii.map(t=>m.compare(data,t))
  assert.equal(area.rows.length,matched.rows.length)
  assert(fit.correlation>area.correlation)
  assert.equal(fit.scatter>area.scatter,field==='polaris')
  near(area.scatter,field==='polaris'?.42505507:8.48348804,.00001)
  near(fit.scatter,field==='polaris'?.49423530:6.57689721,.00001)
  for(const target of radii)assert.equal(m.state(m.address({field,target,offset:false,id:bright})).target,target)
  assert.throws(()=>m.compare(data,360.1))
  assert.throws(()=>m.compare(data,24.8))
  near(raw.correlation,r0,1e-6)
  near(matched.correlation,r1,1e-6)
  near(matched.bias,bias,.001)
  assert(over.correlation<matched.correlation&&over.scatter>matched.scatter)
  assert.equal(matched.rows.reduce((a,b)=>a.intensity>b.intensity?a:b).id,bright)
  for(const [j,c] of [raw,matched].entries()){
    const ref=meta.metrics[j]
    near(c.correlation,ref.correlation,1e-6)
    near(c.scatter,ref.scatter,.001)
    near(c.bias,ref.bias,.001)
    near(Math.max(...c.rows.map(p=>p.value)),ref.peak,.12)
    for(const p of c.rows)assert.equal(m.select(c.rows,data,p.x,p.y).id,p.id)
    for(const [id,ra,dec,hfi,initial,blurred] of meta.checks){
      const p=c.rows.find(t=>t.id===id)
      const sky=m.equatorial(meta,p)
      near(hfi,p.intensity,1e-6)
      near(ra,sky.ra,.00001)
      near(dec,sky.dec,.000001)
      near(p.value,j?blurred:initial,.001+.0003*Math.max(Math.abs(p.value),meta.scale))
    }
  }
  const [a,b,peak]=meta.sourcePeak
  const top=m.at(data,data.raster,{x:a,y:b})
  near(peak,top,meta.maxError+1e-5)
  const w=m.state(m.address({field,target:24.9,offset:false,id:bright}))
  assert.deepEqual(w,{field,target:24.9,offset:false,id:bright})
  const here=matched.rows.find(t=>t.id===bright)
  for(const [x,y] of [[-1,0],[1,0],[0,-1],[0,1]]){
    const next=m.step(matched.rows,here,x,y)
    assert((next.x-here.x)*x+(next.y-here.y)*y>0)
  }
  const lines=m.csv(meta,matched,meta.spire.offset??0).trim().split('\r\n')
  assert.equal(lines.length,1220)
  assert(lines.every(line=>line.split(',').length===14))
  for(const line of lines.slice(1)){
    const cols=line.split(',').map(Number)
    near(cols[12]-cols[6],cols[13],.000002)
    near(cols[11],meta.spire.offset??0)
  }
  // Real halo, no reflected boundary or zero padding at the edge.
  const constant={...data,raster:new Float32Array(data.raster.length).fill(-3.125)}
  const flat=m.smooth(constant,360)
  for(const p of data.centres)near(m.at(data,flat,p),-3.125,1e-5)
  console.log(field,'centres',matched.rows.length,'max position check',max.toFixed(5)+' arcsec',
    'r',raw.correlation.toFixed(5),'→',matched.correlation.toFixed(5))
}
