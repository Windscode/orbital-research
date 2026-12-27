import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {loadTypeScript} from './load-typescript.mjs'

const lab=loadTypeScript('src/optics/webb/index.ts')
const {
  webbSegments:segments,webbStruts:struts,webbFields:fields,webbParaxial:p,
  traceWebb:trace,sampleWebb:sample,webbPupilAt:at,webbPlateCheck:check,
  webbProjected:area,webbPupilGrid:grid,webbSources:sources,
}=lab
const python=JSON.parse(readFileSync('public/data/jwst/pupil.json','utf8'))
const {sin,cos,hypot,abs,PI,sqrt}=Math
function near(a,b,tol=1e-10){
  assert.ok(abs(a-b)<=tol,a+' vs '+b+' ± '+tol)
}
const vector=(a,b,tol=1e-10)=>a.forEach((x,j)=>near(x,b[j],tol))
const dot=(a,b)=>a.reduce((t,x,j)=>t+x*b[j],0)
const delta=(a,b)=>a.map((x,j)=>x-b[j])
const length=v=>hypot(...v)
const unit=v=>v.map(x=>x/length(v))
const recoil=(v,n)=>v.map((x,i)=>x-2*dot(v,n)*n[i])
const radii=[15.8797,1.7789,3.0162],conics=[-.9967,-1.6598,-.6595]
const vertices=[[0,0,0],[0,0,7.169],[0,-.00019,-.7963],[0,-.00236,1.0478]]
function sag(x,y,i){
  return (x*x+y*y)/(radii[i]+sqrt(radii[i]**2-(1+conics[i])*(x*x+y*y)))
}

assert.deepEqual(segments,python.segments)
assert.deepEqual(Object.fromEntries(struts.map(s=>[s.id,s.corners])),python.projected_struts)
assert.equal(python.sources[1],sources.prescription)
assert.equal(python.sources[2],sources.fields)
for(const s of segments){
  const samples=[s.center,...s.corners]
  for(const point of samples)assert.equal(at(point).segment,s.id)
}
assert.deepEqual(segments.filter(s=>at(s.center).obstruction).map(s=>s.id),['A1-1','B1-7','C3-12','C4-14'])
for(const point of [[0,0],[0,1.982],[.37,.665],[4,0],[20,-13]]){
  const r=trace({point,field:fields.A5.ref})
  assert.equal(r.status,'gap')
  assert.equal(r.segment,null)
  assert.equal(r.path.length,0)
  assert.equal(r.exit,null)
}
for(const [point,obstruction] of [
  [[.98,-1.714],'strut1'],[[-.98,-1.714],'strut2'],[[0,1.3235],'strut3'],
  [[.059435,1.34],'strut3'],[[.07,2.21],'strut3_bumps'],[[-.0635,2.515],'strut3_bumps'],
]){
  const r=trace({point,field:fields.B5.ref})
  assert.equal(r.status,'strut')
  assert.equal(r.obstruction,obstruction)
  assert.equal(r.reflections.length,0)
  assert.equal(r.exit,null)
}
assert.equal(at([.075,2.48]).obstruction,null)

// The lab integrates piecewise-linear ordinate strips. The Python reference
// independently clips convex polygons and sums the projected faces.
near(area.primaryM2,python.outline.projected_polygons_m2,5e-10)
near(area.supportM2,python.outline.support_shadow_m2,5e-10)
near(area.unmaskedM2,python.outline.projected_remainder_m2,5e-10)
assert.equal(area.segmentAreas.filter(s=>s.supportM2>0).length,7)
for(const s of area.segmentAreas)near(s.primaryM2-s.supportM2,s.unmaskedM2)
for(const n of [64,192,512]){
  const g=grid(n)
  assert.equal(g.cells.length,n*n)
  for(const [k,name] of ['gap','strut','clear'].entries())
    assert.equal(g.cells.filter(c=>c===k).length,g.counts[name])
  near(g.stepM*n,6.6)
  near(g.projectedM2,g.counts.clear*(6.6/n)**2)
  // A raster cell may bridge two hexagons or miss a narrow support.
  // A small regular grid cannot replace polygon integration.
  if(n===512)near(g.projectedM2,area.unmaskedM2,.025)
}
assert.throws(()=>grid(0),RangeError)
assert.throws(()=>at([Infinity,1]),RangeError)
assert.throws(()=>trace({point:[-.22,1.3235],field:[NaN,0]}),RangeError)
assert.throws(()=>sample([0,324000]),RangeError)

