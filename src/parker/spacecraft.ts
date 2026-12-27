import * as THREE from 'three'
import type { ModelBuilderContext, Point3 } from '../modelTypes'
import { black, copper, deg, foil, gold, graphite, hardware, pale, radial, steel, type Hardware } from './hardware'
import { arrays, protection } from './thermal'
import { fields, particleSensors, sweap, wispr } from './science'

/**
 * 1 coordinate unit = 1 m. Spacecraft (+Y, +Z, +X) → display (X, Y, Z).
 * The thermal protection system faces +Y, WISPR looks toward +Z (ram).
 * See docs/PARKER_V29.md for measured, nominal and illustrative dimensions.
 */
export function buildParker(c: ModelBuilderContext) {
  const h = hardware(c)
  protection(h)
  platform(h)
  arrays(h)
  radio(h)
  fields(h)
  sweap(h)
  wispr(h)
  particleSensors(h)
  return true
}

function platform({part, tube, block, shape, rod, facets, along}: Hardware) {
  const body = part('body', [-1.08,-.27,0])
  const half = .584 * .5
  // Six panels rather than one cylinder. The deterministic facets approximate
  // seams in the silver blanket without relying on a remote texture.
  for (let i = 0; i < 6; i++) {
    const a = (30 + i*60)*deg
    const point = (u:number, j:number):Point3 => {
      const r = .506 + (u===0 || u===10 || j===0 || j===24 ? 0 :
        .0045*Math.sin(17*u + i*7 + j*3) + .002*Math.cos(3*u - j))
      const p = radial(a,r,-1.575+j*1.568/24)
      const x = half*(u/5-1)
      return [p[0]+x*Math.cos(a),p[1],p[2]-x*Math.sin(a)]
    }
    const panels:Point3[][] = []
    for (let col=0;col<10;col++) for(let row=0;row<24;row++)
      panels.push([point(col,row),point(col+1,row),point(col+1,row+1),point(col,row+1)])
    facets(body,'MLI-'+i,panels,i%2 ? '#c4c6c4' : '#cfd2d0')
    rod(body,'blanket-seam',point(0,0),point(0,24),.009,steel)
    block(body,'equipment-rail',[.575,.014,.009],radial(a,.511,-.719),steel).rotation.y=a
  }
  tube(body,'bus-crown',.591,.024,[0,-.008,0],foil,true,.591,6)
  tube(body,'aft-deck',.587,.024,[0,-1.578,0],steel,true,.587,6)
  // Passive louvers: two ×20 and one ×10 forward, one ×7 battery,
  // and two ×10 on the aft deck, as in Ercol & Holtzman, TFAWS 2019.
  function louver(label:string, n:number, p:Point3, yaw:number, aft=false) {
    const length = n*.025, w = n===20 ? .352 : .178
    const matrix = new THREE.Quaternion().setFromEuler(new THREE.Euler(aft ? Math.PI/2 : 0,yaw,0,'YXZ'))
    const origin = new THREE.Vector3(...p)
    const v = (x:number,y:number,z:number):Point3 =>
      new THREE.Vector3(x,y,z).applyQuaternion(matrix).add(origin).toArray()
    const base = block(body,label,[w+.016,length+.022,.016],p,black)
    base.quaternion.copy(matrix)
    for (const s of [-1,1]) {
      const rail=block(body,label+'-rail',[.01,length+.014,.023],v(s*(w+.007)/2,0,.014),steel)
      rail.quaternion.copy(matrix)
    }
    const blades:Point3[][] = []
    for(let i=0;i<n;i++) {
      const y = i*.025-length/2
      blades.push([v(-w/2,y,.011),v(w/2,y,.011),v(w/2,y+.021,.024),v(-w/2,y+.021,.024)])
    }
    facets(body,label+'-blades',blades,pale)
  }
  louver('vent-20A',20,radial(-30*deg,.52,-.421),-30*deg)
  louver('vent-20B',20,radial(30*deg,.52,-1.043),30*deg)
  louver('vent-10C',10,radial(30*deg,.52,-.43).map((v,i)=>v+[.152,0,-.088][i]) as Point3,30*deg)
  louver('battery-7',7,radial(-30*deg,.52,-1.09),-30*deg)
  for(const s of [-1,1]) louver('aft-10'+s,10,[s*.135,-1.602,s*.05],0,true)

  const av = part('avionics',[.88,-.44,.46])
  for(let i=0;i<6;i++){
    const a=i*60*deg
    rod(av,'inner-longeron',radial(a,.485,-1.56),radial(a,.485,-.036),.015,steel,false)
    const box = block(av,'electronics-bay',[.22,.246,.161],radial(a,.343,-.292),i%3?gold:steel,false)
    box.rotation.y=a
    block(av,'electronics-cover',[.199,.218,.009],radial(a,.428,-.292),foil,false).rotation.y=a
    for(const f of [-.05,.05])
      rod(av,'power-loom',radial(a+f,.435,-.4),radial(a+f,.435,-1.263),.007,copper,false)
  }
  tube(av,'upper-tray',.498,.018,[0,-.431,0],steel,false,.498,6)
  tube(av,'aft-tray',.498,.018,[0,-1.209,0],steel,false,.498,6)
  for (let i=0;i<4;i++) {
    const a=(45+i*90)*deg, p=radial(a,.267,-1.379)
    const axis=radial(a,.6,-.8)
    along(tube(av,'reaction-wheel-'+i,.118,.078,p,graphite,false),axis)
    along(tube(av,'wheel-cap',.092,.009,[p[0]+.044*axis[0],p[1]-.035,p[2]+.044*axis[2]],gold,false),axis)
  }
  const prop = part('propulsion',[0,-1.09,-.55])
  shape(prop,'central-hydrazine-tank',new THREE.SphereGeometry(.318,28,20),foil,[0,-.826,0],false)
  tube(prop,'equator-band',.321,.03,[0,-.826,0],gold,false,.321,36,true)
  rod(prop,'tank-support',[0,-1.2,0],[0,-.439,0],.048,steel,false)
  // No thrust allocation is inferred. The three sets of four nozzles follow
  // small symmetric fixtures in the NASA mesh, not a published direction matrix.
  function thruster(name:string, p:Point3, axis:Point3){
    const q:Point3=[p[0]+.041*axis[0],p[1]+.041*axis[1],p[2]+.041*axis[2]]
    along(tube(prop,name,.009,.067,p,graphite,true,.023,14,true),axis)
    along(tube(prop,'nozzle-lip',.023,.006,q,copper,true,.023,14,true),axis)
    const b:Point3=[p[0]-.045*axis[0],p[1]-.045*axis[1],p[2]-.045*axis[2]]
    along(tube(prop,'valve',.022,.031,b,foil,true,.022,14),axis)
  }
  for(const x of [-1,1]) for(const z of [-1,1]) {
    const pad = block(prop,'side-pod',[.13,.085,.235],[x*.549,-.706,z*.327],foil)
    pad.rotation.y=x*z*9*deg
    rod(prop,'side-brace',[x*.543,-.705,z*.441],[x*.698,-.689,z*.454],.016,steel)
    thruster('RCS-side',[x*.698,-.645,z*.454],[0,.956,z*.293])
    block(prop,'aft-pod',[.093,.09,.07],[x*.537,-1.477,z*.18],foil)
    thruster('RCS-aft',[x*.534,-1.55,z*.191],[0,-1,0])
    thruster('RCS-outboard',[x*.597,-1.438,z*.178],[x*.8,.6,0])
  }
}

