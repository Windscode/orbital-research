import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as THREE from 'three'
import {loadTypeScript} from './load-typescript.mjs'
import {verifyExportedGeometry} from './verify-exported-geometry.mjs'

const {buildVehicleModel}=loadTypeScript('src/modelGeometry.ts')
const {selectConfiguration}=loadTypeScript('src/flightConfigurations.ts')
const {partVisible,initialModelView}=loadTypeScript('src/modelView.ts')
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const record=name=>read('research/'+name+'.json').find(q=>q.id==='tiangong')
const v=record('vehicles'),review=v.model.review
for(const copy of ['model-research-v8','model-research-surface-v8'])assert.deepEqual(record(copy),review)
assert.match(review.configuration,/2022 年 11 月 3 日.*转位.*原位/)
assert.match(v.history.join(''),/前向对接.*右侧停泊口.*左侧停泊/)
const refs=new Set(v.sources.map(s=>s.url))
for(const q of [...v.dimensions,...v.publicData,...v.systems,...v.model.parts,...review.features]){
  assert.ok(refs.has(q.sourceUrl),q.sourceUrl)
}
for(const q of review.sources)assert.ok(refs.has(q.url))
const model=buildVehicleModel(v,new THREE.Plane())
model.root.updateMatrixWorld(true)
const parts=new Map(model.parts.map(q=>[q.id,q.group]))
assert.equal(parts.size,15)
assert.deepEqual([...parts.keys()],v.model.parts.map(q=>q.id))
assert.deepEqual([...parts.keys()],review.features.map(q=>q.partId))
const near=(a,b,t=1e-5)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b)
const vec=(...p)=>new THREE.Vector3(...p)
const matches=(name,id)=>model.meshes.filter(m=>m.name===name&&(!id||m.userData.partId===id))
const one=(name,id)=>{
  const list=matches(name,id)
  assert.equal(list.length,1,name)
  return list[0]
}
const count=name=>matches(name).reduce((k,m)=>k+(m.userData.count??1),0)
// Undo only the common display scaling and centring. Compare the original
// reference dimensions with the mesh vertices, not a dossier scale field.
const scale=parts.get('docking').scale.x
const local=p=>p.sub(model.root.position).divideScalar(scale)
const bounds=object=>{
  const box=new THREE.Box3().setFromObject(object,true)
  local(box.min);local(box.max)
  return box
}
const box=id=>bounds(parts.get(id))
const size=object=>bounds(object).getSize(vec())
const mid=object=>local(object.getWorldPosition(vec()))
const axis=(object,n)=>vec(...n).transformDirection(object.matrixWorld)
assert.ok(model.meshes.length<650,'regression in static fitting batches')
for(const m of model.meshes){
  assert.ok(m.name&&parts.has(m.userData.partId))
  assert.ok(m.matrixWorld.elements.every(Number.isFinite))
  for(const key of ['position','normal'])assert.ok(m.geometry.getAttribute(key).array.every(Number.isFinite))
}
near(box('docking').max.y-box('propulsion').min.y,16.6)
for(const [tag,id] of [['large-cabin','body'],['wentian','wentian'],['mengtian','mengtian']]){
  const shields=matches(tag+'-shield',id)
  assert.ok(shields.length>0)
  for(const shield of shields)near(size(shield).z,4.2)
}
for(const [tag,id,resource,sign] of [['wentian','wt','wt-resource',-1],['mengtian','mt','mt-resource',1]]){
  const face=sign===1?'max':'min',inner=sign===1?'min':'max'
  near(box(tag)[inner].x,box('docking')[face].x)
  near(sign*(box(resource)[face].x-box(tag)[inner].x),17.9)
  assert.equal(matches('truss-shoe',resource)[0].userData.count,4)
  assert.ok(!box(id+'-solar').intersectsBox(box('solar')))
}
near(box('wt-airlock').min.x,box('wt-resource').max.x)
near(box('mt-platform').max.x,box('mt-resource').min.x)
near(size(one('wentian-one-metre-opening')).x,1)
assert.equal(count('wentian-payload-interface'),22)
assert.equal(count('exposure-deck'),2)
assert.ok(box('mt-platform').expandByScalar(1e-6).containsBox(box('mt-airlock')))
assert.ok(box('mt-platform').getSize(vec()).z>box('mt-airlock').getSize(vec()).z)

