import * as T from 'three'
import { OuterProbe, radial, sides, tau } from './outerProbeParts'
import { type Pt, X, Y, Z, vec, neg, off, mid, unit, alloy, silver, white, bronze, foil, black, carbon, blue } from './esaProbeParts'
import type { ModelBuilderContext } from './modelTypes'

/** NH_SPACECRAFT, nominal metre scale. See docs/NEW_HORIZONS_V26.md.
 * Local origin at the bottom of the third-stage adapter. Hardware dimensions
 * are drawing estimates except for the explicitly cited envelopes and pupils.
 * An instrument axis is the look direction (not incoming light propagation). */
const gold='#d9a541', darkGold='#ad6f26', honey='#e8bd62', tape='#ebce8c'
const ice='#a4c0c8', shell='#e4dfd3', matte='#212933', graphite='#363c41', glass='#2e647d'
const sp = (v: Pt): Pt => [v[2], v[1], -v[0]]
const origin:Pt=[0,0,0]
const part=(p:OuterProbe,id:string,d:Pt)=>p.part(id,sp(d))
const point=(x:number,y:number,z:number):Pt=>[x,y,z]
const dx=(x:number,y:number,z:number):Pt=>unit([x,y,z])
const up=Y, down=neg(Y)
const aft=.174, top=.874
const root=-.735, span=1.036
const edge:[number,number][]=[[root,-span],[-.252,-span],[.844,-.345],[.844,.345],[-.252,span],[root,span]]
// getfov then pxform to NH_SPACECRAFT, nh_v220.tf + the archived IKs.
// The frame includes post-launch tracking alignment. NH_LORRI looks along
// camera -Z. The MVIC frame-transfer view is one of Ralph's several views.
const axes={
  lorri:dx(-.99998064,.00543141,-.00303788), mvic:dx(-.9999152,.01295786,-.00130143),
  sia:dx(.0050982,.9993813,.0348009), airglow:dx(-.99997255,.00608399,.00422855),
  soc:dx(.0041831,.99998997,.00160102), rex:dx(.00518355,.99998654,-.00022353),
  tracker1:dx(-.70629431,.00382007,-.70790802), tracker2:dx(-.70880227,.0032693,.70539964),
  pep:dx(.43387899,.79558406,-.42284161), pepNormal:dx(-.45849512,-.20903349,-.86376341),
  swap:dx(-.00299524,.99999345,.00203318), sdc:dx(-.00510125,-.99998698,.00009863),
}
const pepSectors:Pt[]=[
  [-.5505083,.8298113,.0913989],[-.1737776,.9742687,-.143533],[.2408343,.9063483,-.3471767],
  [.6029475,.6408557,-.4751403],[.833626,.235665,-.4995295],[.8825849,-.2208977,-.4150278],
]

/** Triangulated foil with regular attachment points and small folds. No
 * imported mesh or photo texture. The rim seam sits on the panel perimeter. */
