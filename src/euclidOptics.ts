import type {ModelBuilderContext as Context,Point3 as P} from './modelTypes'
import {Part,Y,Z,add,move,cross,span,unit,reference,zero,signs} from './modelDetail'
import type {Detail,Profile} from './modelDetail'

// Metres. +Y looks at the sky and the fixed solar face points to +Z.
// The optical bench is drawn in its own azimuth (Fig. 7, Mellier et al.
// A&A 697 A1). Only the sizes marked in the references are constraints.
// The folds below are original illustrative stations, not a prescription.
export const benchHeight=2.506,benchAzimuth=Math.PI/4
export const telescopeAxis:P=[-.051,1.756,0]
const fm1:P=[.090,-.578,0],fm2:P=[.141,-.561,.345],m3:P=[-1.06,-.57,.045]
const splitter:P=[-.016,-.581,-.159],fm3:P=[-.576,-.614,-.609],vis:P=[-.022,-.58,.647]
const nearIR=unit(m3,splitter)
export const euclidPath={fm1,fm2,m3,splitter,fm3,vis,nearIR}
const {PI,sin,cos,sqrt}=Math,dark='#27333f',steel='#98adb6',silver='#ccd8d7'
const sic='#425466',gold='#c49a5a',black='#121d29',optic='#a5d9e3'
const circle=(r:number,y:number,a:number):P=>[r*cos(a),y,r*sin(a)]
const diff=(a:P,b:P)=>move(a,b,-1)
const bisector=(a:P,b:P,c:P)=>unit(zero,add(unit(b,a),unit(b,c)))

function finish(q:Part,c:Context,visible=false){
  const g=q.finish(c,1)
  for(const child of g.children){
    const m=child as import('three').Mesh
    m.geometry.rotateY(benchAzimuth).translate(0,benchHeight,0)
    if(visible)m.userData.layer='equipment'
  }
}

// A decentered circular bore and a separate pupil stop. The sag is only a
// visual approximation. Mesh the annulus from the hole out, leaving its
// entire depth open (a centred lathe would be the wrong topology here).
function primary(c:Context){
  const q=new Part('instruments',[0,1.5,-1.15]),front=q.add('m1-silver','#adcada',true)
  const edge=q.add('m1-blank',sic,true),stops=q.add('stops',black,true),mounts=q.add('isostatic',steel,true)
  const hole=.183645,offset=.041,rim=.625
  function point(i:number,j:number):P{
    const a=i*PI/80,x=cos(a),z=sin(a)
    const end=sqrt(rim*rim-offset*offset*z*z)-offset*x
    const r=hole+(end-hole)*j/8,u=offset+r*x,w=r*z
    return [u,.090*(u*u+w*w),w]
  }
  const low=([x,,z]:P):P=>[x,-.081,z]
  for(let i=0;i<160;i++){
    const a=point(i,0),b=point(i+1,0),d=point(i,8),e=point(i+1,8)
    for(let j=0;j<8;j++)
      front.face(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1))
    edge.face(d,e,low(e),low(d))
    edge.face(b,a,low(a),low(b))
    edge.face(low(a),low(d),low(e),low(b))
  }
  // The rim masks the outer 25 mm of the blank's radius.
  stops.lathe([[.6,.038],[.6,.032],[.625,.032],[.625,.038],[.6,.038]],zero,Y,120)
  stops.lathe([[.1975,.008],[.1975,.004],[.181,-.003],[.181,-.246],[.176,-.246],[.176,.008],[.1975,.008]],[offset,0,0],Y,96)
  for(let i=0;i<3;i++){
    const a=i*2*PI/3+.45,u=circle(1,0,a),v=cross(u,Y)
    mounts.block(circle(.604,-.060,a),[.09,.055,.10],u,Y,v)
    mounts.block(circle(.614,-.132,a),[.086,.026,.148],u,Y,v)
    for(const s of signs)mounts.tube(circle(.608,-.073,a),move(circle(.618,-.127,a),v,s*.057),.009)
  }
  finish(q,c,true)
}