let total=0
// Independently recover each incoming direction and normal. The incidence
// and reflection angles must agree, tangential momentum is unchanged,
// and a reversed path must retrace the ray. Check the near conic sheet
// by direct sag (the other hyperboloid sheet also solves the quadratic).
function physical(ray,field){
  assert.equal(ray.status,'pass')
  assert.equal(ray.path.length,5)
  assert.deepEqual(ray.reflections.map(h=>h.mirror),['PM','SM','TM','FSM'])
  assert.equal(ray.exit,ray.path[4])
  assert.equal(ray.missed,null)
  assert.equal(ray.obstruction,null)
  vector(ray.path[0].slice(0,2),ray.point)
  const [u,v]=field.map(x=>x*PI/648000)
  const incident=[-cos(v)*sin(u),-sin(v),-cos(v)*cos(u)]
  for(let i=0;i<4;i++){
    const step=ray.reflections[i]
    const [x,y,z]=delta(step.point,vertices[i])
    near(z,i<3?sag(x,y,i):0,2e-12)
    const n=i<3?unit([-x,-y,radii[i]-(1+conics[i])*z]):[0,0,1]
    near(abs(dot(n,step.normal)),1)
    vector(step.point,ray.path[i])
    near(length(step.normal),1);near(length(step.incoming),1);near(length(step.outgoing),1)
    assert.ok(dot(step.incoming,step.normal)<0)
    near(dot(step.incoming,n),-dot(step.outgoing,n))
    const next=unit(delta(ray.path[i+1],step.point))
    const previous=i?unit(delta(step.point,ray.path[i-1])):incident
    vector(step.outgoing,next)
    vector(step.incoming,previous)
    vector(recoil(next.map(q=>-q),n),previous.map(q=>-q))
    if(i>0)assert.ok(step.clearanceM>0)
    if(i===1){
      assert.ok(hypot(x,y)<.369)
      near(step.clearanceM,.369-hypot(x,y))
    }
    if(i===3){
      assert.ok(hypot(x,y)<.08625)
      near(step.clearanceM,.08625-hypot(x,y))
    }
  }
  near(ray.exit[2],-1.96)
  total++
}
for(const [id,f] of Object.entries(fields)){
  assert.equal(f.id,id)
  if(id==='ALL'){
    assert.equal(f.channel,'gap')
    assert.equal(f.arcsecPerPixel,null)
    assert.equal(f.corners.length,0)
  }else{
    assert.equal(f.corners.length,4)
    assert.equal(f.arcsecPerPixel,id.endsWith('5')?.063:.031)
    // Nominal 2040 active pixels, allowing for distortion and rounding.
    for(let i=0;i<4;i++)near(length(delta(f.corners[i],f.corners[(i+1)%4]))/(2040*f.arcsecPerPixel),1,.037)
  }
  for(const field of [f.ref,...f.corners]){
    const bundle=sample(field)
    assert.deepEqual(bundle.counts,{gap:0,strut:0,miss:0,pass:36})
    assert.equal(new Set(bundle.rays.map(r=>r.segment)).size,18)
    for(const r of bundle.rays)physical(r,field)
    // At these off-axis science fields the exit rays should be below
    // the V1/V2 plane. NIRCam A and B are on opposite V2 sides.
    assert.ok(bundle.centroid[1]<0)
    if(id!=='ALL')assert.equal(Math.sign(bundle.centroid[0]),id[0]==='A'?1:-1)
  }
}
for(const [id,ref] of Object.entries(python.mechanical_samples)){
  const {rays,centroid}=sample(fields[id].ref)
  assert.deepEqual(fields[id].ref,ref.V2_V3_arcsec)
  for(let i=0;i<4;i++)vector(rays[0].path[i],ref.example_path_m[i],5.1e-11)
  vector(centroid,ref.exit_centroid_at_V1_minus_1p96_m,5.1e-9)
  near(Math.max(...rays.map(r=>hypot(...r.path[1].slice(0,2)))),ref.max_secondary_radius_m,5.1e-9)
  near(Math.max(...rays.map(r=>hypot(r.path[3][0],r.path[3][1]+.00236))),ref.max_FSM_radius_m,5.1e-9)
}

// A miss ends where the last physical mirror reflected the ray, keeping
// any extrapolated mathematical intercept out of the drawn hit sequence.
for(const [point,field,mirror,count] of [
  [[-.22,1.3235],[0,0],'TM',2], [[-2.57,1.88],[2000,-1000],'SM',1],
]){
  const r=trace({point,field})
  assert.equal(r.status,'miss')
  assert.equal(r.missed,mirror)
  assert.equal(r.path.length,count)
  assert.equal(r.reflections.length,count)
  assert.ok(r.missPoint.every(Number.isFinite))
  assert.equal(r.exit,null)
}
assert.equal(sample([0,12000]).centroid,null)

// The fixed comparison section, a first-order image intercept, and
// the nominal Table 2 EFL are different quantities. Do not fit one
// parameter to force their agreement.
near(p.nominalCassegrainEflM,59.4)
near(p.nominalEflM,131.4)
near(abs(p.cassegrain.eflM),59.54552767707)
near(p.final.eflM,132.81167357741)
near(p.final.zM,-1.979899890416)
near(p.nominalMmPerArcsec,.6370451769779)
near(p.fractionalDifference,.0107433301173)
const pair=check()
near(pair.separationArcsec,175.342559845425)
near(pair.distanceMm,112.376337062051)
near(pair.sectionMmPerArcsec,.64089595339042)
near(pair.fractionalDifference,.00604474619957)
assert.deepEqual(check(fields.B5.ref,fields.A5.ref),pair)
assert.equal(check(fields.A5.ref,fields.A5.ref),null)
assert.equal(check([0,0],fields.A5.ref),null)
console.log('PASS Webb OTE | '+total+' rays, 10 NIRCam references and 40 corners + ALL gap, projected pupil '+area.unmaskedM2.toFixed(7)+' m², A5–B5 section scale '+pair.sectionMmPerArcsec.toFixed(6)+' mm/arcsec')
