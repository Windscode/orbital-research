import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { loadTypeScript } from './load-typescript.mjs'
import { verifyExportedGeometry } from './verify-exported-geometry.mjs'

const read = path => JSON.parse(readFileSync(path,'utf8'))
const frames = read('research/asteroid-frames-v26.json')
const vehicles = read('research/vehicles.json')
const measurements = read('public/data/osiris/tag.json')
const photoSet = read('research/bennu-contact-v24.json').frames
const { buildVehicleModel } = loadTypeScript('src/modelGeometry.ts')
const { osirisPoseAt, applyOsirisPose, osirisWing, osirisToBennu, osirisAnchors } =
  loadTypeScript('src/osirisPose.ts')
const near = (x,y,tol=2e-6) => assert.ok(Math.abs(x-y) < tol,`expected ${y}, got ${x}`)
const xyz = (x,y,tol=2e-6) => near(new T.Vector3(...x).distanceTo(new T.Vector3(...y)),0,tol)
const display = ([x,y,z]) => [y,x,-z]
const z = [0,0,1], y = [0,1,0], x = [1,0,0]
const worldAxis = (m,axis=z) => new T.Vector3(...axis).transformDirection(m.matrixWorld).toArray()
const objects = (b,name) => b.meshes.filter(m=>m.name===name)
const one = (b,name) => {
  const node = b.root.getObjectByName(name)
  assert.ok(node, 'No '+name)
  return node
}
const meters = (b,node) => b.root.worldToLocal(node.getWorldPosition(new T.Vector3())).divideScalar(b.scale).toArray()

function build(id,scale) {
  const v = vehicles.find(v=>v.id===id)
  const model = buildVehicleModel(v,new T.Plane())
  model.root.updateMatrixWorld(true)
  assert.deepEqual(model.parts.map(p=>p.id).sort(),v.model.parts.map(p=>p.id).sort())
  for(const part of model.parts) {
    part.group.traverse(m => {
      if(!m.isMesh)return
      assert.equal(m.userData.partId,part.id,m.name)
      assert.ok(m.matrixWorld.determinant()>0,m.name)
    })
  }
  const matching = file=>read('research/model-research-'+file+'.json').find(v=>v.id===id)
  for(const set of ['v8','spacecraft-v8'])assert.deepEqual(v.model.review,matching(set))
  if(!process.argv.includes('--draft')) verifyExportedGeometry(v,model)
  return {...model,scale}
}
// Project all transformed vertices. Rotated local boxes would overestimate
// the arm or aperture; parent offsets and the centred root do not count.
function extent(b,list,axis) {
  const v=new T.Vector3(), d=new T.Vector3(...axis).normalize()
  let min=Infinity, max=-Infinity
  for(const m of list) {
    const pos=m.geometry.attributes.position
    for(let i=0;i<pos.count;i++) {
      const q=v.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld).sub(b.root.position).dot(d)/b.scale
      assert.ok(Number.isFinite(q),m.name)
      min=Math.min(min,q)
      max=Math.max(max,q)
    }
  }
  return [min,max]
}
const span = (b,list,axis) => {
  const [lo,hi]=extent(b,list,axis)
  return hi-lo
}

const D=build('dawn',0.4), O=build('osiris-rex',0.7), d=frames.dawn, o=frames['osiris-rex']
for(const [b,expected] of [[D,19.7],[O,6.2]]) {
  const solar=b.meshes.filter(m=>m.userData.partId==='solar')
  near(span(b,solar,x),expected)
  near(span(b,b.meshes,x),expected)
  assert.ok(b.meshes.some(m=>!m.material.userData.external&&m.userData.partId==='body'))
}

