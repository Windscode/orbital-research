import {verifyExportedGeometry} from './verify-exported-geometry.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as THREE from 'three'
import {loadTypeScript} from './load-typescript.mjs'

const {buildVehicleModel}=loadTypeScript('src/modelGeometry.ts')
const fleet=JSON.parse(readFileSync('research/vehicles.json','utf8'))
const entries=fleet.filter(v=>v.id==='tianwen-2')
assert.equal(entries.length,1)
const [v]=entries
const model=buildVehicleModel(v,new THREE.Plane())
model.root.updateMatrixWorld(true)

const parts=new Map(model.parts.map(p=>[p.id,p.group]))
const {selectConfiguration}=loadTypeScript('src/flightConfigurations.ts')
const returned=selectConfiguration(v.id,'capsule')
assert.deepEqual([...parts.keys()].filter(id=>!returned.removed.includes(id)),['capsule'])
assert.equal(selectConfiguration(v.id,'capsule','arm').key,'sample')
assert.equal(selectConfiguration(v.id,'capsule','capsule').key,'capsule')
const byName=(name,list=model.meshes)=>list.filter(m=>m.name===name)
const single=name=>{
  const found=byName(name)
  assert.equal(found.length,1,name)
  return found[0]
}
const near=(actual,expected,eps=1e-5)=>assert.ok(Math.abs(actual-expected)<eps,actual+' vs '+expected)
const point=new THREE.Vector3()
const boxFor=id=>new THREE.Box3().setFromObject(parts.get(id),true)
const position=m=>m.getWorldPosition(new THREE.Vector3())
const direction=(m,axis)=>new THREE.Vector3(...axis).transformDirection(m.matrixWorld)
const links=new Set(v.sources.map(s=>s.url))
assert.equal(parts.size,10)
assert.equal(model.parts.length,parts.size)
assert.deepEqual(new Set(v.model.parts.map(p=>p.id)),new Set(parts.keys()))
for(const row of [...v.publicData,...v.dimensions,...v.systems,...v.model.parts,...v.model.review.features]){
  assert.ok(links.has(row.sourceUrl),row.sourceUrl)
}
for(const s of [...v.model.review.sources,...v.dataProducts])assert.ok(links.has(s.url),s.url)
for(const f of v.model.review.features)assert.ok(parts.has(f.partId),f.partId)
for(const m of model.meshes){
  assert.ok(m.name&&parts.has(m.userData.partId),'unlabelled mesh')
  assert.ok(m.matrixWorld.elements.every(Number.isFinite),m.name)
  for(const attribute of ['position','normal']){
    const a=m.geometry.getAttribute(attribute)
    assert.ok(a.count>0&&a.array.every(Number.isFinite),m.name+' '+attribute)
  }
}

