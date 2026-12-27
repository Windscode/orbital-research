import * as THREE from 'three'
import type { Point3 } from '../modelTypes'
import { black, copper, deg, foil, gold, graphite, pale, radial, steel, type Hardware } from './hardware'

const aft = -1.59
export function fields({part, tube, block, rod, facets}: Hardware) {
  const g = part('instruments',[.21,.71,.9])
  // Pusack et al., Fig. 1. Angles from spacecraft +X, toward +Y.
  // Half the opposing-tip span, minus the 2 m tube and .3 m stub.
  const root = 6.95 / 2 - 2 - .3
  for (const [i,theta] of [55,235,140,-40].entries()) {
    const a = theta * deg, label = 'V'+(i+1)
    const p = (r:number,h=0,s=0):Point3 => {
      const b = radial(a,r,1.245+h)
      return [b[0]+s*Math.cos(a),b[1],b[2]-s*Math.sin(a)]
    }
    block(g,label+'-base',[.105,.084,.14],p(.998,-.007),foil).rotation.y=a
    block(g,label+'-preamp',[.068,.056,.115],p(1.112,-.014),graphite).rotation.y=a
    rod(g,label+'-pivot',p(root,0,-.036),p(root,0,.036),.019,gold)
    rod(g,label+'-stub',p(root),p(root+.3),.0064,steel)
    rod(g,label+'-whip',p(root+.3),p(root+2.3),.003175/2,'#a9afb5')
    for(const f of [.017,.287])
      rod(g,label+'-isolator',p(root+f-.006),p(root+f+.006),.0102,pale)
    const hood = [-1,1].map(s => [
      p(root,.037),p(root+.38,.015),p(root+.38,.006,.017*s),p(root,.006,.05*s),
    ])
    facets(g,label+'-hood',hood,'#7b7974')
  }
  const boom = part('boom',[-.65,-1.55,.38])
  const mount:Point3 = [.228,aft,-.482], fold:Point3 = [0,aft-1.694,0]
  block(boom,'boom-root',[.117,.08,.113],mount,steel).rotation.y=-.48
  rod(boom,'boom-inboard',mount,fold,.023,foil)
  rod(boom,'boom-outboard',fold,[0,aft-3.5,0],.0175,foil)
  for(const f of [.08,.47,.88]) {
    const p = (t:number):Point3 => [mount[0]*(1-t),aft-1.694*t,mount[2]*(1-t)]
    rod(boom,'boom-band',p(f),p(f+.019),.0245,gold)
  }
  tube(boom,'boom-elbow',.043,.087,fold,graphite)
  rod(boom,'boom-loom',[.207,aft,-.488],[-.021,aft-1.694,-.008],.006,graphite)
  rod(boom,'boom-loom',[-.021,aft-1.694,-.008],[-.021,aft-3.493,-.008],.005,graphite)
  for(const [name,dist] of [['MAGi',1.90],['MAGo',2.72]] as const) {
    const y = aft-dist
    tube(boom,name+'-clamp',.024,.057,[0,y,0],gold)
    block(boom,name+'-bracket',[.044,.038,.028],[0,y,-.031],steel)
    block(boom,name,[.062,.104,.069],[0,y,-.069],pale)
    block(boom,name+'-end',[.066,.01,.071],[0,y-.045,-.069],steel)
  }
  const y = aft-3.08
  block(boom,'V5-preamplifier',[.067,.041,.056],[.039,y,-.024],steel)
  for(const s of [-1,1]){
    const p:Point3=[.039,y,-.024]
    rod(boom,'V5-tube',p,[.039+.079*s,y,-.024-.097*s],.003,foil)
    rod(boom,'V5-bushing',[.039+.023*s,y,-.024-.028*s],[.039+.033*s,y,-.024-.041*s],.006,black)
  }
  const scm = aft-3.5
  block(boom,'SCM-base',[.081,.046,.092],[.009,scm+.016,-.008],graphite)
  // Three mutually perpendicular, laterally separated 104 mm probes.
  rod(boom,'SCM-X',[-.052,scm-.024,-.047],[.052,scm-.024,-.047],.009,foil)
  rod(boom,'SCM-Y',[.046,scm-.052,.039],[.046,scm+.052,.039],.009,foil)
  rod(boom,'SCM-Z',[-.034,scm+.031,-.052],[-.034,scm+.031,.052],.009,foil)
}

