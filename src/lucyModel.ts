import type {ModelBuilderContext as Context,Point3 as P} from './modelTypes'
import {Part,add,col,move,reference,signs,span,unit,X,Y,Z,zero,type Profile} from './modelDetail'
import {lucyGeometry as frame} from './lucyGeometry'
import {ultraFlex} from './ultraFlex'

// Lucy in the instrument-platform attitude of Dinkinesh exposure 3607.
// Metres, viewer XYZ = (+Ysc, +Xsc, -Zsc), origin on the separation plane.
// This is a proper rotation. Looking at the arrays from +Xsc sees +Ysc
// on the right. The encounter attitude of the whole craft is not implied.
// Structure & deck stations: Lucy engineering paper, Figs 2 & 3, §§3–6.
// Brackets, blanket seams, harnesses, tank positions and dimensions of
// the electronics and housings illustrate packaging, not a CAD survey.
const {PI,sin,cos}=Math, tau=2*PI
const cream='#ede8d9',ice='#d1d9db',white='#f5f6f4',linen='#c1b9a7',sand='#eed293'
const alloy='#a4b1b8',steel='#647780',iron='#44525b',ink='#232c36',dark='#101923'
const glass='#2d6289',gold='#d69b48',copper='#a26032',bronze='#885235',red='#b95837'
const upper:P=[0,0,-1]
const size=.42
const deck=(z:number,x:number,y:number,bevel:number):P[]=>[
  [-x+bevel,-y,z],[x-bevel,-y,z],[x,-y+bevel,z],[x,y-bevel,z],
  [x-bevel,y,z],[-x+bevel,y,z],[-x,y-bevel,z],[-x,-y+bevel,z],
]

function structure(){
  const b=new Part('body',[0,-.8,.2])
  const fittings=b.add('deck-attachments',alloy),clamps=b.add('clamps',gold),bolts=b.add('studs',ink)
  const core=.6604/2
  b.add('composite-core',iron,true).lathe([[core-.018,-1.6],[core,-1.6],[core,-.22],[core-.018,-.22],[core-.018,-1.6]],zero,Z,40)
  b.add('separation-adapter',bronze).lathe([[.351,-.306],[.467,-.062],[.467,-.016],[.431,-.016],[.319,-.304],[.351,-.306]],zero,Z,44)
  b.add('separation-rim',alloy).lathe([[.429,-.048],[.488,-.048],[.488,0],[.429,0],[.429,-.048]],zero,Z,48)
  for(let i=0;i<24;i++){
    const a=tau*i/24,x=.458*cos(a),y=.458*sin(a)
    bolts.tube([x,y,-.003],[x,y,.008],.009,.009,6)
  }
  const gussets=b.add('core-gussets',steel,true),rail=b.add('forward-frame',iron)
  for(const sx of signs)for(const sy of signs){
    const x=.31*sx,y=.31*sy
    gussets.plate([[.2*sx,.22*sy,-.32],[.588*sx,.604*sy,-.32],[.588*sx,.604*sy,-1.59],[.2*sx,.22*sy,-1.59]],[sx*.022,0,0])
    const low:P=[sx*.625,sy*.592,-1.603],top:P=[x,sy*.43,-2.586]
    rail.tube(low,top,.025)
    for(const h of [0,.85]){
      fittings.tube(span(low,top,h),span(low,top,h+.15),.032)
      clamps.tube(span(low,top,h+.04),span(low,top,h+.082),.034)
    }
    rail.tube([sx*.197,sy*.797,-1.6],top,.018)
    b.add('frame-harness',sand).tube(add(low,[.025*sx,0,0]),add(top,[.025*sx,0,0]),.009,.009,6)
    fittings.box(top,[.115,.104,.075])
    rail.box([x,y,-2.607],[.098,.26,.046])
  }
  for(const [z,x,y,cut] of [[-.30,.727,.875,.18],[-1.60,.745,.862,.19],[-2.60,.468,.666,.145]]){
    const rim=deck(z+.026,x,y,cut)
    b.add('sandwich-panels',ink).plate(rim,[0,0,-.052])
    const face=deck(z-.026,x-.012,y-.012,cut)
    b.add('deck-faces',steel).plate(face,[0,0,-.006])
    for(let i=0;i<rim.length;i++){
      const a=rim[i],d=rim[(i+1)%rim.length]
      clamps.tube(add(a,[0,0,-.024]),add(d,[0,0,-.024]),.008,.008,6)
      fittings.box(add(a,[0,0,-.033]),[.07,.07,.07])
      bolts.tube(a,add(a,[0,0,-.078]),.011,.011,6)
    }
  }
  // Show the silver MLI and the dark lateral gusset faces in separate
  // folds. The pressure vessels and harness become visible in cutaway.
  const rim=deck(-.324,.686,.86,.179)
  for(let i=0;i<8;i++){
    const a=rim[i],d=rim[(i+1)%8],normal=unit(zero,span(a,d,.5).map((v,k)=>k===2?0:v) as P)
    const rows=6,cols=i%2===0?5:2
    const p=(j:number,k:number)=>move(add(span(a,d,j/cols),[0,0,-1.25*k/rows]),normal,
      j===0||j===cols||k===0||k===rows?0:.015*sin(i*29+j*13+k*4.92))
    const blankets=i%2===1?[steel,'#647780']:i===2||i===6?[iron,'#44525b']:[ice,'#d1d9db']
    for(let j=0;j<cols;j++)for(let k=0;k<rows;k++){
      const f=b.add('mli-'+i,blankets[(j+k)%2])
      f.face(p(j,k),p(j,k+1),p(j+1,k+1))
      f.face(p(j,k),p(j+1,k+1),p(j+1,k))
    }
    fittings.tube(a,p(0,rows),.013,.013,8)
    clamps.tube(p(0,1),p(cols,1),.009,.009,6)
    for(let k=1;k<rows;k+=2)clamps.box(p(0,k),[.032,.03,.042])
  }
  for(const s of signs){
    b.add('lateral-radiators',linen).box([s*.71,-.385,-.889],[.058,.427,.93])
    for(let j=0;j<5;j++)b.add('radiator-strips',white).box([s*.742,-.551+.083*j,-.893],[.013,.073,.875])
    const a:P=[s*.486,.875,-.344],d:P=[s*.486,.875,-1.56]
    rail.tube(a,d,.018)
    for(let i=0;i<6;i++)clamps.box(span(a,d,.05+i*.18),[.07,.048,.038])
    b.add('fixed-harness',copper).cable([[s*.43,.869,-.305],[s*.43,.889,-1.51],[s*.33,.825,-1.65],[s*.33,.71,-1.742]],.013)
  }
  return b
}

