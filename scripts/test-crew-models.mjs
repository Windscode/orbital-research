import assert from 'node:assert/strict'
import * as THREE from 'three'
import { near, norm, verifyClearance, measure } from './crew-model-checks.mjs'
import './test-crew-modern.mjs'
import './test-crew-early.mjs'
import './test-crew-soviet.mjs'

{
  const {v,meshes,named,count,verts,box,size,extent}=measure('space-shuttle',0.18)
  // HAER OV-103 4/7 and SSME 2. The registration datum is the nose, u=-z.
  assert.equal(v.model.crewCount,4)
  assert.match(v.model.review.configuration,/OV-104.*STS-135/)
  near(size(meshes).z,37.04)
  near(size(meshes).x,23.80)
  near(box(meshes).max.z,0)
  near(box('vertical-fin').max.y,14.08)
  for(const [x,u] of [[2.8,7.93],[4,15.27],[5,19.73],[7,22.26],[10,25.27],[11.55,27.44]]) {
    const ends=verts(/^(leading-glove|wing-leading-edge)$/).filter(p=>Math.abs(Math.abs(p.x)-x)<1e-4)
    near(Math.max(...ends.map(p=>p.z)),-u)
  }
  count('wing-skin',2)
  count('elevon',4)
  count('rudder-speed-brake',4)
  count('RCC-22-panel-divisions',2)
  for(const m of named('RCC-22-panel-divisions')){
    // 23 panel boundaries, 2 halves, 5 patches of 6 vertices.
    assert.equal(verts(m).length,23*2*5*6)
  }
  count(/^windscreen-\d$/,6)
  count('overhead-port',2)
  count('aft-window',2)
  count('flight-seat',4)
  count('space-shuttle-main-engine',3)
  count('OMS-engine',2)
  for(const nozzle of named('space-shuttle-main-engine')){
    const axis=norm([0,1,0]).applyQuaternion(nozzle.quaternion)
    const lateral=norm([1,0,0]).applyQuaternion(nozzle.quaternion)
    near(extent(nozzle,lateral.toArray()),2.29)
    assert(axis.z < -0.93)
  }
  // Conservative separating planes at the bell rims.
  const bells=named('space-shuttle-main-engine')
  const top=bells.find(m=>m.position.x===0),bottom=bells.filter(m=>m!==top)
  assert(box(top).min.y > box(bottom).max.y)
  for(const side of [-1,1]){
    const lower=bottom.find(m=>Math.sign(m.position.x)===side)
    const aux=named('OMS-engine').find(m=>Math.sign(m.position.x)===side)
    assert(verts(lower).every(p=>side*p.x>0.20))
    assert(verts(aux).every(p=>side*p.x>box(top).max.x+0.40))
  }
  count('RCS-primary',14,'forward-rcs')
  count('RCS-vernier',2,'forward-rcs')
  for(const [jet,n] of [['RCS-primary',12],['RCS-vernier',2]]){
    for(const s of [-1,1])assert.equal(named(jet,'propulsion').filter(m=>s*m.position.x>0).length,n)
  }
  // JSC PLBD workbook §§2–2.3. Flight-day 3, not the pump return.
  count('payload-bay-door',2)
  count('forward-radiator',4)
  count('aft-radiator',4)
  assert(box('payload-bay-door').min.y>box('wing-skin').max.y)
  near(size('payload-bay-door').z,18.56)
  const p=box('Raffaello-MPLM')
  near(size('Raffaello-MPLM').x,15*0.3048)
  near(size(/^(Raffaello-MPLM|MPLM-CBM|MPLM-end)$/).z,21*0.3048)
  assert(box('ODS-ring').min.z>p.max.z)
  assert(box('LMC-crossmember').max.z<p.min.z)
  assert(box('LMC-pump-adapter').min.y>box('robotic-refueling-module').max.y)
  assert(box('SRMS-lower-boom').min.x>p.max.x)
  assert(box('OBSS').max.x<p.min.x)
  assert(box('Ku-band-dish').max.x<0)
  for(const p of verts(/^(Raffaello-MPLM|MPLM-frame)$/)){
    if(p.y<3.42)assert(Math.hypot(p.x,p.y-3.42)<2.40)
  }
}

