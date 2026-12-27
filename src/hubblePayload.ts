import * as THREE from 'three'
import type {ModelBuilderContext as Context, Point3 as P} from './modelTypes'
import {Part,Detail,X,Y,Z,zero,signs,reference,type Profile} from './modelDetail'

// Display [X,Y,Z] = [-V3,+V1,-V2]. The telescope looks along +V1.
// All coordinates below are metres, referred to the mid-body station.
export const hubbleDisplayScale=.4
const {PI,sin,cos,sqrt}=Math,tau=2*PI
const around=(r:number,y:number,a:number):P=>[r*cos(a),y,r*sin(a)]
const primary=-2.76,secondary=primary+4.906888,radial=-3.60
const silver='#c4d0cf',metal='#92a4ab',cold='#dfe9ed',iron='#505d68',graphite='#243240',black='#101721',gold='#c29a56'

// The fixed 1990 E-2 prescription is a documented reference for surface
// curvature. It is not a focus measurement at SM4. See hubble_optics.py.
function mirrors(c:Context){
  const ota=c.group('instruments',new THREE.Vector3(0,.95,0))
  ota.scale.setScalar(hubbleDisplayScale)
  function mirror(name:string,vertex:number,r1:number,r2:number,R:number,K:number,n:number,reverse=false){
    const points:Profile=[]
    for(let i=0;i<=n;i++){
      const r=r1+(r2-r1)*(i/n)
      points.push([r,r*r/(R+sqrt(R*R-(1+K)*r*r))])
    }
    if(!reverse)points.reverse()
    const face=new Detail(name,'#9ac3da',true)
    face.lathe(points,zero,Y,reverse?64:96)
    // Mirror-local coordinates match the historical viewer's display units.
    const s=hubbleDisplayScale
    const m=c.mesh(ota,face.geometry().scale(s,s,s),face.colour,[0,vertex,0])
    m.name=face.name
    m.scale.setScalar(1/s)
    m.userData.layer='internal'
  }
  mirror('ota-primary-with-central-bore',primary,.3,1.2,11.04170,-1.013236,18)
  mirror('ota-secondary-mirror',secondary,0,.1405,1.358065,-1.496,10,true)

  const optic=(name:string,colour:string)=>new Detail(name,colour,true)
  const glass=optic('ota-mirror-edge-bands',metal)
  // Close only the backs of the annular primary and convex secondary.
  glass.lathe([[.3,.0041],[.3,-.165],[1.2,-.165],[1.2,.06521]],[0,primary,0],Y,96)
  glass.lathe([[.1405,.0073],[.1405,.047],[0,.047]],[0,secondary,0])
  const hub=optic('ota-secondary-housing',silver)
  hub.lathe([[.1405,.008],[.155,.008],[.155,.061],[0,.061]],[0,secondary,0])
  hub.disc(secondary+.182,.018,.189)
  const adjustment=optic('ota-secondary-three-actuator-pairs',gold)
  for(let i=0;i<3;i++)for(const side of signs){
    const a=i*tau/3
    adjustment.tube(around(.128,secondary+.06,a+side*.14),around(.131,secondary+.179,a+side*.58),.016,.016,8)
  }
  const baffle=optic('ota-open-central-baffle',graphite)
  baffle.lathe([[.239,-.27],[.275,-.27],[.275,0],[.124,2.73],[.111,2.73],[.239,0],[.239,-.27]],[0,primary,0])
  const fins=optic('ota-central-knife-edges',black)
  for(let i=0;i<9;i++){
    const h=.15+i*.31,r=.275-.151*h/2.73
    fins.tube([0,primary+h-.007,0],[0,primary+h+.007,0],r-.004,r+.018,32,true)
  }
  const guard=optic('ota-secondary-open-shade',black)
  guard.lathe([[.15,.025],[.168,.025],[.226,-.245],[.396,-.84],[.376,-.84],[.213,-.245],[.15,.025]],[0,secondary,0])
  guard.band(secondary-.84,secondary-.818,.376,.396)
  for(const d of [glass,hub,adjustment,baffle,fins,guard]){
    const m=c.mesh(ota,d.geometry(),d.colour,zero)
    m.userData.layer='internal'
    m.name=d.name
  }
}

