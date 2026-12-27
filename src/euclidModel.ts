import * as THREE from 'three'
import type {ModelBuilderContext as Context,Point3 as P} from './modelTypes'
import {Part,X,Y,Z,move,cross,unit,span,reference,signs,zero} from './modelDetail'
import type {Detail} from './modelDetail'
import {benchAzimuth,benchHeight,buildEuclidOptics} from './euclidOptics'

// Structural layout in metres. The mounting ring lies at Y=0.
// [X,Y,Z] = [Ysc,Zsc,Xsc]. The deployed HGA is below the launch envelope.
// Engineering references and separate tolerance classes are in the model
// review. In particular the MLI, bracket positions and surface patterns
// are illustrative. They carry no optical, thermal or alignment tolerances.
const {PI,sin,cos,hypot}=Math
const dark='#26323e',black='#111d28',iron='#475860',grey='#6b848f'
const steel='#9fb2b5',silver='#cbd5d8',white='#edece3',ceramic='#d7dfe0'
const gold='#c19a58',copper='#996731',ochre='#e6c777',blue='#122943'
const polar=(a:number,r=1,h=0):P=>[r*sin(a),h,r*cos(a)]
const plane=(p:P,y:number):P=>[p[0],y,p[2]]
const circum=(v:P[])=>v.map((p,i)=>({p,q:v[(i+1)%v.length],i}))
function wall(p:P,q:P){
  const a=unit(p,q),n=cross(a,Y)
  return {a,n,l:hypot(q[0]-p[0],q[2]-p[2]),at:reference(span(p,q,.5),a,Y,n)}
}

// A lightly creased insulating blanket. Use multiple small facets for a
// copper-foil edge, not a pattern of disconnected decorative triangles.
function blanket(d:Detail,p:P,q:P,y:number,h:number,cols=10,rows=4){
  const {l,at}=wall(p,q)
  const pt=(i:number,j:number)=>at(l*(i/cols-.5),y+h*j/rows,
    i*j===0||i===cols||j===rows?0:.006*sin(i*1.733+j*8.24)+.011)
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const a=pt(i,j),b=pt(i+1,j),c=pt(i+1,j+1),e=pt(i,j+1)
    d.face(a,b,c)
    d.face(a,c,e)
  }
}

const octagon=(x:number,z:number,trim:number):P[]=>[
  [x-trim,0,z],[-x+trim,0,z],[-x,0,z-trim],[-x,0,-z+trim],
  [-x+trim,0,-z],[x-trim,0,-z],[x,0,-z+trim],[x,0,z-trim]
].reverse() as P[]
const upper=(x:number,z:number,trim:number)=>octagon(x,z,trim).map(p=>
  new THREE.Vector3(...p).applyAxisAngle(new THREE.Vector3(0,1,0),benchAzimuth).toArray()).map((p):P=>{
    const z=x===1.25?1.145:1.171
    if(p[2]<=z)return p
    return [p[0]+Math.sign(p[0])*(p[2]-z),0,z]
  })
const baseLow=benchHeight-.287,baseHigh=benchHeight-.142
const enclosureBottom=1.214

