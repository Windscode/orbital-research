/**
 * Viking 1 • surface hardware study in metres. Deck origin, WebGL [Y,-X,Z]
 * from lander science coordinates. Multiple dates are juxtaposed: gauge
 * readings at landing, a sol 280 collector command and two selected lines
 * in successive sol 318 scans. This is not a common-epoch spacecraft pose.
 * Primary references and constrained dimensions in docs/VIKING_V27.md.
 */
import * as THREE from 'three'
import type {ModelBuilderContext as Context,Point3 as P} from '../modelTypes'
import {Part,add,cross,move,reference,signs,span,unit,X,Y,Z,zero,type Detail,type Profile} from '../modelDetail'
import {display,leg,operations,padRadius,pivot,sampler,strokes} from './kinematics'
import {eyes,ray} from './stereo'

const {cos,sin,sqrt,PI}=Math
const rad=PI/180,turn=2*PI,down:P=[0,-1,0]
const white='#e9e6da',grey='#b8b9b3',almond='#ded1b6',rim='#f4f0de',silver='#c4d0cf'
const edge='#758788',steel='#526367',dark='#283439',black='#121e23'
const straw='#bfa26a',copper='#9c5739',orange='#ca6431',blue='#46758a'
const retract=(v:P,d:number)=>move(zero,v,d)
const planar=(a:number):P=>[sin(a),0,cos(a)]
const ring=(p:P,u:P,v:P,r:number,a:number)=>move(move(p,u,r*sin(a)),v,r*cos(a))
const local=(p:P,f:P)=>reference(p,cross(Y,f),Y,f)
const port=(d:Detail,p:P,axis:P,r:number,h:number,n=16)=>d.tube(p,move(p,axis,h),r,r,n)
const ball=(d:Detail,p:P,r:number,n=12)=>d.put(new THREE.SphereGeometry(r,n,n/2),p)
const wall=(d:Detail,ao:P,bo:P,bi:P,ai:P)=>d.face(ao,bo,bi,ai)
const deckSide=1.09,deckShort=.56
const front=(deckSide+2*deckShort)*sqrt(3)/6
const side=(2*deckSide+deckShort)*sqrt(3)/6
const sectors=[0,turn/3,-turn/3]
const hexagon:P[]=sectors.flatMap(a=>signs.map(s=>local(zero,planar(a))(s*deckSide/2,0,front)))

/** Three long side beams alternate with three short truncations.
 * Distinct structure, insulated skins and partly buried electronics. */
function chassis(body:Part,frame:Part,av:Part){
  const panels=body.add('insulation',white),lip=body.add('retainers',almond)
  const seams=body.add('seams',edge),base=body.add('base',grey)
  const top=body.add('deck',rim),fittings=body.add('fasteners',dark)
  const posts=frame.add('corner-fittings',silver),beams=frame.add('longerons',steel)
  const angles=frame.add('gussets',grey)
  const offset=(y:number):P[]=>hexagon.map(v=>move(v,Y,y))
  top.plate(offset(-.012),[0,.012,0])
  base.plate(offset(-.4572),[0,.0132,0])
  for(let i=0;i<6;i++){
    const p=hexagon[i],q=hexagon[(i+1)%6],center=span(p,q,.5),f=unit(zero,center)
    const u=unit(p,q),at=reference(center,u,Y,f)
    const width=i%2?deckShort:deckSide
    const count=i%2?2:4
    panels.block(at(0,-.228,-.008),[width,.437,.016],u,Y)
    for(let j=1;j<count;j++){
      const x=width*(j/count-.5)
      seams.block(at(x,-.231,0),[.004,.419,.003],u,Y)
      lip.block(at(x+.006,-.231,.002),[.007,.419,.003],u,Y)
      seams.block(at(x*.77,.0003,-.161),[.002,.001,.28],u,Y)
    }
    for(const y of [-.019,-.44]){
      lip.block(at(0,y,.002),[width,.026,.007],u,Y)
      beams.block(at(0,y,-.03),[width-.018,.032,.047],u,Y)
      for(let j=0;j<count*2;j++)
        port(fittings,at(width*((j+.5)/(count*2)-.5),y,.005),f,.0035,.004,6)
    }
    for(const sign of signs){
      const x=sign*(width/2-.024)
      angles.block(at(x,-.227,.005),[.042,.44,.012],u,Y)
      for(const y of [-.058,-.224,-.403])
        port(fittings,at(x,y,.01),f,.006,.006,6)
      posts.tube(at(x,-.4572,-.019),at(x,-.006,-.019),.023,.023,8)
    }
    const h=-.462
    angles.block(at(0,h,-.022),[width-.027,.011,.024],u,Y)
    for(const s of signs){
      beams.block(at(s*(width*.45),h,-.09),[.023,.01,.113],u,Y)
      beams.tube(at(s*(width*.45),h,-.035),at(s*(width*.41),h,-.136),.008,.008,6)
      port(fittings,at(s*width*.404,h,-.021),down,.009,.013,6)
    }
    seams.block(at(0,-.458,-.136),[width-.167,.002,.004],u,Y)
    if(i%2===0)seams.block(at(0,-.458,-.074),[.005,.002,.138],u,Y)
  }
  // Two battery pairs. The tray grouping denotes function, not cable paths.
  const trays=av.add('trays',steel,true),packs=av.add('four-batteries',blue,true)
  const record=av.add('tape-and-computer',straw,true),loom=av.add('harness',copper,true)
  for(const s of signs){
    trays.box([s*.34,-.425,-.073],[.368,.041,.584])
    for(const z of [-.193,.052]){
      packs.box([s*.333,-.32,z],[.282,.17,.221])
      for(const k of signs){
        trays.box([s*.333+k*.081,-.23,z],[.025,.017,.214])
        port(record,[s*.33+k*.105,-.235,z+.078],Y,.015,.03)
      }
      loom.cable([[s*.44,-.208,z+.078],[s*.44,-.176,z+.078],[s*.344,-.135,z+.1],[s*.18,-.125,z+.1]],.007)
    }
    record.box([s*.238,-.115,-.027],[.367,.163,.486])
    for(let i=0;i<8;i++)trays.box([s*(.106+.035*i),-.115,.216],[.009,.149,.011])
  }
  trays.box([0,-.31,.32],[.69,.226,.267])
  record.box([0,-.173,.375],[.61,.065,.192])
  trays.box([0,-.298,-.488],[.384,.283,.222])
  for(const s of signs)trays.box([s*.149,-.438,-.481],[.027,.029,.18])
  record.box([0,-.111,-.488],[.348,.096,.196])
}