function propulsion(){
  const b=new Part('propulsion',[0,0,1.12])
  const collars=b.add('tank-bands',steel,true),lines=b.add('propellant-lines',gold,true)
  // Two fuel tanks, one oxidizer and a helium pressurant bottle. No
  // attempt to infer volume, loading or centre of gravity from the shell.
  for(const [name,x,y,r,h,colour] of [
    ['fuel-1',.505,0,.151,.39,ice],['fuel-2',-.505,0,.151,.39,ice],
    ['oxidizer',0,-.58,.235,.306,alloy],['helium',0,.584,.197,.16,gold],
  ] as const){
    const p:P=[x,y,-.96],f=(d:number)=>move(p,Z,d)
    const ends:Profile=[]
    for(let i=0;i<=6;i++)ends.push([i===0?0:r*sin(i*PI/12),-h-r*cos(i*PI/12)])
    b.add(name,colour,true).lathe([...ends,...ends.slice().reverse().map(([a,d]):[number,number]=>[a,-d])],p,Z,24)
    for(const s of signs){
      collars.tube(f(s*(h-.025)),f(s*(h+.025)),r+.008,r+.008,22)
      lines.tube(f(s*(h+r-.004)),f(s*.616),.023)
      lines.cable([f(s*(h+r)),[x,y,-.96+s*.58],[x*.23,y*.23,-.96+s*.58]],.012)
    }
  }
  b.add('main-chamber',iron,true).tube([0,0,-.56],[0,0,-.245],.113,.072,24)
  const bell:Profile=[[.06,-.253],[.067,-.228],[.096,-.162],[.125,-.105],[.148,-.033],[.162,.086],[.151,.086],[.135,-.033],[.112,-.101],[.081,-.162],[.05,-.229]]
  b.add('main-nozzle',bronze).lathe(bell,zero,Z,36)
  b.add('main-throat',dark).tube([0,0,-.25],[0,0,-.209],.063,.068,22)
  const trim=b.add('nozzle-collars',alloy),braces=b.add('thruster-struts',steel)
  for(const [z,r] of [[-.165,.094],[-.095,.13],[.061,.159]])trim.tube([0,0,z],[0,0,z+.011],r+.006,r+.006,24,true)
  const jet=(name:string,p:P,dir:P,r:number)=>{
    const a=unit(zero,dir),d=(s:number)=>move(p,a,r*s)
    braces.tube(d(-.4),d(1.43),r*.594)
    trim.tube(d(.82),d(1.34),r*.74,r*.74,10)
    b.add(name,copper).lathe([[.204*r,1.25*r],[.38*r,1.25*r],[r,3.14*r],[.89*r,3.14*r],[.204*r,1.44*r]],p,a,12)
    b.add('throats',dark).tube(d(1.29),d(1.62),r*.36,r*.4,10)
  }
  for(const s of signs){
    jet('tcm-centre',[0,s*.766,-.297],[0,.58*s,1],.056)
    for(const t of signs){
      const p:P=[s*.578,t*.639,-.264]
      braces.box(p,[.163,.141,.092])
      jet('tcm-corners',p,[s*.1,t*.08,1],.056)
      jet('acs-lateral',add(p,[.055*s,0,0]),[s,0,.275],.033)
      jet('acs-transverse',add(p,[0,.054*t,0]),[0,t,.275],.033)
    }
  }
  return b
}