function secondary(c:Context){
  const q=new Part('secondary',[0,1.82,.41]),base=q.add('m2m',sic,true),collar=q.add('collar',steel,true)
  const optic=q.add('m2-convex','#aeccdb',true),drive=q.add('actuators',gold,true)
  const profile:Profile=[[0,0]]
  for(let j=1;j<=7;j++){const r=j*.025;profile.push([r,.34*r*r])}
  profile.push([.175,.019],[0,.019])
  optic.lathe(profile,telescopeAxis,Y,72)
  base.lathe([[0,.019],[.175,.019],[.175,.036],[.158,.04],[.069,.04],[.069,.062],[0,.062]],telescopeAxis,Y)
  collar.lathe([[0,.061],[.1,.061],[.1,.07],[0,.07]],telescopeAxis,Y,36)
  base.lathe([[0,.158],[.112,.158],[.112,.173],[.128,.173],[.128,.191],[0,.191]],telescopeAxis,Y,36)
  collar.lathe([[.148,.173],[.148,.081],[.154,.081],[.154,.168],[.161,.174],[.161,.198],[.11,.198],[.11,.173],[.148,.173]],telescopeAxis,Y,48)
  for(let j=0;j<3;j++){
    const a=j*2*PI/3+.2
    const p=(r:number,h:number)=>add(telescopeAxis,circle(r,h,a))
    drive.tube(p(.067,.068),p(.067,.159),.022)
    base.tube(p(.067,.081),p(.067,.147),.026)
    base.tube(p(.086,.167),p(.16,.167),.012)
  }
  finish(q,c,true)
}

function spider(c:Context){
  const q=new Part('frame',[-1.5,1.16,.75])
  const ring=q.add('spider-ring',sic,true),rod=q.add('hexapod','#879daa',true),joint=q.add('gussets',silver,true)
  const spider=q.add('three-vanes','#687f90',true),bands=q.add('bands',gold,true)
  const center:P=[telescopeAxis[0],0,0]
  ring.lathe([[.693,1.56],[.693,1.606],[.75,1.606],[.75,1.56],[.693,1.56]],center,Y,96)
  for(let j=0;j<3;j++){
    const a=2*j*PI/3+.2,u=circle(1,0,a),v=cross(u,Y)
    const point=(r:number,h:number)=>add(center,circle(r,h,a))
    const p=point(.152,1.884),b=point(.72,1.633),dir=unit(p,b)
    spider.block(span(p,b,.5),[Math.hypot(...diff(b,p)),.09,.012],dir,cross(v,dir),v)
    joint.block(point(.722,1.605),[.056,.07,.029],u,Y,v)
    for(const s of signs){
      const bottom=circle(.815,-.071,a+s*.525)
      const top=add(center,circle(.725,1.571,a+s*.075))
      const axis=unit(bottom,top),mid=span(bottom,top,.5)
      const tag=(p:P,t:number)=>move(p,axis,t)
      rod.tube(tag(mid,-.825),tag(mid,.825),.027,.027,10)
      joint.tube(bottom,tag(mid,-.772),.048,.039,10)
      joint.tube(top,tag(mid,.779),.037,.042,10)
      const foot=move(bottom,Y,-.043)
      q.add('footpads',sic,true).tube(move(foot,Y,-.031),move(foot,Y,.059),.07,.045,10)
      for(const d of [-.59,-.27,.29,.62])bands.tube(tag(mid,d),tag(mid,d+.025),.028,.028,10)
    }
  }
  finish(q,c,true)
}

// The plane mirrors bisect their two chosen ray directions. On M3 a
// shallow bowl with a flat central patch illustrates its optical power.
// The tests check clear passage between stations, not imaging quality.
function fold(q:Part,label:string,p:P,n:P,width:number,h:number,colour:string,curved=false){
  const ax=cross(Math.abs(n[1])>.3?Z:Y,n),ay=cross(n,ax),r=reference(p,ax,ay,n)
  const face=q.add(label,colour,true),bench=q.add('mirror-backs',sic,true)
  const frame=q.add('supports',steel,true)
  const body=(x:number,y:number,z:number)=>r(x*width/2,y*h/2,z)
  const outline=[[-.84,-1],[.84,-1],[1,-.79],[1,.79],[.84,1],[-.84,1],[-1,.79],[-1,-.79]]
  const section=(k:number)=>outline.map(([x,y])=>body(x*k,y*k,curved?.012*(k*k-1/64):0))
  if(curved){
    face.face(...section(.125))
    for(let j=1;j<8;j++){
      const a=section(j/8),b=section((j+1)/8)
      a.forEach((v,i)=>face.face(v,b[i],b[(i+1)%8],a[(i+1)%8]))
    }
  }else face.face(...section(1))
  const back=outline.map(([x,y])=>body(x,y,-.035))
  const rim=section(1)
  rim.forEach((v,i)=>bench.face(v,back[i],back[(i+1)%8],rim[(i+1)%8]))
  bench.face(...back.reverse())
  bench.tube(r(0,0,-.035),r(0,0,-.067),.033)
  const attach=(x:number,y:number,offset:number)=>{
    const x0=r(x*width,y*h,-.052),t=move(x0,ax,offset)
    frame.tube(r(0,0,-.058),x0,.013)
    frame.tube(x0,[t[0],-.276,t[2]],.013)
  }
  for(const s of signs)attach(s*.27,0,s*.048)
}