export function sweap({part, shape, block, tube, rod, ring, facets}: Hardware) {
  const cup = part('spc',[0,.36,-1.3])
  const grids = part('spc-grids',[.15,1.11,-1.58])
  // Case et al. (2020), Table 2. Radii and axial heights in millimetres
  // from the *collector*, not along the support and not diameters.
  const cp = 1.34, z = -1.259
  const at = (h:number):Point3 => [0,cp+h/1000,z]
  ring(cup,'SPC-EA',.0399,.091,at(50.3),steel)
  tube(cup,'SPC-shield',.089,.005,at(47.8),graphite,true,.091,48,true)
  ring(cup,'SPC-underside',.046,.089,at(45.3),black)
  tube(cup,'SPC-housing',.046,.057,at(15),steel,true,.046,36,true)
  tube(cup,'SPC-back',.036,.011,at(-19),graphite,true,.046,36)
  tube(cup,'SPC-neck',.021,.078,at(-62),steel)
  block(cup,'SPC-electronics',[.164,.155,.121],[0,1.017,-1.052],foil)
  block(cup,'SPC-interface',[.15,.014,.112],[0,1.095,-1.052],steel)
  for(const s of [-1,1]){
    rod(cup,'SPC-leg',[s*.029,1.316,z],[s*.069,1.102,-1.083],.006,foil)
    rod(cup,'SPC-stay',[s*.079,1.04,-1.032],[s*.13,1.017,-.911],.008,steel)
  }
  rod(cup,'SPC-cable',at(-101),[.019,1.101,-1.076],.008,copper)
  // Eight planes. Sparse orthogonal strips show grid placement, not the
  // actual pitch, open fraction, electric field or transmission function.
  for (const [label,r,h] of [
    ['G1',42.46,45.2],['G2',42.46,41.1],['HV',42.47,31],
    ['G3',42.46,20.9],['G4',23.79,12.8],['G5',23.79,9.45],
    ['G6',23.79,6.1],['SV',23.79,3],
  ] as const) {
    const color = label==='HV' ? gold : label==='SV' ? copper : steel
    const radius = r/1000
    ring(grids,'grid-'+label,radius-.0012,radius,at(h),color,false)
    const wires:Point3[][] = []
    for(let j=-7;j<=7;j++) {
      const x = j*radius/8, w=.000066
      const l = Math.sqrt(radius**2-(Math.abs(x)+w)**2)
      const y = at(h)[1]
      wires.push([[x-w,y,z-l],[x-w,y,z+l],[x+w,y,z+l],[x+w,y,z-l]])
      wires.push([[-l,y+.0001,z+x-w],[-l,y+.0001,z+x+w],[l,y+.0001,z+x+w],[l,y+.0001,z+x-w]])
    }
    facets(grids,'grid-'+label+'-wires',wires,color,false)
  }
  ring(grids,'SPC-LA',.01086,.045,at(16.9),graphite,false)
  for(let j=0;j<4;j++) {
    const disk = new THREE.CircleGeometry(.02394,18,j*Math.PI/2+.013,Math.PI/2-.026)
    shape(grids,'collector-'+j,disk.rotateX(-Math.PI/2),j%2?gold:copper,at(0),false)
  }
  // Opposite flanks of the bus per SWEAP user guide §1.6.2.
  const span = part('span',[-1.05,-.2,.59])
  for(const [sign,y] of [[1,-.796],[-1,-1.221]]) {
    const a = sign>0 ? -.213 : 2.79
    const p = radial(a,.624,y)
    const label = sign>0?'SPAN-A':'SPAN-B'
    const plate = block(span,label+'-bracket',[.172,.165,.196],p,foil)
    plate.rotation.y=a
    const count = sign>0 ? 2 : 1
    for(let i=0;i<count;i++) {
      const name = label+(i ? '-ions' : '-electrons')
      const q = radial(a,.752,y+(i-(count-1)*.5)*.123)
      const axis:Point3 = sign>0?[0,1,0]:[1,0,0]
      const r = (d:number):Point3 => [q[0]+axis[0]*d,q[1]+axis[1]*d,q[2]]
      rod(span,name+'-body',r(-.044),r(.044),.062,graphite)
      for(const f of [-.04,.04])
        rod(span,name+'-lip',r(f-.011),r(f+.011),.069,steel)
      rod(span,name+'-cap',r(.051),r(.059),.046,gold)
    }
  }
}

