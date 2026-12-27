import * as THREE from 'three'
import type {ModelBuilderContext,Point3} from './modelTypes'
import {hardware,vec} from './missionHardware'

import assembly from '../research/bepi-assembly-v26.json'

// See public/repro/bepi_geometry.py and the component measurement study.
// One mesh for the second surface mirror strips. All panels use identical
// local coordinates so that the strips follow the engineering articulation.
function mirrors(c:ModelBuilderContext,g:THREE.Group,root:THREE.Mesh,w:number,h:number,rows:number) {
 const triangles:number[]=[]
 for(let i=0;i<rows;i++) {
   const center=(i+.5-rows*.5)*h/rows
   const z=h*.146/rows
   const x=w*.482
   for(const offset of [-x,.012]){
     const end=offset+x-.012
     triangles.push(offset,.013,center-z,offset,.013,center+z,end,.013,center+z,
       offset,.013,center-z,end,.013,center+z,end,.013,center-z)
   }
 }
 const geometry=new THREE.BufferGeometry()
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(triangles,3))
 geometry.computeVertexNormals()
 const skin=c.mesh(g,geometry,'#ccd2d3',undefined,true)
 skin.name='optical-reflector-strips'
 root.add(skin)
}

const blanket='#e3e2d9',clear='#f5f1e5',shade='#a0a7ad',rim='#bac6cd',graphite='#25303b',brass='#c29851'
const pi=Math.PI
type FrameKey = keyof typeof assembly.frames
type PointKey = keyof typeof assembly.points
// MPO axes to the Y-up exhibit space. The science face is at y = -0.85.
// Component positions are relative to MPO_SPACECRAFT, never to the scene root.
function fromMPO([x,y,z]:number[]) { return vec(-x,-z,-y) }
function point(code:number) {
 return fromMPO(assembly.points[String(-code) as PointKey]).sub(vec(0,.85,0))
}
const xyz=(p:THREE.Vector3)=>p.toArray() as Point3
function direction(key:FrameKey,column:number) {
 return fromMPO(assembly.frames[key].map(r=>r[column])).normalize()
}
function wingSet(c:ModelBuilderContext){
 const {group,detailRod,box}=c
 const {panel}=hardware(c)
 const power=group('solar',vec(0,-1.6,0))
 // Both wings use the positive-side structural lengths. SPK -652124 has
 // positive local X, but the -X DSK extends in negative X. Preserve the
 // SPK points in the study, make the symmetry assumption only here.
 const [,near,halfWidth]=assembly.plus[0], [,far]=assembly.plus[2]
 const gap=.044, w=(far-near-4*gap)/5
 for(const s of [-1,1]){
  const hinge=point(s===1?652010:652012)
  const key=s===1?'MTM_SA+X':'MTM_SA-X'
  const reach=direction(key,0).multiplyScalar(s), normal=direction(key,2)
  const edge=vec(0,0,0).crossVectors(reach,normal)
  const at=(u:number,v=0)=>xyz(hinge.clone().addScaledVector(reach,u).addScaledVector(edge,v))
  const pose=new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(reach,normal,edge))
  for(const side of [-1,1]){
    detailRod(power,at(.157),at(near,side*.83),.047,graphite,true)
    detailRod(power,at(.46,side*.17),at(near-.08,side*.82),.019,brass,true)
  }
  box(power,[.25,.31,.36],at(.66),shade,true)
  for(let i=0;i<5;i++){
   const tile=panel(power,at(near+w*.5+i*(w+gap)),w,2*halfWidth,
     {cols:24,rows:15,rotation:pose,name:'mtm-solar-panel',color:'#24334d'})
   for(const side of [-1,1])tile.add(box(power,[.105,.044,.08],[w*.5-.056,.006,side*.69],brass,true))
   for(const z of [-.48,0,.48])tile.add(box(power,[w*.98,.006,.012],[0,.012,z],rim,true))
   // Back sheet and cable routing are illustrative.
   tile.add(box(power,[w*.989,.008,2*halfWidth*.986],[0,-.005,0],'#a9a492',true))
   for(const f of [-.48,0,.48])tile.add(box(power,[.016,.015,2*halfWidth*.99],[w*f,-.015,0],clear,true))
  }
 }
 const p=group('mpo-solar',vec(0,0,-2.05))
 const root=point(121010)
 const boom=direction('MPO_SA',1), face=direction('MPO_SA',2), edge=direction('MPO_SA',0)
 const pose=new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(boom,face,edge))
 box(p,[.32,.31,.33],xyz(root),shade,true)
 detailRod(p,xyz(root),xyz(point(121911)),.084,brass,true)
 for(const [end,corner,opposite] of [[121912,121914,121915],[121913,121915,121914]]){
  detailRod(p,xyz(point(121911)),xyz(point(end)),.045,blanket,true)
  detailRod(p,xyz(point(end)),xyz(point(corner)),.034,brass,true)
  detailRod(p,xyz(point(121911)),xyz(point(corner).lerp(point(opposite),.24)),.016,brass,true)
 }
 for(let i=0;i<3;i++){
  const a=121914+4*i
  const width=point(a).distanceTo(point(a+2)),depth=point(a).distanceTo(point(a+1))
  const center=point(a).lerp(point(a+3),.5)
  const tile=panel(p,xyz(center),width,depth,{cols:14,rows:20,
    rotation:pose,name:'mpo-solar-panel',color:'#1a202b'})
  mirrors(c,p,tile,width,depth,10)
  for(const side of [-1,1]){
    tile.add(box(p,[.09,.045,.14],[-width*.49,.016,side*.82],brass,true))
    tile.add(box(p,[.058,.01,.12],[width*.10,.017,side*.38],brass,true))
    if(i!==2)tile.add(box(p,[.118,.028,.125],[width/2+.029,0,side*.82],rim,true))
  }
 }
}