/** FC-1B and its companion scan the point independently. The rectangular
 * windows are real apertures. Two silica panes are omitted to preserve the
 * chief ray from the target to the front reflecting face and down the axis. */
export const scanHead=(k:0|1)=>{
  const sample=ray({az:k?82.5:275,el:-30,diode:'BB2',step:.04},k,k?[505,294]:[519,203])
  const eye=display(eyes[k]),u=display(sample.u),normal=unit(Y,u)
  const front=unit(zero,[u[0],0,u[2]])
  return {eye,u,normal,front}
}
function imaging(p:Part){
  const latches=p.add('latches',steel),feet=p.add('flanges',silver)
  const shroud=p.add('belts',almond),optics=p.add('barrels',black),trim=p.add('crown',rim)
  const cavity=p.add('black-interior',dark),harness=p.add('umbilicals',copper)
  for(const k of [0,1] as const){
    const {eye,front,normal}=scanHead(k),base:P=[eye[0],0,eye[2]]
    const at=local(base,front),n=cross(Y,front),id=k+1
    const shell=p.add('fixed-'+id,white,false,'scan-camera-fixed-body-'+id)
    const head=p.add('head-'+id,white,false,'scan-camera-moving-head-'+id)
    const window=p.add('bezel-'+id,steel,false,'scan-camera-window-'+id)
    const post=p.add('post-'+id,almond,false,'scan-camera-protection-post-'+id)
    shell.lathe([[0,0],[.128,0],[.128,.026],[.121,.032],[.121,.207],[.111,.228],[.074,.228],[0,.228]],base,Y,40)
    shroud.tube(at(0,.032,0),at(0,.045,0),.122,.122,32)
    feet.tube(at(0,.194,0),at(0,.203,0),.122,.122,32)
    latches.tube(at(0,.227,0),at(0,.238,0),.075,.075,32)
    for(let i=0;i<10;i++){
      const a=i*turn/10
      port(latches,at(.102*sin(a),.227,.102*cos(a)),Y,.0048,.006,6)
      if(i%2===0)feet.block(at(.121*sin(a),.1,.121*cos(a)),[.014,.154,.009],
        unit(zero,add(retract(n,cos(a)),retract(front,-sin(a)))),Y)
    }
    // Turn the unbroken portions and build the aperture walls on the
    // open central arc, keeping the entire camera within a 556 mm height.
    head.lathe([[.071,.236],[.072,.244],[.072,.37],[.065,.37],[.065,.236]],base,Y,40)
    head.lathe([[.065,.527],[.072,.527],[.07,.536],[.054,.549],[.024,.555],[.009,.556],[0,.556]],base,Y,40)
    const w=.031,half=Math.asin(w/.072),arc=(r:number,t:number,y:number)=>at(r*sin(t),y,r*cos(t))
    const count=30
    for(let j=0;j<count;j++){
      const a=half+(turn-2*half)*j/count,b=half+(turn-2*half)*(j+1)/count
      wall(head,arc(.072,a,.37),arc(.072,b,.37),arc(.072,b,.527),arc(.072,a,.527))
      wall(cavity,arc(.065,b,.37),arc(.065,a,.37),arc(.065,a,.527),arc(.065,b,.527))
    }
    for(const s of signs){
      window.block(at(w*s,.4485,.064),[.009,.16,.016],n,Y)
      window.block(at(0,.4485+s*.076,.064),[.063,.009,.016],n,Y)
      trim.block(at((w+.004)*s,.449,.063),[.003,.151,.009],n,Y)
      feet.tube(at(s*.023,.487,0),at(s*.063,.487,0),.008,.008)
      latches.tube(at(s*.048,.487,0),at(s*.061,.487,0),.017,.017)
      for(const y of [.391,.505])port(trim,at(w*s,y,.07),front,.0025,.004,6)
    }
    const glass=p.add('tilt-mirror-'+id,'#8cc5d0'),lens=p.add('objective-'+id,blue)
    glass.tube(move(eye,normal,-.004),eye,.024,.024,32)
    optics.lathe([[.032,.289],[.032,.377],[.028,.383],[.022,.383],[.022,.345]],base,Y,24)
    feet.tube(at(0,.341,0),at(0,.349,0),.034,.034,20)
    feet.tube(at(0,.3,0),at(0,.307,0),.066,.066,24)
    latches.tube(at(0,.224,0),at(0,.304,0),.039,.039,20)
    lens.tube(at(0,.362,0),at(0,.374,0),.023,.023,28)
    // The fixed post guards the optics only in the parked orientation.
    const side=planar((k?-115:101)*rad),u=cross(Y,side),station=local(base,side)
    post.block(station(0,.37,.09),[.056,.304,.018],u,Y)
    latches.block(station(0,.445,.079),[.048,.159,.008],u,Y)
    trim.block(station(0,.521,.09),[.056,.012,.019],u,Y)
    for(const s of signs){
      feet.block(station(.025*s,.38,.1),[.006,.29,.011],u,Y)
      for(const y of [.265,.486])port(latches,station(.018*s,y,.097),side,.003,.008,6)
    }
    harness.cable([at(0,.063,-.112),at(0,.062,-.136),at(.024,.012,-.164),at(.055,.008,-.19)],.007)
  }
}

