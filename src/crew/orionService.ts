import { Y, step, vec, type Assembly, type Context, type P } from '../modelAssembly'
import { alloy, carbon, glass, iron, nozzle, range, section, sides, silver, white } from './structure'
import { aperture, panel, polar, rad, turn, vessel } from './capsule'

export const scale=.44
const graphite='#393b42', pewter='#9ca6ad'
const ringBlue='#627d98', ivory='#e6e6df'
const bays=[30,90,150,210,270,330].map(rad)

function structure(a:Assembly){
  // The 5 m diameter figure includes the crew module adapter. The ESM
  // alone is shorter and narrower. Keep the conical transition.
  a.lathe('crew-module-adapter',[[2.07,-1.13],[2.45,-.77],[2.485,-.726],[2.5,-.52],
    [2.5,.11],[2.47,.21],[2.40,.24],[2.24,.24],[2.24,.134]], [0,0,0],Y,white,true,72)
  a.lathe('CMA-ring',[[2.48,-.77],[2.5,-.737],[2.5,-.64],[2.491,-.633]],
    [0,0,0],Y,alloy,true,72)
  a.ring('CMA-bottom-shield',1.90,2.47,[0,-.745,0],Y,pewter)
  a.ring('ESM-aft-deck',.57,2.12,[0,-3.45,0],Y,ivory)
  a.lathe('ESM-apron',[[2.12,-3.45],[2.21,-3.37],[2.25,-3.28],[2.25,-3.19],
    [2.14,-3.12]], [0,0,0],Y,alloy,true,60)
  a.ring('OME-shroud',.36,.57,[0,-3.443,0],Y,carbon)
  for(const r of [.73,1.32,2.04])a.ring('aft-thermal-joint',r,r+.018,[0,-3.454,0],Y,alloy)
  for(let j=0;j<12;j++){
    const a1=(j+.5)*turn/12
    a.strut('aft-thermal-joint',polar(a1,.61,-3.451),polar(a1,2.095,-3.451),.01,pewter)
    a.tube('lower-restraint',.078,.09,polar(a1,1.878,-3.449),Y,j%2?pewter:iron,.064)
  }
  a.lathe('ESM-crown',[[2.14,-1.13],[2.12,-1.08],[1.95,-.75]], [0,0,0],Y,pewter,true,60)
  // Closed equipment cavities on the adapter, separated from the ESM.
  for(const theta of bays){
    a.strut('ESM-longeron',polar(theta,2.043,-3.368),polar(theta,2.043,-.79),.072,alloy,false)
    a.strut('CMA-strut',polar(theta,2.043,-.79),polar(theta,2.36,.243),.058,pewter,false)
    a.strut('CMA-diagonal',polar(theta,2.043,-.79),polar(theta+.38,2.34,.20),.042,silver,false)
    a.tube('CMA-attachment',.108,.146,polar(theta,2.328,.259),Y,iron)
    panel(a,'CMA-seam',[.018,.797,.023],theta,2.487,-.216,alloy)
    const boxes=theta<Math.PI?2:3
    for(let i=0;i<boxes;i++)panel(a,'CMA-electronics',[.31,.37,.33],theta,1.95,-.385,
      i%2?pewter:iron,false,-.62+i*.42)
  }
  // Eight distinct radiator sectors on the external shield, with heat
  // rejection panels either side of the longitudinal attachment lines.
  const boundaries=[-30,10,48,90,132,170,210,270,330].map(rad)
  a.lathe('ESM-MMOD',[[2.095,-3.29],[2.095,-1.08]], [0,0,0],Y,graphite,true,72)
  for(let k=1;k<boundaries.length;k++){
    const start=boundaries[k-1]+.004,end=boundaries[k]-.004
    const sectors=range(start,end,15)
    const sheets:P[][]=[], channels:P[][]=[]
    sectors.slice(1).forEach((t,i)=>{
      sheets.push([polar(sectors[i],2.132,-3.205),polar(t,2.132,-3.205),
        polar(t,2.132,-1.14),polar(sectors[i],2.132,-1.14)])
      const u=(sectors[i]+t)/2
      channels.push([polar(u-.0019,2.134,-3.19),polar(u+.0019,2.134,-3.19),
        polar(u+.0019,2.134,-1.165),polar(u-.0019,2.134,-1.165)])
    })
    a.patches('ESM-radiator',sheets,k%3===0?'#cfdbdf':ivory)
    a.patches('radiator-channels',channels,'#c0c7c9')
  }
  for(const s of sides){
    panel(a,'ESM-antenna',[.49,.24,.08],s*rad(52),2.171,-2.03,ringBlue)
    panel(a,'ESM-antenna-cover',[.39,.188,.05],s*rad(52),2.217,-2.03,white)
  }
  const umb=rad(12)
  panel(a,'crew-umbilical',[.54,.84,.32],umb,2.46,.275,ivory)
  panel(a,'umbilical-cap',[.55,.22,.34],umb,2.42,.728,silver)
  for(const t of [-.134,0,.134])panel(a,'umbilical-socket',[.08,.16,.042],umb,2.63,.33,iron,true,t)
  for(const k of [-1,1])a.strut('umbilical-feed',polar(umb,2.37,.254,k*.14),polar(umb,1.95,-.37,k*.14),.041,alloy,false)
}

