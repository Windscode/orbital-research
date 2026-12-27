import * as THREE from 'three'
import type {ModelBuilderContext as Context,Point3 as P} from './modelTypes'
import {Part,add,col,cross,move,reference,signs,span,unit,X,Y,Z,zero,type Pose} from './modelDetail'
import {insightGeometry as frame} from './insightGeometry'
import {ultraFlex} from './ultraFlex'

// InSight in May 2019. The deck lies in the XZ plane, local Y up.
// Metres about the deck centre, viewer XYZ = (+Ysm, -Zsm, -Xsm).
// This is not a geographic ENU basis. In particular local gravity
// differs from deck normal by nearly four degrees. Golombek et al. Table 2
// and NAIF SK/CK/FK origins are independent constraints. Hand-built
// envelopes between them are approximate, as are the dust-free colours.
// Deck, stowage and avionics cues: InSight PIP Fig 3.1-1. Compare the
// post-deployment photo PIA23203 rather than replacing the empty mounts.
const {PI,sin,cos}=Math,tau=2*PI
const ink='#232d34',voided='#101a23',iron='#45505c',navy='#233955',blue='#325f89',glass='#47859c'
const alloy='#a2acb3',steel='#697781',ice='#d1d9da',cream='#f0ebdd',white='#f8f8f2'
const linen='#c7bfae',slate='#877f73',gold='#d9a047',sand='#edd296',bronze='#96502d',copper='#ba7542'
const size=.85
const {joints,rotation,survey}=frame,down:P=[...frame.siteDown]
const p=(a:readonly number[]):P=>[a[0],a[1],a[2]]
const at=(v:P,x:number,y:number,z:number)=>add(v,[x,y,z])
const polar=(angle:number,r:number,h=0):P=>[cos(angle)*r,h,sin(angle)*r]
const ring=(origin:P,r:number,y:number,a:number)=>add(origin,polar(a,r,y))
const support=(a:number)=>reference(zero,polar(a,1),Y,polar(a+PI/2,1))
const axis=(v:P,axis:P=Y)=>(h:number)=>move(v,axis,h)
const plateEdge=[
  [.78,-.305],[.78,.42],[.651,.703],[.492,.832],[.245,.923],[.128,.949],
  [-.167,.949],[-.386,.892],[-.577,.755],[-.705,.576],[-.78,.355],[-.78,-.329],
  [-.684,-.611],[-.489,-.793],[-.222,-.898],[.22,-.898],[.492,-.796],[.678,-.612],
]
const lip=(y:number,t=1)=>plateEdge.map(([x,z]):P=>[x*t,y,z*t])
const stowSeis:P=[.032,0,.364]

