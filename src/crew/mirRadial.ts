import { Part, X, Y, Z, zero, cross, reference } from '../modelDetail'
import { step, type P } from '../modelAssembly'
import { alloy, bronze, carbon, glass, iron, sides, silver, white } from './structure'
import { polar, turn, rad } from './capsule'
import { blanket, warm, radiator, rails, windowPort } from './mirCore'
import { rigidWing, kristallArray } from './mirArrays'

// Each lateral module starts at the node's 1.45 m mounting radius.
// Its local +Y is the outward direction. Similar interfaces and skirts
// reflect their FGB heritage. The outer ends distinguish the four modules.
function fgb(g:Part,start:number,end:number) {
  const fitting=g.add('docking-flange',alloy)
  fitting.band(0,.182,.4,.65,48)
  g.add('forward-cone',blanket).lathe([[.4,.154],[.723,.154],[.806,.451],[.956,.638],
    [1.15,.797],[1.353,1.104],[2.175,start],[2.175,end],[2.031,end+.16],[1.413,end+.29]])
  radiator(g,'cooling',2.18,start+.198,end-.399,24,rad(7.5))
  const band=g.add('module-bands',silver)
  for(const p of [start+.077,end-.286])band.band(p-.049,p+.049,2.153,2.204,48)
  const ties=g.add('transfer-connectors',iron)
  const supply=g.add('conduit',warm)
  for(let j=0;j<8;j++){
    const a=j*turn/8
    ties.box(polar(a,2.166,end-.129),[.422,.171,.118],a)
    supply.tube(polar(a,1.224,.902),polar(a,2.188,start+.021),.032,.032,6)
  }
  // Segment boundaries and external cable routes, adapted to each
  // module's insulation. Individual fasteners and wire runs are symbolic.
  const whiteLine=g.add('line-jackets','#e3e4db')
  const sep=g.add('annular-lacing','#9b9c93')
  for(const y of [start+.268,(start+end)/2,end-.47])
    sep.band(y-.016,y+.016,2.157,2.193,48)
  for(let i=0;i<12;i++){
    const a=turn*(i+.5)/12
    const path=[polar(a,.926,.599),polar(a,1.185,.832),polar(a,1.426,1.139),polar(a,2.182,start-.02)]
    whiteLine.cable(path,.019)
    const b=polar(a,2.192,start+.356)
    const strap=g.add('panel-ties',warm)
    strap.box(b,[.187,.102,.047],a)
    if(i%3===1)strap.box(polar(a,2.184,end-.62),[.162,.168,.05],a)
  }
  for(const s of sides){
    const a=s*rad(135)
    const liner=g.add('wiring','#68737b')
    const b=(a:number,j:number,t:number)=>polar(a,2.214,j,t)
    for(const t of [-.112,-.038,.038,.112])liner.cable([b(a,start-.02,t),b(a,start+.525,t),
      b(a,(start+end)/2,t+.184),b(a,end-.665,t+.184),b(a,end-.218,t)],.026,6)
    for(const y of [start+.414,end-.215])ties.box(b(a,y,0),[.412,.092,.072],a)
  }
  // Folded Lyappa: the module first docked axially, then pivoted
  // around a socket on the spherical node to reach a radial port.
  const a=rad(45)
  const joint=g.add('Lyappa',silver)
  const A=polar(a,.956,.554),B=polar(a,1.587,1.049),C=polar(a,2.266,start+.089)
  joint.tube(A,B,.089,.078)
  joint.tube(B,C,.077,.076)
  for(const p of [A,B,C])ties.tube(step(p,X,-.101),step(p,X,.101),.121,.121,16)
  for(const s of sides){
    const u=s*rad(68)
    const c=polar(u,2.181,(start+end)/2)
    g.add('instrument-cases',white).box(c,[.881,end-start-.734,.196],u)
    g.add('thermal-seams',alloy).box(polar(u,2.284,(start+end)/2),[.83,.071,.019],u)
  }
  rails(g,2.181,start+.234,end-.286,3,[rad(23),rad(-23),rad(157),rad(-157)])
}