/** Fig. 2 gives separate dimensions along the inboard, outboard and
 * transverse directions. A turned 30.5 cm saucer cannot fit that profile.
 * Keep the slightly flatter outboard skirt and the rise of the lip. */
export function footFrame(i:0|1|2){
  const g=leg(i),joint=display(g.joint),f=unit(zero,display(g.station(1,0)))
  const t=cross(Y,f),out=unit(zero,add(retract(f,cos(g.tilt)),retract(Y,sin(g.tilt))))
  const up=cross(out,t)
  const at=reference(move(joint,up,-.0318),t,up,out)
  return {joint,out,up,t,at,g,f}
}
function dish(p:Part,i:0|1|2){
  const {at,t,up,joint}=footFrame(i)
  const shell=p.add('cup-'+(i+1),white,false,'landing-footpad-dish-'+(i+1))
  const skirt=p.add('skirt',almond),lip=p.add('outer-lip',grey)
  const bolts=p.add('clevis',steel),hub=p.add('step',silver)
  const circle=(angle:number,r:number,y:number)=>at(r*sin(angle),y,r*cos(angle))
  const edgePoint=(a:number,d:number,y:number)=>{
    const z=cos(a),x=sin(a)
    // Smooth interpolation between the measured axial and transverse
    // half-spans. The small notches of the stamping are schematic.
    const r=padRadius(a)
    return at((r-d)*x,y,(r-d)*z)
  }
  const arc:Profile=[[.024,.008],[.047,.012],[.068,.02],[.087,.031],[.173,.097],[.178,.099]]
  for(let j=0;j<48;j++){
    const a=j*turn/48,b=(j+1)*turn/48
    const q=(t:number,k:number)=>circle(t,...arc[k])
    shell.face(at(0,.005,0),q(a,0),q(b,0))
    for(let k=0;k<arc.length-1;k++)wall(shell,q(a,k),q(a,k+1),q(b,k+1),q(b,k))
    wall(skirt,q(a,5),edgePoint(a,0,.074),edgePoint(b,0,.074),q(b,5))
    wall(lip,edgePoint(a,0,.074),edgePoint(a,.002,.07),edgePoint(b,.002,.07),edgePoint(b,0,.074))
    wall(skirt,edgePoint(a,.002,.07),circle(a,.178,.092),circle(b,.178,.092),edgePoint(b,.002,.07))
    wall(shell,circle(a,.178,.092),circle(a,.087,.024),circle(b,.087,.024),circle(b,.178,.092))
    wall(shell,circle(a,.087,.024),circle(a,.045,.005),circle(b,.045,.005),circle(b,.087,.024))
    shell.face(at(0,0,0),circle(b,.045,.005),circle(a,.045,.005))
    if(j%8===0)port(bolts,circle(a,.064,.015),up,.004,.01,6)
  }
  hub.tube(at(0,.005,0),at(0,.023,0),.047,.043,18)
  bolts.tube(move(joint,t,-.049),move(joint,t,.049),.014,.014,12)
  for(const s of signs)hub.block(at(s*.028,.038,0),[.011,.046,.036],t,up)
  if(i===1){
    const thermometer=p.add('temperature-probe',dark),cap=p.add('sensor-shield',rim)
    const probe=at(-.088,.102,-.166)
    cap.block(probe,[.063,.027,.028],t,up)
    for(const a of [-.02,0,.02])port(thermometer,move(probe,t,a),up,.003,.033,8)
    thermometer.cable([probe,at(-.05,.071,-.11),joint],.003)
  }
  if(i===2){
    // Two narrow creases mark the transition on the outboard skirt.
    for(const s of signs)lip.tube(circle(s*.98,.178,.099),edgePoint(s*.98,0,.074),.0025,.0025,6)
  }
}
function landing(p:Part,pads:Part){
  const A=p.add('bipods',grey),rod=p.add('sliding-sections',silver)
  const fair=p.add('contamination-fairings',white),ends=p.add('hinge-blocks',steel)
  const rib=p.add('webs',almond),wire=p.add('sensor-leads',dark)
  const gauges=p.add('gauge-marks',black)
  for(const i of [0,1,2] as const){
    const {g,f,joint,t}=footFrame(i),upper=display(g.upper),place=local(zero,f)
    const vn=unit(joint,upper)
    const strut=p.add('attenuator-'+(i+1),rim)
    rod.tube(joint,upper,.023,.022,16)
    strut.tube(move(upper,vn,-.705),move(upper,vn,-.052),.044,.052,24)
    fair.tube(move(upper,vn,-.587),move(upper,vn,-.064),.055,.063,24)
    for(const [r,d] of [[.057,.59],[.05,.675],[.064,.069],[.031,.742],[.03,.092]]){
      ends.tube(move(upper,vn,-d-.009),move(upper,vn,-d+.009),r,r,16)
    }
    for(const s of signs)ends.tube(move(upper,t,s*.048),move(upper,t,s*.092),.022,.022,12)
    rod.tube(move(upper,t,-.081),move(upper,t,.081),.028,.028)
    const a=place(0,-.407,side),b=place(0,upper[1]-.009,side+.117)
    for(const s of signs){
      rib.plate([move(a,t,.018*s),place(.018*s,.014,side-.068),
        move(b,t,.018*s),place(.018*s,upper[1]-.031,side+.169)],retract(t,.026*s))
      const corner=place(s*.083,-.007,side-.024),axle=move(upper,t,.073*s)
      rib.block(span(corner,axle,.5),[.041,.32,.035],t,unit(corner,axle))
      ends.block(corner,[.091,.042,.104],t,Y)
    }
    const yoke=place(0,.158,side+.096)
    ends.block(yoke,[.202,.038,.044],t,Y)
    for(const s of signs){
      const low=display(s===1?g.outer:g.inner)
      const bracket=place(s*.25,-.416,side-.004)
      ends.block(bracket,[.085,.104,.049],t,Y)
      rod.tube(place(s*.242,-.446,side-.073),low,.02,.022)
      rod.tube(move(low,t,-.031),move(low,t,.031),.016,.016,10)
      ends.tube(bracket,low,.026,.029,10)
      const distal=move(joint,t,.016*s)
      A.tube(low,distal,.016,.016,12)
      ends.tube(span(low,joint,.02),span(low,joint,.15),.024,.022)
      rod.tube(span(low,distal,.167),span(low,distal,.31),.019,.019)
      ends.tube(span(low,distal,.87),distal,.02,.02)
      if(s===1)wire.cable([span(low,distal,.78),span(low,distal,.2),low,bracket,place(.244,-.14,side+.004)],.003)
    }
    ball(ends,joint,.026)
    // Stroke-gauge rods carry alternating 1/4-inch bands (PP 1389 p. 7).
    const reading=strokes[i]
    rod.tube(upper,move(upper,vn,reading),.006,.006,8)
    for(let k=0;k*.0127<reading;k++){
      const h=k*.0127
      gauges.tube(move(upper,vn,h),move(upper,vn,Math.min(h+.00635,reading)),.0064,.0064,8)
    }
    dish(pads,i)
  }
}