function relay(c:Context){
  const q=new Part('relays',[-1.4,-1.05,.8])
  fold(q,'fom1',fm1,bisector(telescopeAxis,fm1,fm2),.358,.215,'#8bb4d9')
  fold(q,'fom2',fm2,bisector(fm1,fm2,m3),.283,.229,'#95bed1')
  fold(q,'m3',m3,bisector(fm2,m3,splitter),.535,.406,optic,true)
  const p=span(fm1,fm2,.476),n=unit(fm1,fm2)
  const h=cross(Y,n),v=cross(n,h),at=reference(p,h,v,n)
  const stop=q.add('field-stop',dark,true)
  for(const s of signs){
    stop.block(at(0,s*.068,0),[.18,.048,.012],h,v)
    stop.block(at(s*.078,0,0),[.024,.089,.012],h,v)
    const o=at(s*.077,.083,0)
    stop.tube(o,[o[0],-.276,o[2]],.008)
  }
  finish(q,c)
  const d=new Part('dichroic',[1,-.54,-1.55]),normal=bisector(m3,splitter,fm3)
  const rim=d.add('pupil-mount',gold,true),surface=d.add('117mm','#62d2c6',true)
  surface.tube(splitter,move(splitter,normal,-.005),.0585,.0585,56)
  rim.lathe([[.0585,-.009],[.063,-.009],[.063,.003],[.0585,.003],[.0585,-.009]],splitter,normal)
  const up=cross(normal,cross(Y,normal))
  const base=move(splitter,up,.061)
  const rear=move(base,Z,-.127)
  rim.tube(base,move(rear,Y,.124),.006)
  rim.tube(move(rear,Y,.124),[rear[0],-.28,rear[2]],.006)
  finish(d,c)
  const visFold=new Part('vis-fold',[-1.8,-.35,-1])
  fold(visFold,'fom3',fm3,bisector(splitter,fm3,vis),.358,.215,'#c4e2e6')
  finish(visFold,c)
}