function transfer(c:ModelBuilderContext){
 const {group,box,cylinder,detailRod,loft,DARK}=c
 const {lens}=hardware(c)
 const s=group('service',vec(0,-1.6,0))
 const deck=(x:number,y:number,z:number,d:number):Point3[]=>[
   [-x+d,y,z],[x-d,y,z],[x,y,z-d],[x,y,-z+d],[x-d,y,-z],[-x+d,y,-z],[-x,y,-z+d],[-x,y,z-d]]
 const top=deck(1.09,-1,1.08,.16),base=deck(1.67,-2.58,1.6,.29)
 loft(s,[base,deck(1.31,-1.94,1.31,.31),top],blanket,true).name='mtm-insulation'
 loft(s,[base,deck(1.70,-2.696,1.64,.29)],rim,true)
 for(const x of [-1,1]){
  box(s,[.49,.33,.33],[x*1.46,-1.89,-.195],rim,true)
  for(const z of [-1.12,1.12])detailRod(s,[1.24*x,-2.08,z],[1.54*x,-2.57,z],.019,clear,true)
 }
 for(const [i,p] of base.entries()){
  detailRod(s,p,top[i],.029,clear,true)
  detailRod(s,p,base[(i+1)%8],.024,brass,true)
  if(i%2===0)detailRod(s,p,top[(i+1)%8],.016,shade)
 }
 for(const x of [-1.35,-.96,.96,1.35]){
   box(s,[.29,.3,.05],[x,-2.48,1.579],x>0?clear:shade,true).rotation.x=-.19
   box(s,[.2,.12,.05],[x,-2.47,1.614],DARK,true).rotation.x=-.19
 }
 cylinder(s,.91,1.64,[0,-1.8,0],shade,.8)
 cylinder(s,1.02,.14,[0,-.93,0],graphite,.98)
 cylinder(s,.94,.038,[0,-.87,0],brass)
 const eng=group('propulsion',vec(0,-2.72,0))
 cylinder(eng,1.04,.09,[0,-2.74,0],graphite)
 for(const x of [-.39,.39])for(const z of [-.39,.39]){
   cylinder(eng,.29,.51,[x,-2.43,z],rim,.22)
   cylinder(eng,.255,.12,[x,-2.83,z],brass,.22,true)
   cylinder(eng,.23,.028,[x,-2.9,z],DARK,.23,true).name='ion-thruster'
   cylinder(eng,.193,.012,[x,-2.917,z],'#6c8092',.193,true)
   cylinder(eng,.041,.018,[x,-2.92,z],graphite,.041,true)
 }
 const m=group('mcam',vec(1.12,-1.6,-.75))
 for(const [i,key] of (['MTM_MCAM1','MTM_MCAM2','MTM_MCAM3'] as const).entries()){
  const id=652950+i*10,front=point(id+1)
  const v=direction(key,2)
  box(m,[.076,.075,.076],xyz(point(id)),shade,true)
  lens(m,xyz(front.clone().addScaledVector(v,-.009)),.022,.031,xyz(v),rim).name='mtm-monitor-camera'
  const foot=point(id);foot.x=Math.sign(foot.x)*1.19
  detailRod(m,xyz(foot),xyz(point(id)),.036,graphite,true)
 }
}

