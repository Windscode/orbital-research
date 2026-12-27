import {Part,span,Y,zero,signs,type Profile,type Detail} from './modelDetail'
import type {ModelBuilderContext as Context,Point3 as P} from './modelTypes'

// Shenzhou IX at its second rendezvous, 24 June 2012. A second view keeps
// only the re-entry module before chute deployment on 29 June. Local +Y is
// forward along the tunnel, +X is a wing axis, +Z faces the lit cell side.
// CNSA constrains overall length and maximum body diameter (9 m / 2.8 m).
// The flight-specific return diameter and tunnel are ~2.5 m and 0.8 m.
// Endpoints, module lengths, wing span, colours and equipment are schematic.
// See the vehicle dossier for the evidence and the assumptions behind them.
const {PI,sin,cos}=Math,T=2*PI,deg=PI/180
const point=(y:number,r:number,a:number):P=>[r*sin(a),y,r*cos(a)]
const cream='#edece3',ice='#d5dce0',white='#f6f6f0',linen='#d0c8b7'
const alloy='#a5b1ba',steel='#667681',iron='#424e58',ink='#212b32',voided='#0d1720'
const glass='#255071',honey='#d79f57',bronze='#965635',red='#a33831',slate='#19385c'
const size=.57

function orbit(){
  const b=new Part('body',[0,1.55,0])
  b.add('orbital-habitat',cream).lathe([[.44,.94],[.62,.94],[.74,1.05],[1.07,1.29],
    [1.121,1.36],[1.136,1.45],[1.136,3.42],[1.108,3.50],[.94,3.72],[.79,3.82],[.44,3.82]])
  const rings=b.add('blanket-end-tapes',alloy)
  rings.band(1.41,1.464,1.115,1.15)
  rings.band(3.34,3.406,1.115,1.15)
  b.add('aft-flange',steel).band(.932,1.04,.44,.727)
  b.add('pressure-hatch',ice).disc(3.768,.098,.475)
  b.add('hatch-window-rim',steel).disc(3.824,.029,.137)
  b.add('hatch-window',voided).disc(3.844,.02,.098)
  b.add('crew-passage',alloy,true).band(.98,1.132,.407,.46)
  // Flight imagery controls the general blanket and hatch arrangement.
  // The seams and equipment trays are functional guides, not serial numbers.
  const seams=b.add('thermal-blanket-seams',ice),rails=b.add('grabs',steel)
  for(let i=0;i<16;i++){
    const a=(i+.5)*T/16
    if(i!==0&&i!==15)seams.tube(point(1.46,1.135,a),point(3.345,1.135,a),.009,.009,5,true)
    seams.tube(point(3.39,1.134,a),point(3.50,1.11,a),.009,.009,5,true)
    seams.tube(point(3.5,1.11,a),point(3.73,.94,a),.009,.009,5,true)
    seams.tube(point(1.06,.75,a),point(1.413,1.131,a),.008,.008,5,true)
  }
  const r=(z:number):P=>[0,2.48,z]
  b.add('access-coaming',steel).tube(r(1.0),r(1.156),.51,.49,48)
  b.add('access-rim',ice).tube(r(1.151),r(1.185),.465,.458,48)
  b.add('access-seal',iron).tube(r(1.18),r(1.195),.411,.411,48)
  b.add('access-hatch',white).tube(r(1.19),r(1.204),.39,.374,48)
  b.add('locking-handle',steel).box([.214,2.48,1.216],[.053,.216,.044])
  for(const s of signs){
    const a=s*.525
    rails.tube(point(2.07,1.215,a),point(2.89,1.215,a),.018)
    for(const y of [2.07,2.89])rails.tube(point(y,1.125,a),point(y,1.216,a),.023)
    b.add('access-hinges',alloy).box([-.416,2.48+s*.135,1.208],[.146,.104,.053])
    for(const y of [1.75,3.1]){
      const h=s*1.08
      b.add('cable-conduits',ice).box(point(y,1.136,h),[.194,.322,.076],h)
    }
    b.add('wiring',alloy).tube(point(1.31,1.082,s*1.08),point(1.75,1.166,s*1.08),.029)
    b.add('wiring',alloy).tube(point(1.75,1.166,s*1.08),point(3.1,1.166,s*1.08),.029)
    b.add('shelf-mounts',steel,true).box([1.068*s,2.238,0],[.15,.847,.071])
    b.add('equipment-shelves',alloy,true).box([.96*s,2.396,0],[.165,1.88,.818])
    for(let i=0;i<5;i++){
      b.add('stowage',linen,true).box([.752*s,1.637+i*.366,0],[.27,.33,.764])
      b.add('retention-straps',steel,true).box([.611*s,1.637+i*.366,0],[.024,.05,.764])
    }
  }
  const bolts=b.add('access-bolts',alloy)
  for(let i=0;i<20;i++){
    const x=.439*sin(T*i/20),y=2.48+.439*cos(T*i/20)
    bolts.tube([x,y,1.175],[x,y,1.196],.015,.015,6)
  }
  return b
}