function radio({part, shape, tube, block, rod, along, at}: Hardware) {
  const g = part('antenna',[-.63,.01,-1])
  const p:Point3 = [-.269,-.46,-.694]
  const axis:Point3 = [0,Math.SQRT1_2,Math.SQRT1_2]
  // Origin at the rim. The reflector is parked in the same orientation in
  // both stops. The gimbal does not represent a tracked Earth direction.
  const dish = Array.from({length:15},(_,i) => {
    const r = .3*i/14
    return new THREE.Vector2(r,.11*((r/.3)**2-1))
  })
  along(shape(g,'HGA-reflector',new THREE.LatheGeometry(dish,48),pale,p),axis)
  along(tube(g,'HGA-rim',.3,.006,p,steel,true,.3,48,true),axis)
  along(tube(g,'HGA-drive',.096,.063,at(p,axis,-.131),steel),axis)
  const foot = at(p,axis,-.154)
  block(g,'HGA-bracket',[.179,.135,.085],[-.255,-.597,-.47],foil)
  rod(g,'HGA-arm',[-.255,-.6,-.48],foot,.029,steel)
  rod(g,'HGA-waveguide',[-.316,-.612,-.484],at(foot,[1,0,0],-.048),.011,gold)
  for(const s of [-1,1]) {
    rod(g,'HGA-rib',at(foot,[1,0,0],s*.026),at(at(p,axis,-.065),[1,0,0],s*.183),.009,foil)
    block(g,'FBA-support',[.069,.244,.123],[s*.521,-1.01,-.228],steel)
    const face = block(g,'FBA',[.035,.219,.12],[s*.568,-1.01,-.228],pale)
    face.rotation.y = s*.19
    block(g,'LGA-bracket',[.083,.07,.09],[s*.501,-1.518,-.298],steel)
    tube(g,'LGA',.044,.074,[s*.503,-1.587,-.299],foil,true,.03,16)
  }
}