for(const [label,s] of [['+Y','PY'],['-Y','NY']]) {
  const {gimbalBusM,cornersArrayM:c}=d.arrays[label]
  const wing=one(D,'DAWN-SA-'+s)
  xyz(meters(D,wing),display(gimbalBusM))
  const panels=wing.children.filter(m=>m.name==='dawn-array-panel')
  assert.equal(panels.length,5)
  near(span(D,panels,x),c[1][1]-c[0][1])
  near(span(D,panels,z),c[2][0]-c[0][0])
  near(Math.abs(gimbalBusM[1])+c[1][1]-19.7/2,0.0179)
}
near(d.tipSpanM,19.7358)
for(const name of ['FC1','FC2','ST1','ST2','FT1','FT2','FT3','HGA']) {
  const id=name.startsWith('FC')||name==='HGA' ? name+'-axis' : name
  xyz(worldAxis(one(D,id),name==='HGA'?x:z),display(d.boresightSc[name]),2e-8)
}
assert.ok(d.boresightSc.FC2[0]-d.vestaFC2[0] > 0.00015)
assert.equal(objects(D,'gimbal-leg').length,18)
assert.equal(objects(D,'FC-filter-position').length,16)
assert.equal(objects(D,'CdZnTe-crystal').length,16)
assert.equal(objects(D,'VIR-aperture').length,1)
assert.equal(objects(D,'ion-grid-face').length,3)
for(const face of objects(D,'ion-grid-face')) {
  const n=worldAxis(face,y)
  xyz(n,display(d.boresightSc[face.parent.name]))
  near(face.geometry.parameters.radiusTop*2/D.scale,0.3)
  near(meters(D,face)[0],0)
  const theta = new T.Vector3(...n).angleTo(new T.Vector3(...z))*180/Math.PI
  near(theta,face.parent.name==='FT3'?0:48)
}
const hydro=one(D,'hydrazine-vessel'), xe=one(D,'xenon-vessel')
near(hydro.geometry.parameters.radius*2/D.scale,0.48)
assert.ok(meters(D,hydro)[2]<meters(D,xe)[2])
const dish=one(D,'HGA-axis'), axisD=worldAxis(dish,x)
xyz(new T.Vector3(...meters(D,dish)).addScaledVector(new T.Vector3(...axisD),0.4699).toArray(),
    display(d.hgaOuterPointM))
const curve=one(D,'HGA-reflector').geometry.parameters.points
near(curve.at(-1).x*2/D.scale,1.524)
for(const p of curve)near(p.y/D.scale,(p.x/D.scale)**2/(4*0.4699))

for(const name of ['PolyCam','MapCam','SamCam','hga']) {
  const id=name==='hga'?'HGA':name, node=one(O,id+'-axis')
  xyz(meters(O,node),display(o.pointsFromSmrfM[name]))
  xyz(worldAxis(node,name==='hga'?x:z),display(o.boresightSc[name==='hga'?'HGA':'OCAMS_'+id.toUpperCase()]))
}
const nominal=o.nominalArmSc.sample
for(const [key,direction] of [['tagsam-upper-boom','upper'],['tagsam-forearm','fore']]) {
  const beam=one(O,key)
  xyz(worldAxis(beam,y),display(nominal[direction]))
  near(beam.geometry.parameters.height/O.scale,3.35/2)
}
const anchors=osirisAnchors()
for(const name of ['shoulder','elbow','wrist','contactPlane']) {
  const m=one(O,name==='contactPlane'?'tagsam-contact-plane':'tagsam-'+name)
  xyz(meters(O,m),anchors[name].clone().divideScalar(O.scale).toArray())
}
xyz(anchors.com.clone().divideScalar(-O.scale).toArray(),display(o.smrfFromComM))
assert.equal(objects(O,'N2-bottle').length,3)
assert.equal(objects(O,'contact-pad').length,24)
const rim=one(O,'sample-collector-annulus')
xyz(worldAxis(rim,y),display(nominal.normal))
near(span(O,[rim],x),0.32)
near(rim.geometry.parameters.points[0].x*2/O.scale,0.21)
near(span(O,[one(O,'return-capsule-backshell'),one(O,'return-capsule-heatshield')],z),0.5)
near(span(O,[one(O,'return-capsule-backshell')],x),0.81)
near(span(O,[one(O,'HGA-reflector')],x),2,0.00005)
near(objects(O,'articulated-solar-wing').reduce((s,m)=>s+m.geometry.parameters.width*
  m.geometry.parameters.height,0)/O.scale**2,8.5)

// Public kernels were also checked from an empty cache. Keep the normal
// test offline and verify all image joins, boundaries and telemetry knots.
const t=measurements, pose=ms=>osirisPoseAt(t,ms)
assert.equal(t.endMs-t.startMs,4*3600000)
assert.equal(t.frames.length,14)
assert.equal(t.joinMs,Date.parse('2020-10-20T21:49:49.421Z'))
near(t.joinOffsetM,0.33046435,1e-7)
near(t.joinRadialOffsetM,-0.08891347,1e-7)
assert.equal(t.frame,'IAU_BENNU')
assert.equal(t.aberration,'NONE')
assert.equal(t.target,'-64')
assert.ok(t.samples.length>1000&&t.validationCount>14000)
for (const [k,v] of Object.entries({wingDeg:0.09,positionM:0.02,velocityMps:0.0003,
    attitudeDeg:0.02,globalM:0.06,localM:0.015}))assert.ok(t.peakInterpolationError[k]<=v,k)