function rendezvous(){
  const d=new Part('docking',[0,2.68,0])
  // For the free-flying approach, keep the orbital hatch shut. The 80 cm
  // measurement refers to the transfer passage, not the outside diameter.
  d.add('transfer-tunnel',ice).band(3.798,4.155,.4,.491)
  d.add('structural-ring',alloy).band(3.786,3.915,.482,.781)
  d.add('seal',ink).band(3.907,3.946,.66,.754)
  d.add('capture-ring',white).band(4.08,4.22,.482,.696)
  d.add('contact-track',steel).band(4.206,4.241,.605,.681)
  d.add('floating-lip',alloy).band(4.216,4.255,.513,.559)
  for(let i=0;i<12;i++){
    const a=Math.floor(i/2)*T/6+(i%2?1:-1)*.141
    d.add('structural-lock-'+(i+1),steel).box(point(3.95,.696,a),[.116,.115,.105],a)
    d.add('lock-faces',honey).box(point(4.003,.694,a),[.079,.027,.079],a)
    d.add('flange-studs',iron).tube(point(4.222,.643,a),point(4.25,.643,a),.02,.02,8)
    if(i%4)continue
    for(const s of signs){
      const p=point(3.886,.601,a+.141+s*.498),q=point(4.111,.646,a+.141+s*.082)
      d.add('screw-sleeves',steel).tube(p,span(p,q,.61),.038)
      d.add('lead-screw-'+(i/2+(s===1?2:1)),alloy).tube(span(p,q,.59),q,.023)
    }
  }
  for(let i=0;i<3;i++){
    // Three inward guides, no centreline probe. Their widths and the stroke
    // shown here are visual assumptions. They leave the transfer bore clear.
    const a=T*i/3,sector=a+PI/3
    d.add('capture-latch-'+(i+1),iron).box(point(4.211,.51,sector),[.11,.09,.098],sector)
    d.add('latch-hook',alloy).box(point(4.249,.486,sector),[.086,.036,.082],sector)
    const fin=d.add('guide-'+(i+1),ice)
    const lo=(s:number,k=0)=>point(4.187,.531+k,a+s*.36)
    const hi=(s:number,k=0)=>point(4.5,.443+k,a+s*.155)
    fin.face(lo(-1),lo(1),hi(1),hi(-1))
    fin.face(lo(1,.034),lo(-1,.034),hi(-1,.034),hi(1,.034))
    fin.face(hi(-1),hi(1),hi(1,.034),hi(-1,.034))
    for(const s of signs){
      fin.face(lo(s),hi(s),hi(s,.034),lo(s,.034))
      d.add('guide-edges',steel).tube(lo(s,.034),span(lo(s,.034),hi(s,.034),.988),.009,.009,6,true)
    }
  }
  const m=new Part('sensors',[1.36,1.68,.28])
  // Optical ports resemble the visible clusters in the target camera.
  // Their correspondence with individual flight sensors is unspecified.
  for(const [i,a] of [0,-1.13,2.28,-2.38].entries()){
    const main=i===0,w=main?.385:.254,r=main?1.17:.934
    m.add('instrument-feet',ice).box(point(3.709,r-.118,a),[w,.286,.42],a)
    m.add('instrument-trays',steel).box(point(3.848,r,a),[w+.032,.056,.309],a)
    for(const s of signs){
      const b=a+s*(main?.091:.062),radius=main?(s>0?.103:.075):.055
      const name=String(i+1)+(s===1?'a':'b')
      m.add('optical-barrels',alloy).tube(point(3.848,r,b),point(4.022,r,b),radius*1.13,radius,20)
      m.add('hoods',iron).tube(point(3.989,r,b),point(4.052,r,b),radius*1.14,radius*1.14,20)
      m.add('aperture-'+name,voided).tube(point(4.044,r,b),point(4.062,r,b),radius,radius,20)
      m.add('optics',glass).tube(point(4.06,r,b),point(4.066,r,b),radius*.65,radius*.65,20)
    }
    for(const s of signs){
      const a1=a+.129*s
      const p=point(3.83,r+.11,a1),q=point(3.355,1.124,a1),mid=point(3.655,1.227,a1)
      m.add('cable-looms',alloy).tube(p,mid,.016)
      m.add('cable-looms',alloy).tube(mid,q,.016)
    }
  }
  return [d,m]
}