function inventory(g:Assembly){
  // NTRS 20190025235: double-X inner webs, four independent main tanks,
  // central pressurant pair. 2,100 L defines an idealised internal shape.
  const radius=.65
  const length=2*radius+(2.1-4*Math.PI*radius**3/3)/(Math.PI*radius**2)
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2,t=a+Math.PI/4
    panel(g,'helium-core',[.934,2.4,.028],a,.45,-2.021,iron,false)
    for(const s of sides)panel(g,'double-X-web',[.025,2.17,1.42],t,1.321,-2.06,alloy,false,s*.055)
    const fuel=i<2
    vessel(g,fuel?'ESM-MMH':'ESM-MON',polar(a,1.20,-2.087),radius,length,fuel?'#b58b5a':silver)
    g.strut('ESM-propellant-outlet',polar(a,1.2,-2.087-length/2),polar(a,1.2,-3.305),.046,alloy,false)
    g.strut('ESM-propellant-line',polar(a,1.2,-3.305),polar(a,.26,-3.305),.036,pewter,false)
    const gas=polar(t,1.525,-.955,.366)
    g.sphere('ESM-crew-gas',.272,gas,'#547e95')
    g.tube('gas-valve',.05,.087,step(gas,Y,.3155),Y,iron,.05,false)
    panel(g,'gas-shelf',[.565,.053,.347],t,1.525,-1.254,alloy,false,.366)
    g.strut('gas-shelf-post',polar(t,1.525,-1.254,.114),polar(t,1.53,-1.535,.05),.043,iron,false)
    vessel(g,'ESM-water',polar(t,1.681,-1.982,-.318),.186,.592,'#76adb0')
    panel(g,'water-bracket',[.39,.06,.434],t,1.681,-2.308,iron,false,-.318)
    g.strut('water-socket',polar(t,1.681,-1.686,-.318),polar(t,1.681,-1.61,-.318),.024,alloy,false)
    g.strut('water-line',polar(t,1.681,-1.61,-.318),polar(t,1.5,-1.62,-.056),.024,alloy,false)
    g.strut('water-support',polar(t,1.681,-2.308,-.219),polar(t,1.626,-2.533,-.056),.028,alloy,false)
    panel(g,'water-clamp',[.145,.044,.39],t,1.679,-2.04,pewter,false,-.582)
    g.strut('avionics-support',polar(a,1.96,-2.49,.124),polar(t,1.872,-2.49,.011),.038,alloy,false)
    panel(g,'ESM-control-unit',[.40,.43,.178],a,1.976,-2.42,iron,false)
  }
  for(const y of [-2.141,-1.264])g.sphere('ESM-helium',.41,[0,y,0],'#d7ab59')
}

function engines(g:Assembly){
  nozzle(g,'OME',[0,-4.55,0],[0,-1,0],.556,1.357,'#53545b',48,2)
  g.tube('OME-chamber',.211,.415,[0,-2.865,0],Y,iron,.211,false)
  g.ring('OME-gimbal',.236,.41,[0,-3.117,0],Y,alloy,false)
  for(let j=0;j<4;j++){
    const a=j*Math.PI/2
    g.strut('OME-strut',polar(a,.311,-3.12),polar(a,.82,-3.403),.044,silver,false)
    for(const s of sides){
      const angle=a+s*rad(9.25)
      const axis=polar(a+s*Math.PI/2,.108,-.994)
      const end=polar(angle,1.611,-3.885,s*.047)
      nozzle(g,'R-4D-11',end,axis,.162,.401,'#5b5655',20,1)
      g.tube('aux-engine-mount',.104,.089,polar(angle,1.611,-3.45),Y,iron)
    }
  }
  // Six pods of four. Four pitch/yaw pods project outward and two
  // roll pods have opposing tangential exhausts. Clocking is schematic.
  for(const a of bays){
    const roll=Math.abs(Math.cos(a))<.01
    const y=roll?-2.78:-1.62
    panel(g,roll?'roll-pod':'pitch-yaw-pod',[.426,.421,.205],a,2.195,y,alloy)
    for(const s of sides)for(const t of sides){
      const outward=vec(polar(a,roll?.17:1,.095*t,roll?s:.12*s)).normalize().toArray()
      const pos=polar(a,roll?2.205:2.394,y+.094*t,(roll?.307:.095)*s)
      aperture(g,'ESM-RCS',pos,outward,.068,.149,graphite)
      g.tube('ESM-RCS-boss',.086,.13,step(pos,outward,-.106),outward,pewter,.079,true,12)
    }
  }
}