function deck(){
  const b=new Part('body',[0,.81,-.68])
  const rim=lip(-.049),trim=b.add('edge-binding',alloy),rail=b.add('equipment-rail',iron)
  const heads=b.add('deck-studs',ice),brackets=b.add('retainers',gold)
  b.add('deck-sandwich',steel).plate(rim,[0,.044,0])
  b.add('deck-top',slate).plate(lip(-.005,.993),[0,.005,0])
  for(let i=0;i<rim.length;i++){
    const a=rim[i],q=rim[(i+1)%rim.length]
    trim.tube(at(a,0,.041,0),at(q,0,.041,0),.009,.009,8)
    rail.tube(a,q,.011,.011,8)
    for(let k=0;k<3;k++){
      const s=move(zero,span(a,q,k/3),.967)
      heads.tube([s[0],0,s[2]],[s[0],.004,s[2]],.007,.007,6)
    }
    brackets.box(at(a,0,.018,0),[.027,.057,.029])
  }
  for(const t of signs){
    rail.box([.38*t,-.055,.032],[.029,.044,1.407])
    rail.box([0,-.055,.312*t],[1.41,.04,.03])
    rail.box([.722*t,-.05,-.023],[.066,.061,.752])
    for(const d of [-.325,.291])brackets.box([t*.724,-.061,d],[.116,.078,.056])
  }
  // Six fiducial centres come from the structure SPK, not the deck sketch.
  const targets=[joints.target1,joints.target2,joints.target3,joints.target4,joints.target5,joints.target6]
  for(const [i,xyz] of targets.entries()){
    const centre=p(xyz),f=axis(centre)
    rail.tube(f(-.008),centre,.024,.024,16)
    const plate=b.add('fiducial-'+(i+1),cream)
    plate.tube(f(-.001),f(.0004),.021,.021,16)
    for(const s of signs)b.add('fiducial-quarters',voided).box(at(centre,.007*s,.0009,.007*s),[.014,.001,.014])
    heads.tube(f(.001),f(.002),.003,.003,8)
  }
  // Cut-outs over tank ends, empty WTS restraints and deployment seats.
  for(const s of signs){
    const pos:P=[s*.358,0,s*.636]
    rail.tube(pos,move(pos,Y,.012),.132,.132,28)
    b.add('tank-hatch',linen).tube(move(pos,Y,.012),move(pos,Y,.017),.122,.122,28)
    for(let i=0;i<8;i++)heads.tube(ring(pos,.116,.017,i*PI/4),ring(pos,.116,.022,i*PI/4),.005,.005,6)
  }
  const bed=p(survey.inlet)
  const outer=b.add('WTS-hold-downs',steel)
  outer.lathe([[.329,0],[.359,0],[.359,.009],[.329,.009],[.329,0]],bed,Y,48)
  for(let i=0;i<6;i++){
    const a=.1+i*tau/6
    const c=ring(bed,.342,.019,a)
    rail.box(c,[.07,.044,.033],-a+PI/2)
    trim.tube(ring(bed,.342,.04,a),ring(bed,.342,.067,a),.015,.011,10)
    brackets.tube(ring(bed,.342,.058,a),ring(bed,.342,.07,a),.017,.016,10)
  }
  outer.lathe([[.15,0],[.166,0],[.166,.009],[.15,.009],[.15,0]],stowSeis,Y,32)
  for(let i=0;i<3;i++){
    const a=PI/6+i*tau/3,u=ring(stowSeis,.156,.024,a)
    brackets.box(u,[.054,.053,.066],-a)
    trim.tube(u,move(u,Y,.029),.023,.018,10)
    rail.tube(at(u,0,.029,0),at(u,0,.033,0),.014,.014,10)
  }
  const hp1:P=[-.402,.011,-.413],hp2:P=[-.216,.011,.075]
  trim.tube(hp1,hp2,.018)
  for(const a of [hp1,hp2]){
    rail.box(a,[.112,.03,.071],.365)
    heads.box(at(a,0,.026,0),[.045,.03,.055],.365)
  }
  const locks=b.add('IDA-launch-locks',alloy)
  for(const a of [[-.555,.012,-.167],[-.323,.012,.34],[-.286,.013,.468]] as P[]){
    rail.box(a,[.107,.024,.052],.38)
    for(const t of signs){
      locks.box(at(a,t*.039,.042,0),[.017,.072,.049])
      brackets.tube(at(a,t*.039,.068,-.026),at(a,t*.039,.068,.026),.011)
    }
  }
  // North edge twin passenger chips and the eight-element laser retroreflector.
  for(const s of signs)heads.tube([s*.024,.002,-.849],[s*.024,.006,-.849],.011,.011,12)
  const lr:P=[.475,0,-.63]
  b.add('LaRRI',ink).lathe([[0,0],[.047,0],[.041,.02],[.026,.034],[0,.035]],lr,Y,18)
  for(let i=0;i<8;i++){
    const a=tau*i/8
    b.add('corner-cubes',glass).tube(ring(lr,.028,.021,a),ring(lr,.037,.032,a),.009,.009,8)
  }
  // Cabling retained on the landed deck. Bend paths are illustrative.
  const cable=b.add('deck-wiring',copper)
  for(const s of signs){
    const points:P[]=[[s*.612,.014,-.447],[s*.533,.017,-.465],[s*.461,.02,-.382],[s*.452,.023,-.136],
      [s*.492,.022,-.076],[s*.513,.023,.093],[s*.463,.018,.23],[s*.396,.018,.276],[s*.367,.018,.384]]
    cable.cable(points,.012)
    for(const v of points)heads.box(v,[.028,.029,.019])
  }
  // Recessed deck panels, retention pins, surface harness straps and
  // thermal-blanket seams follow the test-article and post-deployment photos.
  const fixtures=b.add('press-fit-rings',steel),ties=b.add('foil-ties',linen)
  for(const [x,z,rot] of [
    [.361,.581,.32],[-.432,-.637,.49],[.608,-.287,-.18],[-.666,.235,.21],
    [-.081,.718,.14],[.545,.428,.05],[-.51,-.247,.33],
  ]){
    const v:P=[x,0,z]
    fixtures.box(v,[.092,.012,.088],rot)
    heads.tube(v,at(v,0,.014,0),.028,.028,16)
    rail.tube(at(v,0,.013,0),at(v,0,.019,0),.021,.023,16)
    for(let i=0;i<4;i++){
      const a=i*PI/2+.76-rot
      heads.tube(ring(v,.046,.005,a),ring(v,.046,.011,a),.004,.004,6)
    }
  }
  for(const [x,z] of [[.295,.116],[-.104,.206],[-.418,.002],[.586,-.166],[.153,-.634],[-.215,-.718]]){
    ties.box([x,.004,z],[.112,.01,.064],.42)
    rail.box([x,.011,z],[.082,.006,.044],.42)
  }
  const tracks=b.add('harness-bridges',alloy)
  for(const t of signs){
    const path:P[]=[[t*.043,.008,-.731],[t*.122,.019,-.675],[t*.281,.019,-.688],[t*.412,.018,-.653],[t*.556,.022,-.544],[t*.582,.033,-.442]]
    for(const s of signs)cable.cable(path.map(a=>at(a,.005*s,0,.009*s)),.006)
    for(const v of path)tracks.box(v,[.029,.02,.045],-.45*t)
    rail.box([.705*t,.013,-.104],[.074,.031,.108])
    for(let j=0;j<4;j++)brackets.box([.707*t,.03,-.137+.023*j],[.065,.011,.009])
    const forward:P[]=[[t*.405,.024,.237],[t*.453,.027,.314],[t*.503,.024,.4],[t*.49,.025,.552],[t*.411,.018,.664]]
    cable.cable(forward,.008)
    for(const v of forward)tracks.box(v,[.036,.022,.024])
  }
  for(const r of [.309,.361])fixtures.lathe([[r,.001],[r+.006,.001],[r+.006,.013],[r,.013],[r,.001]],bed,Y,40)
  for(let i=0;i<12;i++){
    const a=i*tau/12
    heads.tube(ring(bed,.333,.009,a),ring(bed,.333,.016,a),.006,.006,6)
  }
  for(let i=0;i<3;i++){
    const f=support(PI/2+i*tau/3)
    for(const t of signs){
      const a=f(.679,.015,t*.118)
      rail.box(a,[.068,.034,.052],-i*tau/3)
      heads.tube(a,move(a,Y,.024),.009)
      brackets.tube(f(.658,.026,t*.1),f(.7,.026,t*.069),.008)
    }
  }
  return b
}