function planetary(c:ModelBuilderContext){
 const {box,group,cylinder,detailRod,mesh}=c
 const {reflector,lens}=hardware(c)
 const b=group('body',vec(0,0,0))
 box(b,[2.4,1.7,2.2],[0,0,0],blanket,true).name='mpo-bus'
 for(const side of [-1,1]){
   for(const x of [-1.154,1.154]){
     detailRod(b,[x,-.85,side*1.1],[x,.85,side*1.1],.024,rim,true)
     detailRod(b,[side*1.21,.82,x*.93],[side*1.21,-.82,x*.93],.023,clear,true)
   }
   for(const y of [-.83,.79])box(b,[2.44,.06,2.24],[0,y,0],rim,true)
   // Representative internal deck and central load path, not a flight CAD fit.
   box(b,[2.31,.05,2.09],[0,side*.49,0],shade)
 }
 // Representative external blanket seams and hold-downs. Decouple these
 // cosmetic details from the structural measurement points.
 for(const s of [-1,1]){
   for (const z of [-.99,-.32,.31,1.01])detailRod(b,[s*1.204,-.77,z],[s*1.204,.77,z],.007,clear,true)
   for(const k of [-.71,.68]){
     detailRod(b,[s*1.21,k,-.97],[s*1.21,k,.94],.006,brass,true)
     for(let i=0;i<5;i++)box(b,[.019,.042,.064],[s*1.207,k,i*.427-.86],i%3?rim:brass,true)
   }
   for(const k of [-.9,-.34,.34,.9]){
     detailRod(b,[k,-.81,-1.103],[k,.78,-1.103],.007,clear,true)
     box(b,[.11,.14,.04],[k,-.51,-1.116],shade,true)
   }
   const y=s*.695
   detailRod(b,[-1.105,y,-1.101],[1.105,y,-1.101],.006,rim,true)
 }
 for(const [y,z] of [[-.38,.64],[.24,.5],[.42,-.55]]){
   const fixture=cylinder(b,.081,.055,[-1.226,y,z],rim,.109,true)
   fixture.rotation.z=pi/2
   const cap=cylinder(b,.066,.019,[-1.26,y,z],graphite,.066,true)
   cap.rotation.z=pi/2
 }
 cylinder(b,.61,1.71,[0,0,0],brass)
 for(let i=0;i<8;i++){
   const a=pi*i/4
   const x=Math.sin(a)*.875,z=Math.cos(a)*.875
   box(b,[.32,.36,.21],[x,.22,z],i%3?rim:brass).rotation.y=a
   box(b,[.33,.38,.19],[x,-.26,z],graphite).rotation.y=a
 }
 const rad=group('radiator',vec(0,0,1.93))
 box(rad,[3.7,1.66,.09],[0,0,1.19],shade,true).name='mpo-radiator'
 for(let k=0;k<19;k++){
   const fin=box(rad,[3.56,.018,.122],[0,k*.082-.74,1.284],k%2?clear:blanket,true)
   fin.rotation.x=-.72
   fin.name='radiator-baffle'
 }
 for(const x of [-1.827,-1.17,0,1.17,1.827]){
   box(rad,[.039,1.64,.132],[x,0,1.272],rim,true)
 }
 for(const x of [-1.58,1.58])for(const y of [-.57,.57])detailRod(rad,[x,y,1.18],[x*.72,y,.57],.034,graphite,true)
 const ant=group('antenna',vec(-1.6,.24,0))
 const hub:Point3=[-2.01,.28,-.16]
 box(ant,[.16,.36,.4],[-1.23,-.28,-.16],brass,true)
 for(const offset of [-.12,.12])detailRod(ant,[-1.26,-.24,offset-.16],hub,.041,rim,true)
 reflector(ant,hub,.5,xyz(direction('MPO_HGA',2)),clear).name='mpo-high-gain-antenna'
 const anchor=point(121040),horn=point(121043)
 detailRod(ant,[.82,.8,-1.02],xyz(anchor),.07,brass,true)
 detailRod(ant,xyz(anchor),xyz(horn),.041,shade,true)
 const cone=cylinder(ant,.068,.22,xyz(horn),brass,.142,true)
 cone.quaternion.setFromUnitVectors(vec(0,1,0),direction('MPO_MGA',2))
 cone.name='mpo-medium-gain-antenna'
 const instruments=group('science',vec(0,-1.54,.45))
 // Science-deck openings use the SPK transverse positions. The optical
 // axes and sizes are symbolic, not footprints of the actual instruments.
 for(const [code,r] of [[121111,.045],[121120,.124],[121230,.108],[121310,.087],[121320,.104],[121600,.123],[121510,.102]]){
   const center=point(code)
   center.y=-.864
   box(instruments,[r*2.18,.082,r*2.18],xyz(center),shade,true)
   center.y=-.903
   const port=lens(instruments,xyz(center),r,.058,[0,-1,0],graphite)
   port.name='mpo-port-'+code
 }
 for(const y of [-.56,.66])for(let i=0;i<5;i++){
  box(b,[.055,.12,.115],[1.21,y,.05+i*.18],i===3?graphite:rim,true)
 }
 const mag=group('mpo-mag',vec(1.67,.3,.94))
 const origin=point(121030),u=direction('MPO_MAG_BOOM',0)
 const at=(d:number)=>xyz(origin.clone().addScaledVector(u,d))
 for(const base of [[1.65,.78,1.174],[1.15,.8,.97]] as Point3[])detailRod(mag,base,at(0),.042,rim,true)
 box(mag,[.19,.176,.176],at(0),brass,true)
 detailRod(mag,at(0),at(2.789),.029,blanket,true)
 for(const d of [.23,.95,1.58,2.55])detailRod(mag,at(d-.025),at(d+.025),.041,brass,true)
 for(const [code] of assembly.mag){
   const sensor=mesh(mag,new THREE.DodecahedronGeometry(.081),graphite,xyz(point(-code)),true)
   sensor.name='mpo-mag-sensor'
 }
}

