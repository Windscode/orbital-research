import assert from 'node:assert/strict'
import * as THREE from 'three'
import { loadTypeScript } from './load-typescript.mjs'
import { near, norm, verifyClearance, verifyVessels, measure } from './crew-model-checks.mjs'

{
  const model=measure('orion',.44)
  const {v,meshes,named,count,box,size,extent}=model
  const center=m=>box(m).getCenter(new THREE.Vector3())
  assert.match(v.model.review.configuration,/阿耳忒弥斯 2 号.*Integrity/)
  assert.equal(v.model.crewCount,4)
  near(size(meshes).y,7.90)
  near(size('heat-shield-shoulder').x,5)
  near(size('heat-shield-shoulder').z,5)
  near(size(meshes.filter(m=>['crew','heatshield','docking'].includes(m.userData.partId))).y,3.35)
  near(box('crew-module-adapter').max.y-box('OME').min.y,4.79)
  near(size('ESM-apron').x,4.5)
  count('Avcoat-block',186)
  count('pressure-cone',3)
  count('crew-couch',4)
  count('display-unit',3)
  count('translational-controller',2)
  count('rotational-controller',2)
  count(/^forward-window-[1-4]$/,4)
  count('docking-hatch-window',1)
  count('side-hatch-window',1)
  assert(named(/./,'cabin').every(m=>!m.material.userData.external))
  count('main-chute-pack',3)
  count('pilot-chute-pack',3)
  count('cover-chute-pack',3)
  count('drogue-pack',2)
  count('ESM-longeron',6)
  count('ESM-radiator',8)
  count('ESM-RCS',24)
  count('pitch-yaw-pod',4)
  count('roll-pod',2)
  count('R-4D-11',8)
  count('OME',1)
  for(const n of ['roll','pitch','yaw'])count('CM-'+n+'-jet',4,'crew')
  count('SADM-cant',4)
  count('SADM-roll',4)
  count('SAW-section',12)
  count('SAW-camera-optic',4)
  count('docking-camera',1)
  count('OpNav',1)
  // Fig. 3.5. The 18.9 m span is measured along each opposing pair
  // of wings. Do not mistake the oblique AABB width for the scale.
  const wings=named('SAW-section')
  for(const [i,deg] of [-150,150,30,-30].entries()){
    const a=deg*Math.PI/180
    const dir=new THREE.Vector3(Math.sin(a),0,Math.cos(a))
    const along=m=>center(m).dot(dir)
    const group=wings.filter(m=>along(m)>0 && center(m).cross(dir).y**2<1e-8)
    assert.equal(group.length,3)
    near(extent(wings,dir.toArray()),18.9)
    for(const m of group){
      near(extent(m,dir.toArray()),1.99)
      near(extent(m,[dir.z,0,-dir.x]),2)
    }
    assert(along('SAW-camera-'+(i+1))>9.2)
  }
  count('ESM-helium',2)
  count('ESM-water',4)
  count('ESM-crew-gas',4)
  count('ESM-MMH',2)
  count('ESM-MON',2)
  for(const m of named(/^ESM-(MMH|MON)$/)){
    const r=size(m).x/2,straight=size(m).y-2*r
    near(Math.PI*r*r*(straight+4*r/3),2.1)
  }
  verifyVessels(model,named(/^ESM-(MMH|MON|water|helium|crew-gas)$/))
}

// IDSS Interface Definition Document E, Figs. 3.1.1.1 to 3.2.2.1.
// Verify the guide faces at each radius as well as their peak height.
function checkIDSS({count,box,size,verts}){
  count('IDSS-hook',12)
  count('IDSS-guide-petal',3)
  near(size('IDSS-soft-ring').x,1.25)
  near(size('IDSS-guide-petal').y,.2)
  const base=box('IDSS-soft-ring').max.y
  for(const p of verts('IDSS-guide-petal')){
    const r=Math.hypot(p.x,p.z)
    near(r+p.y-base,.600)
    assert(r>=.400-1e-6 && r<=.600+1e-6)
  }
}