function equipment(){
  const b=new Part('equipment',[0,-.98,-.39])
  const shell=b.add('thermal-enclosure',gold),seams=b.add('MLI-binding',sand)
  const board=b.add('component-deck',steel,true)
  const hex=(y:number,r:number)=>Array.from({length:6},(_,i)=>polar(i*PI/3,r,y))
  const sides=hex(-.39,.537)
  for(let i=0;i<6;i++){
    const a=sides[i],d=sides[(i+1)%6]
    shell.face(a,move(a,Y,.344),move(d,Y,.344),d)
    seams.tube(a,move(a,Y,.344),.013,.013,8)
    seams.tube(a,d,.013,.013,8)
    const h=span(a,d,.5)
    const normal=unit(zero,[h[0],0,h[2]])
    for(const s of signs){
      const u=move(span(a,d,.5+.176*s),Y,.155)
      b.add('thermal-patches',cream).block(move(u,normal,.009),[.099,.164,.014],unit(a,d),Y)
    }
  }
  b.add('base-panel',ink).plate(sides,[0,.03,0])
  board.plate(hex(-.358,.455),[0,.029,0])
  for(const [name,x,z,w,d,h,col] of [
    ['C-DH',-.231,-.155,.169,.184,.193,alloy],['PDDU',.204,-.196,.156,.134,.146,blue],
    ['UHF',-.216,.077,.181,.158,.227,iron],['SEIS-Ebox',-.055,.231,.211,.142,.191,copper],
    ['HP3-BEE',.193,.152,.142,.152,.198,gold],['SDST',.034,-.255,.128,.098,.241,steel],
  ] as const){
    b.add(name,col,true).box([x,-.329+.5*h,z],[w,h,d])
    for(let i=0;i<4;i++)b.add('electronics-lids',ice,true).box([x+(.212*i-.319)*w,-.327+h,z],[w*.131,.007,.845*d])
  }
  for(const t of signs){
    const pos:P=[.021+.062*t,-.205,-.018]
    b.add('li-ion-'+(t===1?'a':'b'),linen,true).box(pos,[.115,.25,.215])
    b.add('battery-terminals',gold,true).box(at(pos,0,.125,0),[.095,.016,.046])
  }
  const pipes=b.add('heat-pipes',copper,true)
  for(const s of [-1,0,1])pipes.cable([[-.267,-.33,-.223+s*.03],[-.321,-.312,.09+s*.03],[-.122,-.29,.322+s*.03],[.166,-.307,.306+s*.03]],.008)
  // The UHF helix is under the tall cylindrical radome. It is separate
  // from both RISE horns and points normal to the lander deck.
  const h:P=[.337,0,.39],u=axis(h)
  b.add('helix-base',iron).tube(h,u(.041),.116,.106,26)
  b.add('UHF-radome',linen).tube(u(.041),u(.383),.101,.101,32)
  b.add('UHF-cap',ice).tube(u(.376),u(.388),.106,.104,32)
  for(const t of signs)seams.tube(at(h,.101*t,.04,0),at(h,.101*t,.38,0),.004,.004,6)
  const points=Array.from({length:68},(_,i)=>ring(h,.078,.041+.315*i/67,i*tau/15))
  b.add('UHF-helix',copper,true).cable(points,.004,5)
  b.add('thermal-battery',steel).box([.585,.026,-.566],[.072,.056,.096],.44)
  b.add('radar-electronics',bronze).box([-.488,.04,.573],[.217,.087,.193],-.41)
  b.add('radar-blanket',ice).box([-.488,.091,.573],[.223,.018,.2],-.41)
  return b
}

function landing(){
  const b=new Part('legs',[0,-1.19,-.09])
  const rods=b.add('struts',alloy),hinges=b.add('joints',iron),foil=b.add('bands',gold)
  for(let i=0;i<3;i++){
    const a=i*tau/3-PI/2,f=support(a),n=polar(a+PI/2,1)
    // Place the three feet on the local horizontal through the survey
    // point below the spacecraft. Contact depths & soil are not measured.
    const g=p(survey.deckGround),q=f(1.277,0,0)
    const y=g[1]-((q[0]-g[0])*down[0]+(q[2]-g[2])*down[2])/down[1]
    const foot=f(1.277,y,0),up=move(zero,down,-1)
    const hub=move(foot,up,.059),start=f(.683,-.071,0),arm=unit(start,hub)
    const d=(t:number)=>span(start,hub,t)
    b.add('foot-'+i,linen,false,'lander-footpad').lathe([[0,0],[.081,0],[.144,.014],[.153,.03],[.143,.039],[.127,.028],[.078,.014],[0,.014]],foot,up,28)
    hinges.tube(move(foot,up,.011),hub,.043,.031)
    foil.tube(move(foot,up,.041),move(foot,up,.053),.047)
    const pivot=axis(start,n)
    hinges.tube(pivot(-.077),pivot(.077),.052,.052,14)
    rods.tube(start,d(.57),.041,.043,14)
    b.add('pistons',steel).tube(d(.555),hub,.032,.028,14)
    hinges.tube(d(.48),d(.577),.049,.047,14)
    for(const t of [.075,.42,.57,.892])foil.tube(d(t),d(t+.024),.045,.045,14)
    for(const s of signs){
      const top=f(.652,-.085,s*.145),end=d(.671)
      hinges.box(top,[.084,.081,.057],-a)
      rods.tube(top,end,.018)
      foil.tube(top,span(top,end,.14),.023)
      if(s>0){
        hinges.tube(move(end,arm,-.058),move(end,arm,.026),.042)
        const pin=axis(end,n)
        rods.tube(pin(-.048),pin(.048),.025)
        hinges.tube(move(hub,n,-.041),move(hub,n,.041),.021)
      }
      hinges.tube(pivot(s*.06),pivot(s*.083),.063)
    }
  }
  return b
}