/** Mirrored sloping sides, eccentric elevation bearing and the two seams
 * of the ribbon boom, followed by a separate collector at the end. */
function collection(p:Part,head:Part){
  const op=operations[0],pose=sampler(op,op.end)
  const {D}=pose
  const at=(d:number,h=0,x=0)=>display(pose.station(d,h+.215,x))
  const rot=display(pivot),hinge=display(pose.hinge),az=unit(rot,hinge)
  const side=cross(Y,az),dir=unit(at(0),at(1)),up=cross(dir,side)
  const yoke=p.add('azimuth-bracket',steel),roller=p.add('elevation-hinge',grey)
  const whitework=p.add('housing',white),drive=p.add('drum',edge)
  const bracket=p.add('mirror-backs',dark),mirror=p.add('view-mirrors','#87b5c4')
  const lines=p.add('connections',straw),seams=p.add('welds',grey)
  yoke.box([-.254,-.104,(front+.921)/2],[.131,.09,.944-front])
  roller.box([-.254,-.102,front],[.168,.285,.046])
  for(const s of signs){
    yoke.tube([-.254+s*.052,-.252,front],[-.254+s*.052,-.08,.926],.022,.022,10)
    lines.cable([[-.254+s*.069,-.12,front],[-.254+s*.069,-.095,.884],move(rot,Y,-.033)],.005)
  }
  yoke.tube(move(rot,Y,-.169),rot,.073,.056,24)
  roller.tube(move(rot,Y,-.112),move(rot,Y,-.071),.076,.076,24)
  drive.tube(move(hinge,side,-.105),move(hinge,side,.105),.061,.061,20)
  for(const s of signs){
    const a=at(0,-.215,.086*s),b=at(-.05,.015,.086*s)
    roller.block(span(a,b,.5),[.021,.25,.067],side,unit(a,b))
    yoke.tube(at(0,-.215,s*.102),at(0,-.215,s*.109),.035,.035)
    const backing=at(.082,-.083,s*.09),n=unit(zero,add(retract(side,.6*s),retract(up,-.8)))
    const x=cross(dir,n)
    bracket.block(backing,[.074,.01,.084],x,n)
    mirror.block(move(backing,n,.006),[.065,.002,.074],x,n)
  }
  whitework.tube(at(-.044,-.051,-.073),at(-.044,-.051,.073),.111,.111,28)
  for(const s of signs)
    drive.tube(at(-.044,-.051,s*.073),at(-.044,-.051,s*.086),.065,.065,24)
  whitework.block(at(.061,-.014),[.143,.123,.226],side,up)
  for(const z of [.074,.151])yoke.block(at(z,-.01),[.147,.128,.012],side,up)
  roller.tube(at(.15),at(.232),.058,.036,18)
  drive.tube(at(.228),at(.241),.038,.038,18)
  const boom=p.add('two-ribbons',silver)
  boom.tube(at(.224),at(D-.194),.021,.021,20)
  for(const s of signs)seams.block(at((.226+D-.194)/2,0,.0215*s),[.004,.005,D-.194-.226],side,up)
  const tip=(d:number,h=0,x=0)=>at(D+d,h,x)
  const collar=head.add('collar',white),shaft=head.add('rotation-motor',steel)
  const jaw=head.add('fixed-jaw',silver),lid=head.add('sieve-lid',almond)
  const tooth=head.add('teeth',rim),screen=head.add('screen',dark)
  // Figure 4 is a scaled perspective. Use the kinematic reference point
  // for the leading tooth. No simulated load-dependent hinge rotation.
  collar.tube(tip(-.209),tip(-.181),.041,.041,20)
  shaft.tube(tip(-.207),tip(-.201),.043,.043,20)
  collar.tube(tip(-.184),tip(-.115),.032,.026,18)
  shaft.tube(tip(-.12),tip(-.081),.028,.024,16)
  shaft.tube(tip(-.153,.031),tip(-.065,.031),.013,.014,16)
  const prism=(d:Detail,vertices:P[],w:number)=>d.plate(vertices.map(v=>move(v,side,-w/2)),retract(side,w))
  prism(jaw,[tip(-.102,-.018),tip(-.009,-.006),tip(-.004,0),tip(-.086,.017),tip(-.103,.006)],.045)
  prism(lid,[tip(-.088,.015),tip(-.004,0),tip(-.037,.043),tip(-.077,.043)],.046)
  screen.block(tip(-.057,.044),[.041,.002,.033],side,up)
  for(let i=-5;i<=5;i++)tooth.block(tip(-.057,.0452,i*.0038),[.00085,.00075,.032],side,up)
  for(let i=-4;i<=4;i++)tooth.block(tip(-.057+.0035*i,.0456),[.039,.00075,.00072],side,up)
  for(let j=-3;j<=3;j++){
    tooth.tube(tip(-.012,-.002,j*.0065),tip(0,0,j*.0065),.0029,.00045,6)
    tooth.tube(tip(-.04,.042,j*.0065),tip(-.03,.043,j*.0065),.0027,.0006,6)
  }
  shaft.tube(tip(-.09,.006,-.026),tip(-.09,.006,.026),.006,.006)
  // Backhoe, magnet array, contact brush and two pivot plates.
  for(const s of signs){
    collar.block(tip(-.072,-.031,.022*s),[.005,.043,.011],side,up)
    shaft.tube(tip(-.072,-.012,.021*s),tip(-.072,-.012,.028*s),.006,.006)
  }
  jaw.block(tip(-.072,-.049),[.05,.018,.008],side,up)
  for(let i=-3;i<=3;i++)screen.tube(tip(-.072,-.055,.006*i),tip(-.072,-.063,.006*i),.0025,.0005,6)
  for(const s of signs)shaft.block(tip(-.066,-.046,.012*s),[.014,.015,.004],side,up)
  for(let i=-4;i<=4;i++)screen.tube(tip(-.072,-.04,.004*i),tip(-.059,-.038,.004*i),.001,.001,5)
}