function avionics(){
  const b=new Part('avionics',[.95,-.8,-.2])
  const tray=b.add('equipment-deck',alloy),connectors=b.add('connectors',ink)
  const leads=b.add('cables',gold),strips=b.add('heat-straps',linen)
  const box=(name:string,p:P,d:P,colour:string)=>{
    b.add(name,colour).box(p,d)
    tray.box([p[0],p[1],p[2]-d[2]/2],[d[0]+.02,d[1]+.016,.018])
    for(let i=-2;i<=2;i++)strips.box([p[0]+i*.155*d[0],p[1],p[2]-d[2]/2-.012],[.023,.88*d[1],.008])
    for(const t of signs){
      const edge=add(p,[t*.24*d[0],-.51*d[1],0])
      connectors.box(edge,[.065,.04,.044])
      leads.cable([edge,add(edge,[0,-.031,.026]),[edge[0],edge[1]-.03,-1.628]],.012)
    }
  }
  for(const t of signs){
    box(t>0?'flight-computer-a':'flight-computer-b',[t*.421,-.283,-1.798],[.309,.268,.34],steel)
    box(t>0?'PAPU':'PDDU',[t*.443,.345,-1.765],[.302,.32,.268],t>0?copper:gold)
  }
  box('battery',[0,.55,-1.755],[.323,.384,.25],ink)
  // The axis triplet is orthogonal. Only the fourth is oblique. Exact
  // placement of these wheels and sensors is diagrammatic.
  for(const [i,p,d] of [
    [1,[.18,0,-1.798],X],[2,[-.18,0,-1.798],Y],
    [3,[0,-.342,-1.719],Z],[4,[0,-.383,-2.081],unit(zero,[1,1,1])],
  ] as [number,P,P][]){
    const axis=(h:number)=>move(p,d,h)
    b.add('reaction-wheel-'+i,steel,true).tube(axis(-.056),axis(.056),.142,.142,20)
    b.add('wheel-motors',gold,true).tube(axis(-.084),axis(.084),.061,.061,16)
    b.add('wheel-brackets',iron,true).tube(p,[p[0],p[1],-1.622],.027)
  }
  for(const t of signs){
    const start:P=[t*.236,-.562,-2.493],d=unit(zero,[t*.56,-1,.35])
    const axis=(h:number)=>move(start,d,h)
    connectors.box(start,[.192,.155,.194])
    b.add('star-tracker-baffles',iron).tube(axis(.053),axis(.237),.069,.1,18,true)
    b.add('star-tracker-windows',glass).tube(axis(.066),axis(.095),.074,.074,18)
    tray.tube(axis(.214),axis(.236),.103,.106,18,true)
    for(const s of signs){
      const foot:P=[t*.607,s*.656,-1.626]
      tray.box(foot,[.122,.114,.059])
      b.add('sun-sensor-heads',glass).box(add(foot,[0,0,-.038]),[.083,.074,.024])
    }
  }
  return b
}