function propulsion(){
  const b=new Part('propulsion',[.59,-1.15,.17])
  const rim=b.add('bands',alloy),clamps=b.add('brackets',iron),lines=b.add('lines',gold)
  for(const s of signs){
    const c:P=[s*.351,-.267,s*.652]
    b.add(s===1?'tank-east':'tank-west',bronze).put(new THREE.SphereGeometry(.163,22,16).scale(1,1.342,1),c)
    clamps.tube(at(c,0,.163,0),at(c,0,.238,0),.092,.092,18)
    rim.tube(at(c,0,-.017,0),at(c,0,.017,0),.17,.17,22)
    lines.cable([at(c,0,-.222,0),at(c,0,-.245,0),at(c,-s*.118,-.238,-s*.11),at(c,-s*.153,-.101,-s*.22)],.012)
  }
  const engine=(name:string,p:P,dir:P,r:number)=>{
    const a=axis(p,dir)
    clamps.tube(a(-r*.7),a(.3*r),r*.67,r*.67,14)
    b.add(name,steel).lathe([[r*.493,r*.18],[r*.886,r*1.85],[r,r*2.54],[r*.891,r*2.54],[r*.382,r*.18]],p,dir,16)
    b.add('throats',voided).tube(a(r*.18),a(r*.51),r*.4,r*.51)
    rim.tube(a(r*.29),a(r*.59),r*.684,r*.73,16)
    rim.tube(a(r*2.31),a(r*2.54),r*1.01,r*1.011,16,true)
  }
  // Twelve descent engines. The deck drawing suggests three stations.
  // This grouping, cant and feed layout carry no propulsive calibration.
  for(let i=0;i<3;i++){
    const angle=PI/2+i*tau/3,n=polar(angle,1),f=support(angle)
    const top=f(.711,-.046,0)
    clamps.block(f(.704,-.218,0),[.246,.031,.271],n,Y)
    b.add('valve-manifold',gold).tube(top,f(.711,-.206,0),.087,.089,14)
    rim.tube(top,f(.711,.013,0),.096,.092,16)
    clamps.tube(f(.711,.013,0),f(.711,.018,0),.076,.076,16)
    b.add('top-port',steel).tube(f(.711,.018,0),f(.711,.032,0),.046,.054,14)
    for(const s of signs)for(const t of signs){
      const v=f(.704+s*.062,-.251,t*.066)
      const d=unit(zero,f(.055+s*.042,-1,t*.04))
      engine('descent-'+i,v,d,.047)
      lines.cable([v,at(v,0,.152,0),f(.709,-.095,.069*t)],.008)
    }
  }
  // Four rocket-engine modules, each with a reaction-control thruster
  // and a separate trajectory-correction thruster.
  for(const s of signs)for(const t of signs){
    const x=s*.526+t*.208,z=s*.875-t*.111
    const v:P=[x,-.095,z]
    const normal=unit(zero,[x,0,z]),u=cross(normal,Y)
    const h=reference(v,normal,Y,u)
    clamps.block(v,[.204,.127,.131],normal,Y,u)
    rim.block(h(.021,.068,0),[.173,.017,.141],normal,Y,u)
    lines.block(h(.021,.078,0),[.084,.009,.089],normal,Y,u)
    engine('TCM',h(.107,.008,.029),normal,.024)
    engine('RCS',h(.107,-.022,-.028),normal,.014)
    lines.tube(h(-.098,0,0),move(h(-.098,0,0),normal,-.139),.015)
    rim.block(h(-.149,.029,0),[.13,.076,.091],normal,Y,u)
  }
  return b
}

function antennas(){
  const b=new Part('rise',[1.29,.45,-.16])
  for(const t of signs){
    const id=t>0?'east':'west',r=rotation[id]
    // Table 2 gives the LOWEST point on the mounting circle, not its
    // centre. The FK's local +Y lies in the flange and points downhill.
    const bottom=p(t>0?survey.riseEast:survey.riseWest)
    const u=col(r,0),v=col(r,1),d=col(r,2),rad=.0381
    const centre=move(bottom,v,-rad),f=axis(centre,d),base:P=[bottom[0],0,bottom[2]]
    const rim=b.add('flange-'+id,steel)
    const point=(a:number,h:number,scale=1)=>move(move(f(h),v,rad*cos(a)*scale),u,rad*sin(a)*scale)
    for(let i=0;i<28;i++){
      const a=i*tau/28,q=(i+1)*tau/28
      rim.face(point(a,0),point(q,0),point(q,-.012),point(a,-.012))
      rim.face(point(a,0,.75),point(q,0,.75),point(q,0),point(a,0))
    }
    b.add('horn-'+id,ice,false,'RISE-medium-gain-horn').lathe(
      [[.029,0],[.039,.025],[.075,.123],[.076,.144],[.07,.144],[.068,.123],[.03,.025],[.022,0]],centre,d,32)
    b.add('feed',ink).tube(f(-.029),f(.006),.031,.028,18)
    const clamps=b.add('support',alloy)
    clamps.block(at(base,0,.009,0),[.1,.02,.089],X,Y)
    clamps.tube(base,bottom,.023,.026,10)
    clamps.tube(f(.137),f(.146),.078,.078,32,true)
    b.add('coax',gold).cable([f(-.026),at(base,-t*.064,.086,0),at(base,-t*.081,.021,0),at(base,-t*.113,0,0)],.008)
    for(let i=0;i<7;i++)b.add('fasteners',gold).tube(point(i*tau/7,.002,.85),point(i*tau/7,-.014,.85),.003,.003,6)
  }
  return b
}