// SM4 guide, Figs. 5-17 to 5-22. Spacing of the radial ribs, adjusters and
// fasteners illustrates the architecture, not a certified interface layout.
function meteringStructure(c:Context){
  const p=new Part('frame',[-.79,.24,.53])
  const main=p.add('main-ring',metal,true),stiff=p.add('reaction-plate-rims',iron,true)
  main.band(primary-.30,primary+.08,1.25,1.45)
  stiff.band(primary-.291,primary-.246,.27,.39)
  stiff.band(primary-.304,primary-.251,.78,.806)
  const ribs=p.add('fifteen-radial-beams',silver,true)
  for(let i=0;i<15;i++){
    const a=tau*i/15
    ribs.block(around(.814,primary-.269,a),[.906,.054,.037],around(1,0,a),Y)
  }
  const actuators=p.add('twenty-four-figure-actuators',gold,true)
  const ring=p.add('mirror-support-annuli',iron,true)
  for(const [n,r] of [[9,.54],[15,.989]]){
    ring.band(primary-.252,primary-.229,r-.047,r+.047,48)
    for(let i=0;i<n;i++){
      const a=tau*i/n
      actuators.tube(around(r,primary-.234,a),around(r,primary-.162,a),.032,.045,8)
    }
  }
  const lattice=p.add('metering-truss-48-struts',iron,true)
  const nodes=p.add('metering-truss-nodes',silver,true)
  const begin=primary+.068,end=begin+4.8
  for(let j=0;j<3;j++){
    const h=begin+(end-begin)*j/2,a0=PI*j/12
    nodes.band(h-.035,h+.035,1.354,1.437,48)
    if(j<2)for(let i=0;i<12;i++)for(const side of signs){
      const a=a0+i*PI/6
      lattice.tube(around(1.403,h,a),around(1.403,h+2.4,a+side*PI/12),.019,.019,6)
    }
  }
  const vanes=p.add('secondary-spider',metal,true)
  const core=p.add('secondary-spider-hub',cold,true)
  core.band(secondary-.089,secondary+.19,.176,.201,40)
  for(let i=0;i<4;i++){
    const a=PI*i/2+PI/4
    vanes.block(around(.794,end,a),[1.227,.143,.024],around(1,0,a),Y)
    nodes.block(around(1.396,end,a),[.081,.164,.097],around(1,0,a),Y)
  }
  p.finish(c,hubbleDisplayScale)

  // This shell is deliberately independently hideable. Its lining and ten
  // entrance vanes would otherwise conceal the metering truss from the side.
  const b=new Part('baffles',[.79,.31,-.56])
  b.add('main-cylinder',graphite).band(begin,end,1.319,1.35,64)
  const edges=b.add('stray-light-stops',black)
  for(let i=0;i<10;i++){
    const y=begin+.135+.482*i
    edges.tube([0,y-.01,0],[0,y+.01,0],1.323,1.233,48,true)
  }
  b.finish(c,hubbleDisplayScale)
}

function camera(c:Context){
  const p=new Part('wfc3',[1.25,0,0])
  const body=p.add('radial-enclosure','#8a999c',true)
  const outline=(y:number):P[]=>[[.365,y,-.191],[1.346,y,-.542],[1.68,y,-.54],[1.68,y,.54],[1.346,y,.542],[.365,y,.191]]
  body.plate(outline(radial-.236),[0,.472,0])
  const bench=p.add('instrument-bench',graphite,true),mount=p.add('equipment-rail',silver,true)
  for(const s of signs){
    bench.plate(outline(radial+s*.234),[0,s*.022,0])
    for(const z of signs){
      mount.box([1.54,radial+s*.287,z*.332],[.214,.065,.297])
      mount.tube([1.639,radial+s*.224,z*.508],[2.09,radial+s*.288,z*.583],.026,.026,6)
    }
  }
  const control=p.add('electronics-cases',metal,true),wires=p.add('harness',gold,true)
  const crossbrace=p.add('optical-bench-braces','#8299bc',true)
  for(const s of signs){
    const y=radial+s*.272
    crossbrace.cable([[.468,y,0],[1.247,y,.393],[1.246,y,-.393],[.468,y,0]],.024,6)
    crossbrace.tube([.792,y,-.196],[.792,y,.196],.024,.024,6)
    for(const z of signs){
      control.box([1.77,radial+s*.116,z*.254],[.207,.221,.427])
      wires.cable([[1.77,radial+s*.202,z*.338],[1.77,y,z*.338],[1.552,y,z*.338]],.014,6)
    }
  }
  const radiator=p.add('radiator',cold,true),edge=p.add('radiator-frame',iron,true)
  const arc=(da:number,y:number,r:number)=>around(r,y,da)
  for(let j=0;j<8;j++){
    const a=(j-4)*.123,b=a+.123
    const front=radial+.396,back=radial-.396
    radiator.plate([arc(a,back,2.145),arc(b,back,2.145),arc(b,front,2.145),arc(a,front,2.145)],around(.047,0,(a+b)/2))
    edge.tube(arc(a,back,2.193),arc(a,front,2.193),.01,.01,6)
    for(const y of [front,back])edge.tube(arc(a,y,2.174),arc(b,y,2.174),.025,.025,6)
  }
  const handle=p.add('crew-handholds','#c4a566',true)
  for(const s of signs)handle.cable([[2.093,radial-.226,s*.653],[2.191,radial-.226,s*.653],[2.191,radial+.226,s*.653],[2.093,radial+.226,s*.653]],.018,8)
  // The annular stop remains open along the +X ray to the camera.
  const stop=p.add('entrance-stop',black,true)
  stop.lathe([[.078,.302],[.133,.302],[.137,.378],[.078,.378],[.078,.302]],[0,radial,0],X,32)
  const stem=p.add('pickoff-support',silver,true)
  for(const s of signs){
    stem.cable([[.393,radial-.116,s*.118],[.055,radial-.116,s*.118],[-.043,radial-.043,s*.052]],.012,8)
  }
  stem.block([-.006,radial-.006,0],[.147,.011,.115],[Math.SQRT1_2,-Math.SQRT1_2,0],[Math.SQRT1_2,Math.SQRT1_2,0])
  const g=p.finish(c,hubbleDisplayScale)

  // Preserve a true local surface normal for optical and interaction tests.
  const pickoff=c.mesh(g,new THREE.CircleGeometry(.053,24).scale(1.414,1,1).rotateZ(-PI/4),'#99d6eb',[0,radial,0])
  pickoff.name='wfc3-pickoff-mirror'
  pickoff.userData.layer='internal'
  pickoff.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(1,1,0).normalize())
}

