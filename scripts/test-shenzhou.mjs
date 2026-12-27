import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as THREE from 'three'
import {loadTypeScript} from './load-typescript.mjs'
import {verifyExportedGeometry} from './verify-exported-geometry.mjs'

const {buildVehicleModel}=loadTypeScript('src/modelGeometry.ts')
const {partVisible,initialModelView}=loadTypeScript('src/modelView.ts')
const {selectConfiguration}=loadTypeScript('src/flightConfigurations.ts')
const {measureMeshes,measureVisible,fitGeometry}=loadTypeScript('src/meshFraming.ts')
const {visibleHit}=loadTypeScript('src/modelCallouts.ts')
const json=file=>JSON.parse(readFileSync(file,'utf8'))
const record=(file,id='shenzhou')=>json('research/'+file+'.json').find(x=>x.id===id)
const v=record('vehicles'),review=v.model.review
const parts=['body','docking','sensors','crew','seats','recovery','heatshield','service','propulsion','solar']
const reentry=parts.slice(3,7)
for(const copy of ['model-research-v8','model-research-spacecraft-v8'])assert.deepEqual(record(copy),review)
assert.equal(v.name,'神舟九号')
assert.equal(v.year,2012)
assert.deepEqual(v.model.parts.map(x=>x.id),parts)
assert.deepEqual(review.features.map(x=>x.partId),parts)
assert.equal(v.model.crewCount,3)
assert.equal(v.model.solarPanels,2)
assert.match(review.configuration,/6 月 24 日.*6 月 29 日.*开伞前/)
assert.match(v.history.join(''),/6 月 18 日.*自动.*6 月 24 日.*手控.*6 月 29 日.*轨道舱先分离.*制动.*滑行.*推进舱才分离/)
assert.match(v.publicData.map(x=>x.value).join(''),/不大于 8130 kg.*3 把捕获锁.*6 根滚珠丝杆.*12 把结构锁.*27.56%.*引导伞.*减速伞.*主伞.*抛防热大底.*4 台反推发动机/)
assert.doesNotMatch(JSON.stringify([...v.publicData,...v.dimensions]),/翼展|16\.91/)
assert.match(v.limitations.join(''),/翼展|翼展长/)
assert.match(v.inference[0].method,/0.503 m².*0.781 m.*9.5 mm/)
assert.equal((Math.PI*.4**2).toFixed(3),'0.503')
assert.equal(((.8-Math.hypot(.6,.5))*500).toFixed(1),'9.5')
const refs=new Set(v.sources.map(x=>x.url))
assert.equal(refs.size,v.sources.length)
for(const row of [...v.dimensions,...v.publicData,...v.systems,...v.model.parts,...review.features]){
  assert.ok(refs.has(row.sourceUrl),row.sourceUrl)
}
for(const source of [...review.sources,...v.dataProducts])assert.ok(refs.has(source.url))
assert.ok(v.dimensions.slice(0,2).every(x=>x.sourceUrl.includes('c6794318')))
assert.ok(v.dimensions[2].sourceUrl.includes('102406'))
assert.ok(v.dimensions[3].sourceUrl.includes('116859'))
const plane=new THREE.Plane(),model=buildVehicleModel(v,plane)
model.root.updateMatrixWorld(true)
assert.deepEqual(model.parts.map(x=>x.id),parts)
assert.ok(model.meshes.length<250)
const names=new Set(model.meshes.map(m=>m.name))
assert.equal(names.size,model.meshes.length)
const get=id=>{const obj=model.root.getObjectByName(id);assert.ok(obj,id);return obj}
const count=pattern=>[...names].filter(n=>pattern.test(n)).length
const scale=model.parts[0].group.scale.x
const near=(a,b,eps=1e-5)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b)
const vec=(...a)=>new THREE.Vector3(...a)
const coordinates=new Map()
for(const m of model.meshes){
  const id=m.userData.partId
  assert.ok(m.name.startsWith(id+'-')&&parts.includes(id))
  assert.ok(m.parent.userData.documented)
  assert.equal(m.parent.scale.x,scale)
  assert.ok(m.matrixWorld.elements.every(Number.isFinite))
  const p=m.geometry.getAttribute('position'),n=m.geometry.getAttribute('normal')
  assert.ok(p.array.every(Number.isFinite)&&n.array.every(Number.isFinite))
  assert.equal(n.count,p.count)
  assert.ok(m.geometry.index)
  coordinates.set(m,Array.from({length:p.count},(_,i)=>vec().fromBufferAttribute(p,i)
    .applyMatrix4(m.matrixWorld).sub(model.root.position).divideScalar(scale)))
}
const points=ids=>model.meshes.filter(m=>ids.includes(m.userData.partId)).flatMap(m=>coordinates.get(m))
const box=pts=>new THREE.Box3().setFromPoints(pts)
const diameter=pts=>2*pts.reduce((r,p)=>Math.max(r,Math.hypot(p.x,p.z)),0)
const full=box(points(parts)),capsule=box(points(reentry))
near(full.max.y-full.min.y,9)
near(diameter(points(parts.filter(id=>id!=='solar'))),2.8)
near(diameter(points(reentry)),2.5)
near(capsule.max.x-capsule.min.x,2.5)
near(v.model.height/scale,9)
near(v.model.diameter/scale,2.8)
near(full.min.x,-full.max.x)
assert.ok(box(points(['solar'])).max.y<capsule.min.y+.1)
near(2*Math.min(...coordinates.get(get('docking-transfer-tunnel')).map(p=>Math.hypot(p.x,p.z))),.8)
assert.equal(count(/^docking-capture-latch-/),3)
assert.equal(count(/^docking-lead-screw-/),6)
assert.equal(count(/^docking-structural-lock-/),12)
assert.equal(count(/^seats-seat-[1-3]$/),3)
assert.equal(count(/^propulsion-orbit-engine-/),4)
assert.equal(count(/^recovery-landing-rocket-/),4)
assert.equal(count(/^solar-(left|right)-boss$/),2)
assert.equal(count(/^recovery-(main|reserve)-cover$/),2)
assert.equal(count(/^recovery-(main|reserve)-stabiliser$/),2)
assert.ok(model.meshes.filter(m=>m.name.startsWith('seats-')).every(m=>m.userData.layer==='internal'))
for(const side of ['right','left']){
  for(let i=1;i<=4;i++){
    const p=box(coordinates.get(get('solar-'+side+'-'+i+'-cells')))
    const q=box(coordinates.get(get('solar-'+side+'-'+i+'-back')))
    assert.ok(p.max.z>q.max.z&&p.min.z<q.max.z)
    assert.ok(side==='left'?p.max.x<0:p.min.x>0)
  }
}
for(const side of ['main','reserve']){
  const p=box(coordinates.get(get('recovery-'+side+'-stabiliser'))).getCenter(vec())
  near(Math.abs(Math.atan2(p.x,-p.z))*180/Math.PI,36,.15)
}