function environment(){
  const b=new Part('apss',[-.76,1.19,-.48])
  const struts=b.add('lattice',alloy),bases=b.add('brackets',steel),wires=b.add('wiring',copper)
  for(const t of signs){
    const tag=t>0?'east':'west'
    const base=p(t>0?survey.twinsEast:survey.twinsWest)
    const temp=p(t>0?survey.tempEast:survey.tempWest),wind=p(t>0?survey.windEast:survey.windWest)
    const foot:P=[base[0]+t*.019,base[1],wind[2]],top:P=[foot[0],wind[1],wind[2]]
    bases.box(at(foot,0,.005,0),[.054,.014,.081])
    for(const k of signs){
      const end=(h:number,s:number)=>at(span(foot,top,h),.017*k,0,.026*s)
      for(const s of signs)struts.tube(end(0,s),end(1,s),.004,.004,6)
      for(let j=0;j<3;j++){
        const a=j%2===0?1:-1
        struts.tube(end(j/3,a),end((j+1)/3,-a),.003,.003,6)
        struts.tube(end(j/3,-1),end(j/3,1),.003,.003,6)
      }
    }
    bases.box(top,[.053,.046,.063])
    const shoulder=move(top,X,t*.055)
    b.add('TWINS-boom-'+tag,cream).tube(top,shoulder,.02,.018,16)
    b.add('wind-'+tag,white).tube(shoulder,move(wind,X,t*.029),.016,.016,14)
    for(let i=0;i<3;i++){
      const a=tau*i/3
      b.add('wind-films',navy).box(at(wind,0,.015*cos(a),.015*sin(a)),[.032,.0025,.01],0,a)
    }
    bases.tube(shoulder,temp,.004,.004,7)
    b.add('thermometer-'+tag,blue).tube(move(temp,X,-.015),move(temp,X,.015),.0045,.0045,10)
    wires.cable([base,foot,top,shoulder],.0045)
  }
  const foot=p(survey.inlet),q=axis(foot)
  b.add('pressure-stem',ice).lathe([[0,-.004],[.081,-.004],[.081,.006],[.046,.011],[.021,.113],[.014,.241],[0,.241]],foot,Y,24)
  for(const h of [.166,.175,.223,.234])b.add('quad-disc-inlet',white).tube(q(h),q(h+.004),.079,.079,28)
  for(let i=0;i<3;i++)struts.tube(ring(foot,.062,.002,tau*i/3),q(.116),.007)
  const sensor=p(survey.pressure)
  b.add('pressure-transducer',navy,true).box(sensor,[.071,.058,.054])
  b.add('pressure-tube',gold,true).cable([foot,q(-.087),at(sensor,0,.062,0),sensor],.007)
  const mag=p(survey.magnetometer)
  b.add('IFG',steel).box(mag,[.13,.053,.074],.592)
  b.add('IFG-blanket',sand).box(at(mag,0,.011,0),[.141,.05,.085],.592)
  return b
}

function arm(){
  const b=new Part('ida',[-.41,1.42,.68])
  const bearing=b.add('rotary-collars',gold),axles=b.add('joint-shafts',steel)
  const rims=b.add('retainers',ink),links=b.add('link-clevis',alloy)
  const cable=b.add('harness',copper)
  const foot=p(joints.shoulder),origin=p(joints.elevation),elbow=p(joints.elbow),wrist=p(joints.wrist)
  const pivot=col(rotation.elevation,2),roll=axis(foot)
  b.add('azimuth',iron).tube(roll(-.018),roll(.041),.079,.069,24)
  bearing.tube(roll(.005),roll(.02),.081,.081,24)
  links.box(at(foot,0,.043,0),[.109,.044,.105],-.57)
  // The first link is 0.9753 m plus a transverse -0.1384 m offset at
  // the elbow. Connecting the two origins by a tube would miss the axis.
  const outer=move(elbow,pivot,.1384)
  const joint=(name:string,v:P,r:number,left:number,right:number)=>{
    const f=axis(v,pivot)
    axles.tube(f(left),f(right),r*.61,r*.61,18)
    b.add(name,blue).tube(f(-r*.78),f(r*.78),r,r,24)
    for(const t of signs){
      bearing.tube(f(t*r*.52),f(t*r*.75),r*1.067,r*1.067,20)
      links.tube(f(t*r*.762),f(t*r*.82),r*.88,r*.88,20)
      rims.tube(f(t*r*.817),f(t*r*.91),r*.461,r*.461,16)
    }
    if(right>r*2){
      links.tube(f(right-.06),f(right),r*.91,r*.91,18)
      bearing.tube(f(right-.015),f(right+.002),r*.93,r*.93,18)
    }
  }
  joint('elevation',origin,.05,-.044,.059)
  joint('elbow',elbow,.046,-.043,.164)
  joint('wrist',wrist,.039,-.041,.041)
  const link=(name:string,v:P,q:P,r:number,normal:P)=>{
    const f=(t:number)=>span(v,q,t)
    b.add(name,cream).tube(f(.033),f(.967),r,r,16)
    for(const t of [.03,.889]){
      links.tube(f(t),f(t+.081),r*1.104,r*1.104,16)
      rims.tube(f(t+.049),f(t+.059),r*1.124,r*1.124,16)
    }
    const at=(t:number)=>move(f(t),normal,r)
    cable.tube(at(.055),at(.941),r*.154,r*.154,7)
    for(const t of [.155,.389,.641,.829])bearing.tube(f(t),f(t+.01),r*1.086,r*1.086,14)
  }
  link('upper-arm',origin,outer,.029,col(rotation.elevation,1))
  link('forearm',elbow,wrist,.025,col(rotation.elbow,1))
  const side=col(rotation.elbow,1)
  cable.cable([move(outer,side,.024),move(outer,side,.068),move(elbow,side,.073),
    move(elbow,side,.029),move(span(elbow,wrist,.052),side,.027)],.006)
  cable.cable([move(foot,X,-.09),move(origin,X,-.084),move(origin,Y,.083),span(origin,outer,.12)],.006)
  // PIP Fig 4.4.2-1 shows the empty grapple restraint on the forearm.
  for(const t of [.516,.58]){
    const a=span(elbow,wrist,t)
    links.block(move(a,pivot,.031),[.026,.049,.06],col(rotation.elbow,0),side)
    bearing.tube(a,move(a,pivot,.076),.014)
  }
  const hand=rotation.hand,f=reference(wrist,col(hand,0),col(hand,1),col(hand,2))
  const bucket=b.add('scoop',ice)
  const walls=b.add('scoop-rails',steel)
  const a=p(joints.blade),d=p(joints.scoop),q=(v:P,w:number)=>move(v,col(hand,1),w)
  const floorA=f(-.029,0,.041),floorB=f(.046,0,.05)
  // Open lip, with two independent edge centres from the structure SPK.
  for(const t of signs){
    const e=.048*t
    bucket.face(q(a,e),q(floorA,e),q(floorB,e),q(d,e))
    walls.cable([q(a,e),q(floorA,e),q(floorB,e),q(d,e)],.003)
    links.tube(q(wrist,t*.023),q(floorB,t*.031),.014)
  }
  bucket.face(q(floorA,-.048),q(floorA,.048),q(floorB,.048),q(floorB,-.048))
  bucket.face(q(a,-.048),q(floorA,-.048),q(floorA,.048),q(a,.048))
  b.add('blade-edge',sand).tube(q(a,-.049),q(a,.049),.003)
  b.add('scoop-edge',alloy).tube(q(d,-.049),q(d,.049),.003)
  // -189127 is GRAPPLE_BASE. The free dangling -189130 frame has no
  // reconstructed attitude. Show a resting plumb line & open fingers.
  const anchor=p(joints.grapple),u=axis(anchor,down)
  const across=cross(down,Z),sideways=cross(down,across)
  b.add('grapple-cable',bronze).tube(anchor,u(.108),.004)
  b.add('grapple-actuator',blue).tube(u(.108),u(.209),.018,.02,14)
  links.tube(u(.202),u(.232),.025,.024,16)
  bearing.tube(u(.12),u(.131),.021,.021,12)
  for(let i=0;i<5;i++){
    const angle=i*tau/5
    const end=(h:number,r:number)=>move(move(u(h),across,r*cos(angle)),sideways,r*sin(angle))
    const finger=b.add('finger-'+i,iron)
    finger.cable([end(.218,.018),end(.242,.029),end(.287,.031),end(.296,.023)],.0048)
    bearing.tube(end(.228,.018),end(.229,.027),.006)
  }
  return b
}