for(const k of t.kernels) {
  const match=frames.kernels.find(x=>x.file===k.file)
  if(match)assert.deepEqual(match,k)
}
for(const [i,item] of t.frames.entries()) {
  const old=photoSet[i]
  for(const key of ['sourceIndex','productId','utc','sourceUrl','registryUrl','sourceSha256','exposureMs'])
    assert.equal(item[key],old[key],key)
  assert.match(item.labelSha256,/^[\da-f]{64}$/)
  near(item.effectiveExposureMs,11.2412749704)
  assert.equal(item.utcMs,Date.parse(item.utc))
  assert.equal(Date.parse(item.geometryUtc),item.utcMs+6)
  for(const moment of [item.utcMs,Date.parse(item.geometryUtc)]) {
    const state=pose(moment)
    assert.equal(state.mesh,'local')
    assert.equal(state.interpolated,false)
    assert.ok(state.py[1]>134&&state.ny[1]>134)
  }
}
const image=t.frames.find(f=>f.sourceIndex===69)
assert.equal(createHash('sha256').update(readFileSync('public/images/bennu-v24/'+image.filename))
  .digest('hex'),image.sourceSha256)
const s=pose(image.utcMs)
near(s.centerDistanceM,224.410513)
near(s.speedMps,0.100479409)
near(s.radialRateMps,-0.097641887)
near(s.radialHeightM,4.61918)
xyz(osirisWing('py',s).normal.toArray(),[-0.7039099065,-0.0021004782,0.7102861617])
xyz(osirisWing('ny',s).normal.toArray(),[0.7032662673,-0.0026780469,0.7109215044])
near(pose(t.frames.at(-1).utcMs).radialHeightM,17.4401,0.0001)
assert.ok(pose(t.frames.at(-1).utcMs).radialRateMps>0)
assert.equal(pose(t.startMs).mesh,'global')
assert.equal(pose(t.endMs).localRadiusM,null)
assert.equal(pose(t.startMs+25).interpolated,true)
assert.deepEqual(pose(t.joinMs-0.25).positionM,pose(t.joinMs-1).positionM)
assert.notDeepEqual(pose(t.joinMs).positionM,pose(t.joinMs-1).positionM)
for(const out of [NaN,Infinity,-Infinity,t.startMs-1,t.endMs+1])assert.equal(pose(out),null)

const sides=['py','ny']
const nonWing=extent(O,O.meshes.filter(m=>m.userData.partId!=='solar'),x)
const moving=sides.map(side=>{
  const cells=one(O,'orx-'+side+'-cells')
  return [side,cells,cells.children.filter(m=>m.isMesh&&!m.name.startsWith('hinge-'))]
})
const reset=O.meshes.map(m=>m.matrixWorld.clone())
let clearance=Infinity, previous=-1
for(const row of t.samples) {
  assert.equal(row.length,17)
  assert.ok(row[0]>previous&&row[0]-previous<=20000)
  previous=row[0]
  const state=pose(t.startMs+row[0])
  assert.ok(!state.interpolated)
  assert.equal(state.mesh,row[16]==null?'global':'local')
  assert.ok(state.radialHeightM>3&&state.speedMps>0)
  near(Math.hypot(...row.slice(11,15)),1)
  near(Math.hypot(...state.positionM),state.surfaceRadiusM+state.radialHeightM)
  xyz(new T.Vector3(0,0,-1).applyQuaternion(osirisToBennu(state)).toArray(),
    new T.Vector3(0,0,1).applyQuaternion(new T.Quaternion(...state.scToBennu)).toArray())
  applyOsirisPose(O.root,state)
  for(const [side,cells,panels] of moving) {
    const q=osirisWing(side,state)
    xyz(worldAxis(cells),q.normal.toArray(),1e-10)
    xyz(cells.getWorldPosition(new T.Vector3()).sub(O.root.position).toArray(),q.pivot.toArray())
    // A positive gap on this single separating axis proves no bus contact.
    // Check the actual corners of every plate, rail and harness. The two
    // motor yokes which intentionally connect to the bus are excluded.
    const [left,right]=extent(O,panels,x)
    clearance=Math.min(clearance,side==='py'?left-nonWing[1]:nonWing[0]-right)
  }
}
assert.ok(clearance>0,'panel contact '+clearance)
applyOsirisPose(O.root,null)
O.meshes.forEach((m,i)=>m.matrixWorld.elements.forEach((v,j)=>near(v,reset[i].elements[j],1e-12)))
console.log('PASS Dawn / OSIRIS-REx: '+(D.meshes.length+O.meshes.length)+' meshes, 2 spans, 3 ion axes, 4 gimbals, '
  +t.frames.length+' PDS observations, '+t.samples.length+' knots; lateral panel gap ≥ '
  +(clearance*1000).toFixed(1)+' mm (schematic)')