function guiders(c:Context){
  const p=new Part('avionics',[-.82,.07,-.73])
  const housings=p.add('fgs-insulation',silver,true),frames=p.add('fgs-hinges',gold,true)
  const plates=p.add('fgs-service-covers',iron,true),light=p.add('fgs-optical-inputs','#9cc9d9',true)
  for(let i=1;i<=3;i++){
    // Ordered from -V2 through +V3 to +V2 in the view from the rear.
    const theta=i*PI/2
    const u=around(1,0,theta),w=around(1,0,theta+PI/2)
    const at=reference([0,radial,0],u,Y,w)
    const bay=p.add('fgs-'+i,'#8997a7',true,'fine-guidance-sensor-bay')
    const top=(h:number)=>[at(.264,h,-.137),at(.848,h,-.491),at(1.806,h,-.491),
      at(1.864,h,-.397),at(1.864,h,.397),at(1.806,h,.491),at(.848,h,.491),at(.264,h,.137)]
    bay.plate(top(-.25),[0,.5,0])
    light.tube(at(.223,0,0),at(.267,0,0),.091,.091,16)
    for(const s of signs){
      housings.plate(top(.247*s),[0,s*.017,0])
      plates.block(at(1.268,s*.271,0),[.606,.022,.633],u,Y,w)
      frames.tube(at(.985,.27*s,-.318),at(.985,.27*s,.318),.021,.021,8)
      housings.block(at(1.936,s*.152,.021),[.163,.142,.623],u,Y,w)
      frames.cable([at(1.986,s*.154,-.247),at(2.054,s*.154,-.247),at(2.054,s*.154,.247),at(1.986,s*.154,.247)],.014,6)
    }
  }
  p.finish(c,hubbleDisplayScale)
}