export function wispr({part, shape, block, tube, rod, ring, along, at, facets}: Hardware) {
  const cam = part('wispr',[.41,-.22,1.37])
  // The +X-facing ledge uses the published 543 × 217 × 260 mm telescope
  // envelope. The mounting plate and CIE are separate. Baffle heights,
  // longitudinal placements and barrel diameters are illustrative.
  const x=.2, top=-.025, back=.563, width=.217
  block(cam,'WISPR-backplane',[width,.543,.012],[x,top-.2715,back+.006],graphite)
  block(cam,'WISPR-CIE',[.154,.154,.038],[x,top-.408,back-.019],foil)
  for (const s of [-1,1]) {
    block(cam,'WISPR-rail',[.018,.507,.064],[x+s*.083,top-.272,.537],steel)
    const a = x+s*width/2
    facets(cam,'WISPR-cheek',[
      [[a,top,back],[a,top,.797],[a,top-.21,.744],[a,top-.21,back]],
      [[a,top-.21,back],[a,top-.21,.744],[a,top-.4,.823],[a,top-.4,back]],
      [[a,top-.4,back],[a,top-.4,.823],[a,top-.543,.788],[a,top-.543,back]],
    ],graphite)
    rod(cam,'WISPR-tie',[a,top-.051,back],[a,top-.482,.78],.007,foil)
  }
  block(cam,'WISPR-edge',[width,.006,.208],[x,top-.003,back+.104],foil)
  block(cam,'WISPR-aft',[width,.007,.207],[x,top-.5395,back+.1035],steel)
  for(let i=0;i<3;i++){
    const l=.232-.013*i
    block(cam,'F'+(i+1),[width,.004,l],[x,top-.017-.047*i,back+l/2],black)
  }
  for(let i=0;i<7;i++){
    const l=.185-.011*i
    block(cam,'I'+(i+1),[width,.003,l],[x,top-.139-.022*i,back+l/2],black)
  }
  // Nominal radial centres from the NRL user guide v5, not SPICE IK
  // vectors. Aperture areas in the instrument description are mm².
  for(const [name,theta,area,p] of [
    ['WISPR-I',33.5,42,[x,-.334,.747]],
    ['WISPR-O',79.5,51,[x,-.464,.768]],
  ] as const) {
    const axis:Point3 = [0,Math.cos(theta*deg),Math.sin(theta*deg)]
    const r = Math.sqrt(area / Math.PI)/1000
    const origin:Point3 = [...p]
    along(tube(cam,name+'-barrel',.042,.1,at(origin,axis,-.0504),graphite,true,.031),axis)
    along(tube(cam,name+'-collar',.035,.014,at(origin,axis,-.009),gold,true,.035,32,true),axis)
    along(ring(cam,name+'-stop',r,.032,origin,black),axis)
    along(shape(cam,name+'-pupil',new THREE.CircleGeometry(r,32).rotateX(-Math.PI/2),
      '#69a5b8',origin),axis)
    const detector = at(origin,axis,-.123)
    along(block(cam,name+'-detector',[.081,.044,.077],detector,steel,false),axis)
    rod(cam,name+'-support',detector,[x,detector[1],back+.01],.016,foil,false)
  }
}

export function particleSensors({part, shape, block, tube, rod, ring, along, at}: Hardware) {
  const ep = part('isois',[.52,-1.1,.89])
  // ISʘIS occupies the aft end of the ram side. Approximate hardware on
  // a common bracket. Wedges and collimators identify the measurement paths.
  block(ep,'ISIS-bracket',[.708,.052,.158],[.009,-1.504,.496],steel)
  for(const s of [-1,1]) {
    rod(ep,'ISIS-support',[s*.209,-1.37,.456],[s*.283,-1.53,.533],.013,foil)
  }
  const low:Point3=[.377,-1.435,.551], axis:Point3=[.5,0,Math.sqrt(.75)]
  const housing = block(ep,'EPI-Lo-base',[.238,.219,.155],at(low,axis,-.076),foil)
  housing.rotation.y=30*deg
  along(tube(ep,'EPI-Lo-skirt',.139,.051,at(low,axis,.009),steel,true,.139,8),axis)
  for(let i=0;i<8;i++) {
    const a = i*Math.PI/4
    const geom = new THREE.SphereGeometry(.133,8,9,a+.017,Math.PI/4-.034,.084,1.37)
    along(shape(ep,'EPI-Lo-wedge-'+i,geom,i%2 ? '#605349' : '#665b52',at(low,axis,.022)),axis)
    const tangent = new THREE.Vector3(-Math.cos(a+Math.PI/8),0,Math.sin(a+Math.PI/8))
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...axis)))
    for(let j=0;j<5;j++) {
      const theta = .28+j*.257
      const normal = new THREE.Vector3(...axis).multiplyScalar(Math.cos(theta)).addScaledVector(tangent,Math.sin(theta))
      const center = new THREE.Vector3(...low).addScaledVector(new THREE.Vector3(...axis),.022).addScaledVector(normal,.134)
      // Paired dark windows on each curved wedge. The collimator acceptance
      // angles and exact aperture directions are not modelled.
      const lateral = normal.clone().cross(new THREE.Vector3(...axis)).normalize()
      for(const sign of [-1,1]) {
        const p = center.clone().addScaledVector(lateral,sign*.014*Math.sin(theta)).toArray()
        along(tube(ep,'EPI-Lo-window',.004,.003,p,black,true,.004,8),normal.toArray())
      }
    }
  }
  const hi:Point3=[-.26,-1.467,.491]
  block(ep,'EPI-Hi-Ebox',[.12,.151,.14],hi,foil).rotation.y=-30*deg
  const sensors:[string,Point3,number,boolean][] = [
    ['LET1',[-.333,-1.405,.61],31,true],['HET',[-.233,-1.437,.672],-22,true],
    ['LET2',[-.338,-1.546,.63],83,false],
  ]
  for(const [name,p,theta,both] of sensors){
    const a:Point3 = [-.5*Math.sin(theta*deg),Math.cos(theta*deg),Math.sqrt(.75)*Math.sin(theta*deg)]
    const half = both?.078:.047
    rod(ep,name+'-tube',at(p,a,-half),at(p,a,half),.036,graphite)
    rod(ep,name+'-strut',hi,p,.017,steel)
    for(const side of both ? [-1,1] : [1]) {
      const u = at(p,a,side*(half+.001))
      along(ring(ep,name+'-collimator',.018,.038,u,gold),a)
      along(tube(ep,name+'-hood',.038,.037,at(p,a,side*(half+.018)),steel,true,.038,20,true),a)
    }
  }
}