function bench(c:Context){
  const f=new Part('baseplate',[-1.15,-.52,-.81])
  const ring=f.add('sic',iron,true),edge=f.add('flanges',steel,true),studs=f.add('studs',gold,true)
  const v=upper(1.25,1.075,.536)
  // Hollow 2.50 × 2.15 m bench. Angular registration of every edge makes
  // the aperture pass right through the plate even in a section view.
  const center=polar(benchAzimuth+PI/2,.041)
  function hole(p:P){
    return move(center,unit(center,p),.210)
  }
  const box=(p:P,q:P)=>{
    const h=hole(p),j=hole(q)
    ring.plate([h,p,q,j].map(pt=>plane(pt,baseLow)),[0,baseHigh-baseLow,0])
  }
  for(const {p,q} of circum(v)){
    for(let i=0;i<12;i++)box(span(p,q,i/12),span(p,q,(i+1)/12))
    const {at,l,a}=wall(p,q)
    edge.block(at(0,baseLow+.018,0),[l,.025,.023],a,Y)
    edge.block(at(0,baseHigh-.018,0),[l,.025,.023],a,Y)
    for(let j=0;j<7;j++){
      const x=(j/6-.5)*l
      studs.block(at(x,baseLow+.072,.004),[.025,.088,.022],a,Y)
    }
  }
  const bipods=f.add('plm-bipods',grey,true)
  for(let j=0;j<3;j++){
    const a=PI*2*j/3+.165
    const top=polar(a,1.0,baseLow)
    edge.tube(top,move(top,Y,-.07),.077,.05,12)
    for(const s of signs){
      const bottom=polar(a+s*.365,1.06,enclosureBottom-.021)
      bipods.tube(bottom,top,.029)
      edge.tube(bottom,move(bottom,Y,.068),.063,.042)
    }
  }
  f.finish(c,1)

  const q=new Part('cavity',[-1.43,-.25,.42])
  const skin=q.add('thermal-shroud',black),mli=q.add('foil',gold),seam=q.add('joints',ochre)
  const v2=upper(1.282,1.098,.56)
  const cap=q.add('outer-cap',dark)
  for(const {p,q:t,i} of circum(v2)){
    const {l,at,a}=wall(p,t)
    skin.block(at(0,(baseHigh+enclosureBottom)*.5,-.019),[l,baseHigh-enclosureBottom,.038],a,Y)
    blanket(mli,p,t,enclosureBottom,baseHigh-enclosureBottom,10,8)
    // Each outer cap section wraps around the bottom baffle opening.
    for(let k=0;k<16;k++){
      const a=span(p,t,k/16),b=span(p,t,(k+1)/16)
      const da=move(zero,unit(zero,a),.92),db=move(zero,unit(zero,b),.92)
      cap.plate([a,b,db,da].map(p=>plane(p,baseHigh)),[0,.013,0])
    }
    seam.tube(plane(p,enclosureBottom),plane(p,baseHigh),.013,.013,6)
    if(i%2)seam.tube(plane(p,baseHigh),plane(t,baseHigh),.009,.009,6)
  }
  q.finish(c,1)

  const s=new Part('radiators',[.69,.48,-1.38])
  const panels=s.add('nisp-sink',white),extra=s.add('instrument-sinks',ceramic)
  const fix=s.add('borders',steel),pads=s.add('mounts',grey),fins=s.add('thermal-strips',silver)
  for(const {p,q:t} of circum(v2)){
    const {at,l,a,n}=wall(p,t)
    if(n[2]>.03||n[0]>.92)continue
    const large=n[0]>.5,w=l*(large?.96:.83),h=large?.84:n[2]<-.95?.78:.55,m=(enclosureBottom+baseHigh)/2
    const main=large?panels:extra
    fix.block(at(0,m,.022),[w+.036,h+.036,.04],a,Y)
    main.block(at(0,m,.054),[w,h,.026],a,Y)
    const count=large?28:12
    for(let j=1;j<count;j++)
      fins.block(at(0,m+h*(j/count-.5),.0675),[w-.016,.002,.001],a,Y)
    for(const top of signs)for(let j=0;j<=6;j++){
      const p=at(w*(j/6-.5)*.94,m+top*h*.464,.066)
      pads.tube(p,move(p,n,.004),.006,.006,6)
    }
    for(const s of signs)pads.block(at(w*.37*s,m,.069),[.007,h*.88,.004],a,Y)
  }
  s.finish(c,1)
}