const bell:Profile=[[1.199,-1.389],[1.212,-1.24],[1.21,-1.04],[1.197,-.76],
  [1.17,-.46],[1.132,-.16],[1.09,.14],[1.026,.42],[.959,.606],[.877,.739],[.787,.819],[.651,.868]]
function cabin(){
  const b=new Part('crew',[0,.18,0])
  b.add('pressure-shell',linen).lathe([[.94,-1.389],...bell,[.409,.87]])
  b.add('basal-frame',steel).band(-1.435,-1.342,.94,1.232)
  b.add('floor',ice,true).disc(-1.36,.085,1.116)
  b.add('collar',alloy).band(.838,.942,.41,.676)
  b.add('upper-hatch',ice).disc(.927,.057,.481)
  b.add('hatch-gasket',iron).band(.942,.954,.485,.538)
  b.add('release-handle',steel).box([0,.97,.2],[.252,.044,.038])
  for(let i=0;i<24;i++){
    const a=i*T/24
    b.add('retainers',iron).tube(point(.935,.608,a),point(.959,.608,a),.018,.018,8)
    if(i%2)continue
    for(let j=0;j<bell.length-1;j++){
      const [r,y]=bell[j],[r1,y1]=bell[j+1]
      b.add('blanket-tapes',cream).tube(point(y,r,a),point(y1,r1,a),.007,.007,5,true)
    }
  }
  // Side portholes and the smaller optical sight. No field of view or
  // ray-traced view through the pressure shell is implied by the glass.
  for(const [k,a] of [-PI/2,PI/2,0].entries()){
    const side=k!==2,r=side?.206:.152,y=side?.131:-.084
    const p=(u:number)=>point(y+.18*u,(side?1.093:1.121)+u,a)
    b.add('port-flanges',steel).tube(p(-.087),p(.031),r+.079,r+.048,40)
    b.add('port-retainers',ice).tube(p(.027),p(.052),r+.031,r+.027,40)
    b.add('port-gaskets',ink).tube(p(.048),p(.06),r,r,40)
    b.add(side?'porthole-'+(k+1):'sight',glass).tube(p(.058),p(.065),r*.849,r*.845,40)
    if(!side)b.add('sight-hood',alloy).box([0,y-.198,1.158],[.347,.064,.118],0,-.09)
  }
  // Small attitude jets remain with the capsule. The braking engines stay
  // on the service module; the four landing rockets are under the shield.
  for(let i=0;i<4;i++){
    const a=PI/4+i*T/4
    for(const s of signs){
      const o=a+.065*s
      b.add('attitude-mounts',steel).tube(point(-.98,1.169,o),point(-.98,1.219,o),.062,.054)
      b.add('attitude-port-'+(2*i+(s>0?2:1)),ink).tube(point(-.98,1.209,o),point(-.98,1.226,o),.032,.041)
    }
  }
  const avionics=b.add('underfloor-equipment',steel,true)
  for(let i=0;i<8;i++){
    const a=T*i/8
    avionics.box(point(-1.182,.734,a),[.485,.265,.427],a)
    b.add('equipment-caps',alloy,true).box(point(-1.052,.734,a),[.492,.038,.429],a)
  }
  b.add('base-bus',alloy,true).disc(-1.122,.068,.553)
  return b
}