/** Terminal descent. Two annuli of individual outlets, PP 1389 p. 41.
 * The exit radii and cant angles are documented, the pitch circles and
 * the orientation of one ring relative to the other are illustrative. */
export const engineStations=sectors.map(a=>{
  const f=planar(a),at=local(zero,f),t=cross(Y,f)
  const center=0
  return {f,t,center,at,o:at(center,-.567,.885)}
})
export function nozzle(index:number,origin:P){
  const inner=index<6,theta=(inner?12:20)*rad,angle=inner?index*PI/3:(index-6+.5)*PI/6
  const r=inner?.05:.101,offset=planar(angle)
  const axis=add(retract(down,cos(theta)),retract(offset,sin(theta)))
  const exit=move(origin,offset,r)
  return {exit,axis,r}
}
function descent(p:Part,tanks:Part){
  const chambers=p.add('chambers',white),manifold=p.add('manifolds',steel)
  const brackets=p.add('inclined-ties',grey),collars=p.add('insulators',almond)
  const liner=p.add('nozzle-throats',black),hoses=p.add('feed-lines',straw)
  for(const [i,{o,t,at,center}] of engineStations.entries()){
    const bodies=p.add('nozzles-'+(i+1),silver)
    const pt=(h:number)=>move(o,Y,h)
    const profile:Profile=[[0,.115],[.094,.115],[.093,.175],[.108,.201],[.114,.314],[.093,.352],[.072,.363],[0,.363]]
    chambers.lathe(profile,o,Y,24)
    port(manifold,pt(.072),Y,.096,.055,24)
    port(collars,pt(.119),Y,.108,.041,24)
    port(manifold,pt(.305),Y,.117,.016,24)
    port(brackets,pt(.344),Y,.091,.017,24)
    port(manifold,pt(.36),Y,.038,.039)
    brackets.block(at(center,-.273,front+.018),[.292,.264,.04],t,Y)
    for(const s of signs){
      const point=move(pt(.257),t,.122*s)
      manifold.tube(move(pt(.257),t,.09*s),point,.031,.028)
      brackets.tube(at(center+s*.119,-.18,front+.027),point,.018,.018)
      brackets.tube(at(center+s*.119,-.39,front+.027),point,.018,.018)
      hoses.cable([at(center+.116*s,-.105,front+.003),at(center+.116*s,-.127,.797),pt(.385)],.009)
    }
    for(let j=0;j<18;j++){
      const {exit,axis}=nozzle(j,o)
      const start=move(exit,axis,-.085)
      // 37.34 mm free diameter at each outlet. Keep the lip open.
      bodies.tube(start,exit,.009,.0205,10,true)
      bodies.lathe([[.0205,0],[.01867,0],[.017,-.008]],exit,axis,10)
      liner.tube(move(exit,axis,-.008),move(exit,axis,-.068),.017,.006,10,true)
      port(liner,move(exit,axis,-.067),axis,.006,.003,8)
    }
  }
  const sphere=tanks.add('titanium',white),weld=tanks.add('belts',almond)
  const valve=tanks.add('manifold',steel),feed=tanks.add('supply',straw)
  const support=tanks.add('tie-rods',silver),roll=tanks.add('roll-jets',dark)
  // Darnell & Wessel Fig. 5 shows the two Viking '75 spheres
  // on opposite sides. Only the 59.8 cm inner diameter is dimensioned.
  for(const side of signs){
    const f=retract(X,side),t=Z,at=reference(zero,t,Y,f),o=at(0,-.188,1.163)
    ball(sphere,o,.302,32)
    weld.tube(move(o,f,-.012),move(o,f,.012),.304,.304,32,true)
    port(valve,move(o,f,.295),f,.049,.038)
    port(feed,move(o,f,.324),f,.032,.039,8)
    for(const s of signs){
      support.tube(at(s*.156,-.422,.598),at(s*.172,-.34,1.015),.013,.016)
      support.tube(at(s*.148,-.024,.585),at(s*.175,-.055,1.014),.012,.016)
      const a=at(s*.219,-.223,1.367)
      valve.block(a,[.071,.06,.069],t,Y)
      const b=move(a,t,.052*s),c=move(a,t,.102*s)
      support.tube(a,b,.019,.017,10)
      roll.tube(b,c,.009,.022,12,true)
      feed.cable([move(o,f,.351),at(s*.087,-.272,1.458),at(s*.167,-.251,1.414),a],.006)
    }
    feed.cable([at(-.116,-.445,1.072),at(-.19,-.478,.942),
      at(-.342,-.471,.82),at(-.421,-.382,.769)],.009)
  }
}