function baffle(c:Context){
  const q=new Part('baffle',[-1.6,1.31,-.36]),tube=q.add('cylinder',ceramic)
  const wall=q.add('cold-lining','#111823'),ribs=q.add('stiffeners','#b5c3ca')
  const seam=q.add('rails',silver),clips=q.add('clips',steel),mli=q.add('sun-sector',gold)
  const mouth=q.add('aperture',white),top=4.628
  tube.band(baseHigh+.009,top-.033,.968,.977,96)
  wall.lathe([[.968,baseHigh+.009],[.968,top-.024],[.948,top-.024],[.948,baseHigh+.009],[.968,baseHigh+.009]],zero,Y,96)
  mouth.lathe([[.714,top-.039],[.991,top-.039],[.991,top],[.714,top],[.714,top-.039]],zero,Y,120)
  wall.lathe([[.715,top-.040],[.735,top-.041],[.735,top-.12],[.715,top-.099],[.715,top-.04]],zero,Y,96)
  for(let j=0;j<7;j++){
    const h=baseHigh+.045+j*.311
    ribs.lathe([[.976,h],[1.019,h+.002],[1.019,h+.016],[.976,h+.016],[.976,h]],zero,Y,96)
    // Heat-rejecting skin doubles as a stray-light baffle. Internal vane
    // positions are schematic, with the telescope path kept fully clear.
    wall.lathe([[.947,h+.018],[.892,h+.026],[.947,h+.038],[.947,h+.018]],zero,Y,72)
  }
  for(let j=0;j<6;j++){
    const a=j*PI/3+PI/6,v=polar(a),u=cross(Y,v)
    seam.block(polar(a,.995,(top+baseHigh)/2),[.046,top-baseHigh-.01,.043],u,Y)
    for(let i=0;i<7;i++)clips.block(polar(a,1.014,baseHigh+.133+i*.306),[.018,.031,.01],u,Y)
  }
  // Gold sector beside the sunshield, with a white shade opening.
  for(let i=0;i<24;i++){
    const a=(i-12)*PI/42
    const p=polar(a,1.003,baseHigh+.017),q=polar(a+PI/42,1.003,baseHigh+.017)
    mli.face(p,q,plane(q,top-.041),plane(p,top-.041))
  }
  for(let j=0;j<6;j++){
    const a=(j+.5)*PI/3,p=polar(a,1,top-.058),v=polar(a),u=cross(Y,v)
    clips.block(p,[.078,.082,.036],u,Y)
    for(const s of signs){
      const base=move(p,u,s*.022)
      seam.tube(move(base,v,.016),move(base,v,.027),.009,.009,6)
    }
  }
  for(let i=0;i<24;i++){
    const a=i*PI/12,p=polar(a,.962,top)
    clips.tube(p,move(p,Y,.004),.008,.008,8)
  }
  q.finish(c,1)
}

function sunshield(c:Context){
  const q=new Part('heatshield',[-.32,.42,1.42]),panel=q.add('backplane',gold)
  const foil=q.add('back-film','#b5c0bd'),frame=q.add('edge',ochre),brace=q.add('braces',copper)
  const knife=q.add('three-blades',steel),bottom=.246,top=4.627,z=1.248,w=2.414
  panel.box([0,(top+bottom)/2,z],[w,top-bottom,.06])
  blanket(foil,[1.13,0,z-.03],[-1.13,0,z-.03],1.31,3.24,21,27)
  for(const side of signs){
    const x=side*1.185
    frame.box([x,(top+bottom)/2,z-.012],[.034,top-bottom,.113])
    const base:P=[side*1.083,1.17,.867],mount:P=[x,3.675,z-.064]
    brace.tube(base,mount,.037,.037,10)
    for(const t of [0,.42,.87]){
      frame.tube(span(base,mount,t),span(base,mount,t+.076),.042,.042,10)
    }
    for(const y of [.42,1.02]){
      panel.box([x*.85,y,1.12],[.23,.113,.23])
    }
    brace.tube([x,.344,z],[x*.76,.308,.8],.031)
    brace.tube([x,1.09,z],[x*.76,.937,.8],.034)
    for(let j=0;j<9;j++)frame.box([x,1.56+j*.373,z-.069],[.053,.026,.019])
  }
  const bars=q.add('cold-face-bonds',steel)
  for(const x of [-.762,0,.762])bars.box([x,2.908,z-.049],[.019,3.23,.017])
  for(let j=0;j<5;j++)bars.box([0,1.343+j*.791,z-.054],[2.273,.014,.008])
  for(const pos of [bottom,top-.01])frame.box([0,pos,z],[w,.034,.09])
  for(let j=0;j<3;j++){
    const x=z+(j-1)*.04,y=4.699-.017*j
    knife.plate([[-1.205,top-.02,x],[1.205,top-.02,x],[1.178,y,x],[-1.178,y,x]],[0,0,.006])
  }
  q.finish(c,1)

  const s=new Part('solar',[.3,0,1.81]),strips=s.add('panel-edges',steel),cells=s.add('strings',blue)
  const tiles=s.add('rows','#203d5d'),contacts=s.add('interconnects','#688297'),rails=s.add('bus-bars','#c9bca2')
  function frameConnector(edge:Detail,couplers:Detail,x:number){
    edge.box([x,.326,1.292],[.301,.1,.049])
    for(let j=0;j<4;j++)couplers.box([x+(j-1.5)*.066,.36,1.311],[.038,.114,.022])
  }
  const height=4.106,width=.768,h=.411+height*.5
  for(let j=0;j<3;j++){
    const x=(j-1)*.787
    frameConnector(strips,rails,x)
    strips.box([x,h,1.297],[width+.013,height+.044,.041])
    cells.box([x,h,1.324],[width,height,.016])
    for(let i=0;i<56;i++){
      const y=.411+height*(i+.5)/56
      if(i%2)tiles.box([x,y,1.3327],[width-.014,height/56-.007,.0014])
      contacts.box([x,y-height/112,1.3337],[width,.003,.0016])
    }
    for(let i=1;i<6;i++)
      contacts.box([x+width*(i/6-.5),h,1.3333],[.0018,height,.0026])
    for(const side of signs)rails.box([x+side*(width-.01)/2,h,1.3339],[.009,height,.004])
  }
  s.finish(c,1)
}

