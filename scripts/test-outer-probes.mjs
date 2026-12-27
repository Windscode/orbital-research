import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import * as T from 'three'
import { loadTypeScript } from './load-typescript.mjs'
import { verifyExportedGeometry } from './verify-exported-geometry.mjs'

const read = path => JSON.parse(readFileSync(path, 'utf8'))
const { buildVehicleModel } = loadTypeScript('src/modelGeometry.ts')
const { modelTours } = loadTypeScript('src/modelTours.ts')
const { initialModelView, partVisible } = loadTypeScript('src/modelView.ts')
const manifest = read('public/models/index.json').models
const vehicles = read('research/vehicles.json')
const records = ['model-research-spacecraft-v8', 'model-research-v8'].map(n => read('research/' + n + '.json'))
const near = (a,b,e=1e-7) => assert(Math.abs(a-b) < e, a + ' vs ' + b)
const X = new T.Vector3(1,0,0), Y = new T.Vector3(0,1,0), Z = new T.Vector3(0,0,1)
const dir = m => Y.clone().transformDirection(m.matrixWorld)
const radius = m => Math.max(...m.geometry.parameters.points.map(p => p.x))
const world = m => new T.Vector3().setFromMatrixPosition(m.matrixWorld)
const tip = (m, end=1) => world(m).addScaledVector(dir(m), .55 * end * m.geometry.parameters.height / 2)
const dist = (a,b) => a.distanceTo(b) / .55
const deg = T.MathUtils.radToDeg
function inspect(id,n) {
  const v = vehicles.find(v => v.id === id), doc = read('public/models/' + id + '.json')
  const model = buildVehicleModel(v,new T.Plane())
  const rec = manifest.find(v => v.id === id)
  const groups = v.model.parts.map(p => p.id).sort()
  assert.equal(new Set(groups).size,n)
  assert.deepEqual(model.parts.map(p => p.id).sort(),groups)
  assert.deepEqual([...rec.groups].sort(),groups)
  assert.deepEqual(rec.sources,v.sources)
  assert.equal(rec.bytes,statSync('public' + rec.file).size)
  assert.deepEqual(doc.parts,v.model.parts)
  assert.deepEqual(doc.review,v.model.review)
  assert.deepEqual(v.model.review.features.map(f => f.partId).sort(),groups)
  for(const list of records) assert.deepEqual(list.find(o => o.id === id),doc.review)
  const urls = new Set(v.sources.map(s => s.url))
  for(const d of [...v.dimensions,...v.systems,...v.publicData,...doc.parts,...doc.review.features]) {
    assert(urls.has(d.sourceUrl), id + ' missing evidence ' + d.sourceUrl)
  }
  verifyExportedGeometry(v,model)
  for(const {group,id:part} of model.parts) {
    near(group.scale.distanceTo(new T.Vector3(.55,.55,.55)),0)
    assert(model.meshes.some(m => m.userData.partId === part && m.parent === group))
  }
  const {steps} = modelTours[id]
  assert(steps.length >= 5)
  for(const {state,focus} of steps) {
    const s = {...initialModelView,...state}
    for(const name of [...s.hidden,s.selected,...(focus?[focus]:[])]) assert(groups.includes(name))
    assert(partVisible(s.selected,s) && (!focus || partVisible(focus,s)))
  }
  const list = (name,count) => {
    const a=model.meshes.filter(m => m.name === name)
    assert.equal(a.length,count,id + ' ' + name)
    return a
  }
  return {model,list,one:name=>list(name,1)[0],steps}
}
const v = inspect('voyager-1',12)
const g = inspect('galileo',15)

v.list('electronics-bay-skin',10)
v.list('Voyager-axial-jet',8)
v.list('Voyager-oblique-jet',8)
near(radius(v.one('Voyager-HGA'))*2,3.66)
const feeds=['X-feed','FSS-subreflector','S-feed','Voyager-LGA'].map(name=>world(v.one(name)))
for(let i=1;i<feeds.length;i++) {
  near(feeds[i].x,feeds[0].x)
  near(feeds[i].z,feeds[0].z)
  assert(feeds[i].y > feeds[i-1].y)
}
near(dist(world(v.one('scan-azimuth')),world(v.one('science-boom-hinge'))),3,.01)
near(v.one('golden-record').geometry.parameters.radiusTop*2,.3048)
const recordView=v.steps.find(step=>step.state.selected==='record').state
assert.equal(recordView.explodeOnly,v.one('protective-cover').userData.partId)
assert.equal(v.one('golden-record').userData.partId,'record')
assert(recordView.explode > 0)
near(dir(v.one('protective-cover')).dot(v.model.parts.find(part=>part.id==='record-cover').direction),1)
const [hf1,hf2]=v.list('HFM',2)
near(dist(world(hf1),world(hf2)),1)
const hinge=world(v.one('mag-interface'))
near(dist(hinge,world(v.one('mag-inboard'))),.57*13)
near(dist(hinge,world(v.one('mag-outboard'))),13)
const electric=v.list('pws-electric-element',2)
near(dir(electric[0]).dot(dir(electric[1])),0)
for(const m of electric) near(dist(tip(m),tip(m,-1)),10)
for(const m of v.list('PLS-forward-cup',3)) near(dir(m).dot(dir(v.one('PLS-side-cup'))),0)