function cameras(){
  const b=new Part('cameras',[-.85,.62,1.16])
  const housing=(name:string,v:P,r:Pose)=>{
    // +Z is the boresight, v is the nodal point, not the box centre.
    const x=col(r,0),y=col(r,1),d=col(r,2),f=axis(v,d)
    b.add(name+'-head',steel).block(f(-.036),name==='IDC'?[.046,.047,.062]:[.076,.065,.062],x,y,d)
    b.add(name+'-housing',linen).block(f(-.058),name==='IDC'?[.051,.049,.025]:[.079,.073,.025],x,y,d)
    b.add(name+'-shade',ink).tube(f(-.006),f(.023),.022,.023,18,true)
    b.add(name+'-lens',glass).tube(f(-.008),f(.002),.021,.021,18)
    b.add(name+'-rim',gold).tube(f(.018),f(.023),.024,.024,18,true)
  }
  const idc=p(joints.idc),icc=p(joints.icc)
  housing('IDC',idc,rotation.idc)
  housing('ICC',icc,rotation.icc)
  const mount=b.add('brackets',alloy),top=move(idc,col(rotation.idc,2),-.036)
  for(const t of signs){
    const q=span(p(joints.elbow),p(joints.wrist),.295+.033*t)
    mount.tube(q,move(top,col(rotation.idc,1),.02*t),.009)
    mount.tube(at(icc,.022*t,.01,-.021),at(icc,t*.039,.229,-.058),.009)
  }
  b.add('ICC-plate',ink).box(at(icc,0,.217,-.055),[.141,.039,.08])
  b.add('ICC-harness',gold).cable([icc,at(icc,-.05,.06,-.029),at(icc,-.047,.237,-.058)],.006)
  return b
}

// Independent survey reference lines. The WTS and SEIS ground points
// must not be replaced by a common centre. Site horizontal separation
// from the rounded Table 2 coordinates is 0.064934 m.
function instrument(ground:P,hook:P){
  const up=unit(ground,hook),side=cross(up,Z),along=cross(side,up)
  const f=reference(ground,side,up,along),q=axis(ground,up)
  const radial=(r:number,h:number,a:number)=>f(r*cos(a),h,r*sin(a))
  const handle=(b:Part,start:number)=>{
    b.add('hook-stem',steel).tube(q(start),hook,.006)
    b.add('hook-ball',ice).put(new THREE.SphereGeometry(.012,12,8),hook)
    b.add('hook-disc',alloy).tube(q(start),q(start+.005),.023,.022,16)
  }
  return {up,side,along,f,q,radial,handle}
}