function seats(){
  const s=new Part('seats',[1.37,.3,.78])
  // Three side-by-side reclined liners. Label the two manual controls by
  // function only. Actual hand travel and crew-specific contours are unknown.
  s.add('seat-deck',steel,true).box([0,-.973,0],[1.69,.154,1.025])
  for(let k=-1;k<=1;k++){
    const x=k*.566
    const frame=s.add('seat-'+(k+2),iron,true)
    const liner=s.add('liners',ice,true),tape=s.add('harness',slate,true)
    frame.box([x,-.811,-.007],[.513,.156,.545])
    frame.box([x,-.714,-.438],[.501,.108,.557],0,.423)
    frame.box([x,-.621,.361],[.471,.098,.435],0,-.942)
    frame.box([x,-.522,.594],[.424,.079,.329],0,.58)
    liner.box([x,-.718,-.019],[.436,.076,.429])
    liner.box([x,-.624,-.412],[.42,.119,.492],0,.423)
    liner.box([x,-.451,-.661],[.355,.177,.187],0,.352)
    for(const sign of signs){
      const u=x+.216*sign
      frame.tube([u,-.957,-.341],[u,-.518,-.701],.026)
      frame.tube([u,-.957,.332],[u,-.451,.477],.027)
      liner.box([u,-.528,-.482],[.061,.18,.38],0,.423)
      liner.box([x+.109*sign,-.543,.357],[.185,.083,.397],0,-.942)
      liner.box([x+.109*sign,-.461,.609],[.173,.076,.292],0,.58)
      tape.tube([x+.138*sign,-.419,-.58],[x,-.637,.014],.024)
      tape.tube([x+.239*sign,-.714,.102],[x,-.637,.014],.024)
    }
    s.add('releases',red,true).box([x,-.632,.015],[.101,.048,.075])
  }
  for(const sign of signs){
    const x=.256*sign
    s.add('control-arms',alloy,true).tube([x,-.856,-.147],[x,-.278,-.102],.032)
    s.add('control-pedestals',steel,true).box([x,-.272,-.102],[.121,.109,.168])
    s.add(sign>0?'translation-stick':'attitude-stick',ink,true).tube([x,-.231,-.109],[x,-.12,-.169],.034,.045)
    s.add('push-buttons',red,true).tube([x,-.128,-.165],[x,-.113,-.173],.024)
  }
  // Screen and switches face the reclined seats. The free centre line above
  // the panel leads to the intermodule hatch.
  s.add('panel',iron,true).box([0,.173,.67],[1.118,.23,.321],0,-.396)
  for(const k of [-1,0,1]){
    const x=k*.35
    s.add('displays',glass,true).box([x,.067,.613],[.274,.027,.179],0,-.396)
    for(let i=-2;i<=2;i++)s.add('keys',ice,true).box([x+.052*i,.101,.739],[.032,.035,.035])
  }
  for(const sign of signs)s.add('panel-stays',alloy,true).tube([.476*sign,.161,.672],[.637*sign,.22,.881],.023)
  return s
}