// Three visiting ports, two radial berths and one zenith EVA hatch are
// separate apertures. The cargo door must be visible through the load bay.
for(const [name,n] of [['forward-docking-port',[0,1,0]],['radial-docking-port',[0,0,1]],
 ['aft-cargo-port',[0,-1,0]],['wentian-berth',[-1,0,0]],['mengtian-berth',[1,0,0]]]){
  near(axis(one(name+'-face'),[0,1,0]).dot(vec(...n)),1)
}
for(const [point,ray,name] of [
 [[0,50,0],[0,-1,0],'closed-inner-cover'],[[0,-50,0],[0,1,0],'closed-inner-cover'],
 [[0,0,50],[0,0,-1],'closed-inner-cover'],[[0,0,-50],[0,0,1],'zenith-eva-hatch'],
 [[-12.785,0,50],[0,0,-1],'eva-window'],[[12.195,0,50],[0,0,-1],'cargo-hatch-shield']]){
  const origin=vec(...point).multiplyScalar(scale).add(model.root.position)
  const hit=new THREE.Raycaster(origin,vec(...ray)).intersectObjects(model.meshes,false)[0]
  assert.equal(hit.object.name,name)
}

// Walk the actual joint chain. Length is a nominal engineering comparison,
// not the distance between the endpoints of a bent arm.
for(const [name,length] of [['tianhe',10.2],['wentian',5]]){
  const joints=matches(name+'-arm-joint')
  assert.equal(count(name+'-end-effector'),2)
  const stages=['shoulder','elbow','wrist'].map(key=>joints.filter(j=>j.userData.stage===key))
  assert.deepEqual(stages.map(s=>s.length),[3,1,3])
  const [shoulder,elbow,wrist]=stages.map(s=>mid(s.at(-1)))
  const socket=mid(joints[0].parent)
  near(shoulder.distanceTo(elbow),elbow.distanceTo(wrist))
  near(2*shoulder.distanceTo(socket)+shoulder.distanceTo(elbow)+elbow.distanceTo(wrist),length)
  assert.ok(elbow.z>shoulder.z&&elbow.z>wrist.z)
}
const wings=[]
model.root.traverse(m=>{if(m.userData.deployedAreaM2)wings.push(m)})
assert.equal(wings.length,6)
near(mid(wings[4]).distanceTo(mid(wings[2])),38.74)
for(const w of wings){
  const membranes=[]
  w.traverse(m=>{if(m.name==='folded-polyimide')membranes.push(m)})
  assert.equal(membranes.length,2)
  let area=0
  for(const m of membranes){
    m.geometry.computeBoundingBox()
    const s=m.geometry.boundingBox.getSize(vec())
    area+=s.x*s.y
    near(axis(m,[0,0,-1]).dot(axis(matches('cell-strings')[0],[0,0,-1])),1)
  }
  near(area,w.userData.deployedAreaM2,.0001)
}
assert.deepEqual(wings.map(w=>w.userData.deployedAreaM2),[67,67,138,138,138,138])
assert.ok(box('wt-solar').getSize(vec()).y>55)
assert.ok(box('mt-solar').getSize(vec()).y>55)

// Stage selection changes which permanent components exist. Never leave a
// detached arm, an orphaned wing or a later payload platform in the scene.
const core=['body','docking','propulsion','solar','frame']
const wentian=['wentian','wt-airlock','wt-resource','wt-solar','wt-arm']
const mengtian=['mengtian','mt-airlock','mt-platform','mt-resource','mt-solar']
for(const [key,date,kept] of [
 ['tianhe','2021.04.29',core],['wentian','2022.09.30',[...core,...wentian]],
 ['station','2022.11.03',[...core,...wentian,...mengtian]]]){
  const mode=selectConfiguration(v.id,key)
  assert.equal(mode.key,key);assert.ok(mode.caption.includes(date))
  const shown=[...parts.keys()].filter(id=>partVisible(id,{...initialModelView,hidden:mode.removed}))
  assert.deepEqual(shown,kept)
  assert.equal(matches('folded-polyimide').filter(s=>shown.includes(s.userData.partId)).length,4*kept.length/5)
  for(const id of kept)assert.equal(selectConfiguration(v.id,key,id).key,key)
  for(const id of mode.removed)assert.equal(selectConfiguration(v.id,key,id).key,'station')
}
verifyExportedGeometry(v,model)
console.log('PASS Tiangong: 3 stages, 15 assemblies, 14 arm joints, six blanket pairs, interfaces and exported triangles.')