{
  const scale=.79,model=measure('dragon-2',scale)
  const {v,meshes,named,count,verts,size}=model
  assert.match(v.model.review.configuration,/Crew-13.*Grace/)
  assert.equal(v.model.crewCount,4)
  checkIDSS(model)
  near(size('base-heat-shield').x,4)
  near(size('abort-fin').x,5.062)
  near(size(meshes).y,9.281033235)
  count('forward-Draco',4)
  count('side-Draco',12)
  count('SuperDraco',8)
  count('abort-fairing',4)
  count('abort-fin',4)
  count('solar-strip',18)
  count('radiator-strip',18)
  count('side-window',2)
  count('IDSS-hatch-window',1)
  count('main-parachute-pack',4)
  count('drogue-pack',2)
  count('flight-seat',4)
  count('touchscreen',3)
  count('nose-pivot',1)
  assert(named(/./,'cabin').every(m=>!m.material.userData.external))

  const {setDragonNose}=loadTypeScript('src/crew/dragon.ts')
  let root=meshes[0]
  while(root.parent)root=root.parent
  const node=root.getObjectByName('Dragon-nose-hinge')
  assert(node)
  const open=-105*Math.PI/180
  near(node.rotation.x,open)
  assert.equal(setDragonNose(new THREE.Group(),.25),false)
  assert.equal(setDragonNose(root,NaN),false)
  assert.equal(setDragonNose(root,Infinity),false)
  near(node.rotation.x,open)
  assert(setDragonNose(root,-1))
  near(node.rotation.x,0)
  const closed=new THREE.Box3()
  for(const m of meshes){
    const a=m.geometry.getAttribute('position')
    for(let i=0;i<a.count;i++)closed.expandByPoint(
      new THREE.Vector3().fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld).divideScalar(scale))
  }
  near(closed.min.y,-3.57)
  near(closed.max.y,4.53)
  near(closed.max.y-closed.min.y,8.1)

  // Transform the stationary forward deck into the moving cone frame.
  // A sampled vertex test against the cap lining and its inner ring,
  // not continuous mesh collision detection or actuator verification.
  const samples=verts(meshes.filter(m=>['avionics','docking','propulsion'].includes(m.userData.partId)))
    .filter(p=>p.y>=3.575)
  assert(samples.length>5000)
  const q=new THREE.Vector3()
  for(let j=0;j<=210;j++){
    assert(setDragonNose(root,j/210))
    near(node.rotation.x,open*j/210)
    const inv=node.matrixWorld.clone().invert()
    for(const p of samples){
      q.copy(p).multiplyScalar(scale).applyMatrix4(inv).divideScalar(scale)
      const h=q.y-.012,d=Math.hypot(q.x,q.z-1.132)
      if(h>=0)assert(d+h<(d<.884?.970:1.020),'forward deck inside liner at '+j/2+' deg')
    }
  }
  for(const f of [.46,.46,3]){
    assert(setDragonNose(root,f))
    near(node.rotation.x,open*Math.min(1,f))
  }
}

{
  const model=measure('starliner',1.19)
  const {v,meshes,named,count,verts,size,box}=model
  assert.match(v.model.review.configuration,/CFT.*Calypso.*2024/)
  assert.equal(v.model.crewCount,2)
  near(size(meshes).y,5)
  near(size('CFT-backshell').x,4.56)
  near(size('CFT-backshell').z,4.56)
  near(size(named(/./,'crew')).x,4.56)
  near(box('LAE').min.y,-2.26)
  near(box('IDSS-guide-petal').max.y,2.74)
  checkIDSS(model)
  count('entry-cover',1)
  count('ascent-cover',0)
  count('side-hatch',1)
  count('forward-window',1)
  count('side-window',1)
  count('crew-seat',2)
  count('display',2)
  count('hand-controller',2)
  count('CM-RCS',12)
  count('doghouse',4)
  count('OMAC-aft',12)
  count('OMAC-forward',8)
  count('SM-RCS-aft',8)
  count('SM-RCS-forward',8)
  count('SM-RCS-radial',4)
  count('SM-RCS-tangent',8)
  count('LAE',4)
  count('solar-sector',4)
  count('solar-disc',1)
  count('airbag-pack',6)
  count('main-pack',3)
  count('drogue-pack',2)
  assert(named(/./,'cabin').every(m=>!m.material.userData.external))
  const origin=m=>m.getWorldPosition(new THREE.Vector3()).divideScalar(1.19)
  const rcs=named(/^SM-RCS-(aft|forward|radial|tangent)$/)
  const omac=named(/^OMAC-(aft|forward)$/)
  const array=meshes.filter(m=>['service','solar'].includes(m.userData.partId))
  const stations=[]
  for(const lae of named('LAE')){
    const p=origin(lae),angle=Math.atan2(p.x,p.z)
    stations.push(Math.round(angle*180/Math.PI))
    const inBay=m=>origin(m).dot(norm([p.x,0,p.z]))>2.15
    assert.equal(rcs.filter(inBay).length,7)
    assert.equal(omac.filter(inBay).length,5)
    // Clear the actual nozzle, with a margin, from every triangle in
    // the solar array and service structure. Recesses must stay open.
    near(Math.hypot(p.x,p.z),1.872)
    const axis=new THREE.Line3(p.clone(),new THREE.Vector3(p.x,-1.622,p.z))
    verifyClearance('LAE',axis,.235,array,verts)
  }
  assert.deepEqual(stations.sort((a,b)=>a-b),[-135,-45,45,135])
  const line=new THREE.Line3(new THREE.Vector3(0,2.17,0),new THREE.Vector3(0,2.78,0))
  verifyClearance('open entry cover',line,.75,named(/^entry-(cover|gasket|liner)$/),verts)
}
