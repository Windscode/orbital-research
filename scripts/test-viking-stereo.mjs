import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import sharp from 'sharp'
import {loadTypeScript} from './load-typescript.mjs'

const m=loadTypeScript('src/viking/stereo.ts')
const relief=loadTypeScript('src/viking/relief.ts')
const kin=loadTypeScript('src/viking/kinematics.ts')
const base='public/data/viking/'
const catalog=JSON.parse(readFileSync(base+'stereo.json'))
const legacy=JSON.parse(readFileSync('research/viking-camera-v19.json'))
const sha=blob=>createHash('sha256').update(blob).digest('hex')
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol,a+' versus '+b+' (ε '+tol+')')
const vec=(a,b,tol)=>a.forEach((x,i)=>close(x,b[i],tol))
const declarations={
  trenches:[751,519,203,505,294,3.1269248,.08696,382371],
  survey:[900,2177,164,701,164,84.13588666,162.46476,294959],
  ridge:[426,1905,230,101,231,80.36911536,96.640851,102965],
}
const testcases={
  trenches:[505,293,.80185687865],
  survey:[701,164,.97045932529],
  ridge:[101,231,.98369793361],
}
assert.deepEqual(Object.keys(catalog),Object.keys(declarations))
assert.equal(m.baseline,.822)
vec(m.eyes[0],[-.487,.411,.472])
vec(m.eyes[1],[-.487,-.411,.472])
close(m.coning('SURVEY',0),0,1e-15)
close(m.coning('SURVEY',45),-m.coning('BB2',45))
assert(m.coning('SURVEY',35)<0)
assert(m.coning('BB4',35)>0)
assert.equal(legacy.frames[0].name,'3 号脚垫')
assert.match(legacy.footpadFrame,/1389\/report.pdf#page=45/)
assert.deepEqual(m.state('#/research?view=viking-stereo&pair=none&points=1.0.2.3'),
  {key:'trenches',pick:null,contrast:true})

// Independent nominal-axis solution, Moore et al. (1987) Eqs. 15–18.
// Their 0.8219 m baseline differs from rounded PDS 0.822 m. Do not apply
// azimuth bolt-down twice: 5.30° and 171.29° already include it.
function moore(meta,pick){
  const r=Math.PI/180
  const [b,a]=meta.frames.map((f,k)=>{
    const e=(f.el+f.step*(256.5-pick[2*k+1])-(k?.07:.18))*r
    const d=Math.atan(Math.tan(.48*r)/Math.cos(e))-.48*r
    return (f.az+(pick[2*k]-1)*f.step+(k?5.3:-171.29))*r+(f.diode==='SURVEY'?-d:d)
  })
  const z=.8219/(1/Math.tan(a)-1/Math.tan(b))+.4717
  const y=.411*(Math.tan(b)+Math.tan(a))/(Math.tan(b)-Math.tan(a))
  return [y,z]
}

for(const [name,meta] of Object.entries(catalog)){
  const [use,x,y,u,v,r1,miss,bytes]=declarations[name]
  const b=readFileSync(base+name+'.bin')
  const raw=inflateSync(b)
  assert.equal(b.length,bytes)
  assert.equal(sha(b),meta.sha256)
  assert.equal(sha(raw),meta.rawSha256)
  assert.equal(meta.usable,use)
  assert.equal(meta.ties.length,5)
  const d=await m.inflate(meta,b)
  assert.throws(()=>m.unpack(meta,raw.subarray(1)))
  await assert.rejects(m.inflate(meta,b.subarray(1)))
  const bad=Uint8Array.from(raw);bad[0]|=1
  assert.throws(()=>m.unpack(meta,bad))
  const primary=[x,y,u,v]
  assert.deepEqual(meta.ties[0].pick,primary)
  assert.deepEqual(m.selected(meta,[1,0,1,0]),primary)
  close(m.range(meta,primary).s,r1)
  close(m.range(meta,primary).miss*1000,miss,1e-6)
  assert.equal(m.range(meta,primary).subPixel,false)
  assert.equal(m.range(meta,[meta.frames[0].origin[0]-1,y,u,v]),null)
  assert.equal(m.range(meta,[x,y,meta.frames[1].origin[0]+use,v]),null)
  assert.equal(m.range(meta,[x,y,u,NaN]),null)
  assert.equal(m.range(meta,[Infinity,y,u,v]),null)
  const state={key:name,pick:primary,contrast:false}
  assert.deepEqual(m.state(m.address(state)),state)
  for(const [k,f] of meta.frames.entries()){
    const {left,top,right,bottom}=m.limits(meta,k)
    assert.equal(right-left+1,use)
    assert.equal(bottom-top+1,meta.height)
    assert.deepEqual(m.bounded(meta,k,[-10,-6]),f.origin)
    assert.deepEqual(m.bounded(meta,k,[9999,9999]),[right,bottom])
    assert.equal(f.file[1],k?'2':'1')
    assert.equal(f.missing.filter(x=>x>=left&&x<=right).length,0)
    assert(d.images[k].every(q=>q%4===0))
    // Round-trip the complete usable grid edges, including panorama
    // wraparound and the offset rows in the distant BB4 crops.
    for(const x of [left,(left+right)/2,right])for(const y of [top,(top+bottom)/2,bottom]){
      const sight=m.ray(f,k,[x,y])
      const p=m.add(m.eyes[k],sight.u,12.63)
      vec(m.project(f,k,p),[x,y],1e-8)
    }
  }
  for(const {pick,ranges,missMm,midpoint,pds} of meta.ties){
    const a=m.range(meta,pick)
    assert.ok(a&&a.pds&&a.sPds)
    vec([a.s,a.t],ranges)
    vec(a.midpoint,midpoint);vec(a.pds,pds)
    close(a.miss*1000,missMm,1e-6)
    vec(moore(meta,pick),pds.slice(1),.012)
    assert(a.crossTrack<3)
    for(const ray of [a.left,a.right]){
      close(Math.hypot(...ray.u),1)
      const d=m.sub(a.q,a.p)
      close(ray.u.reduce((s,c,i)=>s+c*d[i],0),0,1e-10)
    }
    const seq=m.epipolar(meta,m.pixel(pick,0))
    assert(seq.length)
    for(const {distance,xy} of seq.slice(0,24)){
      assert(m.inside(meta,1,xy))
      const check=m.range(meta,m.movePoint(pick,1,xy))
      close(check.s,distance,1e-7)
      close(check.miss,0,1e-8)
    }
  }
  const p=m.propose(d,[x,y])
  const [j,k,score]=testcases[name]
  assert.deepEqual(p.pick,[x,y,j,k]);close(p.score,score)
  assert(p.score>p.rival)
  assert.equal(m.propose(d,meta.frames[0].origin),null)
  const csv=m.toCSV(meta,primary).trim().split('\r\n')
  assert(csv.every(row=>row.split(',').length===17))
  const measured=m.sensitivity(meta,primary)
  assert.equal(measured.length,3)
  assert(measured.every(q=>q.result))
  const [a,c,e]=measured.map(q=>q.result.s)
  assert(a<c&&c<e)
  if(name==='trenches'){
    assert(e-a<.02)
    assert.equal(m.shifted(meta,[x,y,751,300],1),null)
    for(const [cam,f] of meta.frames.entries()){
      assert.deepEqual(f.rescan,[751,45])
      assert.equal(d.images[cam].reduce((s,v)=>s+v,0),f.checksum)
      const varRows=Array.from({length:512},(_,j)=>{
        const q=d.images[cam].slice(j*795+750,(j+1)*795)
        let s=0
        for(let i=0;i<45;i++)for(let t=0;t<i;t++)s+=(q[t]-q[i])**2
        return s/45**2
      })
      close(Math.sqrt(varRows.reduce((s,v)=>s+v/512,0)),meta.cloud.repeatRms[cam],1e-6)
    }
    const cloud=m.points(d)
    assert.equal(cloud.length,39635)
    // Independently invert the tip positions with PP 1389 Eqs. 12–14.
    // The three records are Table 39 entries 17 and 26, before sol 318.
    for(const [i,[sol,az,down,first,last,x1,x2]] of [
      [280,198.6,34.4,62,68.6,958,963],
      [311,203,28.8,74.6,81.2,948,933],
      [312,203,29.4,74.6,81.2,944,933],
    ].entries()){
      const op=kin.operations[i]
      assert.deepEqual([op.sol,op.az,op.down,op.initial,op.end],[sol,az,down,first,last])
      for(let k=0;k<=66;k++){
        const ext=first+k/10
        const {tip}=kin.sampler(op,ext)
        const [X,Y,Z]=tip
        const d=Math.hypot(Y+.254,Z-.965)-.0254
        const angle=Math.atan2(X+.0444,d)+Math.asin(.215/Math.hypot(d,X+.0444))
        close(Math.atan2(Z-.965,Y+.254)/m.rad+80,az)
        close(angle/m.rad,down)
        close(((X+.0444+.215/Math.cos(angle))/Math.sin(angle)-.472-.215*Math.tan(angle))/.0254,ext)
        const found=kin.vicinity(cloud,tip)
        assert.ok(found&&found.r<=.025)
        if(k===0||k===66)close(found.x*1000,k===0?x1:x2)
      }
    }
    assert.equal(kin.vicinity(cloud,[.96,0,0]),null)
    assert.equal(d.depth.length,96000)
    const [f1,f2]=meta.frames
    for(const t of cloud){
      assert(m.inside(meta,0,t.source)&&m.inside(meta,1,t.target))
      assert(t.source.every(x=>x%2===0))
      vec(m.project(f1,0,t.position),t.source,1e-8)
      vec(m.project(f2,1,t.position),t.target,1e-8)
      assert(t.position[0]>.65&&t.position[0]<1.11)
      close(t.position[0]*1000,Math.round(t.position[0]*1000))
      assert.equal(m.value(d,0,t.source),t.dn)
    }
    // No Python KD-tree in this check. Rank horizontal distances to all
    // decoded points, and compare medians at the printed figure locations.
    for(const [id,n,ma,max] of [['103',14,5.5,18],['107',20,8,24]]){
      const f=meta.cloud.figures[id]
      assert.equal(f.points.length,n)
      const residual=[]
      for(const [y,z,printed,computed,radius] of f.points){
        const nearest=cloud.map(t=>({mm:Math.round(1e3*t.position[0]),
          distance:1e3*Math.hypot(t.position[1]-y,t.position[2]-z)}))
          .sort((a,b)=>a.distance-b.distance).slice(0,5)
        assert.equal(nearest.map(t=>t.mm).sort((a,b)=>a-b)[2],computed)
        close(nearest[4].distance,radius,.0051)
        assert(radius<=25)
        residual.push(Math.abs(computed-printed))
      }
      residual.sort((a,b)=>a-b)
      assert.equal((residual[n/2-1]+residual[n/2])/2,ma)
      assert.equal(f.medianAbsMm,ma)
      assert.equal(f.maxAbsMm,max)
      assert.equal(residual.at(-1),max)
    }
    assert.equal(m.cloudCSV(cloud.slice(0,3)).trim().split('\r\n').length,4)
    for(const place of ['all','103','107','site'])for(const w of [272,896]){
      const view=relief.viewAt(place)
      const {xy,scale,size,centre}=relief.frame(view,w,420)
      vec(xy(centre),[w*.5,420*.48,0])
      assert(scale*size<w-30)
      for(const v of [...m.eyes,...cloud.slice(0,10).map(t=>t.position)])assert(xy(v).every(Number.isFinite))
    }
  }else if(name==='survey'){
    assert(e-a>35&&e-a<37)
    assert.equal(meta.frames[1].sha256,legacy.frames[1].sourceSha256)
    const original=await sharp('public/images/archive/viking-12a002.png').greyscale().raw().toBuffer()
    for(let row=0;row<512;row++){
      const start=2501*row+65
      assert(original.subarray(start,start+900).equals(d.images[1].subarray(row*900,(row+1)*900)))
    }
    assert.equal(m.range(meta,[2177,164,709,164]),null)
    // Fractional rays are used here only to probe numerical behaviour.
    // The visible readout takes integer EDR samples. At a 4 km forced
    // intersection the angular separation is well below a survey sample.
    const dir=m.ray(meta.frames[0],0,[x,y]).u
    const simulated=s=>[x,y,...m.project(meta.frames[1],1,m.add(m.eyes[0],dir,s))]
    const far=m.range(meta,simulated(4000))
    close(far.s,4000,1e-6)
    assert.ok(far.subPixel&&far.miss<1e-8)
    assert.equal(m.range(meta,simulated(1e7)),null)
    const parallel=[x,y,...m.project(meta.frames[1],1,m.add(m.eyes[1],dir))]
    assert.equal(m.range(meta,parallel),null)
  }else assert(e-a>10&&e-a<12)
  console.log(name,'5 control ties, camera 1:',[a,c,e].map(x=>x.toFixed(3)).join(' / '),'m')
}
const pad=loadTypeScript('src/viking/padProjection.ts')
const source=legacy.frames[0],raw=await sharp('public/images/archive/viking-12a001.png').toColourspace('b-w').raw().toBuffer()
assert.equal(sha(raw),source.pixelSha256)
assert.deepEqual(pad.frame,{az:source.azimuth[0],el:source.centerElevation,diode:source.filter,step:source.interval,origin:[1,1]})
assert.equal(pad.measured,83)
const edges=pad.measureEdges(raw)
assert.equal(edges.length,32)
assert.equal(edges.filter(e=>e.kind==='left').length,15)
assert.deepEqual(edges,pad.observations)
assert.throws(()=>pad.measureEdges(raw.subarray(1)))
const fit=pad.compare(83),unloaded=pad.compare(0)
for(const [data,med,peak,h,v] of [
  [fit.now,3.587563033,17.323381491,7.650702047,2.403936920],
  [fit.old,57.318496085,92.735154642,24.250615089,-57.883211671],
]){
  assert.equal(data.count,32)
  vec([data.med,data.peak,data.horizontal,data.vertical],[med,peak,h,v],1e-7)
}
vec(fit.model.joint,[1393.386415,401.034494],1e-6)
vec(fit.initial.joint,[1392.30448,348.566659],1e-6)
assert.equal(unloaded.now.count,31)
assert.equal(unloaded.now.points[0].diff,null)
assert.equal(pad.padCsv(unloaded).split('\r\n')[1].split(',')[7],'')
for(let mm=0;mm<=83;mm++){
  const proof=pad.compare(mm)
  assert.equal(pad.padCsv(proof).trim().split('\r\n').length,33)
  for(const body of [proof.model,proof.initial]){
    assert.ok(body.skirt.every(x=>x.every(Number.isFinite)))
    for(const i of [0,60,180,540]){
      const w=body.rim[i],a=m.ray(pad.frame,1,w)
      assert.ok(a.cone<0)
      vec(m.project(pad.frame,1,m.add(m.eyes[1],a.u,1.6)),w)
    }
  }
}
console.log('PASS Viking stereo: 6 EDR windows, 39,635 near points, 34 USGS map checks, 32 pad edges at 84 strokes and directions.')
