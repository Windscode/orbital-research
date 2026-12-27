import { buildVehicleModel as buildMirFixture } from './model-workshop.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { loadTypeScript } from './load-typescript.mjs'
import { near, verifyClearance, verifyVessels, measure } from './crew-model-checks.mjs'

{
  const model=measure('vostok-1',1.31)
  const {v,named,count,verts,size,box,meshes}=model
  assert.match(v.model.review.configuration,/3КА.*№ 3/)
  assert.equal(v.model.crewCount,1)
  // Cited body reference lines, excluding individual ports and antennas.
  const body=named(/^(pole-closure|TDU-1-bell)$/)
  near(size(body).y,4.30)
  near(size('equipment-shell').x,2.43)
  near(size('flange-lip').x,2.50)
  near(box('concave-bulkhead').max.y-box('TDU-1-bell').min.y,2.25)
  const outside=verts(/^3KA-spherical-/)
  for(const p of outside)near(p.length(),1.15)
  const inner=verts(/^3KA-pressure-wall$/)
  for(const p of inner)near(p.length(),1.075+.035*p.y/p.length(),.0006)
  for(const m of meshes.filter(m=>['vzor','recovery','avionics'].includes(m.userData.partId)&&!m.material.userData.external)){
    for(const p of verts(m))assert.ok(p.length()<1.075+.035*p.y/p.length(),m.name+' outside cabin')
  }
  for(const n of ['ejection-cover','parachute-cover','technical-cover','entry-port',
    'side-light','vzor-outer-glass','capsule-parachute-bin','mechanical-globe','attitude-stick',
    'ejection-frame','main-personal-pack','reserve-personal-pack'])count(n,1)
  count('TV-camera',2)
  count('hatch-reveal',3)
  const normals=['technical-cover','parachute-cover','ejection-cover'].map(n=>{
    const q=named(n)[0].getWorldQuaternion(new THREE.Quaternion())
    return new THREE.Vector3(0,1,0).applyQuaternion(q)
  })
  named('hatch-reveal').forEach((m,i)=>{
    for(const p of verts(m))near(p.clone().cross(normals[i]).length(),.5)
  })
  // The maximum projection of this rigid, empty seat lies at a vertex.
  // Test every face of the fixed hardware around its path after cover
  // release. This says nothing about the pilot or aerodynamic clearance.
  const axis=normals[2],sled=meshes.filter(m=>m.parent.name==='ejection-sled')
  const reach=Math.max(...verts(sled).map(p=>p.clone().cross(axis).length()))
  assert.ok(reach>.40&&reach<.42)
  const path=new THREE.Line3(axis.clone().multiplyScalar(.771),axis.clone().multiplyScalar(2))
  const removed=m=>m.parent.name==='hatch-1'||m.userData.partId==='crew'&&['entry-port','port-frame','retainer'].includes(m.name)
  verifyClearance('seat at open hatch',path,reach,meshes.filter(m=>!removed(m)&&!sled.includes(m)),verts)
  count('pressure-bottle',16)
  count('TDU-pressurant',2)
  verifyVessels(model,named(/^(pressure-bottle|TDU-pressurant)$/))
  count('primary-cold',8)
  count('backup-cold',8)
  count('TDU-toroid',2)
  count('TDU-pitch',2)
  count('TDU-yaw',2)
  count('TDU-roll',4)
  count('preignition-seal',1)
  near(size('TDU-chamber').x,.145)
  near(size('TDU-chamber').y,.280)
  near(size('TDU-1-bell').x,.269)
  near(size('TDU-1-bell').y,.420)
  near(Math.min(...verts('TDU-1-bell').map(p=>Math.hypot(p.x,p.z))),.027)
  count('command-loop',4)
  count('Tral-loop',4)
  count('Signal-whip',2)
  count('VHF-dipole',1)
  count('Zarya-element',4)
}