function antenna(){
  const b=new Part('hga',[0,1.34,-.22])
  const origin:P=[0,.894,-2.27],p=(x:number,y:number,z:number)=>add(origin,[x,y,z])
  // Rim diameter 2 m. Photographs and the flight-config side elevation
  // show a conical thermal cover over the reflector, not an exposed dish.
  const bars=b.add('fixed-struts',steel),clamps=b.add('mounts',gold)
  for(const s of signs){
    const a:P=[s*.381,.602,-2.6],q=p(s*.36,.01,-.31)
    bars.tube(a,q,.026)
    bars.tube([s*.418,.803,-1.6],p(s*.388,.01,.37),.026)
    bars.tube(q,p(0,-.017,0),.022)
    clamps.box(q,[.12,.095,.12])
    clamps.box(p(s*.388,.01,.37),[.123,.098,.12])
  }
  const dish:Profile=[]
  for(let i=0;i<=16;i++)dish.push([i/16,.222*(i/16)**2])
  b.add('parabolic-backing',iron).lathe(dish,origin,Y,48)
  b.add('feed-covers',ink).tube(p(0,-.072,0),p(0,.04,0),.152,.215,32)
  b.add('rim',alloy).lathe([[.942,.172],[1,.191],[1,.245],[.954,.246],[.942,.172]],origin,Y,64)
  const web=b.add('stiffeners',steel),seams=b.add('thermal-seams',linen)
  for(let i=0;i<24;i++){
    const a=tau*i/24
    const ring=(r:number,h:number)=>p(r*cos(a),h,r*sin(a))
    for(let j=1;j<=5;j++){
      const r=.16*j,s=r+.16
      web.tube(ring(r,.222*r*r-.025),ring(s,.222*s*s-.025),.02,.03,6)
    }
    if(i%2===0){
      seams.tube(ring(.153,.852),ring(.992,.237),.005,.005,6)
      clamps.tube(ring(.984,.185),ring(.984,.248),.009,.009,6)
    }
  }
  b.add('thermal-blanket',cream).tube(p(0,.235,0),p(0,.853,0),.995,.151,48,true)
  b.add('nose',ice).tube(p(0,.828,0),p(0,.864,0),.17,.151,32)
  const feed=b.add('feed',copper,true)
  feed.tube(p(0,0,0),p(0,.708,0),.049,.061,18)
  feed.tube(p(0,.699,0),p(0,.799,0),.09,.143,24)
  return b
}

// Basis for the IPP drawing in NAIF lucy_v11.tf (view from -Xipp).
// L'LORRI at +Yipp, L'Ralph at -Yipp. The pivot & instrument offsets are
// illustrative. CK/FK + IK give the boresight of each entrance aperture.
const pivot:P=[0,-.179,-3.224],width=col(frame.ippToModel,1),height=col(frame.ippToModel,2)
const forward=move(zero,col(frame.ippToModel,0),-1)
const ip=reference(pivot,forward,width,height)

function platform(){
  const b=new Part('pointing-platform',[0,-.53,-1])
  const foot:P=[0,-.431,-2.607]
  b.add('base',iron).tube(foot,move(foot,upper,.089),.227,.193,24)
  b.add('azimuth-drive',alloy).tube(move(foot,upper,.089),move(foot,upper,.187),.155,.149,24)
  b.add('slip-band',copper).tube(move(foot,upper,.137),move(foot,upper,.162),.159,.159,24)
  b.add('central-bearing',ink).tube(move(foot,upper,.147),pivot,.123,.091,20)
  b.add('elevation-axis',steel).tube(ip(0,-.23,0),ip(0,.23,0),.099,.099,24)
  const cable=b.add('service-loop',gold)
  for(const s of signs){
    b.add('elevation-gear',alloy).tube(ip(0,.22*s,0),ip(0,.27*s,0),.115,.115,20)
    b.add('elevation-caps',gold).tube(ip(0,.27*s,0),ip(0,.28*s,0),.087,.087,20)
    b.add('clevis',iron).block(ip(0,.201*s,.071),[.21,.077,.12],forward,width,height)
    cable.cable([move(foot,X,s*.178),ip(-.075,s*.316,-.262),ip(-.052,s*.35,-.081),ip(.031,s*.35,.117)],.017)
  }
  b.add('carbon-bench',ink).block(ip(.021,0,.142),[.461,1.334,.053],forward,width,height)
  for(const s of signs){
    b.add('bench-edges',alloy).block(ip(.021+s*.23,0,.14),[.013,1.33,.034],forward,width,height)
    for(let i=-5;i<=5;i++)cable.tube(ip(.021+s*.218,i*.116,.16),ip(.021+s*.218,i*.116,.175),.009,.009,7)
  }
  return b
}