function visChannel(c:Context){
  // VIS Table 2: 302.7 × 336.6 mm bounding the sensitive pixels including
  // spaces, 304.3 × 343.3 mm physical array. Plate scale uses the
  // sensitive lengths, not the CCD package or the enclosing rectangle.
  const q=new Part('vis',[1.48,-.76,.52]),n=unit(vis,fm3),u=cross(Y,n),v=cross(n,u)
  const at=reference(vis,u,v,n)
  const frame=q.add('sic-beams',sic,true),fpa=q.add('6x6-ccd','#274b98',true)
  const shield=q.add('cold-mount',silver,true),thermal=q.add('links',gold,true)
  const quadrants=q.add('quadrants','#5685bb',true)
  const x=4096*12e-6,y=4132*12e-6
  frame.block(at(0,0,-.010),[.3043,.3433,.017],u,v)
  for(let i=0;i<6;i++){
    const px=(i-2.5)*(.3027-x)/5
    for(let j=0;j<6;j++){
      const py=(j-2.5)*(.3366-y)/5
      fpa.block(at(px,py,-.00075),[x,y,.0015],u,v)
      quadrants.block(at(px,py,.00004),[.00027,y,.00008],u,v)
      quadrants.block(at(px,py,.00004),[x,.00027,.00008],u,v)
    }
    for(const s of signs){
      frame.block(at(px,s*.10,-.063),[.036,.17,.09],u,v)
      thermal.block(at(px,s*.10,-.108),[.03,.16,.006],u,v)
      thermal.cable([at(px,s*.16,-.014),at(px,s*.183,-.052),at(px,s*.16,-.111)],.003)
    }
  }
  for(const s of signs){
    shield.block(at(s*.167,0,-.046),[.03,.499,.095],u,v)
    shield.block(at(0,s*.23,-.032),[.304,.04,.054],u,v)
    const top=at(s*.164,.24,-.05)
    frame.tube(top,[top[0],-.279,top[2]],.015)
  }
  finish(q,c)
  const guide=new Part('fgs',[1.42,.71,.39])
  const sensors=guide.add('ccds','#3f778f',true),supports=guide.add('carriers',steel,true)
  for(const s of signs)for(const t of signs){
    supports.block(at(t*.045,s*.192,-.007),[.086,.044,.012],u,v)
    sensors.block(at(t*.045,s*.192,0),[.076,.034,.002],u,v)
  }
  finish(guide,c)
  const shutter=new Part('vis-shutter',[1.52,-.88,1.37])
  const sh=shutter.add('open-leaf',dark,true),motor=shutter.add('rsu',steel,true)
  // The blade is parked beside the line of sight. A free gap at the
  // centre lets the VIS reference bundle continue to the detector plane.
  const wing=(x:number,y:number)=>at(-x,y,.14)
  const outline=[[-.22,-.164],[-.52,-.168],[-.551,.13],[-.47,.191],[-.22,.153]]
  sh.plate(outline.map(([x,y])=>wing(x,y)),move(zero,n,.014))
  motor.tube(at(.205,-.17,.094),at(.205,-.17,.20),.056,.056,22)
  motor.tube(at(.205,-.17,.131),at(.165,-.163,-.033),.016)
  const lamp=shutter.add('calibrator',gold,true)
  const lampP=at(.218,-.019,.386),lampDir=unit(lampP,vis)
  lamp.tube(lampP,move(lampP,lampDir,.036),.038,.029,18)
  lamp.tube(lampP,[lampP[0],-.278,lampP[2]],.012)
  finish(shutter,c)
}

const nirH=cross(Y,nearIR),nirV=cross(nearIR,nirH),nir=reference(splitter,nirH,nirV,nearIR)
function wheel(q:Part,isFilter:boolean){
  const r=isFilter?.065:.070,station=isFilter?.291:.379
  const rim=q.add('frame',dark,true),spring=q.add('spring-clips',steel,true)
  const hub=q.add('motor',silver,true),fasteners=q.add('fasteners',gold,true)
  const pivot=nir(0,-.146,station),slots=(a:number,rr:number,d=0)=>nir(rr*sin(a),-.146+rr*cos(a),station+d)
  const ring=(g:Detail,p:P,r:number,R:number,t:number,steps=40)=>
    g.lathe([[r,-t],[R,-t],[R,t],[r,t],[r,-t]],p,nearIR,steps)
  ring(rim,pivot,.225,.232,.014,72)
  hub.tube(move(pivot,nearIR,-.032),move(pivot,nearIR,.032),.052,.052,24)
  fasteners.tube(move(pivot,nearIR,-.034),move(pivot,nearIR,.034),.039,.039,20)
  // For the photometry illustration the filter wheel places a band in
  // the beam, while the grism wheel presents its clear slot.
  const labels=isFilter?['y','j','h','dark','open']:['open','rgs000','rgs180','rgs270','bgs000']
  const tint=isFilter?['#84ccce','#87a6df','#c19bda',black,'']:['','#c4735b','#d98f61','#a86c68','#5986ba']
  for(let i=0;i<5;i++){
    const a=i*PI*2/5,p=slots(a,.146)
    rim.tube(slots(a,.047),slots(a,.151-r),.012)
    ring(rim,p,r+.002,r+.009,.012)
    ring(spring,p,r-.00015,r+.0025,.006,32)
    for(const s of signs){
      rim.tube(slots(a+s*.442,.162),slots(a+s*.556,.194),.009)
      rim.tube(slots(a+s*.556,.194),slots(a+s*.609,.225),.01)
      fasteners.tube(slots(a+s*.556,.194,-.012),slots(a+s*.556,.194,.012),.006)
    }
    if(labels[i]==='open')continue
    const filter=q.add(labels[i],tint[i],true)
    filter.tube(move(p,nearIR,-.006),move(p,nearIR,.006),r,r,40)
    if(!isFilter){
      // A few orientation marks to distinguish the grisms, not rulings
      // to scale. RGS270 remains installed but is excluded from surveys.
      const axis=i===3?nirV:nirH,w=cross(nearIR,axis)
      for(let j=-5;j<=5;j++){
        const length=2*sqrt((r-.006)**2-(j*.011)**2)
        spring.block(move(move(p,w,j*.011),nearIR,-.0065),[length,.00065,.001],axis,w)
      }
    }
  }
}