{
  const model=measure('soyuz',.775)
  const {v,count,named,verts,size,box,meshes}=model
  assert.match(v.model.review.configuration,/MS-18.*2021/)
  const value=title=>v.publicData.find(d=>d.parameter===title)
  assert.match(value('最早的无人试飞').value,/1966-11-28.*133/)
  assert.match(value('系列首次载人发射').value,/1967-04-23/)
  assert.match(value('画面时刻').value,/2021-04-09.*晨曦/)
  const minutes=title=>{
    const [_,date,h,m]=value(title).value.match(/(\d{4}-\d\d-\d\d) (\d\d):(\d\d) UTC/)
    return (Date.parse(date+'T00:00:00Z')/60000)+Number(h)*60+Number(m)
  }
  assert.match(value('MS-18 离开原对接口').value,/2021-09-28.*晨曦/)
  assert.match(value('MS-18 转泊').value,/2021-09-28.*科学号/)
  assert.equal(minutes('MS-18 转泊')-minutes('MS-18 离开原对接口'),43)
  assert.equal(minutes('MS-18 转泊'),Date.UTC(2021,8,28,13,4)/60000)
  assert.equal(minutes('MS-18 返回'),Date.UTC(2021,9,17,4,35)/60000)
  assert.match(value('离轨与分舱').value,/完成离轨制动后.*与返回舱分离/)
  assert.match(value('近年任务的对接口').value,/2026-07-14.*MS-29.*Prichal/)
  assert.match(v.inference.find(q=>q.stage==='derived').method,/08:21 EDT.*09:04 EDT.*43 分钟/)
  assert.match(v.history.join(''),/完成离轨制动.*三舱分开.*大气中烧毁/)
  const catalog=JSON.parse(readFileSync('public/models/index.json','utf8'))
  assert.deepEqual(catalog.models.find(q=>q.id==='soyuz').sources,v.sources)
  const glb=readFileSync('public/models/soyuz.glb')
  const tree=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString('utf8'))
  const exported=tree.nodes.find(q=>q.extras?.vehicleId==='soyuz').extras
  assert.deepEqual(exported.provenance,[...v.sources,...v.model.review.sources])
  assert.deepEqual(exported.modelMetadata,v.model)
  assert.equal(v.model.crewCount,3)
  assert.equal(v.model.solarPanels,2)
  near(size('solar-hinges').x,10.6)
  near(size(meshes).x,10.6)
  const plane=box('docking-SSVP-plane').max.y
  const bottom=box('service-aft-ring').min.y
  near(plane-bottom,7.20)
  near(plane-box('body-BO').min.y,2.60)
  near(box('crew-SA-shell').max.y-box('crew-heat-shield').min.y,2.10)
  near(box('service-service-wrap').max.y-bottom,2.50)
  near(box('docking-probe-head').max.y-plane,.58)
  near(size('service-aft-ring').x,2.70)
  near(size('crew-SA-shell').x,2.17)
  const bore=mesh=>Math.min(...verts(mesh).map(p=>Math.hypot(p.x,p.z)))*2
  near(bore('docking-SSVP-plane'),.80)
  near(bore('crew-BO-SA-interface'),.70)
  count(/^docking-lock-/,8)
  count(/^kurs-Kurs-reflector-/,2)
  count('kurs-AO-753A',1)
  count('crew-VSK-optics',1)
  count('propulsion-SKD-bell',1)
  count(/^dpo-DPO-B-A-/,14)
  count(/^dpo-DPO-B-B-/,14)
  count(/^dpo-DPO-B-.*-aft$/,8)
  count(/^dpo-DPO-M-/,0)
  count(/^recovery-peroxide-\d/,8)
  count(/^recovery-touchdown-/,6)
  count('recovery-main-chute',1)
  count('recovery-reserve-chute',1)
  count(/^cabin-Kazbek-/,3)
  count(/^propulsion-propellant-tank-/,4)
  verifyVessels(model,named(/^propulsion-propellant-tank-/))
  // The MS-18 approach photo shows four framed sections on each side.
  const wing=verts('solar-array-cell')
  const cuts=[...new Set(wing.map(p=>p.x.toFixed(4)))].map(Number).sort((a,b)=>a-b)
  assert.equal(cuts.length,16)
  for(let i=0;i<8;i++)assert.ok(cuts[2*i+1]-cuts[2*i]>.98)
  for(const x of cuts)near(cuts.at(-1-cuts.indexOf(x)),-x)
  // Revolved station offsets allow a vertex-level containment bound.
  const outline=verts('crew-SA-shell').slice(0,11)
  for(const p of verts(/^cabin-|^recovery-(main|reserve)-chute$/)){
    const i=outline.findIndex(q=>q.y>=p.y)
    assert.ok(i>0)
    const q=outline[i],a=outline[i-1]
    const maxR=a.z+(q.z-a.z)*(p.y-a.y)/(q.y-a.y)
    assert.ok(Math.hypot(p.x,p.z)<maxR-.039,'descent compartment fit')
  }
}