function sensor(){
  const b=new Part('seis',[-1.03,.13,.67])
  const ground=p(survey.seisGround),hook=p(survey.seisHook)
  const {up,side,along,f,q,radial,handle}=instrument(ground,hook)
  const cover=b.add('insulated-housing',sand,false,'seismometer-housing')
  cover.lathe([[0,.072],[.17,.072],[.18,.105],[.18,.213],[.115,.256],[.035,.273],[0,.273]],ground,up,8)
  b.add('thermal-belt',gold).tube(q(.098),q(.122),.183,.183,8,true)
  const base=b.add('levelling-platform',iron),motors=b.add('levelling-motors',alloy)
  base.tube(q(.061),q(.074),.162,.163,12)
  // A single three-axis very-broadband assembly and three short-period
  // units. Their directions here carry NO SEED or response calibration.
  b.add('VBB-vacuum-sphere',ice,true).put(new THREE.SphereGeometry(.084,24,16),q(.158))
  for(let i=0;i<3;i++){
    const a=.17+i*tau/3,r=(s:number,h:number)=>radial(s,h,a)
    motors.tube(r(.136,.008),r(.136,.065),.008,.008,10)
    motors.tube(r(.136,.034),r(.136,.072),.018,.018,12)
    base.tube(r(.136,0),r(.136,.009),.026,.023,14)
    b.add('short-period',blue,true).block(r(.122,.142),[.048,.068,.089],unit(q(0),r(.122,0)),up)
    b.add('SP-bases',steel,true).tube(r(.122,.07),r(.122,.115),.021)
    b.add('support-rails',copper).tube(r(.161,.12),r(.161,.215),.007)
  }
  for(let i=0;i<8;i++){
    const a=i*PI/4
    const out=unit(q(0),radial(1,0,a))
    b.add('retainers',alloy).block(radial(.167,.168,a),[.014,.048,.021],out,up)
  }
  b.add('umbilical',steel).block(f(0,.101,-.171),[.091,.045,.055],side,up,along)
  handle(b,.271)
  return b
}

function shield(){
  const b=new Part('wts',[-.597,1.146,.691])
  const ground=p(survey.wtsGround),hook=p(survey.wtsHook)
  const {up,q,radial,handle}=instrument(ground,hook)
  const radius=.345,h=(r:number)=>.35-.23*(r/radius)**2
  const dome=b.add('dome',cream)
  dome.lathe(Array.from({length:21},(_,i)=>[radius*(1-i/20),h(radius*(1-i/20))]),ground,up,56)
  b.add('edge',alloy).lathe([[.339,.106],[.345,.106],[.345,.125],[.34,.128],[.339,.106]],ground,up,48)
  const seal=b.add('thermal-skirt',gold)
  const folds=b.add('skirt-pleats',sand),mesh=b.add('chain-mail',steel),tape=b.add('lower-edge',alloy)
  // Pleats end under a flexible chain-mail fringe. Edge heights and the
  // three foot locations are representative, not measured contact depths.
  for(let i=0;i<80;i++){
    const a=i*tau/80,z=(i+1)*tau/80
    const bend=(u:number)=>.339+.0035*cos(40*u)
    const edge=(u:number)=>-.032+.003*cos(7*u)+.003*cos(5*u)
    const at=(u:number,y:number)=>radial(bend(u),y,u)
    const patch=(face:typeof mesh,bottom:number,top:number)=>
      face.face(at(a,bottom),at(z,bottom),at(z,top),at(a,top))
    patch(i%2===0?seal:folds,.014,.113)
    mesh.face(at(a,edge(a)),at(z,edge(z)),at(z,.016),at(a,.016))
    if(i%2===0)tape.tube(at(a,edge(a)),at(a,.015),.002,.002,5)
    if(i%4===0)tape.tube(radial(.342,.12,a),radial(.342,.132,a),.004,.004,6)
  }
  const clips=b.add('foot-brackets',steel)
  for(let i=0;i<3;i++){
    const a=-.53+i*tau/3,f=(r:number,y:number)=>radial(r,y,a)
    clips.tube(f(.338,.114),f(.376,.085),.012)
    clips.tube(f(.376,.085),f(.377,-.022),.012)
    tape.tube(f(.377,-.026),f(.377,-.016),.025,.022,12)
    seal.tube(f(.376,.048),f(.376,.072),.017)
  }
  const target=b.add('contrast-rings',iron),fiducial=b.add('contrast-targets',white)
  for(let i=0;i<16;i++){
    const a=i*tau/16,r=i%2===0?.261:.197
    const c=radial(r,h(r)-.001,a),tan=unit(q(0),radial(1,0,a))
    const normal=unit(zero,move(up,tan,.46*r/(radius*radius)))
    const x=cross(tan,up),y=cross(normal,x),pt=reference(c,x,y,normal)
    target.tube(pt(0,0,-.002),pt(0,0,.002),.015,.015,14)
    for(const t of signs)fiducial.block(pt(.005*t,.005*t,.0025),[.009,.009,.0018],x,y)
  }
  handle(b,.349)
  return b
}

function heat(){
  const b=new Part('hp3',[1.077,.36,.595])
  // Original support position in May. Do not substitute the later sol
  // 407 cap coordinates or draw the planned 3–5 m as an actual depth.
  const ground=p(survey.hp3Ground),hook=p(survey.hp3Hook)
  const {up,q,handle}=instrument(ground,hook)
  const across=cross(up,[.49,0,.87]),forward=cross(across,up)
  const f=reference(ground,across,up,forward),tube=(h:number)=>f(0,h,.082)
  const cover=b.add('guide',linen),frame=b.add('cradle',alloy),feet=b.add('feet',steel)
  const bolts=b.add('fasteners',gold)
  cover.tube(tube(.044),tube(.39),.042,.041,22)
  b.add('cap',steel).tube(tube(.387),tube(.398),.044,.041,22)
  for(const h of [.11,.26,.343])frame.tube(tube(h),tube(h+.012),.045,.045,22)
  b.add('tether-cartridge',ice).block(f(0,.106,-.122),[.102,.127,.329],across,up,forward)
  frame.block(f(0,.053,-.102),[.124,.02,.446],across,up,forward)
  for(const t of signs){
    bolts.block(f(t*.054,.108,-.111),[.009,.058,.27],across,up,forward)
    frame.tube(f(t*.043,.149,-.268),f(t*.041,.324,.078),.009)
    feet.tube(f(0,.049,.068),f(t*.085,.029,.131),.013)
  }
  for(const [a,z] of [[-.085,.131],[.085,.131],[0,-.317]]){
    feet.tube(f(a,.037,z),f(a,.004,z),.011)
    frame.tube(f(a,0,z),f(a,.009,z),.039,.037,14)
  }
  frame.tube(tube(.381),q(.38),.011)
  cover.tube(q(.377),q(.381),.048,.048,20)
  handle(b,.38)
  return b
}