// Independently evaluate the NAIF angular offsets in vg1_v02.tf.
// Compare complete dot products to cancel the illustrative platform attitude.
const axes = [
  ['ISS-NA',0,0,0],['ISS-WA',.275,-.0247,.0315],['PPS',0,0,-.034],
  ['UVS',0,.030,.010],['IRIS',0,-.020,.024],
].map(([name,z,x,y]) => {
  const r=T.MathUtils.degToRad
  const expected=Z.clone().applyAxisAngle(Y,-r(y)).applyAxisAngle(X,-r(x)).applyAxisAngle(Z,-r(z))
  return {expected,measured:dir(v.one(name+'-barrel'))}
})
for(const a of axes) for(const b of axes) near(a.expected.dot(b.expected),a.measured.dot(b.measured),1e-11)
near(deg(axes[0].measured.angleTo(axes[1].measured)),.04003,.0001)

for(const [probe,prefix,count,length,fins,width] of [[v,'MHW',3,.5831,6,.3973],[g,'GPHS',2,1.14,8,.422]]) {
  const bodies=probe.list(prefix+'-case',count)
  const plates=probe.list(prefix+'-fin',count*fins)
  for(const body of bodies) {
    near(dist(tip(body),tip(body,-1)),length)
    const attached=plates.filter(m=>Math.abs(m.position.x-body.position.x)<1e-6)
    assert.equal(attached.length,fins)
    for(const fin of attached) near(dist(world(fin),world(body))*2+fin.geometry.parameters.height,width)
  }
  const stations=bodies.map(m=>m.position.x)
  if(probe===v) assert(stations.every(x=>x<0))
  else near(stations[0]+stations[1],0)
}

const ribs=Array.from({length:18},(_,i)=>{
  const curve=g.one('HGA-rib-'+(i+1)).geometry.parameters.path
  const chord=curve.getPoint(1).sub(curve.getPoint(0))
  return deg(chord.angleTo(Y))
})
near(ribs[1],43)
assert.deepEqual(ribs.map((theta,i)=>theta<.0001?i+1:0).filter(Boolean),[9,10,11])
assert(ribs.every(theta=>theta<=43.0001))
g.list('HGA-pushrod',18)
g.one('HGA-folded-mesh')
near(dir(g.one('LGA-1')).dot(dir(g.one('LGA-2-stowed'))),-1)
near(dist(tip(g.one('LGA-1')),world(g.one('entry-aeroshell'))),5.3)
near(radius(g.one('entry-aeroshell'))*2,1.27)
near(dist(world(g.one('aft-cover')),world(g.one('entry-aeroshell'))),.91)
near(radius(g.one('RRA'))*2,1.1)
g.list('relay-feed',2)
for(const label of ['fuel-tank','oxidizer-tank','pressurant-bottle','RPM-six-jet-pod']) g.list(label,2)
g.list('RPM-10N-backup',4)
g.list('RPM-10N-side',8)

const nozzle=g.one('RPM-400N')
const probe=g.one('entry-aeroshell')
near(dir(nozzle).dot(dir(probe)),-1)
near(world(probe).sub(world(nozzle)).normalize().dot(dir(nozzle)),1)
const before={...initialModelView,...g.steps.find(step=>step.state.selected==='payload').state}
const after={...initialModelView,...g.steps.find(step=>step.state.selected==='engine').state}
assert(partVisible('payload',before) && !partVisible('payload',after))
assert(partVisible('rra',after) && partVisible('engine',after))
const checkLOS = view => {
  const start=world(probe).addScaledVector(Y,-.35)
  const ray=new T.Raycaster(start,Y)
  const hits=ray.intersectObjects(g.model.meshes.filter(m=>partVisible(m.userData.partId,view)),false)
  return hits[0]?.object.userData.partId
}
assert.equal(checkLOS(before),'payload')
assert.equal(checkLOS(after),'engine')

const spinAxis=world(g.one('spin-bearing'))
for(const [name,d] of [['MAG-inboard',6.87],['MAG-outboard',11.03],['dipole-preamplifier',10.6]]) {
  const delta=world(g.one(name)).sub(spinAxis)
  near(Math.hypot(delta.x,delta.z)/.55,d)
}
const dipole=g.list('PWS-outer',2)
const ends=dipole.map(m=>tip(m))
near(dist(ends[0],ends[1]),6.6)
for(const m of dipole) near(dist(tip(m),tip(m,-1)),1.8)
const axis=ends[1].clone().sub(ends[0]).normalize()
const lf=dir(g.one('PWS-LF-coil')), hf=dir(g.one('PWS-HF-coil'))
near(Math.abs(lf.dot(axis)),1)
near(hf.dot(axis),0)
near(lf.dot(hf),0)
near(lf.dot(Y),0)
near(hf.dot(Y),0)
near(axis.dot(X),0)
for(const label of ['SSI','UVS','NIMS','PPR']) assert.equal(g.one(label+'-barrel').userData.partId,'instruments')
console.log('PASS: Voyager 1 and Galileo. 27 assemblies, 10 tour stops, exported GLBs, sensor baselines, antenna angles, feed order, power units, probe and engine line of sight.')