// The JAXA Japanese technical sheet specifies a 1.8 m circumscribed circle.
// Keep the 4 wires and 2 masts stowed, as in its pre-flight photograph.
function magnetospheric(c:ModelBuilderContext){
 const {group,mesh,cylinder,box,detailRod}=c
 const mio=group('payload',vec(0,3.45,0))
 const surface=Math.cos(pi/8)*.90
 const body=mesh(mio,new THREE.CylinderGeometry(.9,.9,1.1,8,1,false,pi/8),rim,[0,1.53,0],true)
 body.name='mio-octagon'
 cylinder(mio,.53,.116,[0,.934,0],brass,.52)
 for(let i=0;i<8;i++){
  const a=i*pi/4
  const at=(r:number,y:number,k=0):Point3=>[Math.sin(a)*r+Math.cos(a)*k,y,Math.cos(a)*r-Math.sin(a)*k]
  const block=(shape:Point3,pos:Point3,color:string,external=true)=>{
   const part=box(mio,shape,pos,color,external);part.rotation.y=a;return part
  }
  block([.666,.566,.015],at(surface+.012,1.76),graphite).name='mio-cell-face'
  for(let j=0;j<6;j++){
   block([.64,.078,.013],at(surface+.025,1.538+j*.088),'#242534')
   block([.649,.009,.008],at(surface+.024,1.578+j*.088),brass)
  }
  for(const z of [-.225,-.109,0,.109,.225])block([.006,.538,.008],at(surface+.034,1.762,z),shade)
  block([.636,.421,.012],at(surface+.011,1.218),i%2?shade:'#d0d4d9').name='mio-foil'
  // Upper deck sectors and the visible edges of the stowed supports.
  for(const k of [-.324,.324])detailRod(mio,at(.824,2.091,k),at(.28,2.094,k*.335),.007,shade,true)
  detailRod(mio,at(.288,2.105,-.119),at(.288,2.105,.119),.014,graphite,true)
  block([.068,.034,.052],at(.81,2.117,.26),rim)
  block([.672,.037,.024],at(surface+.03,1.491),shade)
  block([.63,.016,.035],at(surface+.021,1.026),brass)
  for(const h of [1.075,1.401])for(const side of [-.281,.281]){
    block([.027,.023,.019],at(surface+.03,h,side),clear)
  }
  block([.017,1.1,.017],at(surface+.022,1.53,.328),clear)
  if(i%2===0){
    block([.222,.172,.068],at(surface+.048,1.218,-.124),rim)
    block([.197,.144,.035],at(surface+.088,1.218,-.124),graphite)
    block([.169,.121,.013],at(surface+.109,1.218,-.124),'#131b20')
    for(const dz of [-.092,.092])block([.015,.163,.041],at(surface+.109,1.218,-.124+dz),brass)
    const hatch=cylinder(mio,.093,.056,at(surface+.048,1.164,.172),clear,.086,true)
    const fitting=cylinder(mio,.066,.017,at(surface+.08,1.164,.172),shade,.059,true)
    fitting.quaternion.setFromUnitVectors(vec(0,1,0),vec(Math.sin(a),0,Math.cos(a)))
    hatch.quaternion.setFromUnitVectors(vec(0,1,0),vec(Math.sin(a),0,Math.cos(a)))
  }
  else {
    for(const [j,z] of [-.203,0,.203].entries()){
      block([.148,.232,.065],at(surface+.037,1.22,z),j===1?clear:'#818a90')
      for(const row of [-.073,.073])block([.117,.03,.02],at(surface+.073,1.22+row,z),j?shade:brass)
    }
    const a1=at(surface+.084,1.095,-.26)
    const b1=at(surface+.084,1.073,.245)
    detailRod(mio,a1,b1,.012,graphite,true)
    detailRod(mio,b1,at(surface+.045,1.29,.267),.009,graphite,true)
  }
  detailRod(mio,at(.79,2.095,-.29),at(.79,2.095,.29),.014,brass,true)
  block([.38,.26,.2],at(.54,1.34),i%2?brass:graphite,false)
  block([.42,.21,.19],at(.55,1.77),shade,false)
 }
 cylinder(mio,.79,.036,[0,1.56,0],brass)
 cylinder(mio,.27,.95,[0,1.49,0],graphite)
 const mast=group('mio-antenna',vec(0,4.83,0))
 cylinder(mio,.265,.028,[0,2.102,0],shade,.276,true)
 cylinder(mio,.21,.028,[0,2.12,0],graphite,.21,true)
 box(mast,[.088,.891,.089],[0,2.551,-.101],rim,true)
 for(const s of [-1,1]){
   detailRod(mast,[.06*s,2.145,.116],[.045*s,2.632,-.088],.015,shade,true)
   detailRod(mast,[.04*s,2.143,-.149],[.04*s,2.91,-.149],.009,brass,true)
   detailRod(mast,[.04*s,2.66,-.124],[.248*s,2.95,-.059],.012,shade,true)
 }
 const antenna=cylinder(mast,.4,.108,[0,2.98,0],clear,.4,true)
 antenna.rotation.x=pi/2;antenna.name='mio-phased-array'
 const torus=mesh(mast,new THREE.TorusGeometry(.392,.012,6,48),rim,[0,2.98,.056],true)
 torus.name='mio-antenna-rim'
 // Dots evoke the array face. They are not a count of actual radiators.
 const points:number[]=[]
 for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
   const x=i*.042,y=j*.042
   if(Math.hypot(x,y)>.36)continue
   const a=.008
   points.push(x-a,y-a,.057,x+a,y-a,.057,x+a,y+a,.057,x-a,y-a,.057,x+a,y+a,.057,x-a,y+a,.057)
 }
 const grid=new THREE.BufferGeometry()
 grid.setAttribute('position',new THREE.Float32BufferAttribute(points,3))
 grid.computeVertexNormals()
 mesh(mast,grid,'#606872',[0,2.98,0],true)
}

