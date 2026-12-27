import type { ModelBuilderContext, Point3 as P } from '../modelTypes'
import { Part, X, Y, Z, move, unit, reference, cross, zero, type Profile } from '../modelDetail'
import { alloy, amber, bronze, carbon, ceramic, cream, dark, slate } from './geometry'

// Both reflectors are schematic sections of revolution. Only their nominal
// outside diameters are constrained. No RF prescription is claimed for the
// depth, support legs, feed illumination or the secondary on the HGA.
export function communications(c:ModelBuilderContext) {
  const p=new Part('antenna',[.25,1.45,.13])
  const support=p.add('backplane',slate)
  const rear=p.add('rear-truss',carbon)
  const mirror=p.add('primary',ceramic)
  const rim=p.add('edge',alloy)
  const legs=p.add('tripod',bronze)
  const feed=p.add('feed',amber)
  const shade=p.add('secondary',cream)
  const seat=p.add('feed-stops',dark)
  const z=1.682,y=1.524
  const v:P=[0,y,z]
  const r=1.25, depth=.337
  const radial=(a:number,t:number,h:number):P=>[t*Math.cos(a),h,z+t*Math.sin(a)]
  const bowl:Profile=[]
  for(let i=0;i<=28;i++)bowl.push([r*i/28,depth*(i/28)**2])
  mirror.lathe(bowl,v,Y,96)
  rear.lathe(bowl.map(([rr,h])=>[rr*.999,h-.019]),v,Y,80)
  rim.lathe([[r-.014,depth-.025],[r,depth-.025],[r,depth+.001],
    [r-.014,depth+.001],[r-.014,depth-.025]],v,Y,96)
  support.tube([0,1.194,z],[0,y-.015,z],.427,.342,36)
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6
    const b=radial(a,.933,y+.148)
    rear.tube(radial(a,.309,y-.083),b,.034,.019)
    rear.tube(b,radial(a,1.188,y+.267),.018)
    if(i%2===1) {
      const foot=radial(a,.816,1.204)
      support.tube(foot,b,.036,.022)
      support.tube(foot,radial(a,.316,y-.079),.029)
    }
  }
  // Concentric flanges and aperture contrast remain visible in axial view.
  seat.tube(v,move(v,Y,.057),.216,.172,44)
  feed.lathe([[.151,.044],[.111,.078],[.067,.09],[.054,.178],[.098,.266],
    [.091,.271],[.051,.193],[.051,.114]],v,Y,56)
  seat.tube(move(v,Y,.091),move(v,Y,.168),.053)
  const secondary=move(v,Y,.928)
  shade.lathe([[0,-.054],[.067,-.041],[.126,-.013],[.17,.021],[.17,.04],
    [.145,.054],[0,.086]],secondary,Y,48)
  seat.tube(move(secondary,Y,.026),move(secondary,Y,.043),.174,.174,48)
  for(let i=0;i<3;i++) {
    const a=(i+.25)*2*Math.PI/3
    const top=radial(a,.134,y+.954)
    const foot=radial(a,1.16,y+.284)
    legs.tube(foot,top,.019,.013,12)
    feed.tube(foot,move(foot,Y,.036),.044,.033,14)
    support.tube(top,move(top,Y,.046),.021)
  }
  p.finish(c,1)

  // MGAMA is on the -Xsc / -Ysc / +Zsc corner. Azimuth/elevation and
  // arm length represent one free pose, not a time-tagged commanded attitude.
  const m=new Part('mga',[-1.12,.55,.79])
  const fork=m.add('two-axis-fork',slate)
  const bearing=m.add('bearings',amber),shell=m.add('reflector',cream)
  const main=m.add('boom',carbon),trim=m.add('mount',alloy)
  const a:P=[-.903,1.087,3.382],b:P=[-.903,1.087,3.589]
  const axis=unit(zero,[-.88,.48,0])
  const tip=move(b,axis,1.286)
  fork.tube(a,b,.108,.067,24)
  bearing.tube(move(a,Z,.079),move(a,Z,.116),.111,.111,24)
  main.tube(b,tip,.044)
  for(const t of [0,.13,.92,1.13])trim.tube(move(b,axis,t),move(b,axis,t+.052),.056)
  const side=cross(Z,axis)
  const face=unit(zero,[.17,.89,.42])
  const u=cross(face,X),w=cross(u,face)
  const center=move(tip,face,.17)
  const at=reference(center,u,w,face)
  fork.tube(move(tip,side,-.094),move(tip,side,.094),.064,.064,20)
  bearing.tube(tip,center,.063,.127,20)
  shell.lathe([[0,0],[.067,.006],[.124,.017],[.19,.044],[.25,.075],
    [.25,.086],[.19,.055],[.124,.028],[.067,.017],[0,.011]],center,face,52)
  for(let i=0;i<3;i++) {
    const a=i*2*Math.PI/3
    trim.tube(at(.217*Math.cos(a),.217*Math.sin(a),.067),at(0,0,.191),.004)
  }
  bearing.tube(at(0,0,.174),at(0,0,.229),.032,.024)
  m.finish(c,1)
}