function recovery(){
  const r=new Part('recovery',[-1.26,.65,-.56])
  // CMSE's family layout describes the covers either side of one reference
  // meridian, each at 36 degrees. The roll of that meridian here is arbitrary.
  // Fit flat-faceted covers to the curved bell instead of burying a rectangular
  // parachute box under a flat outer plate.
  for(const sign of signs){
    const a=PI+36*deg*sign,name=sign<0?'main':'reserve'
    const cover=r.add(name+'-cover',cream),edge=r.add('cover-gaskets',steel)
    const half=sign<0?.386:.329
    const stations=bell.slice(4,11)
    for(let i=1;i<stations.length;i++){
      const [r0,y0]=stations[i-1],[r1,y1]=stations[i]
      const p=(j:number,k:number):P=>point(k?y1:y0,(k?r1:r0)+.032,a+half*(2*j/8-1))
      for(let j=0;j<8;j++){
        cover.face(p(j,0),p(j+1,0),p(j+1,1),p(j,1))
        if(i===1)edge.tube(p(j,0),p(j+1,0),.019,.019,6)
        if(i===stations.length-1)edge.tube(p(j,1),p(j+1,1),.019,.019,6)
      }
      for(const j of [0,8]){
        edge.tube(p(j,0),p(j,1),.017,.017,6)
        edge.face(p(j,0),p(j,1),span(zero,p(j,1),.932),span(zero,p(j,0),.932))
      }
    }
    const fin=r.add(name+'-stabiliser',alloy)
    const rim=(side:number,t:number)=>{
      const [y,z]=[[-.386,1.176],[-.315,1.242],[.411,1.217],[.68,.925]][t]
      return point(y,z,a+side*.024)
    }
    for(const k of signs)fin.face(rim(k,0),rim(k,1),rim(k,2),rim(k,3))
    for(let j=0;j<3;j++)fin.face(rim(1,j),rim(-1,j),rim(-1,j+1),rim(1,j+1))
    r.add(name+'-chute-pack',honey,true).box(point(.313,.796,a),[.534,.548,.321],a,-.254)
    r.add('chute-mounts',alloy,true).tube(point(.296,.932,a),point(.296,1.057,a),.093,.071)
    for(const k of signs){
      r.add('pack-straps',steel,true).box(point(.313+.133*k,.796-.035*k,a),[.547,.047,.345],a,-.254)
    }
  }
  for(let i=0;i<4;i++){
    const a=PI/4+i*T/4
    r.add('landing-rocket-'+(i+1),steel,true).tube(point(-1.365,.655,a),point(-1.459,.655,a),.144,.131,24)
    r.add('landing-nozzles',ink,true).tube(point(-1.445,.655,a),point(-1.474,.655,a),.056,.086,20)
  }
  return r
}
function shield(){
  // A separate shallow bowl. The four retro motors stay recessed behind it
  // until the main parachute has inflated and the base has been released.
  const b=new Part('heatshield',[0,-.819,0])
  const aft:Profile=[]
  for(let j=0;j<=18;j++){
    const r=j*.066
    aft.push([r,-1.709+.164*r*r])
  }
  b.add('convex-face',bronze).lathe([...aft,[1.231,-1.464],[1.25,-1.427],[1.24,-1.394],
    [1.191,-1.401],[1.04,-1.443],[.82,-1.503],[.51,-1.56],[0,-1.584]])
  b.add('rim',iron).band(-1.442,-1.389,1.189,1.249)
  return b
}