// Check physical contact between triangles in unscaled model coordinates.
// Circumscribed boxes alone miss a floating object inside a hollow collar.
const tol=.0035,ray=new THREE.Ray(),temp=vec()
function edgesHit(a,b){
  for(const [u,v] of [[a.a,a.b],[a.b,a.c],[a.c,a.a]]){
    if(b.closestPointToPoint(u,temp).distanceToSquared(u)<tol*tol)return true
    ray.origin.copy(u);ray.direction.subVectors(v,u).normalize()
    if(ray.intersectTriangle(b.a,b.b,b.c,false,temp)&&temp.distanceToSquared(u)<=u.distanceToSquared(v)+1e-9)return true
  }
  return false
}
const surfaces=model.meshes.map(m=>{
  const p=coordinates.get(m),ind=m.geometry.index,tri=[]
  for(let i=0;i<ind.count;i+=3){
    const t=new THREE.Triangle(p[ind.getX(i)],p[ind.getX(i+1)],p[ind.getX(i+2)])
    assert.ok(t.getArea()>1e-12,m.name+' collapsed face')
    tri.push({t,bounds:box([t.a,t.b,t.c]).expandByScalar(tol)})
  }
  return {name:m.name,bounds:box(p).expandByScalar(tol),tri}
})
const contacts=new Map([...names].map(name=>[name,new Set()]))
function touch(a,b){
  if(!a.bounds.intersectsBox(b.bounds))return false
  for(const x of a.tri){
    if(!x.bounds.intersectsBox(b.bounds))continue
    for(const y of b.tri){
      if(x.bounds.intersectsBox(y.bounds)&&(edgesHit(x.t,y.t)||edgesHit(y.t,x.t)))return true
    }
  }
  return false
}
for(const [i,a] of surfaces.entries())for(const b of surfaces.slice(i+1)){
  if(touch(a,b)){contacts.get(a.name).add(b.name);contacts.get(b.name).add(a.name)}
}
function joint(a,b){assert.ok(contacts.get(a)?.has(b),a+' / '+b)}
joint('body-orbital-habitat','docking-structural-ring')
joint('body-orbital-habitat','sensors-instrument-feet')
joint('body-aft-flange','crew-collar')
joint('crew-pressure-shell','recovery-cover-gaskets')
joint('crew-basal-frame','heatshield-convex-face')
joint('crew-equipment-caps','seats-seat-deck')
joint('heatshield-rim','service-return-adapter')
joint('service-aft-deck','propulsion-bases')
for(const side of ['left','right'])joint('solar-'+side+'-boss','service-cylinder')
for(const side of ['main','reserve']){
  for(const name of contacts.get('recovery-'+side+'-chute-pack'))assert.ok(!name.startsWith('seats-'))
}
for(let i=1;i<=4;i++){
  joint('crew-floor','recovery-landing-rocket-'+i)
  joint('propulsion-chambers','propulsion-orbit-engine-'+i)
}