function sunshield(c:ModelBuilderContext){
 const {group,mesh,cylinder,detailRod}=c
 const shield=group('heatshield',vec(0,1.39,0))
 cylinder(shield,1.027,.092,[0,.91,0],shade,1.018).name='mosif-base'
 cylinder(shield,.59,.014,[0,.963,0],brass,.59,true)
 cylinder(shield,.544,.008,[0,.971,0],graphite,.544,true)
 for(let i=0;i<16;i++){
    const a=i*pi/8
    cylinder(shield,.014,.011,[Math.cos(a)*.566,.975,Math.sin(a)*.566],clear,.014,true)
    if(i%2===0)detailRod(shield,[Math.cos(a)*.625,.961,Math.sin(a)*.625],[Math.cos(a)*.996,.965,Math.sin(a)*.996],.012,rim,true)
 }
 // The annular shell remains open at its upper end: Mio departs through it.
 const at=(a:number,h:number,offset=0):Point3=>{
   const r=1.009+.31*h+offset
   return [r*Math.sin(a),.897+h*(1.99-.44*Math.cos(a)),r*Math.cos(a)]
 }
 const segments=72
 const outer:number[]=[],lining:number[]=[]
 function skin(out:number[],p:Point3,q:Point3,r:Point3,s:Point3){
   out.push(...p,...q,...r,...p,...r,...s)
 }
 for(let i=0;i<segments;i++){
  const a=i*2*pi/segments,b=(i+1)*2*pi/segments
  const step=.008*Math.sin(2*pi*i/9)
  for(let j=0;j<7;j++){
   const h=j/7,n=(j+1)/7
   const corner=(k:number,index:number,y:number)=>at(k,y,.012*Math.sin(pi*y)*Math.sin(index*4.1+y*15))
   skin(outer,corner(a,i,h),corner(b,i+1,h),corner(b,i+1,n),corner(a,i,n))
  }
  skin(lining,at(b,0,-.018),at(a,0,-.018),at(a,1,-.018),at(b,1,-.018))
  if(i%6===0)detailRod(shield,at(a,.002,.014),at(a,1,.014),.012,clear,true)
  if(i%18===0){
    detailRod(shield,at(a,.07,-.016),at(a+.23,.93,-.026),.02,brass)
    detailRod(shield,at(a,.07,-.016),at(a-.23,.93,-.026),.02,rim)
  }
  if(i%3===0)detailRod(shield,at(a,1),at(a+pi/12,1),.028,i%9===0?brass:clear,true)
  if(i%6===0)detailRod(shield,at(a,.08,step),at(a+pi/6,.08),.022,shade,true)
 }
 for(const [data,color,name] of [[outer,blanket,'mosif-sunshield'],[lining,'#a9a7a0','mosif-lining']] as const){
   const g=new THREE.BufferGeometry()
   g.setAttribute('position',new THREE.Float32BufferAttribute(data,3))
   g.computeVertexNormals()
   mesh(shield,g,color,undefined,true).name=name
 }
}

export function buildBepiColombo(c:ModelBuilderContext) {
 if(c.vehicle.id!=='bepicolombo')return false
 transfer(c)
 planetary(c)
 wingSet(c)
 magnetospheric(c)
 sunshield(c)
 return true
}
