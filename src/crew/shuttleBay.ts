import { type Assembly, type P, X, Y, Z, vec } from '../modelAssembly'
import { skin, range, sides, alloy, iron, silver, white, carbon, glass } from './structure'

const pi=Math.PI, front=8.62, aft=27.18
const sill=2.69, shoulder=4.08
const cavity='#d6d1c4', blanket='#dad8d2', light='#f5f3ee'

// A nominal 175.5° deployment around each longeron (JSC door workbook
// §2.3.2). Elliptical closed cross section fitted to the orbiter elevations.
function wingDoor(frame:Assembly,sign:number) {
  const a=175.5*pi/180
  function rail(u:number,t:number,depth=0):P{
    const side=(sill-depth)*Math.cos(t)-sill, up=(2.04-depth)*Math.sin(t)
    return [sign*(sill+side*Math.cos(a)+up*Math.sin(a)),shoulder+up*Math.cos(a)-side*Math.sin(a),-u]
  }
  const arc=range(0,pi/2,16)
  skin(frame,'payload-bay-door',[front,aft],arc,rail,white)
  skin(frame,'door-backing',[front,aft],arc,(u,t)=>rail(u,t,0.08),iron)
  for(const stop of [front,aft])skin(frame,'door-end',[0,0.08],arc,(r,t)=>rail(stop,t,r),alloy)
  frame.strut('centerline-latch',rail(front,pi/2),rail(aft,pi/2),0.056,alloy)
  frame.strut('door-longeron',rail(front,0),rail(aft,0),0.073,iron)
  for(let j=0;j<13;j++){
    const u=front+0.5+(aft-front-1)*j/12
    frame.strut('door-hinge',[sign*sill,shoulder,-u+0.19],[sign*sill,shoulder,-u-0.19],0.126,alloy)
  }
  // Two deployable forward panels and two fixed aft ones per door. The
  // forward panels follow the stowed contour in the ISS approach image.
  const tracks:P[][]=[]
  for(let j=0;j<4;j++){
    const u=front+0.13+j*4.51
    skin(frame,j<2?'forward-radiator':'aft-radiator',[u,u+4.46],range(0.08,1.525,16),
      (v,t)=>rail(v,t,0.142),j%2?'#a7b3bc':'#bec7ce')
    for(let k=0;k<16;k++) {
      const t=0.08+1.445*k/16
      tracks.push([rail(u,t,0.156),rail(u+4.46,t,0.156),rail(u+4.46,t+0.009,0.156),rail(u,t+0.009,0.156)])
    }
    for(const edge of [u,u+4.46]){
      skin(frame,'radiator-frame',[edge-0.022,edge+0.022],range(0.048,1.544,16),(v,t)=>rail(v,t,0.163),light)
    }
  }
  frame.patches('radiator-strips',tracks,'#8d999f')
}

function docking(bay:Assembly) {
  // Airlock tunnel, external airlock and the Orbiter Docking System (ODS).
  bay.tube('airlock-transfer-tunnel',0.71,1.16,[0,2.65,-9.15],Z,silver)
  bay.tube('external-airlock',1.10,2.39,[0,3.06,-10.52],Y,blanket,1.1,true,32)
  bay.tube('ODS-platform',1.22,0.22,[0,4.29,-10.52],Y,white)
  bay.tube('ODS-adapter',0.99,0.44,[0,4.55,-10.52],Y,alloy,0.86)
  bay.ring('ODS-rim',0.64,0.93,[0,4.79,-10.52],Y,white)
  bay.tube('ODS-hatch',0.63,0.04,[0,4.79,-10.52],Y,iron)
  bay.lathe('ODS-ring',[[0.68,-0.20],[0.68,0],[0.86,0],[0.86,-0.20]], [0,5.25,-10.52],Y,silver)
  for(let i=0;i<6;i++){
    const a=i*pi/3
    const point=(theta:number,y:number,r:number):P=>[r*Math.cos(theta),y,-10.52+r*Math.sin(theta)]
    bay.strut('capture-link',point(a-0.27,4.77,0.87),point(a+0.27,5.12,0.76),0.048,iron)
    if(i%2===0)bay.patches('APAS-guide-petal',[[point(a-0.33,5.24,0.76),point(a+0.33,5.24,0.76),
      point(a+0.10,5.46,0.72),point(a-0.10,5.46,0.72)]],white)
  }
  for(const side of sides)for(const u of [9.8,11.26]){
    bay.strut('ODS-support',[side*2.45,4,-u],[side*0.66,2.36,-u],0.084,silver)
    bay.strut('ODS-platform-member',[side*2.46,4,-u],[side*0.95,4.28,-u],0.075,white)
  }
}