// Use the same visibility and picking functions as the interactive scene.
// Three's Raycaster will otherwise also return hits on removed parent groups.
const samples=measureMeshes(model)
function show(key,selected='',isolated=false,mode='solid'){
  const {removed}=selectConfiguration('shenzhou',key,selected)
  const state={...initialModelView,selected,isolated,mode,hidden:removed}
  for(const p of model.parts)p.group.visible=partVisible(p.id,state)
  for(const m of model.meshes){
    const shell=m.userData.layer!=='internal'
    m.visible=mode!=='internal'||!shell
    m.material.opacity=mode==='xray'&&shell?.16:1
  }
  return samples.filter(measureVisible)
}
const intersect=ray=>ray.intersectObjects(model.meshes,false)
  .find(hit=>visibleHit(hit,plane,true))?.object
function longitudinal(x,z,sign){
  const origin=vec(x,9*sign,z).multiplyScalar(scale).add(model.root.position)
  return intersect(new THREE.Raycaster(origin,vec(0,-sign,0)))
}
const views={mission:[1.34,2.12,3.51],reentry:[1.14,.63,-2.1],seats:[.05,1.2,.4],shield:[.64,-2.41,1.03]}
function frame(eye,list,ratio){
  const direction=vec(...eye).normalize()
  const f=fitGeometry(list,direction,ratio,35,1.16)
  const camera=new THREE.PerspectiveCamera(35,ratio,.002,500)
  camera.up.copy(f.up)
  camera.position.copy(f.center).addScaledVector(direction,f.distance)
  camera.lookAt(f.center);camera.updateMatrixWorld(true)
  // Check actual vertices, including the held-down shields and both tips,
  // instead of testing the much larger world-aligned bounding boxes.
  const projection=camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse)
  for(const {coordinates:p} of list){
    for(let i=0;i<p.length;i+=3){
      temp.fromArray(p,i).applyMatrix4(projection)
      assert.ok(Math.max(Math.abs(temp.x),Math.abs(temp.y))<.867&&Math.abs(temp.z)<=1)
    }
  }
  const cast=new THREE.Raycaster()
  cast.setFromCamera(new THREE.Vector2(0,0),camera)
  return intersect(cast)
}
const phases={}
for(const [key,expected] of [['mission',parts],['reentry',reentry]]){
  const active=show(key),mode=selectConfiguration('shenzhou',key)
  assert.equal(mode.key,key)
  assert.deepEqual([...new Set(active.map(x=>x.part.id))],expected)
  for(const id of mode.removed)assert.equal(selectConfiguration('shenzhou',key,id).key,'mission')
  const retained=new Set(active.map(({mesh})=>mesh.name))
  const connected=new Set(['crew-pressure-shell'])
  for(const u of connected)for(const w of contacts.get(u))if(retained.has(w))connected.add(w)
  assert.deepEqual(connected,retained,'disconnected hardware in '+key)
  phases[key]=connected.size
  for(const aspect of [.55,1.25,1.78,2.12]){
    const target=frame(views[key],active,aspect)
    assert.ok(retained.has(target.name))
    if(key==='reentry')assert.ok(reentry.includes(target.userData.partId))
  }
  if(key==='mission'){
    // The centre ray and a ring just inside the 0.80 m opening both
    // reach the closed hatch, without striking any projecting probe.
    assert.equal(longitudinal(0,0,1).name,'body-hatch-window')
    for(let i=0;i<36;i++){
      const angle=2*Math.PI*i/36
      assert.equal(longitudinal(.398*Math.sin(angle),.398*Math.cos(angle),1).name,'body-pressure-hatch')
    }
  }else{
    assert.match(longitudinal(0,0,1).name,/^crew-/)
    assert.equal(longitudinal(0,0,-1).name,'heatshield-convex-face')
    for(let i=1;i<=4;i++){
      const p=box(coordinates.get(get('recovery-landing-rocket-'+i))).getCenter(vec())
      assert.equal(longitudinal(p.x,p.z,-1).name,'heatshield-convex-face')
      get('heatshield').visible=false
      assert.equal(longitudinal(p.x,p.z,-1).name,'recovery-landing-nozzles')
      get('heatshield').visible=true
    }
  }
  const seats=show(key,'seats',false,'xray').filter(x=>x.part.id==='seats')
  for(const ratio of [.55,1.25,1.78])assert.equal(frame(views.seats,seats,ratio).userData.partId,'seats')
  const shield=show(key,'heatshield',key==='mission').filter(x=>x.part.id==='heatshield')
  assert.equal(frame(views.shield,shield,1.25).userData.partId,'heatshield')
}
show('mission')
verifyExportedGeometry(v,model)
const published=json('public/models/shenzhou.json')
assert.deepEqual(published.review,review)
assert.deepEqual(published.parts,v.model.parts)
assert.equal(published.physicalScaleKnown,false)
assert.deepEqual(json('public/models/index.json').models.find(x=>x.id===v.id).groups,parts)
// Removing the former shared Soyuz/Shenzhou branch must leave the exported
// Soyuz assembly unchanged, including child order and every index and vertex.
const soyuz=record('vehicles','soyuz')
verifyExportedGeometry(soyuz,buildVehicleModel(soyuz,plane))
console.log('PASS: Shenzhou IX, 9 / 2.8 / 2.5 / 0.8 m constraints, '+phases.mission+' connected meshes at rendezvous, '+phases.reentry+' at entry. Shield, docking, both camera states, GLB and Soyuz checked.')