{
  const inch=0.0254
  const {v,meshes,named,count,verts,box,size,extent}=measure('apollo-csm',0.60)
  const xa=m=>1000+m.y/inch
  assert.match(v.model.review.configuration,/CSM-107/)
  assert(v.publicData.some(s=>s.parameter.includes('对角惯量')))
  // The common axis is a station system. Do not add CM/SM catalogue
  // heights, which use other datums. Figs. 2-2, 2-9 and 2-10.
  const docking=xa(box('CM-docking-ring').max)
  near(docking,1110.25,0.0001)
  near(size(/^SM-sector-/).x,154*inch,0.001)
  near(size('CM-foil').z,153.7*inch,0.0001)
  near(size('CM-aft-shield').x,154*inch)
  const bell=named('SPS-nozzle')[0]
  const direction=norm([0,1,0]).applyQuaternion(bell.quaternion)
  const pivot=bell.position.clone().divideScalar(0.60)
  near(xa(pivot),833.2)
  near(Math.atan2(direction.x,direction.y)*180/Math.PI,0.95)
  near(Math.atan2(direction.z,direction.y)*180/Math.PI,-2.15)
  const minAlong=Math.min(...verts(bell).map(p=>p.clone().sub(pivot).dot(direction)))
  const center=pivot.addScaledVector(direction,minAlong)
  near(xa(center),721.3,0.0001)
  near((docking-xa(center))*inch,9.87933)
  near(extent(bell,norm([1,0,0]).applyQuaternion(bell.quaternion).toArray()),84*inch)
  count('crew-couch',3)
  count('hatch-window',1)
  count('side-window',2)
  count('rendezvous-window',2)
  count('main-parachute-pack',3)
  count('capture-latch',3)
  count('automatic-docking-latch',12)
  count('CM-RCS-forward',2)
  count('CM-RCS-aft',10)
  count('SM-RCS-quad',4)
  count('SM-RCS-nozzle',16)
  count('EPS-radiator',8)
  count('ECS-radiator',2)
  count('radial-beam',6)
  count(/^SM-sector-/,6)
  count('S-band-dish',4)
  count('wide-beam-horn',1)
  for(const m of named('S-band-dish')){
    const worldX=norm([1,0,0]).transformDirection(m.matrixWorld)
    near(extent(m,worldX.toArray()),31*inch)
  }
  for(const m of named('SM-RCS-nozzle')){
    const d=norm([1,0,0]).applyQuaternion(m.quaternion)
    near(extent(m,d.toArray()),5.6*inch)
  }
  const alpha=p=>Math.atan2(p.x,p.z)*180/Math.PI
  const angles=named('SM-RCS-quad').map(m=>{
    near(xa(m.position.clone().divideScalar(0.60)),958.97)
    return (alpha(m.position)+7.25+361)%360
  }).sort((a,b)=>a-b)
  angles.forEach((a,i)=>near(a,1+90*i))
  // Independent limits in inches. Table 4.1-1 locates propellant
  // centroids across the vehicle. Figure 2-8 gives axial tank limits.
  const main=[
    ['fuel-storage',-14.8,-47.8,22.50,832.33,986.88],
    ['fuel-sump',-48.3,-6.6,25.50,832.11,985.99],
    ['oxidizer-storage',14.8,47.8,22.50,832.33,986.88],
    ['oxidizer-sump',48.3,6.6,25.50,832.11,985.99],
  ]
  const radialBeams=[12.75,62.75,132.75,192.75,242.75,312.75]
  for(const [name,y,z,r,a,b] of main){
    const vessel=box(name),c=vessel.getCenter(new THREE.Vector3())
    near(c.x/inch,y)
    near(-c.z/inch,z)
    near(xa(vessel.min),a)
    near(xa(vessel.max),b)
    near(size(name).x/inch,2*r)
    // Test every triangle, not just its vertices, against the capsule
    // swept by the radius of the two end domes. A separating plane
    // at each triangle gives a lower bound on the distance to the axis.
    const axis=new THREE.Line3(new THREE.Vector3(y*inch,(a+r-1000)*inch,-z*inch),
      new THREE.Vector3(y*inch,(b-r-1000)*inch,-z*inch))
    const other=named(/^(RCS-(primary-fuel|secondary-fuel|oxidizer|helium)|SM-aft-shield|radial-beam|annular-bulkhead|central-tunnel|cryogenic-.+|fuel-cell)$/)
    verifyClearance(name,axis,r*inch,other,verts)
  }
  count('fuel-cell',3)
  count('SPS-helium',2)
  count('cryogenic-hydrogen',2)
  count('cryogenic-oxygen',2)
  count('RCS-primary-fuel',4)
  count('RCS-secondary-fuel',4)
  count('RCS-oxidizer',8)
  count('RCS-helium',4)
  // Check tanks remain inside the shell and out of all radial dividers.
  for(const m of named(/^(fuel|oxidizer)-(storage|sump)$|^RCS-(primary-fuel|secondary-fuel|oxidizer|helium)$|^(fuel-cell|cryogenic-oxygen|cryogenic-hydrogen)$/)){
    for(const p of verts(m)){
      const radius=Math.hypot(p.x,p.z)
      assert(radius<77*inch && radius>22*inch,m.name)
      for(const beam of radialBeams){
        const dist=radius*Math.abs(Math.sin((alpha(p)-beam)*Math.PI/180))
        assert(dist>0.0105,m.name+' overlaps beam')
      }
    }
  }
}