// Approximate 21 × 15 ft Raffaello envelope. Adapters, ring frames and
// stowage furniture are schematic; no individual inventory is reconstructed.
function raffaello(bay:Assembly) {
  const mid:P=[0,3.40,-21.53]
  const r=15*0.3048/2, h=21*0.3048/2
  bay.lathe('Raffaello-MPLM',[[1.04,-h+0.12],[r-0.11,-2.80],[r,-2.62],
    [r,2.62],[r-0.11,2.80],[1.04,h-0.12]],mid,Z,'#a7a6a3',true,48)
  // Only the forward end is a compatible berthing interface.
  for(const sign of sides){
    const end:P=[0,mid[1],mid[2]+sign*(h-0.107)]
    bay.tube(sign>0?'MPLM-CBM':'MPLM-end',1.043,0.214,end,Z,sign>0?alloy:silver)
    if(sign>0){
      bay.ring('MPLM-hatch-rim',0.72,0.99,[0,mid[1],mid[2]+h+0.002],Z,iron)
      bay.box('MPLM-hatch',[1.0,1.0,0.014],[0,mid[1],mid[2]+h],white)
    }
  }
  const bands:P[][]=[]
  for(const z of [-2.62,-1.32,0,1.32,2.62]){
    bay.lathe('MPLM-frame',[[r-0.02,z-0.044],[r+0.034,z-0.04],[r+0.034,z+0.04],[r-0.02,z+0.044]],mid,Z,silver,true,48)
  }
  for(let j=0;j<12;j++){
    const a=j*pi/6
    const edge=(u:number,v:number):P=>[(r+0.012)*Math.cos(u),mid[1]+(r+0.012)*Math.sin(u),mid[2]+v]
    bands.push([edge(a,-2.61),edge(a+0.012,-2.61),edge(a+0.012,2.61),edge(a,2.61)])
  }
  bay.patches('MPLM-longeron',bands,iron)
  for(const side of sides)for(const z of [-2.03,2.03]){
    bay.tube('MPLM-trunnion',0.111,0.54,[side*2.39,3.88,mid[2]+z],X,alloy)
    bay.box('MPLM-cradle',[0.18,0.28,0.32],[side*2.43,3.92,mid[2]+z],white)
  }
  for(let row=0;row<4;row++){
    const a=pi*row/2
    for(const col of [-1.87,-0.625,0.625,1.87]){
      const crate=bay.box('MPLM-stowage',[1.66,0.85,1.19],
        [1.41*Math.sin(a),mid[1]+1.41*Math.cos(a),mid[2]+col],row%2?blanket:alloy,false)
      crate.rotation.z=-a
    }
  }
}

function carrier(bay:Assembly) {
  // Ascent/approach state: robotic refuelling hardware beneath the carrier.
  // The topside pump return adapter is still empty at this point.
  for(const z of [25.22,26.42]){
    bay.box('LMC-crossmember',[4.61,0.14,0.143],[0,4.09,-z],white)
    for(const s of sides){
      bay.strut('LMC-truss',[s*2.37,4.08,-z],[s*1.21,3.07,-z],0.076,alloy)
      bay.strut('LMC-lower',[s*1.21,3.07,-z],[0,3.07,-z],0.069,alloy)
    }
  }
  for(const s of sides){
    for(const z of [25.22,26.42]){
      bay.strut('LMC-diagonal',[s*2.23,4.09,-z],[s*0.71,4.09,z-51.64],0.041,white)
    }
    bay.strut('LMC-rail',[s*2.24,4.09,-25.1],[s*2.24,4.09,-26.54],0.076,white)
  }
  bay.box('LMC-pump-adapter',[1.41,0.12,1.32],[0,4.08,-25.82],silver)
  bay.box('robotic-refueling-module',[1.08,0.98,1.15],[0,3.49,-25.82],white)
  bay.box('RRM-instrument-panel',[0.98,0.74,0.06],[0,3.46,-25.225],iron)
}