function service(){
  const b=new Part('service',[0,-1.46,0])
  b.add('skirt',ice).lathe([[1.016,-4.226],[1.38,-4.226],[1.386,-4.132],[1.209,-3.495],[1.185,-3.452]])
  b.add('aft-rim',steel).band(-4.237,-4.157,1.323,1.4)
  b.add('aft-deck',iron).disc(-4.179,.072,1.336)
  b.add('cylinder',alloy).lathe([[1.161,-3.54],[1.196,-3.467],[1.196,-1.857],[1.215,-1.824],[1.233,-1.794]])
  b.add('return-adapter',cream).lathe([[1.19,-1.855],[1.24,-1.805],[1.274,-1.519],[1.272,-1.421],[1.24,-1.411]])
  b.add('adapter-joint',steel).band(-1.506,-1.45,1.242,1.292)
  const rings=b.add('radiator-headers',ice)
  for(const y of [-3.464,-3.416,-1.899,-1.85])rings.band(y,y+.039,1.182,1.224)
  // The thermal control loop runs outside the propulsion cylinder. Panel
  // corrugations and pipe spacing below illustrate this distinction.
  for(let i=0;i<24;i++){
    const a=T*i/24
    for(let j=-3;j<3;j++){
      const v=a+j*T/144,w=v+T/144
      const panel=b.add(i%3?'thermal-mats':'thermal-mats-alt',i%3?steel:'#748793')
      panel.face(point(-3.399,1.201,v),point(-3.399,1.201,w),point(-1.882,1.201,w),point(-1.882,1.201,v))
      b.add('heat-pipes',alloy).tube(point(-3.404,1.2,v),point(-1.883,1.2,v),.007,.007,5,true)
    }
    b.add('panel-margins',ice).tube(point(-3.407,1.216,a),point(-1.866,1.216,a),.014,.014,6)
    b.add('skirt-seams',alloy).tube(point(-4.163,1.385,a),point(-3.467,1.205,a),.011,.011,5)
    if(i%3===0){
      b.add('separation-fittings',ice).box(point(-1.634,1.263,a),[.22,.194,.091],a)
      b.add('separation-retainers',steel).box(point(-1.636,1.304,a),[.142,.087,.052],a)
    }
  }
  for(const side of signs){
    const a=side*.548
    b.add('interfaces',cream).box(point(-1.915,1.223,a),[.178,.309,.117],a)
    b.add('boundary-cables',alloy).tube(point(-1.876,1.265,a),point(-1.419,1.303,a),.026)
    b.add('boundary-cables',alloy).tube(point(-1.419,1.303,a),point(-1.28,1.177,a),.026)
  }
  // Internal equipment is generic and has no mass or capacity assigned.
  for(const y of [-3.833,-2.242,-1.872])b.add('racks',steel,true).disc(y,.07,1.19)
  for(let i=0;i<4;i++){
    const a=i*T/4
    const p=point(-3.073,.634,a)
    b.add('tank-'+(i+1),honey,true).lathe([[0,-.721],[.168,-.682],[.322,-.577],[.418,-.422],
      [.433,-.303],[.433,.303],[.418,.422],[.322,.577],[.168,.682],[0,.721]],p,Y,28)
    for(const k of signs){
      const q=point(-3.036+k*.798,.636,a)
      b.add('tank-ends',steel,true).tube(span(p,q,.802),q,.16)
    }
    b.add('power-equipment',linen,true).box(point(-2.05,.73,a),[.671,.311,.521],a)
  }
  return b
}
function engines(){
  const b=new Part('propulsion',[0,-2.483,0])
  for(let i=0;i<4;i++){
    // Four orbit-control engines, equally spaced. Attitude jets are a
    // subset for orientation and must not be counted as a flight inventory.
    const a=(i+.5)*T/4
    b.add('bases',alloy).tube(point(-4.181,.841,a),point(-4.229,.841,a),.238,.22,32)
    b.add('chambers',bronze).tube(point(-4.219,.841,a),point(-4.295,.841,a),.108,.097,24)
    b.add('orbit-engine-'+(i+1),steel).lathe([[.181,-.234],[.181,-.215],[.14,-.151],
      [.102,-.076],[.08,0],[.065,0],[.088,-.075],[.128,-.151],[.169,-.219],[.169,-.234],[.181,-.234]],
      point(-4.266,.841,a),Y,32)
    b.add('exits',ink).tube(point(-4.319,.841,a),point(-4.325,.841,a),.084,.087,24)
    const h=i*T/4
    b.add('jet-pallets',alloy).box(point(-3.764,1.282,h),[.289,.337,.12],h,-.26)
    for(const s of signs){
      const u=h+.053*s
      const from=point(-3.68,1.322,u),to=point(-3.51,1.329,h+.098*s)
      b.add('jet-housings',steel).tube(from,to,.037,.065,16)
      b.add('jet-openings',ink).tube(span(from,to,.977),span(from,to,1.03),.052,.052,16)
    }
  }
  return b
}