function radiometer(){
  // This instrument is carried on the lander, separately from the HP3
  // support. IK v04 supplies two polygonal fields, not a body position.
  const b=new Part('rad',[-1.011,-.69,-.998])
  const x=col(rotation.rad,0),y=col(rotation.rad,1),z=col(rotation.rad,2)
  // Place the head beneath the +Ysm, +Xsm bevel indicated on Fig 3.1-1.
  // The lever arm is approximate, independent of the FK boresight.
  const front:P=[.618,-.208,-.684],f=reference(front,x,y,z)
  const arms=b.add('straps',alloy),shade=b.add('open-dust-cover',steel)
  b.add('housing',gold).tube(f(0,0,-.125),front,.076,.077,18)
  b.add('optical-face',iron).tube(f(0,0,-.004),f(0,0,.003),.077,.077,18)
  for(const t of signs)arms.tube(f(.021,t*.046,-.08),at(front,-.038,.164,t*.02),.018)
  shade.block(f(.004,.103,.008),[.127,.088,.008],x,y,z)
  shade.tube(f(.004,.067,-.021),f(.004,.067,.018),.009)
  for(const name of ['near','far'] as const){
    const dir=p(frame.radAxes[name]),s=name==='near'?-1:1
    // Three thermopiles for each field. The placement inside each bank
    // and the protective stops are schematic, the axis is from the IK.
    for(let i=-1;i<=1;i++){
      const base=f(s*(i===0?.044:.026),i*.03,0),offset=axis(base,dir)
      b.add(name+'-baffles',ink).tube(offset(-.007),offset(.025),.012,.012,10,true)
      b.add(name+'-detectors',glass).tube(offset(.002),offset(.012),.011,.011,10)
      arms.tube(offset(.018),offset(.021),.013,.013,10,true)
    }
  }
  return b
}

function tether(){
  const b=new Part('tether',[-.785,-.4,.98])
  // Routing of the service loop and engineering tether is schematic.
  // These strips do not define a surveyed terrain surface or tension.
  const leads=(points:P[],name:string,w:number,colour:string)=>{
    const strip=b.add(name,colour),edge=b.add(name+'-edge',gold)
    const offsets=points.map((_,i)=>{
      const v=unit(points[Math.max(0,i-1)],points[Math.min(points.length-1,i+1)])
      return unit(zero,[v[2],0,-v[0]])
    })
    for(let i=0;i<points.length-1;i++){
      const v=(j:number,t:number)=>move(points[j],offsets[j],t*w*.5)
      strip.face(v(i,-1),v(i,1),v(i+1,1),v(i+1,-1))
      for(const t of signs)edge.tube(v(i,t),v(i+1,t),.0025,.0025,6)
    }
  }
  const box=b.add('SEIS-cassette',steel)
  box.box([.034,.047,.558],[.166,.098,.097])
  b.add('SEIS-cassette-lid',ice).box([.034,.099,.558],[.163,.012,.101])
  const loop:P[]=[
    [.024,.056,.585],[-.053,.051,.643],[-.079,.057,.753],[-.064,.022,.919],[-.071,-.019,1.014],
    [-.096,-.153,1.078],[-.127,-.494,1.136],[-.173,-.73,1.215],[-.201,-.85,1.298],[-.224,-.909,1.374],
    [-.296,-.921,1.475],[-.42,-.927,1.539],[-.485,-.927,1.65],[-.506,-.908,1.712],
    [-.49,-.866,1.763],[-.488,-.864,1.79],[-.496,-.914,1.835],[-.522,-.934,1.909],
    [-.534,-.934,2.007],[-.532,-.929,2.096],[-.54,-.867,2.185],[-.527,-.839,2.207],
  ]
  leads(loop,'SEIS-ribbon',.05,copper)
  box.box([-.414,-.919,1.551],[.084,.041,.069],-.486)
  b.add('service-loop-fixture',alloy).box([-.509,-.922,1.835],[.075,.025,.056])
  leads([
    [-.237,.064,-.463],[-.206,.058,-.404],[-.139,.066,-.209],[-.08,.086,.061],[.024,.065,.278],
    [.163,.052,.483],[.184,.032,.735],[.156,.032,.913],[.177,-.048,1.037],[.312,-.3,1.081],
    [.317,-.61,1.174],[.321,-.791,1.266],[.323,-.876,1.375],[.367,-.888,1.476],
    [.438,-.821,1.552],[.449,-.758,1.641],[.461,-.743,1.695],
  ],'HP3-engineering-ribbon',.026,bronze)
  b.add('HP3-feedthrough',alloy).box([-.237,.036,-.463],[.083,.077,.075])
  return b
}

export function insight(c:Context){
  const array=new Part('solar',[0,.5,-1.45])
  // 2.15 m in JPL's landing press kit, rounded to 2.2 m in the overview.
  for(const s of signs)ultraFlex(array,'insight',s,[1.925*s,-.099,-.166],1.075,0,[.747*s,-.079,-.166])
  const parts=[deck(),landing(),equipment(),propulsion(),array,antennas(),environment(),arm(),cameras(),sensor(),shield(),heat(),radiometer(),tether()]
  for(const part of parts)part.finish(c,size)
}