function wrap(p:OuterProbe,g:T.Group,name:string,a:Pt,b:Pt,c:Pt,d:Pt,color=gold,n=10,m=6){
  const xyz:number[]=[],normals=vec(b).sub(vec(a)).cross(vec(d).sub(vec(a))).normalize()
  const vertex=(i:number,j:number)=>{
    const u=i/n,v=j/m
    const h=i*j*(n-i)*(m-j)===0?0:
      .009+.007*Math.sin(i*11.73+j*.79)*Math.cos(j*1.69+i*.19)+.003*Math.sin(i*8.1-j*2.93)
    return vec(mid(mid(a,b,u),mid(d,c,u),v)).addScaledVector(normals,h).toArray()
  }
  for(let i=0;i<n;i++)for(let j=0;j<m;j++) {
    const p0=vertex(i,j),p1=vertex(i+1,j),p2=vertex(i+1,j+1),p3=vertex(i,j+1)
    xyz.push(...p0,...p1,...p2,...p0,...p2,...p3)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.computeVertexNormals()
  return p.mesh(g,name,geo,origin,color)
}

function structure(p:OuterProbe) {
  const g=part(p,'body',[.31,.01,-.7])
  const panel=(y:number)=>edge.map(([x,z])=>point(x,y,z))
  for(const y of [aft,top]) {
    const t=y===aft?.013:-.013
    p.c.loft(g,[panel(y),panel(y+t)],y===aft?gold:darkGold,true).name=y===aft?'bottom-deck':'upper-deck'
  }
  const rails:[Pt,Pt][]=[], seams:[Pt,Pt][]=[]
  for(let i=0;i<edge.length;i++) {
    const j=(i+1)%edge.length
    const lower=panel(aft),upper=panel(top)
    const a=lower[i], b=lower[j], c=upper[j], d=upper[i]
    rails.push([a,b],[d,c],[a,d])
    if(j===0)continue // main -X bulkhead interrupted by the LORRI aperture
    wrap(p,g,'insulated-panel',a,d,c,b,i%2===0?gold:'#ddb259',i%2===0?7:15,12)
    for(let k=1;k<4;k++)seams.push([mid(a,b,k/4),mid(d,c,k/4)])
  }
  const face=(y:number,z:number):Pt=>[root,y,z]
  const strips=[
    [aft,top,-span,-.566],[aft,top,-.284,span],[aft,.365,-.566,-.284],[.647,top,-.566,-.284],
  ]
  for(const [lo,hi,f,to] of strips) wrap(p,g,'forward-foil',face(lo,f),face(lo,to),
    face(hi,to),face(hi,f),foil,Math.max(3,Math.round((to-f)*15)),Math.ceil((hi-lo)*10))
  for(const t of [-.845,-.62,-.21,.068,.33,.553,.87])seams.push([face(aft,t),face(top,t)])
  for(let i=0;i<edge.length;i++) {
    const a=panel(top)[i],b=panel(top)[(i+1)%edge.length]
    const inside=(t:Pt)=>point(t[0]*.38,top,t[2]*.38)
    wrap(p,g,'roof-foil',a,inside(a),inside(b),b,i%3===0?honey:gold)
  }
  p.spars(g,'edge-retainers',rails,.012,bronze)
  p.spars(g,'thermal-stitches',seams,.0038,tape)
  const dots:[Pt,Pt][]=[]
  for(const [a,b] of rails) {
    const n=Math.ceil(vec(a).distanceTo(vec(b))/.108)
    for(let i=1;i<n;i++)dots.push([mid(a,b,(i-.09)/n),mid(a,b,(i+.09)/n)])
  }
  p.spars(g,'edge-washers',dots,.015,alloy)
  p.profile(g,'stage-adapter',origin,Y,[[.43,0],[.43,.02],[.409,.023],[.409,.142],[.435,.147],[.435,.174],
    [.392,.174],[.392,.006],[.404,0],[.43,0]],silver,56)
  p.ring(g,'stage-separation-line',[0,.033,0],Y,.41,.006,graphite)
  for(let i=0;i<8;i++){
    const r=radial(i*tau/8)
    p.axis(g,'adapter-attachment',off([0,.025,0],r,.402),Y,.018,.035,alloy)
  }
  // Different underside louver fields flank the adapter (press kit p. 21).
  for(const [x,z,w,depth,n] of [[-.512,-.751,.222,.46,10],[-.171,-.688,.216,.39,9],
      [.065,-.582,.135,.226,6],[-.192,.69,.21,.315,7]]) {
    p.box(g,'louver-bed',[x,.165,z],[w,.021,depth],carbon)
    for(let j=0;j<n;j++) {
      p.box(g,'louver',[x,.146,z+depth*((j+.5)/n-.5)],[w-.008,.009,depth/n*.89],ice).rotation.x=.29
    }
  }
}

function systems(p:OuterProbe) {
  const g=part(p,'avionics',[.136,.567,.74])
  p.profile(g,'bearing-cylinder',origin,Y,[[.378,.145],[.38,.854],[.369,.854],[.369,.145],[.378,.145]],alloy,40)
  for(const y of [.22,.813])p.ring(g,'bearing-rim',[0,y,0],Y,.38,.012,silver)
  for(const s of sides) {
    p.box(g,'integrated-electronics-module',[.066,.48,s*.513],[.311,.332,.141],ice,false)
    for(let i=0;i<7;i++){
      p.box(g,'IEM-card-edge',[.066,.35+i*.044,s*.589],[.308,.008,.012],carbon,false)
      p.box(g,'IEM-pin-block',[.222,.35+i*.044,s*.514],[.026,.024,.088],bronze,false)
    }
    p.box(g,'IMU',[.552,.359,s*.229],[.173,.182,.188],alloy,false)
    p.cable(g,'IEM-harness',[[.231,.361,s*.54],[.306,.381,s*.54],[.428,.35,s*.31],[.582,.42,s*.302]],.014,carbon)
  }
  const tank=part(p,'tank',[.286,-.747,.26])
  p.ball(tank,'hydrazine-pressure-vessel',[0,.52,0],.319,silver,false)
  p.ring(tank,'tank-equator',[0,.52,0],Y,.32,.009,bronze)
  for(const i of [0,1,2,3]) {
    const r=radial(i*tau/4)
    p.rod(tank,'tank-fixing',off([0,.52,0],r,.31),off([0,.52,0],r,.377),.025)
  }
  for(const y of [.20,.836])p.axis(tank,'tank-feedthrough',[0,y,0],Y,.043,.035,bronze)
  p.cable(tank,'fuel-line',[[0,.204,0],[.181,.188,0],[.415,.206,.026],[.481,.253,.061],[.519,.269,.05]],.01,bronze)
  p.box(tank,'valve-bank',[.575,.298,.024],[.181,.17,.136],carbon,false)
  for(const s of sides){
    p.axis(tank,'latch-valve',[.569,.314,s*.081+.013],X,.046,.197,alloy)
    p.cable(tank,'feed-manifold',[[.48,.315,s*.098],[.41,.28,s*.289],[.283,.246,s*.572],
      [-.211,.225,s*.887],[-.309,.225,s*.994]],.0095,bronze)
  }
}


function radio(p:OuterProbe) {
  const g=part(p,'antenna',[.24,.94,-.25])
  const dish:[number,number][]=[]
  for(let j=0;j<=18;j++)dish.push([1.05*j/18,.29*(j/18)**2])
  const vertex:Pt=[0,1.078,0]
  p.profile(g,'HGA-reflector',vertex,up,dish,white,64)
  p.profile(g,'HGA-rear',vertex,up,dish.map(([r,y])=>[r,y-.018]),shell,64)
  p.ring(g,'HGA-lip',[0,1.359,0],up,1.05,.01,silver)
  const legs:[Pt,Pt][]=[]
  for(let i=0;i<6;i++) {
    const a=i*tau/6+.14
    const r=radial(a), foot=off([0,.896,0],r,.415)
    p.axis(g,'HGA-base',foot,Y,.052,.03,alloy)
    for(const s of sides)legs.push([foot,off([0,1.119,0],radial(a+.32*s),.479)])
  }
  p.spars(g,'HGA-deck-struts',legs,.0135,alloy)
  p.axis(g,'waveguide-base',[0,1,0],up,.121,.239,silver)
  p.axis(g,'RF-feed-horn',[0,1.227,0],up,.036,.242,bronze,.079)
  for(let j=0;j<3;j++)p.ring(g,'RF-feed-trim',[0,1.298+.021*j,0],Y,.071+.003*j,.0052,alloy)
  p.axis(g,'RF-feed-mouth',[0,1.35,0],axes.rex,.064,.007,graphite)
  // A separate medium gain reflector shares the forward antenna stack.
  p.profile(g,'MGA-reflector',[0,1.723,0],up,[[0,0],[.052,.006],[.109,.022],[.15,.047],[.15,.031],[.088,.001],[0,-.017]],white,44)
  p.profile(g,'HGA-secondary',[0,1.696,0],up,[[0,-.026],[.057,-.019],[.113,.003],[.15,.034],[.15,.041]],ice,36)
  p.ring(g,'MGA-retainer',[0,1.761,0],Y,.15,.008,gold)
  p.axis(g,'MGA-feed',[0,1.817,0],up,.015,.181,alloy,.026)
  for(let i=0;i<3;i++) {
    const a=i*tau/3+.25,r=radial(a)
    const ap=off([0,1.749,0],r,.144), foot=off([0,1.224,0],r,.75)
    p.axis(g,'HGA-tripod-foot',foot,Y,.038,.039,foil,.027)
    p.rod(g,'HGA-tripod',foot,ap,.012,foil)
    p.rod(g,'MGA-tripod',ap,off([0,2.054,0],r,.032),.008,darkGold)
    const pin=off([0,1.125,0],radial(a+tau/3),.399)
    p.axis(g,'HGA-brace-foot',pin,Y,.021,.021,alloy)
    p.rod(g,'HGA-lower-brace',ap,pin,.006,bronze)
  }
  p.axis(g,'LGA-stem',[0,2.016,0],Y,.027,.22,silver)
  for(const [index,y,s] of [[1,2.12,1],[2,.124,-1]]) {
    const v:Pt=[0,s,0]
    p.axis(g,'LGA-'+index,[0,y,0],v,.039,.103,bronze)
    p.axis(g,'LGA-rim',[0,y+s*.037,0],v,.058,.015,silver)
    p.axis(g,'LGA-tip',[0,y+s*.066,0],v,.026,.028,alloy,.011)
  }
  p.cable(g,'LGA-feed',[[0,.14,0],[.04,.151,.031],[.233,.159,.098],[.326,.169,.13]],.006,silver)
}

function power(p:OuterProbe) {
  const g=part(p,'service',[1.02,.04,.23])
  const boom:Pt=[1.237,.508,0], rods:[Pt,Pt][]=[]
  p.axis(g,'RTG-adapter',boom,X,.205,.059,silver,.167)
  p.ring(g,'RTG-interface',off(boom,X,-.03),X,.245,.021,graphite)
  for(let i=0;i<6;i++) {
    const at=(j:number,x:number,r:number):Pt=>[x,.508+r*Math.cos(j*tau/6),r*Math.sin(j*tau/6)]
    const end=at(i,1.208,.252)
    rods.push([at(i,.832,.338),end],[at(i+1,.832,.338),end])
    p.axis(g,'RTG-coupling',end,X,.028,.045,bronze)
  }
  p.spars(g,'RTG-titanium-frame',rods,.023,alloy)
  p.axis(g,'RTG-foot',[1.275,.508,0],X,.129,.061,carbon)
  p.powerUnit(g,'GPHS',1.864,.508,0)
  p.cable(g,'RTG-harness',[[1.337,.402,.078],[1.209,.361,.122],[1.028,.262,.154],
    [.824,.229,.202],[.691,.227,.225]],.016,black)
  p.rod(g,'RTG-mount-strut',[.832,.226,.244],[.832,.226,-.244],.0235,graphite)
  p.ring(g,'RTG-thermal-gasket',[1.301,.508,0],X,.171,.014,bronze)
}

function steering(p:OuterProbe) {
  const g=part(p,'propulsion',[-.12,-.24,-1.06])
  function bell(name:string,start:Pt,d:Pt,r:number,length:number){
    const u=unit(d)
    const at=(j:number)=>off(start,u,j*length)
    p.axis(g,'jet-seat',start,u,r*.857,.036,alloy)
    p.axis(g,'jet-chamber',at(.18),u,r*.72,length*.32,bronze)
    p.profile(g,name,at(.29),u,[[r*.47,0],[r*.30,length*.139],[r*.74,length*.51],
      [r,length*.704],[r*.897,length*.704],[r*.578,length*.493],[r*.208,length*.139]],graphite,18)
    p.ring(g,'jet-lip',at(.984),u,r*.965,.0024,silver)
    p.axis(g,'jet-throat',at(.435),u,r*.252,.006,black)
  }
  // Eight attachment sites. Two 4.4 N jets vent aft, two are canted to
  // clear the HGA. 12 smaller heads are distributed as paired and single jets.
  for(const s of sides) {
    for(const level of sides) {
      const y=level<0?.224:.82
      const inner:Pt=level>0?[-.151,y,s*.986]:[-.205,y,s*1.018]
      p.box(g,'thruster-pack',inner,[.17,.121,.055],ice)
      bell('attitude-jet',off(inner,X,.081),[1,0,s*.034],.024,.089)
      bell('attitude-jet',off(off(inner,X,-.044),Z,s*.027),[0,0,s],.024,.089)
      const outer:Pt=[-.752,y,s*.837]
      p.box(g,'thruster-pack',outer,[.05,.091,.082],silver)
      bell('attitude-jet',off(outer,X,-.025),[-1,.014*level,.02*s],.027,.086)
    }
    p.box(g,'trajectory-bracket',[-.082,.199,s*.941],[.17,.138,.141],alloy)
    bell('axial-jet',[-.13,.128,s*.941],down,.036,.129)
    bell('canted-jet',[-.039,.232,s*1.009],[0,1,s],.036,.138)
    p.cable(g,'thruster-harness',[[-.041,.199,s*1.003],[-.084,.125,s*1.008],
      [-.207,.147,s*1.023],[-.234,.203,s*1.034]],.0065,bronze)
  }
}


function lorri(p:OuterProbe) {
  const g=part(p,'instruments',[-1,.081,-.53]), optic=part(p,'mirrors',[-.77,.67,-.32])
  const f=axes.lorri
  const window:Pt=[-.771,.506,-.425]
  const at=(d:number)=>off(window,f,d)
  const around=(a:number):Pt=>unit([0,Math.sin(a),Math.cos(a)])
  p.profile(g,'LORRI-carbon-baffle',window,f,[[.133,-.47],[.133,-.022],[.142,-.014],
    [.142,.012],[.128,.012],[.128,-.47]],matte,48)
  p.ring(g,'LORRI-door-rim',at(.012),f,.139,.009,ice)
  for(let i=0;i<5;i++){
    const d=-.051-i*.052
    p.profile(g,'LORRI-stop',at(d),f,[[.128,0],[.111,.001],[.111,.005],[.128,.007]],carbon,32)
  }
  // The plate is annular. Leave both mirrors visible with the baffle on.
  p.profile(g,'LORRI-aperture-flange',at(-.026),f,[[.13,-.009],[.153,-.009],[.156,.008],[.13,.008]],silver,48)
  const cap=off(at(-.003),Z,-.308)
  p.axis(g,'LORRI-open-door',cap,f,.136,.019,foil,.142,true,44)
  p.ring(g,'LORRI-door-edge',off(cap,f,.009),f,.136,.006,alloy)
  p.axis(g,'LORRI-door-pivot',off(at(.015),Z,-.154),Y,.016,.101,graphite)
  for(let i=0;i<6;i++) {
    const r=around(i*Math.PI/3)
    p.rod(g,'LORRI-cover-rib',off(cap,f,.011),off(off(cap,r,.13),f,.011),.003,bronze)
  }
  // The Ritchey-Chrétien is inside the -X bulkhead. Its aperture is 208 mm.
  p.profile(optic,'LORRI-primary',at(-.414),f,[[.018,0],[.043,.0015],[.072,.005],[.104,.012],
    [.104,-.003],[.024,-.017],[.018,-.017],[.018,0]],'#6f9aa9',48)
  p.ring(optic,'LORRI-SiC-cell',at(-.412),f,.111,.009,silver)
  p.profile(optic,'LORRI-primary-baffle',at(-.405),f,[[.018,.002],[.021,.094],[.024,.094],[.022,.002]],black,24)
  p.axis(optic,'LORRI-secondary',at(-.104),f,.026,.017,ice)
  p.axis(optic,'LORRI-secondary-back',at(-.089),f,.03,.013,graphite)
  p.ring(optic,'LORRI-secondary-support',at(-.089),f,.031,.004,silver)
  for(let i=0;i<3;i++){
    const r=around(i*tau/3+.236)
    const a=off(at(-.088),r,.029),b=off(at(-.088),r,.115)
    p.rod(optic,'LORRI-spider',a,b,.005,silver)
    p.rod(optic,'LORRI-metering-member',b,off(at(-.412),r,.115),.009,silver)
  }
  for(let i=0;i<3;i++)p.axis(optic,'field-flattener',at(-.438-i*.017),f,.016,.005,glass)
  p.box(optic,'LORRI-CCD',at(-.499),[.008,.026,.026],blue)
  p.box(optic,'focal-plane-unit',at(-.531),[.054,.146,.12],silver)
  for(const s of sides)for(const t of sides)p.rod(optic,'focal-plane-leg',
    off(off(at(-.507),Y,.061*s),Z,.051*t),off(off(at(-.414),Y,.082*s),Z,.073*t),.004,alloy)
  p.cable(optic,'CCD-flex',[at(-.546),[-.193,.379,-.424],[-.224,.264,-.461],[-.16,.26,-.533]],.01,bronze)
}

function imaging(p:OuterProbe){
  const r=part(p,'ralph',[-.59,-.44,.87]), a=part(p,'alice',[-.56,.49,.98])
  // Ralph's large circular entrance baffle surrounds a much smaller pupil.
  p.box(r,'Ralph-optics',[-.467,.37,1.118],[.407,.281,.161],ice)
  const entrance:Pt=[-.797,.378,1.193]
  const axis=axes.mvic, pos=(d:number)=>off(entrance,axis,d)
  p.profile(r,'Ralph-sunshade',entrance,axis,[[.093,-.195],[.144,-.025],[.146,.009],
    [.14,.009],[.139,-.019],[.077,-.192]],shell,38)
  p.ring(r,'Ralph-hood-strap',pos(-.016),axis,.145,.006,bronze)
  p.axis(r,'Ralph-pupil-stop',pos(-.153),axis,.092,.012,matte,.092,true,28)
  p.axis(r,'MVIC-FT-pupil',pos(-.144),axis,.0375,.007,glass,.0375,true,26)
  p.ring(r,'Ralph-pupil-cell',pos(-.144),axis,.042,.005,alloy)
  p.box(r,'LEISA',[-.529,.352,1.231],[.214,.197,.09],alloy)
  p.box(r,'LEISA-radiator',[-.392,.358,1.285],[.239,.239,.018],white)
  p.box(r,'MVIC',[-.322,.423,1.189],[.143,.14,.132],silver)
  p.box(r,'Ralph-feedthrough',[-.631,.318,1.058],[.101,.108,.142],bronze)
  p.axis(r,'Ralph-SIA',[-.272,.545,1.119],axes.sia,.026,.107,alloy)
  p.axis(r,'SIA-opening',[-.272,.605,1.121],axes.sia,.017,.014,black)
  p.cable(r,'Ralph-strap',[[-.612,.275,1.194],[-.621,.189,1.163],[-.391,.17,1.14],[-.328,.181,1.003]],.011,bronze)

  p.box(a,'Alice-head',[-.491,.701,1.103],[.423,.214,.127],silver)
  p.box(a,'Alice-detector',[-.331,.707,1.173],[.158,.18,.084],alloy)
  p.box(a,'Alice-radiator',[-.328,.706,1.22],[.146,.135,.017],white)
  p.box(a,'Alice-airglow-throat',[-.729,.715,1.098],[.161,.094,.102],carbon)
  p.box(a,'Alice-airglow-rim',[-.815,.715,1.098],[.018,.117,.122],foil)
  const slit=p.box(a,'Alice-airglow',[-.832,.715,1.098],[.046,.012,.051],black)
  slit.quaternion.setFromUnitVectors(vec(Y),vec(axes.airglow))
  p.axis(a,'Alice-SOC',[-.581,.851,1.11],axes.soc,.026,.105,bronze)
  p.axis(a,'Alice-SOC-window',[-.581,.906,1.11],axes.soc,.012,.011,glass)
  for(let i=0;i<4;i++)p.box(a,'Alice-connector',[-.418-i*.052,.777,1.177],[.033,.038,.032],graphite)
  p.cable(a,'Alice-harness',[[-.499,.757,1.176],[-.499,.833,1.128],[-.428,.85,1.12],[-.4,.82,.991]],.012,bronze)

  const g=part(p,'trackers',[-1,.013,.43])
  p.box(g,'ASTR-seat',[-.776,.436,.439],[.102,.17,.447],ice)
  p.box(g,'ASTR-block',[-.839,.456,.437],[.112,.215,.178],alloy)
  for(const [index,d,z] of [[1,axes.tracker1,.318],[2,axes.tracker2,.554]] as const) {
    const q:Pt=[-.806,.478,z]
    p.axis(g,'ASTR-'+index,off(q,d,.1),d,.056,.208,graphite,.089)
    p.ring(g,'ASTR-strap',off(q,d,.099),d,.071,.007,silver)
    p.axis(g,'ASTR-window',off(q,d,.205),d,.083,.005,black)
    p.axis(g,'ASTR-pupil',off(q,d,.209),d,.047,.005,glass)
    p.ring(g,'ASTR-lip',off(q,d,.21),d,.087,.004,bronze)
  }
  p.cable(g,'star-tracker-harness',[[-.836,.366,.437],[-.819,.298,.414],[-.763,.307,.343],[-.72,.351,.366]],.011,bronze)
}


function particles(p:OuterProbe) {
  const g=part(p,'plasma',[-.53,.39,-.94])
  // SWAP's nominal look direction is +Y. Its cylindrical body is on -Z.
  const c:Pt=[-.537,.53,-1.273]
  p.axis(g,'SWAP-base',[-.537,.53,-1.132],neg(Z),.093,.206,ice,.08)
  p.axis(g,'SWAP-head',c,neg(Z),.122,.111,white)
  for (const s of sides)p.ring(g,'SWAP-rim',off(c,Z,s*.052),Z,.126,.008,alloy)
  p.axis(g,'SWAP-cover',off(c,Z,-.062),neg(Z),.088,.014,ice)
  const grating=new T.CylinderGeometry(.127,.127,.049,48,1,true,-138*Math.PI/180,276*Math.PI/180)
  const grill=p.mesh(g,'SWAP-aperture-arc',grating,c,matte)
  // The aperture spans a 276 degree arc around +Y in the instrument XY plane.
  grill.rotation.x=-Math.PI/2
  p.axis(g,'SWAP-look',off(c,axes.swap,.13),axes.swap,.007,.005,graphite)
  const grate:[Pt,Pt][]=[]
  for(let i=0;i<=26;i++) {
    const a=(i/26-.5)*276*Math.PI/180
    const m=off(c,[Math.sin(a),Math.cos(a),0],.128)
    grate.push([off(m,Z,-.024),off(m,Z,.024)])
  }
  p.spars(g,'SWAP-grid',grate,.0023,alloy)
  p.axis(g,'SWAP-door-pivot',off(c,Y,-.129),X,.021,.178,bronze)
  p.axis(g,'SWAP-open-door',off(c,Y,-.247),Z,.111,.021,bronze,.112,true,28)
  p.axis(g,'SWAP-door-inner',off(off(c,Y,-.247),Z,-.013),Z,.098,.006,alloy)

  // Six distinct PEPSSI acceptance directions. The sky sectors, as opposed
  // to the physical port widths drawn here, are in nh_pepssi_v110.ti.
  p.box(g,'PEPSSI-base',[-.557,.894,-.942],[.24,.038,.155],gold)
  p.box(g,'PEPSSI-electronics',[-.573,.961,-.94],[.179,.115,.138],silver)
  const q:Pt=[-.553,1.099,-1.014], w=axes.pepNormal
  p.axis(g,'PEPSSI-body',q,w,.107,.091,graphite,.103,true,28)
  for(const s of sides)p.axis(g,'PEPSSI-baffle',off(q,w,.051*s),w,.127,.008,s===1?white:alloy)
  p.axis(g,'PEPSSI-TOF',off(q,w,.061),w,.067,.019,bronze)
  p.axis(g,'PEPSSI-collar',off(q,w,.077),w,.048,.02,graphite)
  p.axis(g,'PEPSSI-midpoint',off(q,axes.pep,.107),axes.pep,.008,.007,black)
  for(const d of pepSectors) {
    const v=unit(d)
    const front=off(q,v,.111)
    const u=vec(v).cross(vec(w)).normalize()
    const orient=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(u,vec(v),vec(w)))
    p.box(g,'PEPSSI-port',front,[.046,.014,.046],ice).quaternion.copy(orient)
    p.box(g,'PEPSSI-sector',off(front,v,.008),[.04,.004,.016],black).quaternion.copy(orient)
  }
  p.cable(g,'PEPSSI-cable',[[-.575,1.066,-.991],[-.654,.977,-.921],[-.604,.891,-.831],[-.518,.874,-.797]],.01,bronze)

  const d=part(p,'dust',[-.26,-1.08,.48])
  const panel:Pt=[-.555,.102,.423]
  p.box(d,'SDC-honeycomb',panel,[.328,.01,.471],silver)
  p.box(d,'SDC-divider',off(panel,Y,-.007),[.012,.013,.467],graphite)
  const lines:[Pt,Pt][]=[]
  const patch=(i:number,j:number,reference:boolean)=>{
    const center:Pt=[panel[0]+i*.08,panel[1]+(reference?.007:-.007),panel[2]+j*.075]
    const n=reference?'SDC-reference':'SDC-sensitive'
    p.box(d,n,center,[.142,.002,.065],reference?graphite:ice)
    for(const s of sides) {
      const t=off(center,Z,s*.034)
      lines.push([off(t,X,-.074),off(t,X,.074)])
      const h=off(center,X,s*.073)
      lines.push([off(h,Z,-.034),off(h,Z,.034)])
    }
  }
  for(const i of sides) {
    for(let j=0;j<6;j++)patch(i,j-2.5,false)
    patch(i,i*.5,true)
  }
  p.spars(d,'SDC-perimeters',lines,.0026,alloy)
  p.axis(d,'SDC-reference-axis',off(panel,Y,-.015),axes.sdc,.004,.008,bronze)
  for(const [x,z] of [[-.702,.26],[-.702,.601],[-.412,.43]]) {
    p.axis(d,'SDC-titanium-mount',[x,.137,z],Y,.009,.071,alloy)
    p.box(d,'SDC-mount-foot',[x,.165,z],[.042,.011,.043],graphite)
  }
  p.cable(d,'SDC-harness',[[-.527,.106,.609],[-.529,.116,.679],[-.513,.152,.709],[-.496,.18,.725]],.007,bronze)
  p.box(d,'SDC-electronics',[-.525,.23,.723],[.252,.098,.139],silver,false)
}

export function buildNewHorizons(c:ModelBuilderContext) {
  const p=new OuterProbe(c)
  p.orientation.setFromAxisAngle(vec(Y),Math.PI/2)
  structure(p)
  radio(p)
  power(p)
  lorri(p)
  imaging(p)
  particles(p)
  systems(p)
  steering(p)
}