export function kvantTwo(g:Part) {
  // Three sections, including an EVA airlock and a 1 m outer hatch.
  fgb(g,2.189,5.989)
  const skin=g.add('instrument-and-cargo',blanket)
  skin.lathe([[1.404,6.221],[1.593,6.412],[1.593,9.046],[1.357,9.359],[1.352,9.528]])
  const lock=g.add('airlock',blanket)
  lock.lathe([[1.323,9.395],[1.369,9.683],[1.369,11.318],[1.197,11.509],[1.184,12.681],
    [1.064,12.933],[.788,13.115],[.589,13.218],[.521,13.326],[.5,13.454]])
  const trim=g.add('airlock-lip',silver)
  for(const [y,r] of [[6.662,1.593],[8.992,1.593],[9.755,1.369],[11.234,1.369],[12.606,1.184]])
    trim.band(y-.035,y+.035,r-.018,r+.044,40)
  trim.band(13.238,13.581,.5,.667,48)
  const hatch=g.add('EVA-hatch',iron)
  hatch.disc(13.57,.069,.50,48)
  g.add('hatch-face',alloy).disc(13.617,.04,.461,40)
  for(let i=0;i<8;i++){
    const a=i*turn/8
    trim.box(polar(a,.55,13.627),[.104,.185,.156],a)
  }
  const handle=g.add('hatch-handle',warm)
  handle.cable([[-.219,13.631,0],[-.191,13.713,0],[.191,13.713,0],[.219,13.631,0]],.017)
  trim.tube([.663,13.345,-.236],[.663,13.345,.236],.077)
  windowPort(g,rad(-35),10.63,1.37,.264)
  windowPort(g,rad(153),12.224,1.184,.174)
  rails(g,1.367,9.682,11.212,2,[rad(16),rad(-111),rad(107)])
  for(const s of sides) {
    const a=s*rad(40)
    for(let k=0;k<3;k++){
      const y=7.058+k*.781
      const p=polar(a,1.739,y)
      g.add('outboard-canisters',alloy).tube(step(p,Y,-.337),step(p,Y,.336),.292,.292,20)
      g.add('canister-lids',white).tube(step(p,Y,.289),step(p,Y,.362),.294,.223,20)
    }
    const q=polar(-s*rad(34),1.198,12.118)
    g.add('camera-cradles',alloy).tube(q,step(q,Y,.451),.138,.138,16)
    g.add('camera-optics',glass).tube(step(q,Y,.438),step(q,Y,.469),.097,.097,16)
    rigidWing(g,s===1?'right':'left',[s*1.548,7.865,0],[s,0,0],Y,.882,12-1.548-.882,4.203,7,4)
  }
  // Axial rail, worksite and insulation over the broad science fairing.
  for(const s of sides)trim.tube([s*.661,10.114,-1.249],[s*.661,13.236,-1.151],.041)
  g.add('science-hood',white).box([0,4.846,-2.172],[1.248,2.314,.267])
}

function apas(g:Part,name:string,p:P,u:P,side:P,open:boolean) {
  const flange=g.add(name+'-APAS',alloy)
  flange.lathe([[.4,-.454],[.762,-.454],[.785,-.302],[.726,-.215],[.741,-.097],[.731,0],
    [.424,0],[.411,-.075],[.4,-.454]],p,u,48)
  const n=reference(p,side,u,cross(side,u))
  if(open)g.add('dock-gasket',carbon).lathe([[.472,-.011],[.476,.001],[.515,.001],[.515,-.011]],p,u,36)
  const jaws=g.add('dock-paws',bronze)
  for(let i=0;i<12;i++){
    const a=(i+.5)*turn/12
    const q=(r:number,y:number,t=0)=>n(...polar(a,r,y,t))
    jaws.tube(q(.647,-.118),q(.647,-.019),.062,.064,8)
  }
  if(!open)return
  g.add('access-hatch',iron).tube(step(p,u,-.277),step(p,u,-.233),.405,.405,32)
  const ears=g.add('APAS-guides',silver)
  for(let k=0;k<3;k++){
    const a=k*turn/3
    const q=(r:number,y:number,t=0)=>n(...polar(a,r,y,t))
    const base=q(.44,-.019,-.242),tip=q(.387,.171,-.076)
    const top=q(.387,.171,.076),left=q(.44,-.019,.242)
    const d=q(1,0)
    const c=q(0,0)
    ears.plate([base,tip,top,left],[(d[0]-c[0])*.028,(d[1]-c[1])*.028,(d[2]-c[2])*.028])
  }
}