function telescope(cam:'lorri'|'tes'){
  const optical=cam==='lorri',r=optical?.104:.076
  const w=optical?.404:.009,h=optical?.367:.422
  const b=new Part(optical?'llorri':'ltes',[optical?1.08:.07,.553,-1.58])
  const axis:P=[...frame.axes[cam]],o=ip(0,w,h),p=(d:number)=>move(o,axis,d)
  const start=optical?-.123:.007,front=optical?.437:.316
  const base=b.add('mount',alloy)
  if(optical){
    base.block(ip(.012,w,.192),[.384,.34,.048],forward,width,height)
    b.add('alignment-shims',gold).block(ip(.043,w,.217),[.286,.27,.016],forward,width,height)
    for(const t of signs)base.tube(ip(.113*t,w,.212),ip(.113*t,w,h-.117),.06)
  }else{
    base.block(ip(-.021,w,.241),[.357,.29,.148],forward,width,height)
    for(const t of signs){
      base.block(ip(t*.093,w,.327),[.078,.131,.046],forward,width,height)
      b.add('struts',copper).block(ip(t*.093,w,.315),[.096,.163,.013],forward,width,height)
    }
    b.add('interferometer',gold,true).block(ip(-.02,w,.249),[.281,.232,.095],forward,width,height)
    b.add('moving-mirror',glass,true).block(ip(-.023,w,.271),[.045,.088,.083],forward,width,height)
  }
  const tail=optical?-.245:-.187
  b.add('housing',optical?ice:iron).tube(p(tail),p(start),r*1.26,r*1.26,24)
  b.add('rear-radiator',white).tube(p(tail-.013),p(tail),r*1.32,r*1.32,24)
  b.add('baffle',ink).tube(p(start),p(front),r*1.225,r*1.22,36,true)
  b.add('aperture',dark).tube(p(front-.079),p(front+.002),r*1.068,r*1.068,36,true)
  for(const d of [start,start+.065,front-.023]){
    b.add('barrel-bands',optical?alloy:gold).tube(p(d),p(d+.021),r*1.245,r*1.245,36,true)
  }
  b.add('stop',alloy).lathe([[r*1.058,front-.009],[r*1.227,front-.009],[r*1.227,front+.006],[r*1.058,front+.006],[r*1.058,front-.009]],o,axis,36)
  // Physical primary sizes only. This does not ray-trace the mirrors.
  b.add('primary',glass).lathe([[r*.16,start+.005],[r,start+.015],[r,start+.018],[r*.16,start+.007]],o,axis,40)
  b.add('field-stop',ink).lathe([[r*.992,start],[r*1.25,start],[r*1.25,start+.015],[r*.992,start+.015],[r*.992,start]],o,axis,36)
  b.add('secondary',steel).tube(p(front-.121),p(front-.073),r*.31,r*.29,24)
  for(let i=0;i<3;i++){
    const a=i*tau/3
    const f=(t:number)=>move(move(p(front-.089),width,t*r*cos(a)),height,t*r*sin(a))
    b.add('spider',alloy).tube(f(.23),f(1.23),.003,.003,6)
  }
  if(optical){
    b.add('CCD',gold,true).block(p(-.18),[.024,.079,.079],axis,width,height)
    b.add('CCD-mount',bronze,true).tube(p(-.246),p(-.18),.042)
  }
  return b
}