function arms(bay:Assembly) {
  // Stowed Canadarm (port) and OBSS inspection boom (starboard).
  for(const s of sides)for(const u of [10.52,15.35,21.68,25.06]){
    bay.box('boom-retention',[0.29,0.61,0.37],[s*2.46,4.28,-u],alloy)
    bay.tube('boom-cradle',0.245,0.26,[s*2.46,4.59,-u],Z,iron)
  }
  bay.strut('SRMS-upper-boom',[2.46,4.61,-10.34],[2.46,4.61,-16.86],0.146,blanket)
  bay.strut('SRMS-lower-boom',[2.46,4.61,-16.86],[2.46,4.61,-23.42],0.146,blanket)
  for(const u of [10.46,16.86,23.42]){
    bay.tube('SRMS-joint',0.271,0.37,[2.46,4.61,-u],X,silver)
    bay.tube('joint-end',0.206,0.405,[2.46,4.61,-u],X,white)
  }
  bay.strut('SRMS-wrist',[2.46,4.61,-23.39],[2.46,4.61,-24.34],0.21,iron)
  bay.tube('SRMS-end-effector',0.216,0.83,[2.46,4.61,-24.77],Z,white)
  bay.strut('OBSS',[-2.46,4.61,-10.07],[-2.46,4.61,-25.31],0.148,white)
  for(const u of [10.27,17.36,25.07])bay.tube('OBSS-fixture',0.202,0.39,[-2.46,4.61,-u],Z,alloy)
  bay.box('OBSS-sensor-head', [0.45,0.35,0.51],[-2.46,4.62,-25.52],white)
  bay.tube('OBSS-optics',0.11,0.12,[-2.46,4.62,-25.79],Z,glass)

  const v:P=[-3.54,5.21,-9.11]
  const axis=vec([-0.23,0.86,0.45]).normalize()
  bay.strut('Ku-band-boom',[-2.4,4.01,-9.51],v,0.11,alloy)
  bay.tube('Ku-band-axis',0.17,0.30,v,axis.toArray(),iron)
  bay.lathe('Ku-band-dish',[[0.067,0],[0.18,0.015],[0.33,0.054],[0.43,0.095],[0.49,0.14]],v,axis.toArray(),iron)
  bay.strut('Ku-band-feed',v,vec(v).addScaledVector(axis,0.41).toArray(),0.04,silver)
}

export function loadBay(bay:Assembly, frame:Assembly) {
  const angles=range(-pi/2,pi/2,24)
  const cross=(u:number,t:number,r=2.49):P=>[r*Math.sin(t),3.42-r*Math.cos(t),-u]
  skin(frame,'bay-insulation',[front,aft],angles,cross,cavity)
  for (const s of sides) {
    wingDoor(frame,s)
    frame.box('bay-sill',[0.18,0.74,aft-front],[s*2.55,3.75,-(aft+front)/2],white)
    frame.box('payload-rail',[0.12,0.087,aft-front],[s*2.39,4.04,-(aft+front)/2],alloy)
  }
  for(const u of range(front+0.16,aft-0.16,13)){
    skin(frame,'bay-frame',[u-0.038,u+0.038],angles,(z,t)=>cross(z,t,2.447),light)
  }
  for(const t of [-0.84,-0.33,0.33,0.84])frame.strut('bay-run',cross(front,t,2.45),cross(aft,t,2.45),0.034,alloy)
  docking(bay)
  raffaello(bay)
  carrier(bay)
  arms(bay)
}
