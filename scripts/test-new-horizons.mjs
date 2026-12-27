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
const Y = new T.Vector3(0,1,0), Z = new T.Vector3(0,0,1)
const dir = m => Y.clone().transformDirection(m.matrixWorld)
const radius = m => Math.max(...m.geometry.parameters.points.map(p => p.x))
const world = m => new T.Vector3().setFromMatrixPosition(m.matrixWorld)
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

const h=inspect('new-horizons',13,.55)
const m=h.one
const angle=(a,b)=>deg(dir(m(a)).angleTo(dir(m(b))))
const site=(n,expected)=>near(dir(m(n)).angleTo(new T.Vector3(expected[2],expected[1],-expected[0])),0,3e-7)
near(radius(m('HGA-reflector'))*2,2.1)
near(radius(m('MGA-reflector'))*2,.3)
near(dir(m('LGA-1')).dot(Y),1)
near(dir(m('LGA-2')).dot(Y),-1)
const gps=m('GPHS-case')
near(gps.geometry.parameters.height,1.14)
h.list('GPHS-fin',8)
near(dir(gps).dot(Z),-1)
const top=m('upper-deck'),bottom=m('bottom-deck')
for(const end of [top,bottom])end.geometry.computeBoundingBox()
near(top.geometry.boundingBox.max.y-bottom.geometry.boundingBox.min.y,.70)
near(m('stage-adapter').geometry.parameters.points[0].y,0)
const lga=h.list('LGA-tip',2)[0]
near(lga.position.y+lga.geometry.parameters.height/2,2.2)
h.list('integrated-electronics-module',2)
h.list('IMU',2)
near(Math.hypot(m('hydrazine-pressure-vessel').position.x,m('hydrazine-pressure-vessel').position.z),0)
near(radius(m('LORRI-primary'))*2,.208)
near(m('MVIC-FT-pupil').geometry.parameters.radiusTop*2,.075)
h.list('field-flattener',3)
site('LORRI-primary',[-.99998064,.00543141,-.00303788])
site('MVIC-FT-pupil',[-.9999152,.01295786,-.00130143])
site('Alice-airglow',[-.99997255,.00608399,.00422855])
site('Alice-SOC-window',[.0041831,.99998997,.00160102])
site('RF-feed-mouth',[.00518355,.99998654,-.00022353])
near(deg(dir(m('LORRI-primary')).angleTo(Z)),.35657,1e-5)
near(deg(dir(m('RF-feed-mouth')).angleTo(Y)),.29727,1e-5)
near(angle('ASTR-1','ASTR-2'),89.92680825,.00001)
near(m('SWAP-aperture-arc').geometry.parameters.thetaLength,276*Math.PI/180)
const sectors=h.list('PEPSSI-sector',6)
for(let i=1;i<6;i++) near(deg(dir(sectors[i]).angleTo(dir(sectors[i-1]))),27,.002)
for(const panel of h.list('SDC-sensitive',12)){
  near(panel.geometry.parameters.width,.142)
  near(panel.geometry.parameters.depth,.065)
  assert(panel.position.y<m('SDC-honeycomb').position.y)
}
for(const panel of h.list('SDC-reference',2)) assert(panel.position.y>m('SDC-honeycomb').position.y)
h.list('thruster-pack',8)
h.list('attitude-jet',12)
for(const head of h.list('axial-jet',2))near(dir(head).dot(Y),-1)
const total=new T.Vector3()
for(const head of h.list('canted-jet',2)){
  near(deg(dir(head).angleTo(Y)),45)
  total.addScaledVector(dir(head),4.4)
}
near(total.length(),4.4*Math.sqrt(2))
near(total.x,0)
near(total.z,0)
const co=h.model
const center=world
const hit=(model,mesh,origin,d)=>new T.Raycaster(origin,d).intersectObjects(model.meshes.filter(m=>m!==mesh),false)
for(const m of co.meshes){
 if(!/^(LORRI-door-rim|Alice-airglow|Alice-SOC-window|MVIC-FT-pupil|SIA-opening|ASTR-pupil|PEPSSI-sector|SWAP-look|SDC-reference-axis|attitude-jet|axial-jet|canted-jet|LGA-1|LGA-2)$/.test(m.name))continue
 const d=m.name==="LORRI-door-rim"?new T.Vector3(0,0,1).transformDirection(m.matrixWorld):dir(m)
 const o=center(m).addScaledVector(d,.0001)
 const h=hit(co,m,o,d).filter(r=>r.object.userData.partId!==m.userData.partId)
 assert.equal(h.length,0,m.name+' blocked by '+h[0]?.object.name)
}

assert.equal(modelTours['new-horizons'].reading[1],'#/research?view=pluto')
console.log('PASS: New Horizons — 13 assemblies, 7 instruments and 16 jets, 6 PEPSSI sectors, 14 detector patches, LORRI + Alice + REX pointing, GLB and model tour.')
