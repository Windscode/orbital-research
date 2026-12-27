import { X, Y, Z, step, vec, type Assembly, type Context, type P } from '../modelAssembly'
import { alloy, carbon, iron, nozzle, range, sides, silver } from './structure'
import { graphite, ivory, lunarPart, pewter, station as p } from './lunarStructure'
import { buildAscent } from './eagleCabin'
import { buildDescent } from './lunarDescent'

function jets(a:Assembly) {
  // Fig. 2-13, operational data book. 66.1 in moment arms for the
  // vertical pair and 61.5 in on the transverse pair, not a radial cross.
  for(const x of sides) for(const z of sides){
    const centre=p(x*66.1,254,z*66.1)
    a.box('RCS-quad',[12,14,12],p(x*63,254,z*63),pewter)
    a.box('RCS-base',[11.6,13.8,13],p(x*56,254,z*56),graphite).rotation.y=x*z*Math.PI/4
    a.strut('RCS-boom',p(x*37,254,z*37),centre,3.6,graphite)
    const locations:[P,P][]=[
      [centre,[0,1,0]],[centre,[0,-1,0]],
      [p(x*66.1,254,z*61.5),[x,0,0]],[p(x*61.5,254,z*66.1),[0,0,z]]
    ]
    for(const [ref,axis] of locations){
      const end=step(ref,axis,axis[1]?14.1:10.2)
      nozzle(a,'RCS-jet',end,axis,2.875,7.47,'#796b5d',16)
      a.tube('RCS-valve',1.46,5.3,step(end,axis,-10.85),axis,carbon,1.46,false,12)
    }
    // In the drawing fuel has YE and ZE of the same sign. The display
    // x-axis is -YE, hence the reversed product here.
    const fuel=x*z===-1
    const base=fuel?264.30:257.73
    const cap=range(0,Math.PI/2,6).map(t=>[Math.max(.01,6.25*Math.sin(t)),6.25*(1-Math.cos(t))] as [number,number])
    const upper=cap.map(([r,h])=>[r,295.45-base-h] as [number,number]).reverse()
    a.lathe(fuel?'RCS-fuel':'RCS-oxidizer',[...cap,...upper],p(x*44.5,base,z*14.5),Y,fuel?'#bc916b':alloy,false,18)
  }
}

function antennas(a:Assembly) {
  // Primary aperture diameters, subreflector and feed types follow
  // Grumman. The two gimbal settings illustrate independent pointing.
  for(const radar of [true,false]){
    const r=radar?12:13
    const name=radar?'rendezvous-radar':'steerable-S-band'
    const origin=radar?p(0,308,95):p(-65,312,23)
    const axis=vec(radar?[0,.1,1]:[-.29,.89,.35]).normalize().toArray()
    const onAxis=(k:number)=>step(origin,axis,k)
    const u=vec(axis).cross(vec(X)).normalize().toArray()
    const v=vec(axis).cross(vec(u)).normalize().toArray()
    const profile=range(0,1,14).map(t=>[Math.max(.15,r*t),3.42*t*t] as [number,number])
    a.lathe(name,profile,origin,axis,ivory,true,48)
    a.ring(name+'-edge',r-.57,r,onAxis(3.42),axis,silver)
    a.tube(name+'-motor',3.4,6,onAxis(-2.94),axis,iron)
    a.tube(name+'-feed',1.26,5.6,onAxis(2.5),axis,pewter)
    if(radar){
      a.tube('radar-secondary',2.325,.84,onAxis(9.4),axis,alloy)
      const hinge=p(0,306,86)
      a.box('radar-pedestal',[10.4,14,8],p(0,298,85),pewter)
      a.tube('radar-gimbal',3.62,13,hinge,X,iron)
      for(const arm of [u,v])for(const s of sides) {
        a.strut('radar-secondary-stay',step(onAxis(3.3),arm,s*11.5),step(onAxis(9.32),arm,s*1.73),.31,graphite)
        a.tube('four-port-feed',.53,2.1,step(onAxis(5.45),arm,s*.83),axis,iron)
      }
    }else{
      a.tube('S-band-ground-plane',3.41,.56,onAxis(7),axis,pewter)
      a.strut('S-band-focus',onAxis(4),onAxis(9),.55,alloy)
      for(const arm of [u,v])a.strut('S-band-dipole',step(onAxis(8.5),arm,3),step(onAxis(8.5),arm,-3),.35,iron)
      for(const s of sides) a.strut('S-band-yoke',p(-49,293,17+s*10),onAxis(-5.4),1.96,alloy)
      a.sphere('S-band-pivot',3.9,onAxis(-5.4),graphite,true)
    }
  }
  for(const s of sides){
    const tip=p(65*s,311,s*36)
    for(const dz of [-7,7])a.strut('VHF-bracket',p(45*s,296,s*(24+dz)),tip,.86,pewter)
    a.tube('VHF-flight-hub',2.9,3.4,tip,[s,.8,0],iron)
    for(const d of [Z,[.64,-.77,0] as P])a.strut('VHF-flight-element',step(tip,d,10.5),step(tip,d,-10.5),.51,ivory)
    const post=p(7*s,s===1?281:271,s===1?97:-85)
    a.strut('S-band-omni-stalk',step(post,Z,-9*s),post,1.5,iron)
    a.tube('S-band-omni',2.1,6.55,post,[0,0,s],ivory)
  }
  // VHF EVA antenna raised from inside the cabin for surface operations.
  const feed=p(-28,339.85,-18)
  a.strut('EVA-antenna-mast',p(-28,305,-18),feed,.92,alloy)
  a.strut('EVA-monopole',feed,step(feed,Y,8),.42,ivory)
  for(let j=0;j<8;j++){
    const t=j*Math.PI/4
    const axis=vec([Math.cos(t),-1.27,Math.sin(t)]).normalize().toArray()
    a.strut('EVA-radial',feed,step(feed,axis,12),.34,pewter)
  }
}

/** Apollo 11 Eagle (LM-5), after landing, before opening the EVA hatch.
 * Geometry conventions and use of other LM reference data are recorded
 * in docs/CREW_MODELS_V26.md. */
export function buildEagle(c:Context) {
  buildDescent(c)
  buildAscent(c)
  jets(lunarPart(c,'rcs',[-1.12,.95,0]))
  antennas(lunarPart(c,'communications',[-1.6,1.85,.3]))
}