/** Four continuous-wave directions belong to one TDLR. The separate RA
 * antenna shown here is the lander-mounted one, after aeroshell release. */
function belly(radar:Part){
  const support=radar.add('bracket',steel),base=radar.add('housings',almond)
  const rim=radar.add('radomes',grey),bar=radar.add('wiring',dark)
  const o:P=[0,-.47,.038]
  port(support,o,Y,.237,.018,20)
  base.tube(o,move(o,Y,-.069),.227,.203,20)
  for(let i=0;i<4;i++){
    const v=planar(PI*.25+i*PI*.5),d=unit(zero,add(retract(v,.32),down))
    const pivot=move(move(o,Y,-.062),v,.115)
    port(support,pivot,d,.077,.023,16)
    port(rim,move(pivot,d,.022),d,.067,.01,20)
    if(i%2===0)bar.cable([o,move(o,v,.315),move(move(o,v,.366),Y,.014)],.007)
  }
  port(support,[0,-.449,-.43],down,.14,.048,20)
  port(base,[0,-.496,-.43],down,.128,.012,24)
  port(rim,[0,-.507,-.43],down,.1,.007,20)
}

/** SNAP-19, fin tip diameter 23 in, height 15.6 in (JPL D-20757,
 * Part II). Show only the outer body. The upright arrangement is based
 * on the dedicated Viking '75 figures, not on the Pioneer mounting. */
export const snap={radius:23*.0254/2,height:15.6*.0254,station:.652}
function power(p:Part,c:Part){
  const flanges=p.add('flanges',silver),ribs=p.add('fin-ribs',grey),coolant=p.add('cables',straw)
  const beams=p.add('bridges',edge)
  const skirt=c.add('cover',white),lip=c.add('joined-edges',almond)
  const roof=c.add('sloping-roofs',rim),seals=c.add('seals',edge),straps=c.add('fasteners',steel)
  for(const s of signs){
    const o:P=[s*snap.station,.038,0],at=(x:number,y:number,z:number):P=>[s*(snap.station+x),y,z]
    const main=p.add('generator-'+(s>0?1:2),dark),fins=p.add('fins-'+(s>0?1:2),'#617172')
    beams.box(at(-.067,.018,0),[.47,.032,.407])
    flanges.box(at(0,.035,0),[.355,.009,.337])
    main.lathe([[0,0],[.117,0],[.117,.012],[.109,.016],[.109,.294],
      [.122,.302],[.122,.356],[.104,.38],[.056,snap.height],[0,snap.height]],o,Y,30)
    for(const h of [.021,.284,.347])port(flanges,move(o,Y,h),Y,.124,.009,24)
    for(let k=0;k<6;k++){
      const phi=k*PI/3,f=planar(phi),t=cross(Y,f),loc=local(o,f)
      const fin=(x:number,y:number)=>loc(0,y,x)
      fins.plate([fin(.103,.018),fin(snap.radius,.018),fin(snap.radius,.277),fin(.103,.277)],retract(t,.004))
      for(let j=0;j<3;j++)
        ribs.tube(loc(.002,.045+.1*j,.105),loc(.002,.045+.1*j,.287),.003,.002,6)
    }
    for(const k of signs)coolant.cable([at(-.035,.074,.091*k),at(-.203,.062,.116*k),
      at(-.283,.035,.157*k),at(-.317,.001,.17*k)],.006)
    // Eight-sided wrap, slightly cut away where it clears the tank crown.
    const shape:([number,number])[]=[[-.31,-.294],[.26,-.323],[.36,-.225],[.36,.225],
      [.26,.323],[-.31,.294],[-.335,.248],[-.335,-.248]]
    const eave=(j:number,h:number)=>at(shape[j][0],h,shape[j][1])
    const crown=(j:number)=>at(shape[j][0]*.515,.46,shape[j][1]*.53)
    const hem=(j:number)=>eave(j,j===2||j===3?.11:.012)
    const upper=(j:number)=>eave(j,.316)
    roof.plate(shape.map((_,i)=>crown(i)),[0,.004,0])
    for(let j=0;j<8;j++){
      const next=(j+1)%8
      skirt.face(hem(j),hem(next),upper(next),upper(j))
      roof.face(upper(j),upper(next),crown(next),crown(j))
      lip.tube(upper(j),upper(next),.007,.007,8)
      lip.tube(crown(j),crown(next),.004,.004,6)
      seals.tube(hem(j),hem(next),.004,.004,6)
      if(j%2===0)lip.tube(hem(j),upper(j),.005,.005,6)
      if(j===0||j===4||j===6){
        for(let k=0;k<9;k++)ball(straps,span(upper(j),upper(next),(k+.5)/9),.0055,6)
      }
    }
    port(seals,at(.01,.463,0),Y,.101,.003,32)
    port(skirt,at(.01,.466,0),Y,.096,.002,32)
    // Two seam tapes on the windward side.
    for(const k of signs){
      lip.tube(at(.355,.14,.174*k),at(.355,.318,.174*k),.008,.008,8)
      seals.tube(at(.359,.145,.164*k),at(.359,.313,.164*k),.003,.003,6)
    }
  }
}

/** Instruments in the exposed deck volume. Three sample outlets lead to
 * the instrument compartment. Chart patches identify their functions and
 * orientation, not the reflectance or count of actual calibration swatches. */