const svmWall=():P[]=>[
  [-1.19,0,1.18],[1.19,0,1.18],[1.545,0,.699],[1.545,0,-.806],
  [.825,0,-1.504],[-.825,0,-1.504],[-1.545,0,-.806],[-1.545,0,.699]
]
function service(c:Context){
  const d=new Part('body',[-1.61,-.84,.54]),panels=d.add('blanket',gold)
  const skin=d.add('svm-panels',dark),joint=d.add('frames',ochre),caps=d.add('deck',iron)
  const v=svmWall(),greySkin=d.add('black-thermal-panels','#35444f')
  const fix=d.add('panel-clips',steel),seals=d.add('seals',grey)
  const ring=d.add('launcher-interface',silver)
  ring.lathe([[.696,0],[.758,0],[.758,.042],[.735,.042],[.765,.096],[.708,.096],[.696,0]],zero,Y,80)
  caps.plate(v.map(p=>plane(p,.082)),[0,.063,0])
  caps.plate(v.map(p=>plane(p,enclosureBottom-.07)),[0,.07,0])
  for(const {p,q,i} of circum(v)){
    const {at,l,n,a}=wall(p,q)
    const h=1.068
    skin.block(at(0,.68,-.022),[l,h,.044],a,Y)
    blanket(panels,p,q,.131,1.063,12,7)
    joint.tube(plane(p,.122),plane(p,1.202),.013,.013,6)
    for(const y of [.149,1.188])joint.block(at(0,y,.008),[l,.012,.025],a,Y)
    if(i===0)continue
    const r=i%2?.161:.248,w=l*(i%2?.68:.904)
    const shade=(i===2||i===4||i===6)?greySkin:seals
    shade.block(at(0,.678,.022),[w,.64+r,.026],a,Y)
    for(const s of signs){
      const b=(.64+r)*.5
      seals.block(at(w*s*.5,.678,.037),[.009,2*b,.006],a,Y)
      for(let k=0;k<=6;k++){
        const u=at((k/6-.5)*w*.884,.678+s*(b-.030),.034)
        fix.tube(u,move(u,n,.005),.005,.005,6)
      }
    }
    if(i%2===0){
      for(const s of signs){
        const x=s*w*.431
        seals.block(at(x,.683,.037),[.011,.72,.005],a,Y)
        for(let k=0;k<4;k++)skin.block(at(x,.376+k*.184,.043),[.023,.033,.01],a,Y)
      }
      skin.block(at(0,.637,.039),[w*.72,.23,.011],a,Y)
      for(let k=0;k<6;k++)seals.block(at((k/5-.5)*w*.66,.637,.046),[.007,.19,.004],a,Y)
    }else{
      // Small access covers and harness restraints in the corner recesses.
      for(const z of [-1,1])seals.block(at(w*.27*z,.67,.039),[.016,.67,.012],a,Y)
      greySkin.block(at(0,.718,.041),[w*.43,.21,.017],a,Y)
      skin.block(at(0,.748,.051),[w*.32,.038,.004],a,Y)
      fix.block(at(0,.679,.051),[w*.26,.013,.004],a,Y)
    }
  }
  for(let j=0;j<28;j++){
    const p=polar(j*PI/14,.727,0)
    seals.tube(p,move(p,Y,.012),.011,.011,6)
  }
  // Low-profile equipment mounting features on the underside.
  for(const side of signs)for(const t of signs){
    const p:P=[side*.92,.052,t*.64]
    skin.box(p,[.265,.069,.226])
    for(let j=-2;j<=2;j++)fix.box(move(move(p,Y,-.036),Z,j*.035),[.22,.014,.012])
    panels.cable([p,[side*1.152,.055,t*.722],[side*1.24,.072,t*.788]],.013)
  }
  d.finish(c,1)
  const q=new Part('avionics',[-1.36,-1.35,-.73])
  const plate=q.add('trays',grey,true),payload=q.add('warm-boxes',steel,true),aocs=q.add('reaction-wheels',dark,true)
  const mount=q.add('shelves',iron,true),wire=q.add('cable-looms',gold,true)
  for(const side of signs){
    // Warm electronics stay below the SiC optical bench.
    for(let j=0;j<4;j++){
      const p:P=[side*1.198,.426,.42-.28*j]
      plate.box(p,[.309,.564,.275])
      mount.box(move(p,Y,.297),[.31,.041,.272])
      for(let k=0;k<4;k++)payload.box(move(p,Y,.349+k*.077),[.295,.071,.269])
      wire.cable([move(p,Y,.547),move(p,X,-side*.182),[side*1.05,.183,p[2]]],.011)
    }
    for(const sign of signs){
      const p:P=[side*.782,.697,sign*.683]
      const n=unit(zero,[side*.615,.688,sign*.382])
      mount.tube([p[0],.138,p[2]],p,.073)
      aocs.tube(move(p,n,-.06),move(p,n,.085),.174,.174,32)
      wire.tube(move(p,n,.083),move(p,n,.099),.153,.153,32)
    }
  }
  q.finish(c,1)
}

