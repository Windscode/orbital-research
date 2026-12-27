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
const records = ['model-research-spacecraft-v8', 'model-research-surface-v8','model-research-v8'].map(n => read('research/' + n + '.json'))
const near = (a,b,e=1e-7) => assert(Math.abs(a-b) < e, a + ' vs ' + b)
const X = new T.Vector3(1,0,0), Y = new T.Vector3(0,1,0), Z = new T.Vector3(0,0,1)
const dir = m => Y.clone().transformDirection(m.matrixWorld)
const radius = m => Math.max(...m.geometry.parameters.points.map(p => p.x))
const world = m => new T.Vector3().setFromMatrixPosition(m.matrixWorld)
const dist = (a,b) => a.distanceTo(b) / .55
const deg = T.MathUtils.radToDeg
function inspect(id,n,u) {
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
  assert.deepEqual(records.flat().filter(o=>o.id===id),[doc.review,doc.review])
  const urls = new Set(v.sources.map(s => s.url))
  for(const d of [...v.dimensions,...v.systems,...v.publicData,...doc.parts,...doc.review.features]) {
    assert(urls.has(d.sourceUrl), id + ' missing evidence ' + d.sourceUrl)
  }
  verifyExportedGeometry(v,model)
  for(const {group,id:part} of model.parts) {
    near(group.scale.distanceTo(new T.Vector3(u,u,u)),0)
    assert(model.meshes.some(m => m.userData.partId === part && m.parent === group))
  }
  const {steps} = modelTours[id]
  assert(steps.length >= 4)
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

const c = inspect('cassini',14,.55)
const h = inspect('huygens',7,1.4)
const maxY = m => Math.max(...m.geometry.parameters.points.map(p=>p.y))
const minY = m => Math.min(...m.geometry.parameters.points.map(p=>p.y))
const height = m => m.geometry.parameters.height
const opposite = v => v.clone().negate()
const A = T.MathUtils.degToRad
const parts = (p, expected) => Object.entries(expected).forEach(([name,n])=>p.list(name,n))
parts(c,{
  'avionics-bay':12,'reaction-wheel-housing':4,'HGA-secondary-support':6,
  'radar-Ku-feed':5,'SED-guide':3,'SED-pyronut':3,'SED-guide-roller':6,
  'SED-spring-seat':3,umbilical:3,'outer-gimbal':2,'inner-gimbal':2,
  'main-nozzle':2,'GPHS-case':3,'GPHS-fin':24,'thruster-cluster':4,
  'RCS-outboard':8,'RCS-aft':8,
})
near(radius(c.one('HGA-primary'))*2,4)
near(dir(c.one('LGA1-apex')).dot(Y),1)
near(dir(c.one('INMS-slit')).dot(X),1)
near(world(c.one('MMH-tank')).x,world(c.one('NTO-tank')).x)
assert(world(c.one('MMH-tank')).y>world(c.one('NTO-tank')).y)
const rtgs=c.list('GPHS-case',3)
for(const [i,unit] of rtgs.entries()){
  near(height(unit),1.14)
  near(dir(unit).dot(dir(rtgs[(i+1)%3])),-.5)
}
const rim=world(c.one('MAG-canister-rim'))
for(const [d,n] of [[5.5,'FGM-clamp'],[11,'VSHM-head']]){
  const v=world(c.one(n))
  near(dist(rim,v),d)
  near(v.sub(rim).normalize().dot(Z),-1)
}
const [ex1,ex2,ez] = ['EXPLUS','EXMINUS','EZPLUS'].map(n=>{
  const rod=c.one('RPWS-'+n)
  near(height(rod),10)
  return dir(rod)
})
near(deg(ex1.angleTo(ex2)),120)
near(deg(ex1.clone().add(ex2).angleTo(opposite(Z))),37)
near(deg(ez.angleTo(opposite(Y))),37)
near(ex1.dot(ez),0)
near(ex2.dot(ez),0)
assert(ex1.x<0 && ex2.x>0)
near(height(c.one('Langmuir-probe')),1)
near(2*c.one('Langmuir-sensor').geometry.parameters.radius,.05)
for(const [name,depth,num,pupil] of [['iss-nac',.95,12,.1908],['iss-wac',.55,9,.058]]) {
  const barrel=c.one(name+'-barrel')
  near(maxY(barrel),depth)
  near(dir(barrel).dot(Z),1)
  near(c.one(name+'-entrance-pupil').geometry.parameters.radiusTop*2,pupil)
  const wheel=c.list(name+'-filter-wheel',2)
  const positions=c.list(name+'-filter',num*2)
  for(let i=0;i<2;i++){
    const circle=positions.slice(num*i,num*(i+1))
    const p=world(wheel[i]), ray=world(barrel)
    for(const pos of circle){
      const w=world(pos)
      near(Math.hypot(w.x-p.x,w.y-p.y)/.55,.066)
    }
    // Each wheel has exactly one slot over this camera's boresight.
    assert.equal(circle.filter(m=>Math.hypot(world(m).x-ray.x,world(m).y-ray.y)<1e-6).length,1)
  }
}

parts(h,{
  'descent-spin-vane':36,'descent-bridle-attachment':3,'battery-pack':5,
  'relay-antenna-radome':2,'DISR-camera-window':3,'platform-titanium-strut':3,
  'radial-titanium-strut':3,'radar-altimeter-antenna':4,
})
near(radius(h.one('fore-dome'))*2,1.3)
near(height(h.one('experiment-platform')),.073)
near(height(h.one('top-platform')),.025)
for(const name of ['entry-front-shield','entry-back-cover','thermal-window']) {
  const shell=h.one(name), mounted=c.one(name)
  assert.deepEqual(shell.geometry.parameters.points,mounted.geometry.parameters.points)
  near(dir(shell).dot(Y),1)
  near(dir(mounted).dot(X),-1)
}
const shield=h.one('entry-front-shield')
near(radius(shield)*2,2.7)
near(maxY(h.one('entry-back-cover'))-minY(shield),.985)
near(Math.PI * radius(h.one('thermal-window'))**2,.17)
const arc=shield.geometry.parameters.points
const rimHeight=arc.find(p=>Math.abs(p.x-1.35)<1e-6).y-minY(shield)
near(rimHeight,.62,.002)
near(deg(Math.atan2(arc[12].x-arc[10].x,arc[12].y-arc[10].y)),59.8)
for(const p of arc.slice(0,6)) near(Math.hypot(p.x,p.y-minY(shield)-1.25),1.25)
for(const p of arc.slice(14,23)) near(Math.hypot(p.x-1.30,p.y-rimHeight-minY(shield)),.05)
for(const [name,angle] of [['SLI',19.5],['MRI',59],['HRI',76]]) {
  const axis=dir(h.one('DISR-'+name+'-axis'))
  near(axis.distanceTo(new T.Vector3(0,-Math.sin(A(angle)),Math.cos(A(angle)))),0)
}
// Axial clearance relative to other assemblies. Neither a complete aperture
// visibility test nor a plume or radio-frequency interference simulation.
function clear(p,m,o,d,max=Infinity){
  const others=p.model.meshes.filter(k=>k.userData.partId!==m.userData.partId &&
    !(p===h && ['front-shield','back-cover'].includes(k.userData.partId)))
  const hits=new T.Raycaster(o,d,0,max).intersectObjects(others,false)
  assert(!hits.length,m.name+' blocked by '+hits[0]?.object.name)
}
for(const p of [c,h])for(const m of p.model.meshes) {
  if(!/^(RPWS-(EXPLUS|EXMINUS|EZPLUS)|iss-(nac|wac)-aperture|DISR-camera-window|Langmuir-probe|LGA[12]-apex|CIRS-aperture|VIMS-aperture|SRU-port|radar-Ku-stop|INMS-slit|main-nozzle|RCS-(outboard|aft))$/.test(m.name))continue
  const d=dir(m)
  if(m.name==='main-nozzle')d.negate()
  clear(p,m,world(m).addScaledVector(d,(height(m)??0)*(p===c?.55:1.4)/2+.0001),d)
  if(height(m)===10)clear(p,m,world(m).addScaledVector(d,-.55*4.9),d,.55*9.9)
}
assert(modelTours.cassini.reading[1].includes('&geometry=1'))
assert.equal(modelTours.huygens.reading[1],'#/research?view=disr')
const disrStep=h.steps.find(s=>s.focus==='disr')
assert(disrStep && disrStep.direction==='iso')
assert.deepEqual(new Set(disrStep.state.hidden),new Set(['front-shield','back-cover']))
console.log('PASS: Cassini + Huygens — 21 assemblies and two exported GLBs, mechanical antennas, twin cameras, filters, propulsion, shared sphere-cone and three DISR sight lines.')