export function kristall(g:Part) {
  fgb(g,2.392,6.119)
  // Equipment and materials-processing section, then the two-APAS node.
  g.add('processing',blanket).lathe([[1.38,6.287],[1.598,6.639],[1.598,9.607],[1.39,9.923],
    [1.29,10.311],[1.092,10.55],[1.054,10.87],[.964,11.101]])
  g.add('adapter',alloy).lathe([[.89,10.924],[1.083,11.203],[1.181,11.47],[1.213,11.828],
    [1.206,12.183],[1.125,12.512],[.959,12.778],[.77,12.931],[.748,13.341],[.4,13.38]])
  apas(g,'axial',[0,13.73,0],Y,X,false)
  apas(g,'lateral',[0,11.924,-1.521],[0,0,-1],X,true)
  radiator(g,'partial-shields',1.602,6.805,7.994,20)
  rails(g,1.591,6.681,9.493,3,[rad(-32),rad(32),rad(153),rad(-153)])
  windowPort(g,rad(22),8.89,1.599,.211)
  const arms=g.add('processing-bay',silver)
  arms.box([.18,8.497,-1.588],[.979,1.892,.287])
  for(const s of sides) {
    const a=s*rad(54)
    const p=polar(a,1.683,7.223)
    arms.tube(p,step(p,Y,2.617),.281,.281,18)
    g.add('service-caps',warm).tube(step(p,Y,2.602),step(p,Y,2.715),.289,.236,16)
    arms.tube([s*.754,11.166,.726],[s*.495,12.45,1.244],.042)
    g.add('target',iron).box([s*.461,12.426,1.234],[.397,.269,.117])
  }
  kristallArray(g,[1.545,8.386,0],X,Y,13)
  g.add('vacant-mount',iron).tube([-1.572,8.383,0],[-1.768,8.383,0],.387,.367,24)
}

// STS-74 left this spacer at Kristall. The May transfer of the MCSA
// freed one side; the second Russian array was still stowed in August.
export function dockingModule(g:Part) {
  apas(g,'station',zero,[0,-1,0],X,false)
  apas(g,'shuttle',[0,4.7,0],Y,X,true)
  g.add('sleeve','#c26c2a').lathe([[.399,.306],[.721,.306],[.854,.406],[1.028,.529],[1.1,.743],
    [1.1,3.967],[1.028,4.177],[.857,4.287],[.728,4.411],[.4,4.411]])
  const rib=g.add('seams','#df9146')
  const support=g.add('support',alloy)
  for(const y of [.757,1.574,2.374,3.175,3.953])rib.band(y-.024,y+.024,1.093,1.116,36)
  for(let i=0;i<12;i++) {
    const a=i*turn/12
    rib.tube(polar(a,1.102,.754),polar(a,1.102,3.939),.018,.018,6)
  }
  for(const s of sides){
    for(const y of [.917,3.775]){
      support.box([s*1.183,y,.165],[.41,.139,.467])
      support.box([s*1.368,y,.165],[.09,.211,.641])
    }
    support.tube([s*1.153,.932,.144],[s*1.153,3.824,.144],.034,.034,8)
  }
  const box=g.add('spare-array',warm)
  box.box([-1.544,2.345,.152],[.364,3.157,.699])
  const straps=g.add('array-clamps',white)
  for(let j=0;j<4;j++)straps.box([-1.544,1.067+j*.862,.152],[.381,.088,.72])
  rails(g,1.108,.851,3.852,3,[rad(-28),rad(28),rad(-146),rad(146)])
  const mark=g.add('target-bg',white)
  mark.box([0,3.895,1.128],[.644,.334,.213])
  const cross=g.add('target-cross',carbon)
  cross.box([0,4.072,1.128],[.504,.026,.054])
  cross.box([0,4.076,1.128],[.04,.026,.163])
}

export function spektr(g:Part) {
  // TP-1998-208920 pp.14–15. The four arrays predate the 1997
  // Progress collision; only the outer pair is canted into a V.
  fgb(g,2.224,6.15)
  g.add('pressure-tail',blanket).lathe([[1.389,6.332],[1.723,6.639],[1.723,8.12],[1.61,8.438],
    [1.393,8.637],[1.233,8.8]])
  const outer=g.add('unpressurized',blanket)
  outer.lathe([[1.229,8.8],[1.213,9.383],[1.072,9.735],[.74,12.545],[.563,13.334],
    [.378,13.702],[.282,13.835],[.245,14.078],[.169,14.326],[.155,14.4],[.001,14.4]])
  const rim=g.add('cone-seams',alloy)
  for(const [y,r] of [[8.815,1.238],[9.241,1.218],[10.941,.937],[12.475,.763],[13.456,.512]])
    rim.band(y-.024,y+.024,r-.038,r+.022,40)
  windowPort(g,rad(21),7.377,1.723,.224)
  const primaryWidth=4.075,primaryLength=9.021
  const outerWidth=3.192,outerLength=(132/2-primaryWidth*primaryLength)/outerWidth
  for(const s of sides){
    const key=s===1?'R':'L'
    rigidWing(g,'inner-'+key,[s*1.65,7.325,0],[s,0,0],Y,.936,primaryLength,primaryWidth,6,3)
    const a=rad(24)
    const u:P=[s*Math.cos(a),Math.sin(a),0],v:P=[-s*Math.sin(a),Math.cos(a),0]
    rigidWing(g,'V-'+key,[s*.815,11.462,0],u,v,1.26,outerLength,outerWidth,6,2)
    rim.tube([s*.79,9.563,.584],[s*1.52,11.793,.099],.051)
    const n=polar(rad(s*26),1,0)
    const p=polar(rad(s*26),1.137,10.422)
    g.add('sensor-enclosure',white).box(p,[.403,1.097,.283],s*rad(26))
    g.add('lens',glass).tube(step(p,n,.121),step(p,n,.225),.145,.124)
    for(let k=0;k<3;k++){
      const y=12.212+.464*k
      const c=polar(s*rad(64),.839-.08*k,y)
      rim.tube(step(c,Y,-.188),step(c,Y,.162),.124,.124)
      g.add('black-cap',carbon).tube(step(c,Y,.16),step(c,Y,.19),.102,.108)
    }
  }
}

