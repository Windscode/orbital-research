import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from 'three';
import {loadTypeScript} from './load-typescript.mjs';
const {initialModelView,partVisible,partDisplacement,updateSectionPlane,orthographicFrame,directionalCameraFrame,viewDirections}=loadTypeScript('src/modelView.ts');
const {buildVehicleModel}=loadTypeScript('src/modelGeometry.ts');
const vehicles=JSON.parse(await readFile('research/vehicles.json','utf8'));
const profiles=JSON.parse(await readFile('research/model-research-v8.json','utf8'));
// The revised Cassini ISS barrels must look across, not along the HGA axis.
const cassiniReview=buildVehicleModel(vehicles.find(v=>v.id==='cassini'),new THREE.Plane(new THREE.Vector3(-1,0,0),0));
for(const name of ['iss-nac-barrel','iss-wac-barrel']){
 const barrel=cassiniReview.meshes.find(m=>m.name===name);assert(barrel,`${name}: missing named camera`);
 const axis=new THREE.Vector3(0,1,0).applyQuaternion(barrel.quaternion);assert(axis.distanceTo(new THREE.Vector3(0,0,1))<1e-12,`${name}: incorrect mapped boresight`);
}
const issHousing=cassiniReview.meshes.find(m=>m.name==='iss-electronics-housing');assert(issHousing);
const housingBounds=new THREE.Box3().setFromObject(issHousing);
for(const name of ['iss-nac-aperture','iss-wac-aperture']){
 const lens=cassiniReview.meshes.find(m=>m.name===name);assert(lens);
 assert(new THREE.Box3().setFromObject(lens).min.z>housingBounds.max.z,`${name}: housing blocks the optical aperture`);
}
const hubbleReview=buildVehicleModel(vehicles.find(v=>v.id==='hubble'),new THREE.Plane(new THREE.Vector3(-1,0,0),0));
assert.equal(hubbleReview.meshes.filter(m=>m.name==='photovoltaic-panel').length,8,'Hubble SA3 requires eight panel schematics');
hubbleReview.root.updateMatrixWorld(true);
const primary=hubbleReview.meshes.find(m=>m.name==='ota-primary-with-central-bore');
assert.ok(primary,'Hubble primary mirror missing');
const reflectedAxis=new THREE.Vector3(0,-1,0);
function primaryHits(radius){
 const origin=primary.localToWorld(new THREE.Vector3(radius,0.2,0));
 return new THREE.Raycaster(origin,reflectedAxis).intersectObject(primary,false).length;
}
assert.equal(primaryHits(0),0,'The Hubble return beam must be able to pass through the primary mirror');
assert.ok(primaryHits(.3)>0,'The ray outside the central bore must still meet the mirror');
const pickoff=hubbleReview.meshes.find(m=>m.name==='wfc3-pickoff-mirror');
assert.ok(pickoff,'WFC3 needs a radial pickoff mirror');
const normal=new THREE.Vector3(0,0,1).applyQuaternion(pickoff.quaternion);
assert.ok(reflectedAxis.clone().reflect(normal).distanceTo(new THREE.Vector3(1,0,0))<1e-10,'Pickoff must send the returning axial beam into the radial module');
const radial=hubbleReview.parts.find(p=>p.id==='wfc3'),axial=hubbleReview.parts.find(p=>p.id==='cos');
assert.ok(radial&&axial);
assert.equal(radial.direction.dot(reflectedAxis),0);
assert.ok(axial.direction.clone().normalize().distanceTo(reflectedAxis)<1e-12);
assert.equal(hubbleReview.meshes.filter(m=>m.name==='fine-guidance-sensor-bay').length,3);
for(const id of ['wfc3','cos']){
 const state={...initialModelView,explode:1.25,explodeOnly:id};
 for(const part of hubbleReview.parts)assert.equal(partDisplacement(part.id,state),part.id===id?1.25:0);
}
for(const part of hubbleReview.parts)assert.equal(partDisplacement(part.id,{...initialModelView,explode:1.25}),1.25);
const rosetta=vehicles.find(v=>v.id==='rosetta');
const rosettaReview=buildVehicleModel(rosetta,new THREE.Plane());
const lander=rosettaReview.parts.find(p=>p.id==='philae');
const mount=rosettaReview.parts.find(p=>p.id==='payload');
assert(lander&&mount&&lander.group!==mount.group,'Philae and its retained orbiter-side mount need separate nodes');
const rosettaGroup=(id,name)=>rosettaReview.meshes.filter(m=>m.userData.partId===id&&m.name===name);
assert.equal(rosettaGroup('philae','philae-stowed-leg').length,3);
assert.equal(rosettaGroup('philae','philae-stowed-foot').length,3);
assert.equal(rosettaGroup('payload','rosetta-retained-interface').length,1);
assert.equal(rosettaGroup('solar','photovoltaic-panel').length,10);
for(const camera of ['osiris-nac-housing','osiris-wac-housing'])assert.equal(rosettaGroup('instruments',camera).length,1);
const glb=await readFile('public/models/rosetta.glb');
const gltf=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString('utf8'));
const exportedGroupNames=id=>gltf.nodes.find(node=>node.name===id).children.map(i=>gltf.nodes[i].name);
assert.equal(exportedGroupNames('philae').filter(name=>name==='philae-stowed-leg').length,3);
assert(exportedGroupNames('payload').includes('rosetta-retained-interface'));
assert(exportedGroupNames('instruments').includes('osiris-nac-baffle'));
for(const built of [cassiniReview,hubbleReview,rosettaReview]){built.meshes.forEach(m=>m.geometry.dispose());built.materials.forEach(m=>m.dispose());}
assert.equal(profiles.length,vehicles.length);assert.equal(new Set(profiles.map(x=>x.id)).size,vehicles.length);
let projections=0,features=0;
for(const vehicle of vehicles){
 const review=profiles.find(x=>x.id===vehicle.id);assert(review,vehicle.id);assert.equal(vehicle.model.review.configuration,review.configuration);
 const exported=JSON.parse(await readFile(`public/models/${vehicle.id}.json`,'utf8'));
 assert.equal(exported.vehicleId,vehicle.id);assert.equal(exported.physicalScaleKnown,false);
 assert.deepEqual(exported.review,review,`${vehicle.id}: exported research record is stale`);
 assert.deepEqual(exported.parts,vehicle.model.parts,`${vehicle.id}: exported parts are stale`);
 const preview=await readFile(`public/models/${vehicle.id}.webp`);
 assert.equal(preview.toString('ascii',0,4),'RIFF');assert.equal(preview.toString('ascii',8,12),'WEBP');assert(preview.length>1024,`${vehicle.id}: empty preview`);
 assert(review.features.length>=3);assert(review.uncertainties.length>=2);assert(review.changes.length);assert(review.sources.length);
 for(const f of review.features){assert(vehicle.model.parts.some(p=>p.id===f.partId),`${vehicle.id}/${f.partId}`);assert.equal(new URL(f.sourceUrl).protocol,'https:');assert(f.detail.trim().length,`${vehicle.id}: missing feature explanation`);features++;}
 const built=buildVehicleModel(vehicle,new THREE.Plane());
 try{
  for(const explosion of [0,1.25,2.5]){
   for(const p of built.parts)p.group.position.copy(p.base).addScaledVector(p.direction,explosion);
   for(const object of [built.root,...built.parts.map(p=>p.group)]){
    const bounds=new THREE.Box3().setFromObject(object);
    for(const aspect of [.45,1,2.5])for(const dir of Object.values(viewDirections)){
     const direction=new THREE.Vector3(...dir),f=orthographicFrame(bounds,aspect,direction);
     const camera=new THREE.OrthographicCamera(-f.halfWidth,f.halfWidth,f.halfHeight,-f.halfHeight,.01,500);camera.position.copy(f.position);if(direction.y===1)camera.up.set(0,0,-1);camera.lookAt(f.center);camera.updateMatrixWorld(true);
     for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){const p=new THREE.Vector3(x,y,z).project(camera);assert(Math.abs(p.x)<1&&Math.abs(p.y)<1&&Math.abs(p.z)<1,`${vehicle.id}: orthographic clipping`);projections++;}
     const pf=directionalCameraFrame(bounds,aspect,35,direction),pc=new THREE.PerspectiveCamera(35,aspect,.01,500);pc.position.copy(pf.center).addScaledVector(direction.clone().normalize(),pf.distance);if(direction.y===1)pc.up.set(0,0,-1);pc.lookAt(pf.center);pc.updateMatrixWorld(true);
     for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){const p=new THREE.Vector3(x,y,z).project(pc);assert(Math.abs(p.x)<1&&Math.abs(p.y)<1&&Math.abs(p.z)<1,`${vehicle.id}: perspective clipping`);projections++;}
    }
   }
  }
  const all=new Set(built.parts.map(p=>p.id));
  for(const part of vehicle.model.parts){assert(all.has(part.id));assert(partVisible(part.id,initialModelView));assert(!partVisible(part.id,{...initialModelView,hidden:[part.id]}));}
  const first=built.parts[0].id;assert(partVisible(first,{...initialModelView,selected:first,isolated:true}));for(const p of built.parts.slice(1))assert(!partVisible(p.id,{...initialModelView,selected:first,isolated:true}));
  assert(!partVisible(first,{...initialModelView,selected:first,isolated:true,hidden:[first]}));
  for(const mesh of built.meshes)assert(['internal','shell','equipment'].includes(mesh.userData.layer));
 }finally{built.meshes.forEach(m=>m.geometry.dispose());built.materials.forEach(m=>m.dispose());}
}
const bounds=new THREE.Box3(new THREE.Vector3(-7,-2,10),new THREE.Vector3(5,8,30));
for(const axis of ['x','y','z'])for(const fraction of [-1,0,1])for(const flipped of [false,true]){
 const plane=updateSectionPlane(new THREE.Plane(),bounds,axis,fraction,flipped),center=bounds.getCenter(new THREE.Vector3());
 const at=center.clone();at[axis]=(bounds.min[axis]+bounds.max[axis])/2+fraction*(bounds.max[axis]-bounds.min[axis])/2;
 assert(Math.abs(plane.distanceToPoint(at))<1e-12);const higher=at.clone();higher[axis]+=1;assert.equal(Math.sign(plane.distanceToPoint(higher)),flipped?1:-1);
}
console.log(`PASS: ${vehicles.length} model research records, ${features} linked configuration features; ${projections} directional/orthographic corner projections; section axes/directions, hidden and isolated selections.`);