function track(){
  const b=new Part('ttcam',[.61,1.28,-1.38])
  for(const s of signs){
    const id=s>0?'ttcam1':'ttcam2',axis:P=[...frame.axes[id]],w=s>0?.271:.111
    const o=ip(.03,w,.637),p=(a:number)=>move(o,axis,a)
    b.add('detector-enclosure',ice).block(o,[.16,.145,.104],forward,width,height)
    b.add('baffle-'+id,ink).tube(p(.076),p(.156),.032,.042,18,true)
    b.add('window',glass).tube(p(.082),p(.101),.033,.033,14)
    b.add('gold-rim',gold).tube(p(.137),p(.155),.043,.043,18,true)
    b.add('mounting-clips',alloy).block(ip(-.011,w,.581),[.117,.141,.019],forward,width,height)
    b.add('mounting-clips',alloy).block(ip(.021,w,.692),[.137,.132,.015],forward,width,height)
    const leg=ip(-.107,s*.022+.186,.168)
    b.add('truss',steel).tube(leg,ip(-.023,s*.019+.189,.581),.015)
    b.add('truss',steel).tube(ip(.117,s*.022+.186,.168),ip(-.023,s*.019+.189,.581),.011)
    for(const t of signs)b.add('fittings',gold).tube(ip(.095,w+t*.051,.669),ip(.119,w+t*.051,.669),.006,.006,6)
  }
  return b
}

function ralph(){
  const b=new Part('lralph',[-1.2,.61,-1.54])
  const axis:P=[...frame.ralphAxis]
  const o=ip(.02,-.476,.505),p=(a:number)=>move(o,axis,a)
  b.add('electronics-bay',steel).block(ip(-.011,-.437,.248),[.394,.402,.163],forward,width,height)
  b.add('optical-housing',gold).block(ip(-.026,-.427,.471),[.364,.421,.314],forward,width,height)
  b.add('blanket',sand).block(ip(-.027,-.427,.631),[.36,.427,.023],forward,width,height)
  for(const t of signs){
    b.add('detector-trays',steel).block(ip(.16,-.423+t*.16,.466),[.018,.021,.301],forward,width,height)
    b.add('corner-rails',alloy).block(ip(-.027,-.427+t*.201,.629),[.373,.022,.03],forward,width,height)
    if(t>0)for(let j=0;j<6;j++)b.add('thermal-strips',ice).block(ip(-.168+j*.058,-.427,.645),[.046,.375,.012],forward,width,height)
    for(let j=0;j<4;j++)b.add('connectors',gold).block(ip(.193,-.424+t*(.034+j*.046),.238),[.028,.034,.063],forward,width,height)
  }
  b.add('radiator',white).block(ip(-.015,-.656,.422),[.446,.038,.492],forward,width,height)
  b.add('radiator-base',iron).block(ip(-.019,-.684,.424),[.447,.021,.49],forward,width,height)
  for(let i=-2;i<=2;i++)b.add('straps',alloy).block(ip(i*.077,-.701,.424),[.014,.016,.493],forward,width,height)
  b.add('window-surround',alloy).block(p(.142),[.031,.213,.214],axis,width,height)
  b.add('shade',iron).tube(p(.15),p(.267),.09,.11,24,true)
  b.add('aperture',ink).tube(p(.148),p(.171),.087,.087,24)
  b.add('scan-mirror',glass).tube(p(.17),p(.182),.064,.064,24)
  const centre=ip(-.015,-.476,.474)
  // Preserve separate branches in the interior view. This shows spectral
  // selection only. LEISA and MVIC have their own time-dependent IFOVs.
  const splitter=b.add('dichroic',glass,true,'lralph-beamsplitter')
  splitter.block(centre,[.009,.143,.126],unit(width,forward),unit(zero,add(width,forward)),height)
  b.add('IR',bronze,true,'LEISA-detector').block(move(centre,forward,-.144),[.022,.111,.095],forward,width,height)
  b.add('VIS',alloy,true,'MVIC-detector').block(move(centre,width,.188),[.141,.023,.094],forward,width,height)
  const rail=b.add('focal-plane-rail',steel,true)
  rail.block(ip(-.049,-.421,.414),[.25,.358,.024],forward,width,height)
  rail.block(ip(-.171,-.421,.414),[.045,.354,.171],forward,width,height)
  return b
}

export function lucy(c:Context){
  const wing=frame.wing
  const arrays=signs.map(s=>{
    const b=new Part(s>0?'array-seam':'array-latched',[2*s,0,0])
    ultraFlex(b,'lucy',s,[s*wing.centreX,.205,-.841],wing.radius,wing.clockDeg,[s*.677,.149,-.268])
    return b
  })
  const parts=[structure(),propulsion(),avionics(),...arrays,antenna(),platform(),telescope('lorri'),ralph(),telescope('tes'),track()]
  for(const part of parts)part.finish(c,size)
}
