import assert from 'node:assert/strict'
import * as THREE from 'three'
import { near, verifyVessels, measure } from './crew-model-checks.mjs'

{
  const model=measure('gemini',1.23)
  const {v,meshes,count,named,size,verts,box}=model
  assert.match(v.model.review.configuration,/Gemini VIII.*1966.*5003/)
  const inch=.0254,z=y=>103.44+y/inch
  const stations=(name,start,end)=>{
    const b=box(name)
    near(z(b.min.y),start,.0001)
    near(z(b.max.y),end,.0001)
  }
  // SEDR 300 II, figs 2-3/4. The launch datum Z13.44 and the nose
  // fairing have both gone. The protruding UHF antenna is separate.
  stations('equipment-shell',14.94,66.74)
  stations('retro-shell',66.74,103.44)
  stations('cabin-cone',103.44,173.97)
  stations('RCS-barrel',173.97,191.97)
  stations('R-and-R',191.97,233.97)
  near(size(meshes.filter(m=>!m.name.startsWith('UHF-'))).y,219.03*inch)
  near(size(meshes).y,219.03*inch+.2595)
  near(size('equipment-shell').x,(120-1.5*31.7/90)*inch)
  near(size('cabin-cone').x,90*inch)
  near(size('Gemini-shield').x,90*inch)
  const centre=new THREE.Vector3(0,Math.sqrt(144**2-45**2)*inch,0)
  for(const p of verts('Gemini-shield'))near(p.distanceTo(centre),144*inch)
  near(size('RCS-barrel').x,38.66*inch)
  near(size('capture-rim').x,32.30*inch)
  count('window',2)
  count('pilot-hatch',2)
  count('ejection-seat',2)
  count('latch-receptacle',3)
  count('docking-index-bar',1)
  count('radar-Tx',1)
  count('radar-Rx',3)
  count('main-chute',1)
  count('retaining-strap',3)
  count('retro-motor',4)
  count('retro-nozzle',4)
  count('fuel-cell-section',2)
  count('fuel-cell-stack',6)
  count('OAMS-reserve',1)
  count('EVA-handrail',2)
  count('support-pack',1)
  const pack=size('support-pack')
  near(pack.x,21*inch)
  near(pack.y,17*inch)
  near(pack.z,26*inch)
  // MSC-G-R-66-4 figs 3.1-5 and 3.1-6. No. 8 of the OAMS is
  // independent of A8 and B8 in the two re-entry rings.
  for(let i=1;i<=16;i++){
    const name='OAMS-'+String(i).padStart(2,'0')
    count(name,1,i===8?'oams-8':'propulsion')
    const y=box(name).getCenter(new THREE.Vector3()).y
    assert(i<=10?z(y)<66.74:z(y)>66.74)
  }
  for(const ring of ['A','B'])for(let j=1;j<=8;j++)count('RCS-'+ring+j,1,'rcs')
  const tanks=named(/^RCS-(fuel|oxidizer|pressurant)$|^OAMS-(fuel|oxidizer|pressurant|reserve)$|^cryogenic-(oxygen|hydrogen)$/)
  assert.equal(tanks.length,15)
  verifyVessels(model,tanks)
}

{
  const model=measure('mercury',1.79)
  const {v,count,named,verts,size,box,meshes}=model
  assert.match(v.model.review.configuration,/Mercury-Atlas 6.*Friendship 7/)
  assert.equal(v.model.crewCount,1)
  const inch=.0254,z=p=>p/inch+104.50
  near(z(box('centre-fastener').min.y),77.5)
  near(z(box('Mercury-cone').min.y),104.50)
  near(z(box('Mercury-cone').max.y),161.71,.0001)
  near(z(box('recovery-cylinder').max.y),184.57,.0001)
  near(z(box('antenna-fairing').max.y),209.07,.0001)
  near(size('MA6-heat-shield').x,74.5*inch)
  near(size('recovery-cylinder').x,32*inch)
  near(size('dielectric-window').y,8*inch)
  near(size(named(/^(centre-fastener|antenna-fairing)$/)).y,131.57*inch)
  near(size(meshes).y,131.57*inch+.100)
  const centre=new THREE.Vector3(0,Math.sqrt(80**2-37.25**2)*inch,0)
  for(const p of verts('MA6-heat-shield'))near(p.distanceTo(centre),80*inch)
  count('forebody-vent',12)
  count('main-parachute',1)
  count('reserve-parachute',1)
  count('drogue-cartridge',1)
  count('horizon-scanner',2)
  count('entrance-hatch',1)
  count('outer-window',1)
  count('moulded-couch',1)
  count('scope-screen',1)
  count('objective-cartridge',1)
  const [scope]=named('objective-cartridge')
  const axis=new THREE.Vector3(0,1,0).applyQuaternion(scope.getWorldQuaternion(new THREE.Quaternion()))
  near(axis.y,Math.sin(14.5*Math.PI/180))
  near(axis.z,-Math.cos(14.5*Math.PI/180))
  count('posigrade',3)
  count('retro-bell',3)
  count('retro-cover',3)
  count('retention-strap',3)
  count('auto-peroxide',1)
  count('manual-peroxide',1)
  for(const role of ['pitch','yaw','roll']){
    count('auto-'+role,4)
    count('manual-'+role,2)
  }
  count('helium-supply',2)
  for(const m of named('helium-supply')){
    const radius=size(m).x/(2*inch)
    near(4*Math.PI*radius**3/3,265,.001)
  }
  verifyVessels(model,named('helium-supply'))
}