function attitude(c:Context){
  const q=new Part('trackers',[-1.18,-.09,-1.46])
  const frame=q.add('tripod',steel),head=q.add('baffles',dark),seal=q.add('housings',silver)
  const lens=q.add('lenses','#285479')
  // Three optical heads on the service module. Axes are schematic.
  for(const [x,y,z,dx] of [[-.682,.987,-1.49,-.52],[.155,1.058,-1.48,.16],[1.442,1.029,-.773,.915]]){
    const p:P=[x,y,z],n=unit(zero,[dx,.28,-.78])
    const u=cross(Y,n),v=cross(n,u)
    frame.block(p,[.242,.166,.162],u,v)
    seal.tube(move(p,n,.068),move(p,n,.119),.066,.066,16)
    lens.tube(move(p,n,.122),move(p,n,.13),.043,.043,24)
    head.lathe([[.046,.092],[.061,.092],[.074,.193],[.064,.193],[.042,.127],[.046,.092]],p,n,32)
  }
  q.finish(c,1)
}

function propulsion(c:Context){
  const tanks=new Part('tank',[.67,-1.5,.68]),shell=tanks.add('central-hydrazine',gold,true)
  const nitrogen=tanks.add('nitrogen',steel,true),cradle=tanks.add('straps',iron,true)
  const pipe=tanks.add('feed-lines',copper,true)
  shell.put(new THREE.SphereGeometry(.36,32,18),[0,.627,0])
  cradle.lathe([[.183,.139],[.206,.139],[.269,.413],[.248,.413],[.183,.139]])
  for(let j=0;j<4;j++){
    const a=j*PI/2,p=polar(a,.734,.578)
    const cap:[number,number][]=[[0,-.3625]]
    for(const s of signs)for(let k=0;k<6;k++){
      const a=(s===1?k:5-k)*PI/12
      cap.push([.192*cos(a),s*(.1705+.192*sin(a))])
    }
    cap.push([0,.3625])
    nitrogen.lathe(cap,p,Y,24)
    cradle.tube(move(p,Y,-.457),move(p,Y,-.259),.102,.132)
    for(const s of signs){
      cradle.lathe([[.191,.117*s-.018],[.197,.117*s-.018],[.197,.117*s+.018],[.191,.117*s+.018],[.191,.117*s-.018]],p,Y,24)
    }
    pipe.cable([move(p,Y,.357),move(p,Y,.423),polar(a,.513,1.028),polar(a,.513,1.153)],.01)
  }
  tanks.finish(c,1)

  const q=new Part('propulsion',[1.53,-.92,-1])
  const mounts=q.add('pads',grey),collars=q.add('valves',silver),nozzle=q.add('ten-hydrazine',iron)
  const gas=q.add('six-cold-gas',dark),goldBand=q.add('collars',gold)
  const nozzleAt=(p:P,d:P,micro=false)=>{
    const n=unit(zero,d),u=cross(X,n),v=cross(n,u),r=micro?.021:.044
    mounts.block(p,[r*2.45,r*2.23,r*2.39],u,v)
    const profile=(a:number):P=>move(p,n,r*a)
    collars.tube(profile(.78),profile(1.81),r*.73,r*.54,12)
    goldBand.tube(profile(1.21),profile(1.44),r*.819,r*.741,12)
    const bell=micro?gas:nozzle
    bell.lathe([[.42,1.74],[.56,1.74],[.92,3.12],[.81,3.12],[.37,1.97],[.42,1.74]].map(([x,y])=>[x*r,y*r]),p,n,16)
  }
  for(const s of signs){
    for(const t of signs){
      const start:P=[s*1.247,.132,t*.793]
      mounts.box(start,[.275,.173,.305])
      for(const a of signs)nozzleAt(move(start,Z,a*.077),[s*.59,-.86,t*.655+a*.25])
      const point:P=[s*1.576,.2,t*.416]
      mounts.box(move(point,X,-s*.02),[.08,.092,.073])
      nozzleAt(point,[s*.827,-.567,t*.203],true)
    }
    nozzleAt([s*.407,.131,-1.534],[s*.49,-.331,-1])
    nozzleAt([s*.84,.13,1.19],[s*.56,-.46,.857],true)
  }
  q.finish(c,1)
}