// Quadrants follow the SM4 guide (Fig. 5-16, viewed along +V1), not the
// apparent orientation of a sky image. Only external service features are
// represented. The quadrants are an approximation to mounting locations.
function axialInstruments(c:Context){
  type Bay=[string,number,number,number,number,string,string]
  const bays:Bay[]=[
    ['cos',-1,1,35*.0254,86*.0254,'#424c5b','#a69272'],
    ['stis',-1,-1,.90,2.2,'#9b978f','#718ba4'],
    ['acs',1,1,.90,2.2,'#b19162','#afbbc4'],
    ['nicmos',1,-1,.88,2.2,'#9cabb6','#616e85'],
  ]
  for(const [id,s,t,width,length,col,accent] of bays){
    const p=new Part(id,id==='cos'?[0,-1.3,0]:[s*.75,-1,t*.75])
    const cx=s*.483,cz=t*.483,r=width/2,front=-4.131,end=front-length
    const q=(x:number,y:number,z:number):P=>[cx+s*x,y,cz+t*z]
    const box=p.add('axial-enclosure',col,true),edge=p.add('frame',iron,true)
    const skin=p.add('covers',accent,true),tabs=p.add('rails',silver,true)
    const handle=p.add('handholds',gold,true),window=p.add('entry',graphite,true)
    box.box(q(0,(front+end)/2,0),[width,length,width])
    for(const a of signs)for(const b of signs){
      tabs.tube(q(a*r,end,b*r),q(a*r,front,b*r),.015,.015,6)
    }
    const face=p.add('rear-panel',metal,true)
    face.box(q(0,end-.01,0),[width-.015,.024,width-.015])
    for(let i=0;i<(id==='cos'?3:2);i++){
      const h=end+.176+i*.283
      skin.box(q(r+.011,h,0),[.023,.249,width-.15])
      handle.cable([q(r,h,-.108),q(r+.041,h,-.108),q(r+.041,h,.108),q(r,h,.108)],.009,6)
    }
    for(let j=0;j<2;j++){
      const y=end+.48+j*1.034
      edge.box(q(-.002,y,r+.009),[width-.10,.831,.02])
      skin.box(q(-.002,y,r+.022),[width-.151,.753,.01])
      for(const a of signs){
        tabs.box(q(a*(r-.098),y,r+.032),[.022,.685,.017])
      }
    }
    for(const a of signs){
      edge.box(q(a*(r-.037),end-.037,0),[.061,.057,width-.03])
      handle.cable([q(r-.062,end-.054,a*.268),q(r-.062,end-.121,a*.268),q(r-.247,end-.121,a*.268),q(r-.247,end-.018,a*.268)],.017,8)
    }
    // External connector plates and access hatches are representative.
    if(id==='cos'){
      window.box(q(-.192,end-.027,0),[.238,.022,.604])
      for(let i=0;i<4;i++)tabs.box(q(-.19,end-.053,-.218+i*.143),[.179,.04,.079])
      skin.box(q(.074,end-.042,0),[.193,.051,.364])
    }else if(id==='nicmos'){
      window.tube(q(-.064,end,0),q(-.064,end-.077,0),.268,.268,24)
      tabs.tube(q(-.064,end-.074,0),q(-.064,end-.084,0),.234,.234,24)
      for(const a of signs)skin.box(q(.235,end-.042,a*.178),[.144,.053,.175])
    }else{
      for(let j=0;j<(id==='stis'?3:2);j++){
        skin.box(q(-.058,end-.041,-.25+j*.235),[.50,.043,.187])
        window.box(q(.047,end-.07,-.25+j*.235),[.114,.024,.123])
      }
    }
    // Off-axis apertures shown at a finite distance from the central ray.
    window.tube(q(-.349,front,-.349),q(-.349,front+.088,-.349),.073,.057,16)
    tabs.tube(q(-.349,front+.084,-.349),q(-.349,front+.093,-.349),.062,.062,16)
    p.finish(c,hubbleDisplayScale)
  }

  const fps=new Part('fps',[.34,-.72,-.67])
  const posts=fps.add('longerons',metal,true),rim=fps.add('transverse-beams',iron,true)
  const latches=fps.add('instrument-latches',gold,true)
  for(const x of signs)for(const z of signs){
    posts.box([x*.981,-4.668,z*.981],[.069,3.24,.069])
    const a:P=[x*.981,-4.089,z*.981],b:P=[x*.981,-6.285,z*.981]
    for(const u of [a,b]){
      rim.tube(u,[0,u[1],u[2]],.036,.036,8)
      rim.tube(u,[u[0],u[1],0],.036,.036,8)
    }
    for(const y of [-4.14,-6.2])latches.box([x*.961,y,z*.94],[.105,.117,.112])
    // Retractable slot locks transfer loads into the radial plane.
    for(const w of signs){
      const q:P=w===1?[x*1.36,radial,z*.516]:[x*.483,radial,z*1.39]
      rim.tube([x*.981,radial,z*.981],q,.033,.033,8)
      latches.box(q,[.095,.114,.095])
    }
  }
  // The fixed-head star trackers and RSUs attach on the -V3 side.
  const units=fps.add('three-rate-sensor-units',silver,true)
  posts.box([1.029,-5.17,0],[.08,1.591,1.957])
  for(let i=0;i<3;i++){
    const z=(i-1)*.501
    units.box([1.204,-5.562,z],[.296,.354,.398])
    latches.box([1.361,-5.562,z],[.035,.199,.149])
  }
  fps.finish(c,hubbleDisplayScale)
}

export function buildHubblePayload(c:Context){
  mirrors(c)
  meteringStructure(c)
  camera(c)
  guiders(c)
  axialInstruments(c)
}