function instruments(p:Part){
  const units=p.add('processor-housings',white),flares=p.add('flanges',silver)
  const ports=p.add('funnels',dark),links=p.add('sample-chutes',grey)
  const body=p.add('assay-instruments',almond,true)
  // Approximate locations: X-ray fluorescence at left (from in front),
  // with the organic and biological sample processors to its right.
  const targets:[number,number,number,number][]=[
    [-.143,.376,.185,.065],[.005,.502,.153,.053],[.157,.41,.211,.059],
  ]
  for(const [x,z,h,r] of targets){
    const origin:P=[x,0,z],pt=(d:number)=>move(origin,Y,d)
    port(flares,origin,Y,r+.016,.014)
    port(units,pt(.011),Y,r,h-.011,24)
    flares.tube(pt(h-.046),pt(h-.037),r+.002,r+.002,24)
    units.lathe([[r*.66,h-.016],[r*.92,h],[r+.013,h+.017],[r+.012,h+.021],[r*.87,h+.021]],origin,Y,20)
    ports.tube(pt(h+.02),pt(h-.03),r*.87,.021,20,true)
    port(ports,pt(h-.003),Y,r*.68,.006)
    port(links,pt(-.076),Y,.028,.076)
    if(x>-.14){
      const cap=unit(zero,[0,.94,-.35]),place:P=[x,h+.044,z-r]
      links.tube(pt(h-.04),place,.013,.01)
      const axis=cross(X,cap)
      port(flares,place,axis,r*.69,.008,16)
      port(units,move(place,axis,.007),axis,r*.6,.004,16)
    }
    body.box([x,-.129,z],[.119,.131,.143])
  }
  // Landed Viking 1 kept its seismometer locked on the deck.
  const hooks=p.add('seismometer-fittings',steel)
  units.box([-.187,.078,-.539],[.208,.149,.187])
  flares.box([-.187,.015,-.539],[.231,.03,.213])
  hooks.box([-.187,.152,-.539],[.187,.019,.17])
  for(const s of signs){
    links.tube([-.187+.081*s,0,-.411],[-.187+.081*s,.186,-.553],.009,.009)
    links.tube([-.187+.081*s,.01,-.698],[-.187+.081*s,.186,-.553],.009,.009)
    hooks.tube([-.187+.081*s,.173,-.573],[-.187+.081*s,.173,-.513],.016,.016)
  }
  // Scale grid, magnifier, two roof targets and a magnet/UV reference.
  const grid=p.add('rulings',steel),mirror=p.add('magnifier','#7fafbd')
  const ink=p.add('black',black),ivory=p.add('white',rim)
  const color=[p.add('ochre',straw),p.add('orange',orange),p.add('blue',blue),p.add('red',copper)]
  for(let j=0;j<=12;j++){
    grid.box([0,.001,.315-.05*j],[.504,.0015,.0026])
    if(j<=10)grid.box([.05*j-.25,.0013,.015],[.0024,.0016,.60])
  }
  const board=(base:P,front:P,w:number,h:number,c:number,r:number)=>{
    const t=cross(Y,front),v=cross(front,t)
    const at=reference(base,t,v,front)
    grid.block(at(0,h/2,0),[w,h,.011],t,v)
    for(let i=0;i<r;i++)for(let j=0;j<c;j++){
      const paint=i===r-1?color[j%4]:i===0||i===r-2?((j+i)%2?ink:ivory):[ivory,links,grid,ports,ink][j%5]
      paint.block(at((j+.5-c/2)*w/c,(i+.5)*h/r,.006),[.86*w/c,.84*h/r,.002],t,v)
    }
  }
  const a:P=[-.226,.058,-.268],b:P=[-.226,.265,-.268]
  links.tube([-.226,0,-.268],b,.02,.022)
  board(a,unit(zero,[.44,.48,.85]),.145,.184,5,7)
  for(const s of signs)board([s*.268,.112,-.112],unit(zero,[-.54*s,.33,.88]),.129,.161,5,6)
  const n=unit(zero,[.56,.21,.81])
  const base:P=[-.078,.205,-.329]
  ports.tube(base,move(base,n,.036),.066,.07,24)
  links.tube(base,[-.078,0,-.329],.018,.024)
  port(mirror,move(base,n,.034),n,.065,.006,24)
  // Narrow service lines down the middle of the deck, non-operating
  // after landing. No claim about the termination of each line.
  for(let i=0;i<4;i++){
    const x=.027+i*.013
    grid.cable([[x,0,-.317],[x,.483,-.317],[x,.428,.144],[x,.157,.277],[x,0,.282]],.005)
    for(const y of [.065,.186])ivory.box([x,y,-.317],[.012,.011,.013])
  }
  // Magnet cleaning brush beside the inboard face of leg 2.
  const brush=unit(zero,[.47,.88,0])
  ports.tube([.595,0,.492],[.595,.128,.492],.011,.011)
  grid.box([.595,.131,.492],[.056,.019,.04])
  for(let i=0;i<7;i++)port(ink,[.577+.006*i,.137,.492],brush,.002,.024,6)
}
export const sensorPoint:P=[1.014,.7,.23]
function weather(p:Part){
  const base:P=[.633,.059,.318],mast=p.add('boom',white),joins=p.add('couplers',steel)
  const probe=p.add('sensor-head',almond),wires=p.add('thermocouples',dark),loom=p.add('cable',edge)
  const end=move(sensorPoint,Y,-.072),v=unit(base,end)
  const t=cross(Y,v)
  mast.box([.633,.032,.318],[.082,.071,.104])
  joins.tube(move(base,t,-.066),move(base,t,.066),.046,.046,18)
  mast.tube(base,end,.027,.017)
  for(const d of [.105,.33,.65,.885,.97]){
    const c=span(base,end,d)
    joins.tube(move(c,v,-.014),move(c,v,.014),.031-.007*d,.031-.007*d)
  }
  loom.cable([move(base,t,.032),move(span(base,end,.34),t,.032),move(span(base,end,.67),t,.029),end],.005)
  probe.box(end,[.055,.069,.049])
  port(joins,end,Y,.015,.066)
  // Two mutually perpendicular hot films and a reference probe in
  // between (Viking 1 Early Results, p. 50). Three ambient thermocouples.
  for(const a of [0,PI/4,PI/2]){
    const f=planar(a)
    const target=move(sensorPoint,f,.048)
    const start=move(sensorPoint,Y,-.017)
    joins.tube(start,move(target,Y,-.017),.002,.002,6)
    wires.tube(move(target,Y,-.019),target,.0015,.0015,6)
    wires.tube(target,sensorPoint,.0015,.0015,6)
  }
  port(joins,move(sensorPoint,Y,-.02),Y,.004,.021)
  for(const x of [-.012,0,.012]){
    const t=move(move(end,X,x),Y,-.008)
    wires.cable([t,move(t,Z,.054),move(move(t,Z,.054),Y,.013),move(t,Y,.013)],.0012,5)
  }
}