function nispChannel(c:Context){
  const q=new Part('nisp',[1,-.45,-1.62])
  const frame=q.add('three-bipods',steel,true),barrels=q.add('optical-bench',sic,true)
  const goldBand=q.add('collars',gold,true)
  const o=(z:number)=>nir(0,0,z)
  function lens(id:string,z:number,r:number,col:string){
    q.add(id,col,true).tube(o(z-.006),o(z+.006),r,r,48)
    barrels.lathe([[r,z-.016],[r+.009,z-.016],[r+.009,z+.016],[r,z+.016],[r,z-.016]],splitter,nearIR,48)
  }
  lens('collimator',.174,.082,'#63b4c4')
  for(let i=0;i<3;i++)lens('triplet-'+(i+1),.48+.049*i,.08,'#48889c')
  barrels.lathe([[.086,.457],[.101,.457],[.101,.61],[.086,.61],[.086,.457]],splitter,nearIR,48)
  for(const z of [.49,.587])goldBand.lathe([[.10,z],[.104,z],[.104,z+.009],[.10,z+.009],[.10,z]],splitter,nearIR,36)
  // Wheel motors and camera assembly have independent attachment points.
  barrels.block(nir(0,-.146,.224),[.129,.124,.071],nirH,nirV)
  barrels.block(nir(0,-.146,.433),[.129,.124,.055],nirH,nirV)
  barrels.block(nir(0,-.146,.335),[.058,.064,.034],nirH,nirV)
  for(const s of signs){
    barrels.tube(nir(0,-.146,.22),nir(s*.073,-.02,.175),.012)
    barrels.tube(nir(0,-.146,.433),nir(s*.053,-.076,.48),.011)
    for(const t of signs){
      const a=nir(s*.096,t*.074,.477),b=nir(s*.114,t*.11,.865)
      barrels.tube(a,b,.008)
      barrels.tube(a,nir(s*.063,t*.059,.474),.01)
    }
  }
  for(const [dx,dy,z] of [[-.076,.038,.174],[.076,.05,.478],[0,.11,.864]]){
    const a=nir(dx,dy,z)
    for(const s of signs){
      const t=nir(dx+s*.084,dy,z+s*.042)
      frame.tube(a,[t[0],-.273,t[2]],.012)
    }
  }
  finish(q,c)
  const f=new Part('nisp-filters',[.13,.12,-1.88]),g=new Part('nisp-grisms',[1.58,.11,-1.37])
  wheel(f,true);wheel(g,false)
  finish(f,c);finish(g,c)

  // 4-pixel reference border on EACH edge. Approximate detector pitch
  // from the sky-projected footprints in Fig. 10 (not a fit to the FPA).
  const fp=new Part('nisp-array',[1.72,-1.26,-.57])
  const cover=fp.add('cold-plate',silver,true),border=fp.add('reference-edge',dark,true)
  const pad=fp.add('sensor-readout',sic,true),links=fp.add('flex',gold,true)
  const w=.000018*2048,sense=.000018*2040
  cover.block(nir(0,0,.868),[.25,.247,.038],nirH,nirV)
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
    const x=(i-1.5)*.0399,y=[-.064,-.021,.021,.064][j]
    pad.block(nir(x,y,.8445),[.039,.041,.012],nirH,nirV)
    border.block(nir(x,y,.8378),[w,w,.0014],nirH,nirV)
    fp.add('4x4-h2rg','#396c8c',true).block(nir(x,y,.837),[sense,sense,.0002],nirH,nirV)
    pad.block(nir(x,y,.919),[.034,.037,.068],nirH,nirV)
    links.block(nir(x,y,.956),[.03,.032,.008],nirH,nirV)
  }
  for(const s of signs){
    links.block(nir(s*.104,0,.844),[.012,.20,.012],nirH,nirV)
    pad.block(nir(0,s*.105,.841),[.16,.017,.026],nirH,nirV)
  }
  finish(fp,c)
}

export function buildEuclidOptics(c:Context){
  primary(c)
  secondary(c)
  spider(c)
  relay(c)
  visChannel(c)
  nispChannel(c)
}