{
  const {v,meshes,named,count,verts,box,size,extent}=measure('apollo-lm',.68)
  const inch=.0254
  const xe=p=>p.y/inch+72.85
  const center=m=>box(m).getCenter(new THREE.Vector3())
  const axis=(m,dir=[0,1,0])=>norm(dir).transformDirection(m.matrixWorld)
  const span=(m,dir=[1,0,0])=>extent(m,axis(m,dir).toArray())/inch
  assert.match(v.model.review.configuration,/鹰号 LM-5/)
  assert.equal(v.model.stages,2)
  assert.equal(v.model.crewCount,2)
  assert.equal(v.model.parts.length,9)
  assert(v.model.parts.every(p=>v.systems.some(s=>s.name===p.name)))
  assert(named(/./,'crew').every(m=>!m.material.userData.external))
  assert(named(/-tank$/,'engine').every(m=>!m.material.userData.external))
  assert(named('plume-deflector').every(m=>m.userData.partId==='stage-1'))
  count('plume-deflector',4)
  count('interstage-fitting',4)
  count('descent-long-beam',2)
  count('descent-cross-beam',2)
  count('footpad',4)
  count('primary-strut',4)
  count('secondary-strut',8)
  count('gear-downlock',8)
  count('bent-contact-probe',3)
  for(const m of named('bent-contact-probe')) assert(center(m).z<50*inch)
  // TN D-6850 p.6 and Fig.5, 37 in pads. The 31 ft quoted by the
  // Apollo 11 press kit is rounded, not the distance between centres.
  for(const m of named('footpad')){
    const c=center(m)
    near(Math.hypot(c.x,c.z)/inch,167.57)
    near(size(m).x/inch,37)
    near(size(m).z/inch,37)
    near(box(m).min.y,0)
  }
  near(size(meshes).x/inch,372.14)
  near(size(meshes).z/inch,372.14)
  near(size(meshes).y/inch,275)
  near(box(meshes).min.y,0)
  near(box('EVA-monopole').max.y,box(meshes).max.y)
  near(size('EVA-monopole').y/inch,8)
  for(const m of named('EVA-radial')) near(span(m,[0,1,0]),12)
  count('ladder-rung',9)
  count('ladder-rail',2)
  const ladder=named('ladder-rung').map(center).sort((a,b)=>a.y-b.y)
  for(let i=1;i<ladder.length;i++) {
    near(ladder[i].distanceTo(ladder[i-1])/inch,9)
    assert(ladder[i].z<ladder[i-1].z)
  }
  near(size('ladder-rung').x/inch,20)
  near(size('eva-porch').x/inch,32)
  near(size('eva-porch').z/inch,45)
  near(xe(box('eva-porch').max),200)
  near(xe(box('LM-docking-plane').max),312.5)
  near(size('LM-transfer-tunnel').x/inch,32)
  near(size('LM-transfer-tunnel').y/inch,16)
  near(size('front-cabin-pressure-wall').x/inch,92)
  near(size('front-cabin-pressure-wall').z/inch,42)
  near(size('forward-EVA-hatch').x/inch,32)
  near(size('forward-EVA-hatch').y/inch,32)
  count('triangular-forward-window',2)
  count('standing-station',2)
  count('adjustable-armrest',4)
  near(Math.abs(center(named('standing-station')[1]).x-center(named('standing-station')[0]).x)/inch,44)
  assert(center('docking-window').x>0 && center('forward-EVA-hatch').z>0)
  count('EASEP-passive-seismic-case',1)
  count('EASEP-reflector-case',1)
  count('MESA-closed',1)
  count('SEQ-closed',1)
  count('descent-battery',4)
  count('ascent-battery',2)
  assert(center('MESA-closed').x<0&&center('MESA-closed').z>0)
  assert(center('SEQ-closed').x>0&&center('SEQ-closed').z<0)
  count('radar-secondary-stay',4)
  count('S-band-dipole',2)
  for(const [name,diameter] of [['rendezvous-radar',24],['radar-secondary',4.65],['steerable-S-band',26]]) {
    count(name,1)
    near(span(named(name)[0]),diameter)
  }
  // The two nozzles have different diameters, lengths and thrust regimes.
  for(const [type,diameter,length] of [['DPS',63,95],['APS',31,47]]){
    near(size(type+'-bell').x/inch,diameter)
    near((box(type+'-injector').max.y-box(type+'-bell').min.y)/inch,length)
  }
  near(box('DPS-bell').min.y/inch,18.48)
  assert(box('DPS-injector').max.y<box('APS-bell').min.y)
  // Operational Data Book III, Fig. 2-13. Measure centrelines at the
  // apertures so that swapping the smaller and larger offsets is detected.
  count('RCS-quad',4)
  count('RCS-jet',16)
  const clusters=new Map()
  for(const m of named('RCS-jet')){
    const c=center(m),d=axis(m)
    near(span(m),5.75)
    const key=[Math.sign(c.x),Math.sign(c.z)].join(',')
    const dirs=clusters.get(key)??new Set()
    if(Math.abs(d.y)>.999){
      near(Math.abs(c.x)/inch,66.1)
      near(Math.abs(c.z)/inch,66.1)
      dirs.add(d.y>0?'up':'down')
    }else{
      near(xe(c),254)
      const alongX=Math.abs(d.x)>.999
      near(Math.abs(alongX?c.z:c.x)/inch,61.5)
      assert(c.dot(d)>0)
      dirs.add(alongX?'x':'z')
    }
    clusters.set(key,dirs)
  }
  assert.equal(clusters.size,4)
  for(const dirs of clusters.values()) assert.equal(dirs.size,4)
  // Fig. 2-14 is explicitly LM-8. Check this declared placement proxy,
  // not a claim to have measured every tank aboard LM-5.
  count('DPS-fuel-tank',2)
  count('DPS-oxidizer-tank',2)
  for(const m of named(/^DPS-.*-tank$/)){
    const c=center(m)
    near(Math.hypot(c.x,c.z)/inch,54)
    near(xe(c),160.23)
    near(size(m).x/inch,51)
    near(size(m).y/inch,70.3)
  }
  near(center('APS-fuel-tank').x/inch,71.3)
  near(center('APS-oxidizer-tank').x/inch,-44.5)
  near(size('ascent-tank-shield').x/inch,169)
  for(const m of named(/^RCS-(fuel|oxidizer)$/)){
    const c=center(m)
    near(Math.abs(c.x)/inch,44.5)
    near(Math.abs(c.z)/inch,14.5)
    assert.equal(c.x*c.z<0,m.name==='RCS-fuel')
  }
  const bounds=new Map(meshes.map(m=>[m,box(m)]))
  const tanks=named(/^(APS-(fuel-tank|oxidizer-tank|helium)|DPS-(fuel-tank|oxidizer-tank|helium)|descent-oxygen|descent-water|ascent-water|RCS-(fuel|oxidizer))$/)
  assert.equal(tanks.length,17)
  for(const m of tanks){
    const bb=bounds.get(m),c=center(m)
    const r=size(m).x/2,h=Math.max(0,size(m).y/2-r)
    const line=new THREE.Line3(new THREE.Vector3(c.x,c.y-h,c.z),new THREE.Vector3(c.x,c.y+h,c.z))
    const others=meshes.filter(u=>u!==m&&bounds.get(u).intersectsBox(bb))
    // Contact at feed stubs is allowed to within 2 μm of numerical error.
    if(others.length) verifyClearance(m.name,line,r,others,verts,2e-6)
  }
}