export const highGain={
  vertex:[.086,.847,-.546] as P,axis:unit(zero,[-.32,.44,.856]),focus:.268,radius:.38,
}
function aerials(p:Part){
  const yoke=p.add('two-axis-mount',grey),boom=p.add('s-band-mast',white)
  const box=p.add('drive',edge),loom=p.add('connections',straw)
  const back=p.add('dish-back',almond),dish=p.add('s-band-reflector',rim)
  const feed=p.add('central-feed',white),ringLip=p.add('edge',silver),lens=p.add('feed-cap',dark)
  const {vertex,axis,focus,radius}=highGain
  const u=cross(Y,axis),v=cross(axis,u),at=reference(vertex,u,v,axis)
  const base:P=[.113,0,-.638],arm=at(0,0,-.102)
  port(box,base,Y,.091,.071,20)
  port(yoke,move(base,Y,.055),Y,.071,.064,18)
  const centre:P=[.113,.165,-.638]
  boom.tube(move(base,Y,.101),centre,.058,.045)
  boom.tube(centre,arm,.034,.029,18)
  const mid=span(centre,arm,.88)
  yoke.tube(span(centre,arm,.79),mid,.044,.041)
  yoke.tube(at(-.071,0,-.1),at(.071,0,-.1),.051,.051,16)
  for(const s of signs){
    box.tube(at(.06*s,0,-.1),at(.081*s,0,-.1),.043,.043)
    yoke.tube(at(.049*s,0,-.1),at(.035*s,0,-.012),.02,.022)
    loom.cable([move(base,X,.064*s),move(centre,X,.052*s),move(mid,X,.042*s),at(.054*s,0,-.089)],.005)
  }
  const sag=(r:number)=>r*r/(4*focus)
  const depth=.009
  const shell:Profile=Array.from({length:17},(_,i)=>{
    const r=radius*i/16
    return [r,sag(r)]
  })
  dish.lathe(shell.slice().reverse(),vertex,axis,56)
  back.lathe(shell.map(([r,h])=>[r,h-depth]),vertex,axis,48)
  ringLip.tube(at(0,0,sag(radius)-depth),at(0,0,sag(radius)),radius,radius,56,true)
  for(let j=0;j<12;j++){
    const a=turn*j/12,points:P[]=[]
    for(let i=1;i<=8;i++)points.push(ring(at(0,0,sag(radius*i/8)-depth),u,v,radius*i/8,a))
    back.cable(points,.006,6)
  }
  box.tube(at(0,0,-.05),at(0,0,-.002),.07,.07,24)
  feed.lathe([[.042,0],[.043,.013],[.018,.022],[.012,focus-.028],
    [.029,focus-.009],[.037,focus+.009],[.038,focus+.054]],vertex,axis,24)
  port(ringLip,at(0,0,focus+.047),axis,.046,.012,24)
  port(lens,at(0,0,focus+.058),axis,.037,.005,24)
  // UHF relay and low-gain S-band mount on the camera 2 side.
  const star=p.add('s-band-omni',dark),relay=p.add('uhf',grey)
  const pole:P=[-.744,.361,.34]
  const bottom:P=[-.635,0,.341]
  boom.tube(bottom,pole,.013,.012)
  port(box,pole,Y,.022,.027,12)
  for(let k=0;k<4;k++){
    const t=planar(k*PI/2)
    star.tube(move(pole,Y,.022),move(move(pole,Y,.034),t,.052),.004,.003)
  }
  star.tube(pole,move(pole,Y,.079),.004,.004)
  const anchor:P=[-.49,0,-.379],hub:P=[-.794,.302,-.443]
  yoke.tube(anchor,hub,.024,.018,12)
  yoke.tube([-.302,0,-.566],hub,.013,.015)
  port(lens,move(hub,Y,-.044),Y,.028,.087)
  for(let k=0;k<4;k++){
    const a=k*PI/2+.6,d=planar(a)
    relay.tube(hub,move(hub,d,.128),.01,.01)
    for(const s of signs){
      const t=move(move(hub,d,.117),Y,s*.036)
      relay.tube(t,move(t,d,.054),.019,.033,12)
      port(ringLip,move(t,d,.05),d,.035,.006)
      port(box,move(t,d,.055),d,.029,.004)
      relay.tube(move(hub,d,.098),t,.009,.01)
    }
  }
}

export function buildViking(c:Context){
  const parts:Part[]=[]
  const group=(id:string,d:P)=>{
    const p=new Part(id,d)
    parts.push(p)
    return p
  }
  chassis(group('body',[-1.5,0,0]),group('frame',[0,-.75,-.9]),group('avionics',[1.26,.4,-.9]))
  landing(group('legs',[0,-.91,.29]),group('footpads',[0,-1.7,0]))
  descent(group('propulsion',[.84,-1.12,.69]),group('tank',[1.65,-.07,0]))
  belly(group('radar',[-.82,-1.32,.57]))
  power(group('service',[-1.43,.18,-.49]),group('shields',[-1.42,1.21,-.5]))
  aerials(group('antenna',[.05,1.41,-1.19]))
  instruments(group('instruments',[.71,1.1,.18]))
  imaging(group('cameras',[-.29,1.34,.65]))
  weather(group('weather',[1.29,.79,.56]))
  collection(group('sampler',[-.19,0,1.15]),group('collector',[-.64,-.34,1.65]))
  for(const p of parts)p.finish(c,1)
}