function arrays(){
  const b=new Part('solar',[1.47,-1.21,.33])
  // Only one opposing pair, carried by the service module. The area of
  // panels in drawings and the rendered tip-to-tip distance are NOT data
  // for SZ-9. This drawing uses four illustrative fold sections per wing,
  // based on the relative proportions and hinge lines in the CMSE frames.
  const y=-2.655,root=2.286,pitch=1.55,chord=1.992
  const rim=b.add('frames',alloy),rails=b.add('spar',ice)
  const strips=b.add('silver-grid','#64819e'),wires=b.add('copper-ribbons','#bc9876')
  for(const s of signs){
    const side=s===1?'right':'left'
    const p=(r:number,h=0,z=0):P=>[s*r,y+h,z]
    b.add(side+'-boss',steel).tube(p(1.127),p(1.388),.307,.286,32)
    b.add('drive-gaskets',ink).tube(p(1.382),p(1.443),.256,.242,28)
    b.add('drive-shafts',alloy).tube(p(1.418),p(1.801),.114,.114,24)
    b.add('drive-ends',honey).tube(p(1.57),p(1.604),.17,.17,20)
    b.add('regulators',ice).box(p(1.868),[.435,.67,.174])
    b.add('heat-sink',steel).box(p(1.869,0,.094),[.31,.545,.049])
    for(let i=-4;i<=4;i++)rails.box(p(1.866,.056*i,.128),[.339,.019,.048])
    for(const k of signs){
      rails.tube(p(1.625,k*.062),p(root,k*(chord*.5-.04)),.039)
      rim.tube(p(1.837,k*.08,-.06),p(root,k*.43,-.06),.024)
      rim.tube(p(1.514,k*.095),p(1.738,k*.271,.027),.025)
    }
    rails.tube(p(root,-chord*.5),p(root,chord*.5),.04)
    for(let i=0;i<4;i++){
      const name=side+'-'+(i+1),lo=root+i*pitch+.027,hi=root+(i+1)*pitch-.027
      const mid=(lo+hi)/2,w=hi-lo
      b.add(name+'-back',i%2?'#9ba9b5':'#a9b5bc').box(p(mid),[w,chord,.037])
      b.add(name+'-cells',i%2?'#1f3a60':slate).box(p(mid,0,.019),[w-.046,chord-.04,.01])
      // Two scales of cell lines and larger ribbon runs; encode these
      // physically, not as textures, so the back remains recognisable.
      const x1=lo+.024,x2=hi-.024,h=chord*.5-.021
      const line=(d:Detail,a:number,c:number,low:number,high:number,z:number)=>{
        const left=s>0?a:c,right=s>0?c:a
        d.face(p(left,low,z),p(right,low,z),p(right,high,z),p(left,high,z))
      }
      for(let j=1;j<16;j++){
        const x=x1+(x2-x1)*j/16,major=j%4===0,f=major?.006:.0026
        line(major?wires:strips,x-f,x+f,-h,h,major?.026:.025)
      }
      for(let j=1;j<24;j++){
        const a=h*(j/12-1),major=j%6===0,f=major?.006:.0029
        line(major?rails:strips,x1,x2,a-f,a+f,major?.0265:.0255)
      }
      for(const k of signs){
        rim.box(p(mid,k*(h+.013),.022),[w,.027,.015])
        rim.box(p(k>0?lo:hi),[.027,chord,.065])
        rails.box(p(mid,k*.536,-.026),[w,.042,.028])
        wires.box(p(mid,k*.124,-.021),[w,.013,.008])
        if(i===3)rails.box(p(hi-.031,k*.501,-.031),[.056,.993,.045])
      }
      for(const h1 of [-.848,-.319,.319,.848]){
        const joint=root+i*pitch
        b.add('hinges',steel).box(p(joint,h1),[.159,.107,.057])
        b.add('pivots',honey).tube(p(joint,h1-.066),p(joint,h1+.066),.031,.031,10)
      }
    }
  }
  return b
}

export function buildShenzhou(c:Context){
  if(c.vehicle.id!=='shenzhou')return false
  const parts=[orbit(),...rendezvous(),cabin(),seats(),recovery(),shield(),service(),engines(),arrays()]
  for(const part of parts)part.finish(c,size)
  return true
}
