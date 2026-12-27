import * as THREE from 'three'
import type {ModelBuilderContext} from './modelTypes'
import {hardware, vec} from './missionHardware'

// JPL arrival press kit, printed pages 25–32 and 2002 deployment report.
// +X is the deployed GRS boom. The 1.3 m HGA and the sensor at the end
// of the 6 m lattice are independent structures with different functions.
export function buildOdyssey(c:ModelBuilderContext){
  if(c.vehicle.id!=='odyssey')return false
  const {group,box,mesh,cylinder,detailRod,DARK,SILVER,GOLD}=c
  const {panel,reflector,lens}=hardware(c)
  const bus=group('bus',vec(-.5,.95,-.9))
  box(bus,[1.38,1.12,1.18],[0,0,0],'#caa566',true)
  box(bus,[.56,.94,1.29],[-.441,-.06,.104],'#ba8b42',true)
  for(const y of [-.581,.581])box(bus,[1.536,.045,1.33],[0,y,0],SILVER,true)
  for(const y of [-.49,-.19,.202,.5])box(bus,[.81,.011,.018],[.23,y,.591],'#ebc78a',true)
  for(const z of [-.49,.44])for(const x of [-.66,.65])detailRod(bus,[x,-.58,z],[x,.583,z],.028,DARK,true)
  for(const z of [-.24,.204])lens(bus,[.782,.419,z],.087,.221,[1,.18,0])
  const wing=group('solar',vec(-.56,.4,-1.64))
  detailRod(wing,[-.31,0,-.57],[-.31,.2,-1.29],.063,SILVER)
  const tilt=new THREE.Euler(1.18,0,0)
  for(const i of [-1,0,1]){
    const x=i*1.932-.31
    panel(wing,[x,.24,-1.264],1.836,1.234,{rotation:tilt,cols:16,rows:10,near:i===1?.176:0,far:i===-1?.176:0})
  }
  for(const x of [-1.276,.656])for (const y of [-.29,.29])box(wing,[.154,.076,.073],[x,.24+y,-1.264+Math.tan(1.18-Math.PI/2)*y],GOLD)
  const hga=group('hga',vec(-1.25,.911,.43))
  detailRod(hga,[-.56,.311,.38],[-.982,1.35,.41],.049,DARK)
  detailRod(hga,[-.982,1.35,.41],[-.767,1.35,.554],.071,SILVER)
  reflector(hga,[-.767,1.35,.554],.65,[.94,.22,.65],'#e1e2dc')
  const arm=group('lattice',vec(1,.2,0))
  const start=.78, end=start+6
  detailRod(arm,[.678,.118,.06],[1.046,.118,.06],.142,DARK)
  detailRod(arm,[.712,.118,.06],[.796,.118,.06],.22,SILVER)
  const corners=[[-.09,-.114],[-.09,.114],[.12,0]]
  for(let j=0;j<3;j++){
    const [a,b]=corners[j],[d,e]=corners[(j+1)%3]
    detailRod(arm,[start,.118+a,.06+b],[end,.118+a,.06+b],.019,SILVER)
    for(let k=0;k<20;k++){
      const x=start+.3*k
      detailRod(arm,[x,.118+a,.06+b],[x+.3,.118+d,.06+e],.009,'#9fb1bf')
      if(k%2===0)detailRod(arm,[x+.3,.118+a,.06+b],[x,.118+d,.06+e],.008,DARK)
    }
  }
  const head=group('sensor',vec(1.775,.48,.35))
  detailRod(head,[end-.04,.118,.06],[end+.371,.118,.06],.168,GOLD)
  for(const side of [-1,1]){
    const rad=cylinder(head,.274,.039,[end+.19,.118+side*.22,.06],SILVER)
    rad.rotation.z=-side*.62
  }
  const cap=mesh(head,new THREE.CylinderGeometry(.214,.182,.115,40),DARK,[end+.437,.118,.06])
  cap.rotation.z=-Math.PI/2
  lens(head,[end+.495,.118,.06],.103,.052,[1,0,0],GOLD)
  const themis=group('themis',vec(.4,-1.378,.456))
  box(themis,[.59,.32,.46],[.246,-.751,.29],GOLD)
  lens(themis,[.39,-.947,.362],.133,.241,[0,-1,0])
  box(themis,[.17,.056,.14],[.084,-.93,.232],DARK)
  const neutrons=group('neutrons',vec(1.04,-.653,.976))
  for(const x of [.172,.406,.64])cylinder(neutrons,.106,.58,[x,-.224,.738],SILVER)
  box(neutrons,[.514,.187,.373],[.564,-.574,-.453],'#897553')
  const av=group('wheels',vec(-.58,-.462,1.295))
  for(let i=0;i<4;i++){
    const a=Math.PI/4+Math.PI/2*i
    const wheel=cylinder(av,.166,.157,[.432*Math.cos(a),.05,.432*Math.sin(a)],DARK)
    wheel.quaternion.setFromUnitVectors(vec(0,1,0),vec(Math.cos(a),.78,Math.sin(a)).normalize())
    wheel.add(cylinder(av,.126,.017,[0,.081,0],SILVER))
  }
  const comm=group('uhf',vec(-.94,-1,.31))
  detailRod(comm,[-.369,-.558,.151],[-.369,-.976,.151],.029,DARK)
  for(const y of [-.791,-.926])for(const a of [0,Math.PI/2]){
    detailRod(comm,[-.369-.16*Math.cos(a),y,.151-.16*Math.sin(a)],[-.369+.16*Math.cos(a),y,.151+.16*Math.sin(a)],.016,SILVER)
  }
  return true
}