// Solar array numbering follows Fig. 3.5 of the Artemis II preliminary
// science report as seen from the nose with the hatch to image left.
const angles=[-150,150,30,-30].map(rad)
function arrays(a:Assembly,cam:Assembly){
  for(const [j,t] of angles.entries()){
    const y=-3.01
    const at=(d:number,h:number,w=0)=>polar(t,d,y+h,w)
    panel(a,'SADM-bracket',[.47,.39,.34],t,2.163,y,alloy)
    a.tube('SADM-cant',.177,.459,at(2.356,0),polar(t,0,0,1),iron)
    a.tube('SADM-roll',.127,.49,at(2.629,0),polar(t,1,0),silver)
    for(const s of sides){
      a.strut('array-yoke',at(2.73,0,s*.055),at(3.43,0,s*.79),.051,ivory)
      a.strut('array-harness',at(2.73,-.09,s*.037),at(3.45,-.06,s*.47),.027,'#a98346')
    }
    a.strut('array-yoke',at(2.815,0),at(3.51,0),.05,pewter)
    for(let k=0;k<3;k++){
      const start=3.41+k*2.025
      panel(a,'SAW-section',[2,.054,1.99],t,start+.995,y,graphite)
      const bands:P[][]=[], grid:P[][]=[],buses:P[][]=[]
      for(let i=0;i<10;i++){
        const x=(i-5)*.194
        bands.push([at(start+.025,.029,x),at(start+1.965,.029,x),at(start+1.965,.029,x+.191),at(start+.025,.029,x+.191)])
      }
      for(let i=0;i<=25;i++){
        const x=-.970+i*.0776
        grid.push([at(start+.025,.032,x),at(start+1.965,.032,x),at(start+1.965,.032,x+.003),at(start+.025,.032,x+.003)])
      }
      for(let i=0;i<=50;i++){
        const u=start+.025+i*.0388
        const p=i%10?grid:buses,w=i%10?.0018:.009
        p.push([at(u,.033,-.970),at(u,.033,.970),at(u+w,.033,.970),at(u+w,.033,-.970)])
      }
      a.patches('SAW-strings',bands,k===1?'#1d334f':'#223958')
      a.patches('SAW-grid',grid,'#53637a')
      a.patches('SAW-bus',buses,'#b19a72')
      for(const s of sides){
        panel(a,'SAW-rail',[.033,.072,1.99],t,start+.995,y,pewter,true,s*.987)
        a.strut('SAW-back-brace',at(start+.043,-.035,.85*s),at(start+1.93,-.035,.2*s),.016,alloy)
        a.strut('SAW-hinge',at(start-.012,0,s*.5),at(start-.012,0,s*.72),.057,silver)
      }
      panel(a,'SAW-end',[1.98,.069,.036],t,start+1.972,y,alloy)
    }
    panel(cam,'SAW-camera-base',[.185,.174,.15],t,9.34,y+.074,white)
    const inward=vec(polar(t,-1,.478)).normalize().toArray()
    cam.tube('SAW-camera-'+(j+1),.059,.112,at(9.30,.183),inward,silver)
    cam.tube('SAW-camera-optic',.048,.015,step(at(9.30,.183),inward,.063),inward,glass)
  }
}

export function buildESM(c:Context,cameras:Assembly){
  structure(section(c,scale,'service',[0,-1.21,0]))
  inventory(section(c,scale,'tanks',[1.26,-.58,.92]))
  arrays(section(c,scale,'solar',[0,-1.81,.19]),cameras)
  engines(section(c,scale,'propulsion',[0,-2.51,-.25]))
}