{
  const {v,meshes,named,count,verts,box,size,extent}=measure('mir',.171)
  const groups=id=>named(/./,id)
  assert.match(v.model.review.configuration,/1996 年 8 月 19 日.*TM-23.*TM-24/)
  assert.equal(v.model.parts.length,14)
  assert.equal(v.model.solarPanels,16)
  assert(meshes.length<550,'batch small fittings by module')
  assert(meshes.reduce((n,m)=>n+m.geometry.attributes.position.count,0)<300000)
  // Display coordinates = (-X, Z, Y) in the Mir frame of NASA TM-107502
  // fig.2. Check the node and all four mating faces after rotation.
  const fwd=1.45,aft=-17.48
  const ends=[
    ['instruments','y',1], ['kvant-2','z',1],
    ['kristall','y',-1], ['spektr','z',-1],
  ]
  for(const [i,[id,axis,sign]] of ends.entries()) {
    const nearEnd=sign>0?'min':'max',farEnd=sign>0?'max':'min'
    const passive=box('docking-radial-'+i+'-face')
    const active=box(id+'-docking-flange')
    near(sign*passive[farEnd][axis],fwd)
    near(sign*active[nearEnd][axis],fwd)
    near(sign*box(groups(id))[nearEnd][axis],fwd)
    for(const other of ['x','y','z'].filter(a=>a!==axis)){
      for(const b of [active,passive]){
        near(b.min[other],-.65)
        near(b.max[other],.65)
      }
    }
  }
  // A complete pressure sphere would accidentally plug the ports.
  for(const p of verts('docking-spherical-hub')){
    near(p.length(),1.223)
    assert(Math.hypot(p.y,p.z)>.68&&Math.hypot(p.x,p.z)>.68&&Math.hypot(p.x,p.y)>.68)
  }
  near(box('docking-forward-face').max.x,fwd)
  near(box('body-aft-interface').min.x,fwd-13.13)
  near(box('kvant-front').max.x,fwd-13.13)
  near(box('kvant-aft-face').min.x,aft)
  near(box('kvant-front').max.x-aft,5.8)
  near(size('body-working-hull').y,4.15)
  near(size('kvant-hull').z,4.15)
  near(size(/^solar-core-(left|right)-frame$/).y,29.73)
  near(size(/^kvant-2-(left|right)-frame$/).y,24)
  near(size('kvant-2-EVA-hatch').x,1)
  near(box('kvant-2-hatch-handle').max.z-fwd,13.73,.003)
  near(box('instruments-outer-bay').max.y-fwd,12)
  near(-box('spektr-unpressurized').min.z-fwd,14.4)
  near(size('spektr-unpressurized').z,5.6)
  count(/^spektr-(inner|V)-[RL]-frame$/,4)
  count('instruments-Travers-mesh',1)
  count(/^instruments-.*-frame$/,1)
  count(/^instruments-.*-(drive|blue)$/,0)
  near(-box('kristall-axial-APAS').min.y-fwd,13.73)
  near(box('shuttle-dock-station-APAS').max.y,box('kristall-axial-APAS').min.y)
  near(size(/^shuttle-dock-(station|shuttle)-APAS$/).y,4.70)
  near(size('shuttle-dock-sleeve').x,2.2)
  count('shuttle-dock-spare-array',1)
  assert.equal(verts('kristall-partial-folds').length,13*4)
  assert.equal(verts('kristall-partial-deployed').length,15*4)
  assert.equal(verts('kvant-relocated-deployed').length,28*4)
  // The 11 degree lean is toward Mir -X, hence a positive display X.
  const lean=11*Math.PI/180
  near(extent('propulsion-Sofora',[Math.sin(lean),0,Math.cos(lean)]),14.5,.023)
  near(size('propulsion-Rapana').z,5,.03)
  near(size('propulsion-Strombus').z,5.9,.03)
  assert(box('propulsion-Rapana').min.z>2&&box('propulsion-Strombus').max.z< -2)
  for(const p of verts(groups('crew'))){
    const y=fwd-p.x
    assert(y>3.52&&y<10.293)
    const radius=1.45+Math.max(0,Math.min(.625,y-6.876))
    assert(Math.hypot(p.y,p.z)<radius,'base-block cabin fit')
  }
  assert(groups('crew').every(m=>m.userData.layer==='internal'))

  // TM-107502 pp.2 and 7, figures 3–4. Each PPM occupies a single
  // quad. Fit from the vertices instead of assuming the fold angles.
  const frame=size('mcsa-frame')
  near(frame.x,2.7)
  near(frame.y,18)
  const panels=verts('mcsa-PPM')
  assert.equal(panels.length,42*2*4)
  for(let i=0;i<panels.length;i+=4){
    near(panels[i].distanceTo(panels[i+1]),1.288)
    const dir=panels[i+3].clone().sub(panels[i])
    near(dir.length(),.428)
    if(i>=8){
      const prev=panels[i-5].clone().sub(panels[i-8])
      near(THREE.MathUtils.radToDeg(dir.angleTo(prev)),14,.0003)
      near(panels[i-5].distanceTo(panels[i]),0)
    }
  }
  count(/^mcsa-GS-\d+$/,12)
  const may=verts('mcsa-cable-May')
  const december=verts('mcsa-cable-December')
  const covered=(mark,y)=>{
    for(let i=0;i<mark.length;i+=24) {
      const bb=new THREE.Box3().setFromPoints(mark.slice(i,i+24))
      if(y>=bb.min.y&&y<=bb.max.y)return true
    }
    return false
  }
  let total=0,connected=0,segments=0
  for(const [i,n] of [3,4,4,4,4,4,4,3,3,3,3,3].entries()){
    const name='mcsa-GS-'+(i+1)
    const cells=verts(name).length/4
    assert.equal(cells,n*2*80)
    total+=cells
    for(let j=0;j<n;j++,segments++){
      const y=(panels[segments*8].y+panels[segments*8+3].y)*.5
      const first=segments<7||segments>=30
      const b=box(name)
      assert(b.min.y<y&&y<b.max.y)
      assert.equal(covered(may,y),first)
      assert.equal(covered(december,y),!first)
      if(first)connected+=2
    }
  }
  assert.equal(total,6720)
  assert.equal(segments,42)
  assert.equal(connected,38)
  assert.equal(verts('mcsa-diodes').length,84*8*4)
  assert.equal(verts('mcsa-RTD').length,4*24)

  // No artificial flying probe in either docked visitor. Confirm
  // nominal ring-to-plane lengths and no intrusion into the station.
  for(const [id,station,sign] of [['tm23',aft,-1],['tm24',fwd,1]]) {
    const port=box(id+'-SSVP-plane')
    const inward=sign>0?'min':'max',outward=sign>0?'max':'min'
    near(port[inward].x,station)
    near(port.min.y,-.65)
    near(port.max.y,.65)
    near(port.min.z,-.65)
    near(port.max.z,.65)
    near(box(groups(id))[inward].x,station)
    near(sign*(box(id+'-aft-ring')[outward].x-station),6.98)
    near(size(id+'-aft-ring').z,2.72)
    near(size(groups(id)).y,10.60)
    count(/-DPO-B-/,14,id)
    count(/-DPO-M-/,12,id)
    count(/-Kurs-reflector-/,2,id)
    count(/-AO-753A|-probe-head|-capture-rod/,0,id)
  }
  near(size(/^tm(23|24)-aft-ring$/).x,32.89)
  const {setMirConfiguration,mirRemoved}=loadTypeScript('src/crew/mirConfiguration.ts')
  const {flightConfigurations}=loadTypeScript('src/flightConfigurations.ts')
  const model=buildMirFixture(v,new THREE.Plane())
  const before=model.parts.map(p=>p.group.matrix.clone())
  const modes=flightConfigurations.mir.modes
  assert.equal(modes[0].key,'handover')
  const hidden={handover:[],tm23:['tm24'],tm24:['tm23']}
  const userHidden=model.parts.find(p=>p.id==='crew')
  userHidden.group.visible=false
  for(const key of ['tm23','handover','tm24','tm23','tm24','handover']){
    assert.deepEqual(mirRemoved(key),hidden[key])
    assert.deepEqual(modes.find(m=>m.key===key).removed,hidden[key])
    setMirConfiguration(model,key)
    model.parts.forEach(({id,group},i)=>{
      group.updateMatrix()
      assert(group.matrix.equals(before[i]),'mode changed a docking transform')
      assert.equal(group.visible,id!=='crew'&&!hidden[key].includes(id),id+' in '+key)
    })
  }
}