// The nominal 4.7 m is the circumdiameter of the decagonal approximation.
// Compare the array vertices themselves, not a box containing the inboard beam.
const wingBounds=new THREE.Box3(),wingNormals=[]
for(const id of ['solar-l','solar-r']){
  const wing=model.meshes.filter(m=>m.userData.partId===id)
  const fans=byName('flexible-fan',wing)
  assert.equal(fans.length,10)
  assert.equal(byName('wing-fold-hinge',wing).length,1)
  assert.equal(byName('wing-back-film',wing).length,10)
  assert.equal(byName('pv-cell-field',wing).length,10)
  const centre=position(fans[0]),normal=direction(fans[0],[0,0,1])
  wingNormals.push(normal)
  const bearings=[]
  for(const fan of fans){
    near(position(fan).distanceTo(centre),0)
    const spanwise=direction(fan,[1,0,0])
    bearings.push(spanwise)
    const a=fan.geometry.getAttribute('position')
    let radius=0
    for(let i=0;i<a.count;i++){
      radius=Math.max(radius,Math.hypot(a.getX(i),a.getY(i)))
      wingBounds.expandByPoint(point.fromBufferAttribute(a,i).applyMatrix4(fan.matrixWorld))
    }
    near(2*radius,4.7,.003)
  }
  // Ten distinct 36° directions, so duplicate or mis-clocked petals fail.
  for(const b of bearings){
    const angles=bearings.map(d=>b.angleTo(d)*180/Math.PI).sort((a,b)=>a-b)
    angles.forEach((angle,i)=>near(angle,36*Math.ceil(i/2),.001))
  }
  for(const m of byName('pv-cell-field',wing)){
    const a=m.geometry.getAttribute('normal')
    for(let i=0;i<a.count;i++)near(a.getZ(i),1)
    assert.equal(m.material.side,THREE.FrontSide)
  }
}
near(wingBounds.getSize(point).x,15)
near(wingNormals[0].dot(wingNormals[1]),1)
near(2*Math.max(...single('high-gain-primary').geometry.parameters.points.map(p=>p.x)),1.5)
assert.equal(byName('secondary-stay').length,4)
assert.ok(position(single('secondary-reflector')).z<position(single('feed-horn')).z)
assert.ok(boxFor('hga').max.z<position(single('central-load-path')).z)
assert.ok(boxFor('capsule').min.y>position(single('central-load-path')).y)
assert.equal(single('capsule-adapter-seat').userData.partId,'bus')
assert.equal(single('return-spherical-cone').userData.partId,'capsule')

// This is the touch illustration, with the other two mechanisms stowed.
assert.equal(byName('buffer-foot').length,3)
assert.equal(byName('folded-leg-hinge').length,3)
assert.equal(byName('opposed-brush').length,2)
assert.equal(single('arm-monitor-camera').userData.partId,'arm')
for(const [id] of parts)if(id!=='sampler')assert.ok(boxFor(id).max.z<boxFor('sampler').max.z,id)
const mouth=position(single('contact-lip'))
const rollerCentres=byName('opposed-brush').map(position)
near(rollerCentres[0].clone().lerp(rollerCentres[1],.5).y,mouth.y)
for(const p of rollerCentres)assert.ok(p.z<mouth.z)
for(const [name,axis] of [['long-focus-window-glass',[0,1,0]],['deck-window-glass',[0,1,0]],['approach-window-glass',[0,1,0]],['monitor-window',[0,1,0]],['rectangular-optical-window',[0,0,1]]]){
  const apertures=byName(name)
  assert.ok(apertures.length,name)
  for(const a of apertures){
    const n=direction(a,axis)
    const origin=position(a).addScaledVector(n,.009)
    const ray=new THREE.Raycaster(origin,n)
    assert.equal(ray.intersectObjects(model.meshes,false)[0]?.object.name,undefined,name+' centre ray blocked')
  }
}

// Recompute the dossier's three numerical examples. The presentation video
// repeats labels six times; it does not give 3,288 independent exposures.
const calculations=v.inference.map(r=>r.method).join(' ')
const sunlight=100*(149597870.7/375000000)**2
near(sunlight,15.9,.05)
assert.ok(calculations.includes(sunlight.toFixed(1)+'%'))
for(const rangeMetres of [20000,3000]){
  const footprintCm=100*rangeMetres*Math.tan(8e-6)
  const text=Number(footprintCm.toFixed(1))+' cm'
  assert.ok(calculations.includes(text),text)
}
const frameNumbers=Array.from({length:549},(_,j)=>j+1).filter(i=>i!==288)
assert.equal(frameNumbers.length,3288/6)
assert.ok(calculations.includes('3,288 ÷ 6 = '+frameNumbers.length))

verifyExportedGeometry(v,model)
for(const m of model.meshes)m.geometry.dispose()
for(const material of model.materials)material.dispose()
console.log('PASS Tianwen-2. Ten-sector wings, antenna, touch geometry, optical sightlines, dossier calculations and '+model.meshes.length+' exported meshes.')