function antenna(c:Context){
  const q=new Part('antenna',[1.35,-1.67,.77])
  const mount=q.add('boom',grey),motor=q.add('axes',silver),feed=q.add('feed',gold)
  const dish=q.add('700mm-reflector','#b1c4cd'),support=q.add('tripod',dark)
  const anchor:P=[.403,.082,.879],elbow:P=[.403,-.371,.895],base:P=[.169,-.478,.971]
  mount.box(anchor,[.33,.13,.28])
  motor.tube(move(anchor,X,-.105),move(anchor,X,.105),.11,.11,24)
  for(const s of signs){
    mount.tube(move(anchor,X,s*.049),move(elbow,X,s*.049),.036,.036,10)
    feed.tube(move(anchor,X,s*.049),move(span(anchor,elbow,.766),X,s*.049),.037,.037,10)
  }
  motor.tube(move(elbow,X,-.105),move(elbow,X,.105),.079,.079,24)
  mount.tube(elbow,base,.053)
  const n=unit(zero,[-.161,-.085,1])
  motor.tube(move(base,n,-.053),move(base,n,.046),.106,.106,28)
  const centre=move(base,n,.073)
  const surface:[number,number][]=[[0,-.012]]
  for(let j=1;j<=7;j++)surface.push([j*.05,j*j*.00192-.012])
  for(let j=7;j>=0;j--)surface.push([j*.05,j*j*.00192])
  dish.lathe(surface,centre,n,64)
  mount.tube(base,move(centre,n,-.009),.066)
  const u=cross(Y,n),v=cross(n,u)
  for(let j=0;j<3;j++){
    const a=j*2*PI/3
    const p=move(move(move(centre,n,.086),u,.34*cos(a)),v,.34*sin(a))
    support.tube(p,move(centre,n,.246),.005)
  }
  feed.tube(move(centre,n,.206),move(centre,n,.25),.026,.021,16)
  q.finish(c,1)
}

export function buildEuclid(c:Context){
  service(c)
  attitude(c)
  propulsion(c)
  antenna(c)
  sunshield(c)
  bench(c)
  baffle(c)
  buildEuclidOptics(c)
}