export function priroda(g:Part) {
  fgb(g,2.209,5.978)
  // Remote sensing instruments occupy both the exterior and the rounded
  // outboard end. There is no mirrored solar-panel pair on this module.
  g.add('outer-bay',blanket).lathe([[1.399,6.264],[1.628,6.402],[1.628,9.941],
    [1.385,10.348],[1.373,10.991],[1.214,11.477],[.904,11.784],[.58,11.918],[.171,12],[.008,12]])
  radiator(g,'radiator',1.631,6.563,7.786,20)
  const cases=g.add('detector-housing',white)
  const optics=g.add('sensors',carbon)
  const plates=g.add('aperture-flange',silver)
  const glassware=g.add('optical-faces',glass)
  for(const a of [rad(18),rad(56),rad(-25),rad(-61),rad(-108),rad(116)]) {
    const p=polar(a,1.631,8.835),n=polar(a,1,0)
    cases.box(p,[.619,1.641,.27],a)
    plates.box(step(p,n,.166),[.589,1.351,.075],a)
    for(let k=0;k<3;k++) {
      const t=step(p,Y,(k-1)*.435)
      optics.tube(step(t,n,.173),step(t,n,.281),.189,.145,16)
      glassware.tube(step(t,n,.276),step(t,n,.314),.123,.115,20)
    }
  }
  const side=g.add('MOMS-mount',alloy)
  side.box([.192,7.371,1.786],[1.142,1.259,.426])
  cases.box([.189,7.423,2.035],[.962,.987,.197])
  for(const s of sides)optics.box([.191+s*.205,7.509,2.232],[.31,.553,.239])
  rails(g,1.632,6.556,9.731,3,[rad(87),rad(-88)])
  // Fine screen on a bowed open truss, after fig.11 and the STS-79
  // oblique view. Width, curvature, feed and strut positions estimated.
  const grid=g.add('Travers-mesh','#8a9ba0')
  const rim=g.add('Travers-frame',silver)
  const boom=g.add('feed-arms',alloy)
  const n=10,m=6
  const q=(i:number,j:number,h=0):P=>[(i/n-.5)*4.83,10.489+(j/m-.5)*2.592,
    -2.438-.416*((i/n-.5)*2)**2+h]
  for(let i=0;i<=n;i++){
    if(i%2===0){
      rim.tube(q(i,0),q(i,m),.031,.031,8)
      rim.tube(q(i,0,.28),q(i,m,.28),.024,.024,8)
      for(let j=0;j<m;j++)rim.tube(q(i,j,j%2===0?0:.28),q(i,j+1,j%2===0?.28:0),.017,.017,6)
    }
    if(i===n)break
    for(let j=0;j<=m;j++){
      if(j===m||j===0) {
        rim.tube(q(i,j),q(i+1,j),.031,.031,8)
        rim.tube(q(i,j,.28),q(i+1,j,.28),.028,.028,8)
        rim.tube(q(i,j,.28),q(i+1,j),.019,.019,6)
      }
      if(j===m)break
      grid.face(q(i,j),q(i+1,j),q(i+1,j+.026),q(i,j+.026))
      grid.face(q(i,j),q(i+.023,j),q(i+.023,j+1),q(i,j+1))
      grid.face(q(i,j+.03),q(i+1,j+.999),q(i+1,j+.97),q(i,j+.001))
      grid.face(q(i,j+.97),q(i+1,j+.001),q(i+1,j+.03),q(i,j+.999))
    }
  }
  for(const s of sides) {
    boom.tube([s*.645,9.421,-1.41],q(5+s*2,1,.273),.093,.093,12)
    boom.tube([s*.561,10.501,-1.222],q(5+s*2,5,.273),.082,.082,12)
    boom.tube([s*.744,11.538,-.884],[s*.283,11.982,-3.308],.061)
    boom.tube([s*.283,11.982,-3.308],[0,10.5,-4.471],.043)
  }
  g.add('Travers-feed',white).tube([0,10.5,-4.546],[0,10.5,-3.971],.101,.327,24)
  optics.tube([0,10.5,-3.986],[0,10.5,-3.957],.289,.289,24)
}
