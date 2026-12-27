import type {ModelBuilderContext as Context,Point3 as P} from './modelTypes'
import {Part,X,Y,Z,move,span,reference,unit,zero,signs,cross,type Detail,type Profile} from './modelDetail'
import {herschelDesign as d,sag} from './submm/optics'

// +Y = Xsat (boresight), +X = Ysat, +Z = -Zsat. Service and shield
// stations estimated from Herschel Observers' Manual Fig. 1.5. Metres.
// The lower array is on the Sun-facing side. The upper screen has no cells.
export const herschelScale=.575
const {PI,sin,cos}=Math
const tau=2*PI
const radial=(a:number):P=>[sin(a),0,cos(a)]
const tangent=(a:number):P=>[cos(a),0,-sin(a)]
const polar=(a:number,r:number,y:number):P=>[r*sin(a),y,r*cos(a)]
const steel='#9dabad',silver='#c6cecb',blanket='#a7ada7',warm='#d6ad6d'
const honey='#ae834e',shade='#263344',dark='#30363c',graphite='#4c5966'
const grey='#76828a',white='#e2e3d9',copper='#c2854b'

function bus(c:Context){
  const base=new Part('bus',[0,-.86,.42])
  const end=base.add('octagonal-trays',silver)
  const plate=base.add('service-panels','#252b31'),rails=base.add('panel-frames',grey)
  const tiles=base.add('radiator-tiles',white),grids=base.add('tile-ties',steel)
  const electrical=base.add('bulkheads',honey),pipes=base.add('harness',warm)
  const top=-1.706,bottom=-2.578,r=1.855,w=r*Math.cos(PI/8),s=r*Math.sin(PI/8)
  const ring=(y:number)=>Array.from({length:8},(_,i)=>polar((i+.5)*PI/4,r,y))
  end.plate(ring(top-.044),[0,.044,0])
  end.plate(ring(bottom),[0,.043,0])
  base.add('launcher-interface',grey).band(-2.65,bottom+.009,.94,1.023)
  base.add('underside',shade).disc(bottom-.005,.014,.907)
  for(let j=0;j<8;j++){
    const a=PI*j/4,u=tangent(a),pos=reference(polar(a,w,-2.14),u,Y,radial(a))
    plate.block(pos(0,0,-.024),[2*s,.804,.048],u,Y)
    for(const sign of signs){
      rails.block(pos(sign*(s-.012),0,.007),[.022,.79,.022],u,Y)
      rails.block(pos(0,sign*.366,.005),[2*s,.015,.013],u,Y)
      rails.block(pos(sign*.565,-.446,.019),[.129,.09,.105],u,Y)
      end.tube(pos(sign*.565,-.448,.016),pos(sign*.565,-.481,.017),.056,.063)
    }
    // Avionics heat-rejection surfaces and mounting details. The actual
    // bypass and harness routing inside the service module is not modelled.
    const m=[6,4,5,7,5,4,3,7][j],n=[6,6,5,7,3,4,5,4][j]
    const x=j%3===0?-.2:.23,y=j%2===1?.088:-.045
    const dx=m*.089,dy=n*.075
    tiles.block(pos(x,y,.009),[dx,dy,.02],u,Y)
    for(let i=1;i<m;i++)grids.block(pos(x+(i-m/2)*.089,y,.02),[.004,dy,.004],u,Y)
    for(let i=1;i<n;i++)grids.block(pos(x,y+(i-n/2)*.075,.02),[dx,.003,.004],u,Y)
    const q=x<0?.376:-.401
    electrical.block(pos(q,-.17,.045),[.17,.107,.094],u,Y)
    for(let i=-1;i<=1;i++){
      rails.tube(pos(q+i*.046,-.17,.087),pos(q+i*.046,-.17,.123),.017)
      pipes.cable([pos(q+i*.046,-.12,.05),pos(q+i*.046,.03,.05),
        pos(q+i*.046,.072,.014),pos(q+i*.046,.304,.012),pos(q+i*.046,.354,0)],.006)
    }
    if(j===0||j===6)tiles.block(pos(q,.2,.012),[.242,.132,.031],u,Y)
  }
  const web=base.add('cryostat-bipods',steel)
  const caps=base.add('thermal-collar',warm)
  const main=base.add('thermal-cover',blanket)
  main.lathe([[.785,-1.315],[1.35,-1.35],[1.776,-1.399],[1.78,-1.374],[1.354,-1.325],
    [.79,-1.29],[.785,-1.315]],zero,Y,48)
  for(let i=0;i<12;i++){
    const a=tau*i/12,p=polar(a,1.058,-1.704)
    const q=polar(a,.817,-1.21)
    for(const e of signs)web.tube(polar(a+e*.171,1.053,-1.71),q,.022,.028)
    web.tube(polar(a,1.579,-1.393),polar(a,1.558,-1.715),.022)
    caps.tube(move(q,Y,-.033),move(q,Y,.025),.048,.046)
    if(i%3===0)pipes.cable([p,polar(a,1.025,-1.508),polar(a,.742,-1.334),polar(a,.742,-1.128)],.011)
  }
  base.finish(c,herschelScale)
}

function screen(c:Context){
  const sheet=new Part('sunshade',[0,.64,-1.18])
  const array=new Part('solar',[-.81,-.32,-1.09])
  const struts=new Part('shade-frame',[.82,-.23,-.7])
  const skin=sheet.add('cold-side-foil','#c5c5b6')
  const foil=sheet.add('folds','#bfc0b4')
  const rear=sheet.add('outer-skin','#d6be87')
  const seal=sheet.add('cap-seams','#e4e0bf')
  const deck=array.add('panel-back',blanket)
  const cells=[array.add('blue-strings','#22436a'),array.add('pv-strings','#2c527a')]
  const busbar=array.add('interconnects','#6486a1')
  const rails=struts.add('shield-perimeter',steel)
  const ends=struts.add('anchor-plates',grey)
  const web=struts.add('tube-links',silver)
  const bottom=-1.686,seam=.712
  const xs=[-1.96,-1.212,-.728,.728,1.212,1.96]
  const zs=[-.912,-1.546,-1.86,-1.86,-1.546,-.912]
  const top=[3.018,3.942,4.218,4.218,3.942,3.018]
  const edges=xs.map((x,i):P=>[x,top[i],zs[i]])
  for(let j=0;j<5;j++){
    const q=edges[j],r=edges[j+1],origin:P=[q[0],seam,q[2]]
    const u=unit(origin,[r[0],seam,r[2]]),v=cross(u,Y)
    const width=Math.hypot(r[0]-q[0],r[2]-q[2])
    const pos=reference(origin,u,Y,v)
    const level=(f:number,y:number,z=0)=>pos(f*width,y-seam,z)
    // On the central panel extend the top into the head of the shield.
    const rim=[q,...(j===2?[[-.372,4.689,-1.86],[-.225,4.739,-1.86],
      [.225,4.739,-1.86],[.372,4.689,-1.86]] as P[]:[]),r]
    for(let k=1;k<rim.length;k++)rails.tube(rim[k-1],rim[k],.011,.011,8)
    const side=[level(0,seam+.025),...rim,level(1,seam+.025)]
    rear.plate(side,move(zero,v,-.027))
    const surface=(f:number,t:number,p:number)=>level(f,seam+.023+
      t*((1-f)*q[1]+f*r[1]-seam-.023),p)
    // Low-relief folds follow long MLI strips. Their amplitude and spacing
    // are illustrative, and are kept out of the telescope aperture.
    const count=j===2?10:6
    for(let i=0;i<count;i++){
      const a=i/count,b=(i+1)/count
      for(let k=0;k<9;k++){
        const at=(x:number,y:number)=>surface(x,y/9,
          y===0||y===9||x===0||x===1?.0015:.009+.007*Math.sin(y*14+x*29+j))
        const f=i%3===0?foil:skin
        const mid=surface(.5*(a+b),(k+.5)/9,.018+.015*Math.cos(k*98+i*34))
        f.face(at(a,k),at(b,k),mid)
        f.face(at(b,k),at(b,k+1),mid)
        f.face(at(b,k+1),at(a,k+1),mid)
        f.face(at(a,k+1),at(a,k),mid)
      }
    }
    if(j===2)skin.face(...rim.map(p=>move(p,v,.001)).reverse())
    seal.tube(level(0,seam+.027),level(1,seam+.027),.025)
    for(let j=1;j<count;j++)seal.tube(surface(j/count,0,.004),surface(j/count,1,.004),.004,.004,5)
    for(let k=1;k<=2;k++){
      const x=k/3
      seal.tube(surface(x,0,-.028),surface(x,1,-.028),.005,.005,6)
      for(const t of [.017,.497,.975])seal.block(surface(x,t,-.031),[.048,.064,.009],u,Y)
    }
    seal.tube(surface(0,.5,-.028),surface(1,.5,-.028),.005,.005,6)
    rails.tube(level(0,bottom),q,.019)
    if(j===4)rails.tube(level(1,bottom),r,.019)
    rails.tube(level(0,bottom),level(1,bottom),.022)
    const height=seam-bottom
    deck.block(level(.5,bottom+height/2,-.019),[width,height,.038],u,Y)
    // The fixed lower array alone carries cells.
    const cols=[10,6,15,6,10][j],rows=26
    for(let a=0;a<cols;a++)for(let b=0;b<rows;b++){
      const x0=(a+.07)/cols,x1=(a+.93)/cols
      const y0=bottom+height*(b+.047)/rows,y1=bottom+height*(b+.953)/rows
      cells[(a+Math.floor(b/3))%2].face(level(x0,y1,-.039),level(x1,y1,-.039),
        level(x1,y0,-.039),level(x0,y0,-.039))
    }
    for(let i=1;i<cols;i++)busbar.tube(level(i/cols,bottom,-.039),level(i/cols,seam,-.039),.003,.003,5)
    rails.tube(level(0,seam-.009),level(1,seam-.009),.025)
  }
  for(const s of signs){
    const attach:P=[s*1.944,.444,-.915]
    for(const p of [[s*1.94,-1.67,-.916],[s*1.94,2.934,-.916],[s*1.52,.7,-1.285],
      [s*.903,.484,-.404],[s*.88,1.077,-.238],[s*.813,-1.147,-.42],[s*1.42,-1.722,-.661]] as P[]){
      web.tube(attach,p,.024,.025,10)
      ends.tube(p,span(p,attach,.076),.036,.033,8)
    }
    web.tube([s*.781,-1.736,-1.351],[s*1.95,-1.66,-.912],.032)
    rails.tube([s*1.94,.36,-.917],[s*1.684,1.23,-1.147],.025)
    rails.tube([s*1.684,1.23,-1.147],[s*1.94,2.954,-.917],.025)
    ends.box(attach,[.098,.152,.129])
    for(let k=0;k<5;k++){
      const y=.774+k*.349,a=.17-.022*Math.abs(k-2)
      const start:P=[s*1.954,y,-.917]
      // Simplified lateral ties of the tapered edge bracket.
      web.tube(start,[s*(1.954-a),y,-.917-.852*a],.014,.014,7)
    }
  }
  sheet.finish(c,herschelScale);array.finish(c,herschelScale);struts.finish(c,herschelScale)
}

// The face sheet is continuous after brazing. Only the back carries radial
// joints. The web and insulation details are based on assembly photographs.
const mh=(r:number)=>d.m1.vertex[1]+sag(d.m1,r*r)
const rh=(r:number)=>mh(r)-.128-.072*Math.sin(Math.PI*(r-.28)/1.47)
const angular=(angle:number,r:number,y:number):P=>polar(angle,r,y)
const chord=(detail:Detail,a:P,b:P,width:number,depth:number)=>{
  const h=Math.hypot(...a.map((v,i)=>v-b[i]))
  const n=unit(a,b)
  detail.block(span(a,b,.5),[h,width,depth],n,cross(n,Y))
}
function telescope(c:Context){
  const m1=new Part('primary',[.28,.82,.22])
  const cap:Profile=Array.from({length:29},(_,i)=>{
    const r=d.outer-(d.outer-d.hole)*i/28
    return [r,mh(r)]
  })
  m1.add('paraboloid','#cfdbdc').lathe(cap,zero,Y,104)
  const limit=m1.add('sic-substrate','#82949f')
  const skin:Profile=cap.map(([x,h])=>[x,h-.0031])
  limit.lathe([cap.at(-1)!,...skin.slice().reverse(),cap[0]],zero,Y,104)
  // Edge reinforcement behind the aperture. No seams over the optical face.
  limit.band(rh(d.outer),mh(d.outer)-.001,d.outer-.017,d.outer,104)
  limit.band(rh(d.hole),mh(d.hole)-.001,d.hole,d.hole+.015,64)
  const back=new Part('rear-ribs',[-.74,.19,.22])
  const seams=back.add('twelve-sectors','#657785',true)
  const stiff=back.add('structural-ribs','#9aa8ac',true)
  const ties=back.add('lightweight-web','#71818a',true)
  const cover=new Part('mirror-blanket',[.78,-.32,-.38])
  const film=cover.add('thermal-foil','#a6b0af'),tape=cover.add('tape',silver)
  // A coarse family of ribs, not a finite-element mesh. The visible outer
  // covering can be hidden to inspect the load transfer into each sector.
  const radii=[.286,.463,.647,.833,1.021,1.208,1.394,1.57,1.743]
  for(let j=0;j<radii.length;j++){
    const r=radii[j],z=mh(r)-.002
    stiff.band(rh(r),z,r-.0035,r+.0035,72)
  }
  for(let i=0;i<12;i++){
    const a=i*tau/12,b=a+tau/12
    for(let j=1;j<radii.length;j++){
      const lo=radii[j-1],hi=radii[j]
      const p=(r:number,u:number,v:number)=>angular(a+(b-a)*u,r,span([0,rh(r),0],[0,mh(r)-.002,0],v)[1])
      seams.plate([p(lo,0,0),p(hi,0,0),p(hi,0,1),p(lo,0,1)],move(zero,tangent(a),.006))
      const n=j<3?2:j<6?3:4
      for(let h=0;h<n;h++){
        const u=h/n,v=(h+1)/n
        if(h)stiff.plate([p(lo,u,.12),p(hi,u,.12),p(hi,u,.987),p(lo,u,.987)],
          move(zero,tangent(a+(b-a)*u),.0032))
        // The diagonal member is shortened in depth to stay behind the face.
        const p1=p(lo,(h+j)%2?u:v,.57),p2=p(hi,(h+j)%2?v:u,.57)
        chord(ties,p1,p2,.0022,.085)
      }
      for(let k=0;k<4;k++){
        const s=k/4,t=(k+1)/4
        const node=(r:number,x:number)=>move(p(r,x,0),Y,-.001+.004*sin((i+x)*12+j*3.1))
        film.face(node(lo,s),node(lo,t),node(hi,t),node(hi,s))
      }
      tape.tube(p(lo,0,0),p(hi,0,0),.006)
    }
  }
  m1.finish(c,herschelScale);back.finish(c,herschelScale);cover.finish(c,herschelScale)

  const m2=new Part('secondary',[.31,1.31,.03])
  const base=d.m2.vertex[1]
  const conic:Profile=Array.from({length:15},(_,k)=>{
    const r=.018+(d.stop-.018)*k/14
    return [r,sag(d.m2,r*r)]
  })
  m2.add('hyperboloid','#c2d4dc').lathe(conic,d.m2.vertex,Y,72)
  // Small anti-narcissus central cone. Its diameter and slope here are
  // schematic; the useful annular rays do not intersect this region.
  m2.add('anti-narcissus-cone',white).lathe([[0,-.009],[.018,conic[0][1]]],d.m2.vertex,Y,56)
  const liner=m2.add('barrel','#596775')
  liner.lathe([[d.stop,conic.at(-1)![1]],[d.stop,.059],[.147,.066],[.118,.076],[.048,.076],
    [.048,.098],[0,.098]],d.m2.vertex,Y,72)
  const flange=m2.add('alignment-shims',warm)
  flange.band(base+.063,base+.072,.116,.148,48)
  const rim=m2.add('sic-head',steel)
  const central=m2.add('three-spider-pairs',silver)
  const capY=base+.109
  const r=.423
  const top=(a:number)=>polar(a,r,capY)
  for(let i=0;i<6;i++){
    const a=(i+.5)*PI/3,b=a+PI/3
    chord(rim,top(a),top(b),.023,.045)
    central.tube(polar(a,.092,base+.073),top(a),.011,.012,10)
    flange.tube(polar(a,.122,base+.067),polar(a,.122,base+.079),.011,.009)
    liner.tube(move(top(a),Y,.024),move(top(a),Y,-.027),.028,.022,12)
  }
  m2.finish(c,herschelScale)

  const support=new Part('hexapod',[.65,.87,-.29])
  const beams=support.add('six-legs',white)
  const feet=support.add('three-mounts',steel)
  const bases=support.add('titanium-bipods',grey)
  const joints=support.add('foot-pads',honey)
  for(let j=0;j<3;j++){
    const a=j*tau/3,R=.816,q=polar(a,R,mh(R))
    feet.tube(move(q,Y,-.012),move(q,Y,.023),.052,.046,18)
    for(const side of signs){
      // Six SiC struts in three pairs. These and the upper frame obscure
      // part of the aperture. The model makes no throughput claim.
      const root=move(q,tangent(a),side*.017)
      const h=top(a+side*PI/6)
      beams.tube(root,h,.013,.013,10)
      feet.tube(root,span(root,h,.053),.016,.015)
      feet.tube(span(root,h,.96),h,.015,.017)
      const p=polar(a+side*.303,.883,.947)
      const u=polar(a,.815,rh(R)+.018)
      bases.tube(p,u,.016,.021)
      joints.tube(p,move(p,Y,.035),.047,.043,12)
      if(side===1)joints.tube(move(u,Y,-.043),move(u,Y,.005),.065,.069,16)
    }
  }
  support.finish(c,herschelScale)
}

function cryostat(c:Context){
  const tank=new Part('cryostat',[.75,-.4,.28])
  const cover=tank.add('vacuum-shell','#4c565c'),rims=tank.add('equatorial-bands',steel)
  const base=tank.add('clamps',silver),cold=tank.add('space-radiator','#28323b')
  const wrap=tank.add('thermal-wrap',blanket),clip=tank.add('radiator-joins',graphite)
  const pipes=tank.add('fill-drain-lines','#c9b684')
  // The aperture through the vacuum vessel remains open for the science phase.
  cover.lathe([[0,-1.224],[.76,-1.224],[.895,-1.165],[.977,-1.05],[.987,-.98],
    [.987,.43],[.959,.546],[.795,.738],[.66,.809],[.345,.855],[.313,.902],
    [.258,.913],[.233,.923],[.214,.923],[.214,.845],[.345,.831],[.658,.78],
    [.775,.715],[.934,.537],[.968,.426],[.968,-.969],[.94,-1.035],[.874,-1.144],
    [.75,-1.2],[0,-1.2]],zero,Y,64)
  for(const y of [-1.137,-1.018,-.678,-.322,.062,.444]){
    const r=y<-1.1?.934:.999
    rims.band(y-.016,y+.016,r-.028,r,64)
  }
  for(let j=0;j<24;j++){
    const a=tau*j/24,b=tau*(j+1)/24
    const face=cos((a+b)/2)>.18?cold:wrap
    for(const [lo,hi,r,s] of [[-1.037,.448,.992,.992],[.448,.535,.992,.963],
      [.535,.733,.963,.805],[.733,.808,.805,.669],[.808,.855,.669,.348]]){
      face.face(polar(a,r,lo),polar(b,r,lo),polar(b,s,hi),polar(a,s,hi))
    }
    clip.tube(polar(a,.99,-1.039),polar(a,.99,.45),.006,.006,6)
    if(j%3===0){
      const at=reference(polar(a,.991,-.91),tangent(a),Y,radial(a))
      base.block(at(0,.584,.024),[.061,1.409,.057],tangent(a),Y)
      for(const h of [0,.25,.61,.973,1.272]){
        clip.block(at(0,h,.052),[.099,.046,.041],tangent(a),Y)
        base.tube(at(0,h,.052),at(0,h,.083),.017)
      }
      pipes.cable([at(.093,-.067,0),at(.093,-.052,.036),at(.093,.26,.04),
        at(.14,.323,.04),at(.146,.73,.04),at(.081,.82,.04),at(.038,.95,.03)],.008)
    }
  }
  const frame=tank.add('telescope-adaptor',silver)
  frame.band(.935,.962,.822,.917,56)
  frame.band(1.18,1.202,.772,.836,56)
  for(let i=0;i<12;i++){
    const a=tau*i/12
    const p=polar(a,.868,.947)
    frame.tube(polar(a,.985,.431),p,.02)
    frame.tube(p,polar(a,.793,1.189),.016)
    if(i%2===0){
      frame.tube(p,polar(a+.34,.981,.454),.015)
      frame.tube(p,polar(a-.3,.8,1.183),.013)
      base.tube(move(p,Y,-.041),move(p,Y,.022),.036,.042)
    }
  }
  // Open cold aperture and folded cover parked to the side. No launch cap.
  const throat=tank.add('open-baffle',dark)
  throat.lathe([[.225,.87],[.242,1.104],[.25,1.36],[.236,1.366],[.206,1.347],
    [.197,.93],[.21,.894],[.225,.87]],zero,Y,48)
  for(let j=0;j<3;j++)rims.band(1.07+j*.119,1.086+j*.119,.237,.257)
  const parked=tank.add('cover-and-hinge',grey)
  parked.box([.285,.936,0],[.08,.065,.221])
  parked.tube([.307,.976,-.142],[.307,.976,.142],.022)
  parked.tube([.525,.964,0],[.525,.992,0],.213,.213,48)
  // HIFI local oscillator, a separate subassembly outside the cryostat.
  const lo=new Part('hifi-lo',[.31,-.38,-.94])
  const chassis=lo.add('local-oscillator',steel),chain=lo.add('seven-multiplier-pairs',warm)
  const stop=lo.add('seven-windows','#547588'),bolts=lo.add('interface',graphite)
  chassis.box([0,.147,-1.296],[.528,.334,.104])
  for(let i=-3;i<=3;i++){
    const x=i*.067
    const a:P=[x,.174,-1.249],b:P=[x,.174,-1.012]
    chassis.box([x,.177,-1.206],[.057,.171,.101])
    for(const s of signs){
      chain.box([x+s*.015,.177,-1.136],[.024,.126,.059])
      bolts.tube([x+s*.015,.226,-1.108],[x+s*.015,.226,-1.101],.008)
    }
    stop.tube([x,.17,-1.118],b,.017,.02,16)
    chain.tube([x,.174,-1.028],[x,.174,-.958],.024,.026,16)
    bolts.tube(move(a,Y,-.117),[x,-.141,-1.336],.008)
  }
  for(const s of signs){
    const x=s*.221
    chassis.box([x,-.354,-1.342],[.077,1.01,.069])
    bolts.box([x,-.525,-1.299],[.152,.431,.113])
    for(const y of [-.728,-.614,-.495,-.401])chain.box([x,y,-1.244],[.158,.024,.027])
    chassis.tube([x,-.847,-1.322],[x,-.978,-.944],.03)
  }
  lo.finish(c,herschelScale);tank.finish(c,herschelScale)
}
// One possible tank profile. The radius was adjusted to recover the nominal
// 2,367 L vessel capacity under ideal revolution, ignoring wall thickness.
// This is not the measured fill, nor a determination of the real head shape.
export const tankProfile:Profile=[[0,-1.061],[.648,-1.061],[.777,-1.009],[.8294,-.911],
  [.8394,-.851],[.8394,-.104],[.8184,-.034],[.755,.01],[.661,.04],[.381,.059],[0,.059]]
function helium(c:Context){
  const sh=new Part('shields',[-.83,.05,.49])
  const lugs=sh.add('suspension',warm,true)
  for(let i=0;i<3;i++){
    const r=.945-.036*i,top=.794-.041*i,end=-1.191+.029*i
    const layer=sh.add('vapour-stage-'+(i+1),[copper,'#a9b9b9','#c8be91'][i],true)
    layer.lathe([[0,end],[r*.79,end],[r*.939,end+.055],[r,end+.183],[r,.382],
      [r*.834,top-.139],[r*.689,top-.046],[.253,top],[.241,top-.012],
      [.244,top-.022],[r*.683,top-.064],[r*.823,top-.158],[r-.016,.372],
      [r-.016,end+.189],[r*.924,end+.074],[r*.784,end+.022],[0,end+.022]],zero,Y,48)
    for(let a=0;a<6;a++){
      const h=a*PI/3
      lugs.tube(polar(h,.759,-.048),polar(h,.989,-.066),.011)
    }
  }
  const reservoir=new Part('helium-tank',[.39,-.84,.47])
  const m=reservoir.add('superfluid-tank','#7999af',true)
  m.lathe(tankProfile,zero,Y,64)
  const rings=reservoir.add('stiffening-bands',silver,true)
  for(const y of [-.829,-.628,-.369,-.134])rings.band(y-.014,y+.014,.836,.848,64)
  const fluid=reservoir.add('thermal-pickoffs',warm,true)
  for(let j=0;j<8;j++){
    const a=j*PI/4
    fluid.cable([polar(a,.29,.048),polar(a,.72,.059),polar(a,.846,-.051),
      polar(a,.846,-.713),polar(a-.105,.842,-.787)],.006)
    rings.tube(polar(a,.65,.018),polar(a,.65,.148),.024)
  }
  // Ground-hold auxiliary tank location only. No liquid state is implied.
  reservoir.add('auxiliary-tank','#56798a',true).disc(-1.086,.052,.459)
  sh.finish(c,herschelScale);reservoir.finish(c,herschelScale)
}

// Column topology of the SPIRE photometer arrays from Griffin et al. 2010
// Fig. 3. The ~45 mm long dimension constrains pitch only approximately.
export const spireGrid=(band:250|350|500)=>{
  const columns=band===250?9:band===350?7:5
  const n=band===250?16:band===350?13:9
  const step=.045/n
  const nodes:[number,number][]=[]
  for(let i=0;i<columns;i++){
    const count=n-Number(i%2===(band===250?0:1))
    for(let j=0;j<count;j++)nodes.push([(i-(columns-1)/2)*step*Math.sqrt(.75),(j-(count-1)/2)*step])
  }
  return {step,nodes}
}
function spireInstrument(c:Context){
  const body=new Part('spire',[.91,.67,.15])
  const shell=body.add('FPU-4K5',honey,true,'SPIRE-focal-unit')
  const rails=body.add('optical-bench',steel,true),silvered=body.add('relay-mirrors','#adc8d3',true)
  const cell=body.add('cold-box',warm,true),grids=body.add('spectrometer-horns',copper,true)
  // Simplified envelope 700 × 400 × 400 mm. A section is left open to
  // inspect the detectors. There is no propagation through the relay here.
  shell.box([.381,.165,.04],[.7,.038,.4])
  shell.box([.381,.343,.015],[.695,.387,.026])
  shell.box([.705,.341,.04],[.052,.347,.4])
  rails.box([.384,.498,.011],[.649,.037,.067])
  for(const x of [.052,.698])for(const z of [-.121,.169])
    rails.tube([x,.129,z],[x,.147,z],.018)
  for(const x of [.1,.197,.281]){
    const a=(x-.1)*8
    const dir=unit(zero,[.21,.94,.1+a*.16])
    const m:P=[x,.305+.092*sin(a*3),.103]
    silvered.tube(move(m,dir,-.012),m,.041,.041,16)
    rails.tube(move(m,dir,-.011),[x,m[1]-.032,.021],.008,.014,8)
  }
  cell.box([.515,.337,.081],[.32,.278,.117])
  cell.box([.497,.33,-.046],[.31,.259,.099])
  for(let j=0;j<4;j++)rails.box([.523,.228+.065*j,.143],[.283,.009,.014])
  const pmw=new Part('pmw',[.3,.1,1.27])
  for(const [band,cx,cy] of [[500,.423,.337],[350,.52,.368],[250,.61,.324]] as const){
    const part=band===350?pmw:body
    const grid=spireGrid(band)
    const collar=part.add('bolometer-stage',steel,true),plate=part.add('300mK',warm,true)
    const gold=part.add('feed-rims','#e8b05b',true)
    const conical=part.add('feed-walls','#916135',true)
    const detector=part.add('absorbers','#253747',true)
    const point=reference([cx,cy,.17],X,Y,Z)
    collar.block(point(0,0,-.0285),[.047,.064,.007],X,Y)
    collar.block(point(0,0,-.022),[.04,.058,.006],X,Y)
    plate.block(point(0,0,-.006),[.035,.055,.014],X,Y)
    const suspension=part.add('suspension','#d7d9d1',true)
    const insulator=part.add('isolators','#675546',true)
    const wire=part.add('readout','#bc8348',true)
    for(const u of signs)for(const v of signs){
      insulator.block(point(u*.0207,v*.0278,-.016),[.0042,.0065,.017],X,Y)
      gold.tube(point(u*.0207,v*.0278,-.008),point(u*.0207,v*.0278,-.006),.00175,.0014,8)
      suspension.tube(point(u*.0207,v*.0278,-.0062),point(u*.015,v*.014,-.009),.00044,.00044,6)
      suspension.tube(point(u*.0207,v*.0278,-.0062),point(u*.008,v*.026,-.008),.00044,.00044,6)
      gold.tube(point(u*.0149,v*.0245,.0006),point(u*.0149,v*.0245,.0015),.00175,.0017,8)
      detector.tube(point(u*.0149,v*.0245,.0008),point(u*.0149,v*.0245,.0018),.0011,.0011,8)
    }
    for(const u of signs){
      collar.block(point(u*.0182,0,-.0075),[.002,.031,.009],X,Y)
      for(let j=0;j<8;j++){
        const z=(j-3.5)*.0032
        wire.cable([point(u*.019,z,-.007),point(u*.021,z,-.009),point(u*.021,z,-.021),
          point(u*.019,z,-.021)],.00054,5)
      }
    }
    for(const [x,y] of grid.nodes){
      const q=point(x,y,.001)
      const r=grid.step*.46
      // The mesh counts the front apertures. Detector dimensions, waveguides,
      // mechanical seating and pack locations are illustrative.
      gold.lathe([[r,.00001],[r,.00084],[r*.8,.00084]],q,Z,8)
      conical.tube(q,move(q,Z,.00084),r*.35,r*.8,8,true)
      detector.face(...Array.from({length:8},(_,j):P=>
        point(x+.36*r*cos(j*PI/4),y+.36*r*sin(j*PI/4),.001035)))
    }
  }
  // Two FTS arrays, 37 and 19 sites on hexagonal grids.
  for(const s of signs){
    const n=s<0?3:2,x=.474+s*.074
    rails.tube([x,.323,-.09],[x,.323,-.121],.042,.039,20)
    for(let j=-n;j<=n;j++)for(let i=-n;i<=n;i++){
      if(Math.abs(i+j)>n)continue
      const p:P=[x+(i+j*.5)*.009,.323+j*.009*Math.sqrt(.75),-.121]
      grids.tube(p,move(p,Z,-.006),.002,.0033,8)
    }
  }
  body.finish(c,herschelScale)
  pmw.finish(c,herschelScale)
}

function instruments(c:Context){
  const deck=new Part('instruments',[-.34,.86,.61])
  const base=deck.add('folded-bench',steel,true)
  const clips=deck.add('bolts',warm,true)
  base.disc(.108,.063,.809,12)
  base.band(.127,.152,.74,.779,24)
  for(let i=0;i<18;i++){
    const a=i*tau/18
    clips.tube(polar(a,.754,.121),polar(a,.754,.162),.012,.012,8)
  }
  const infra=deck.add('spectrometer','#9ba6b2',true,'HIFI-focal-unit')
  const front=deck.add('heterodyne-bands',honey,true),wires=deck.add('IF-outputs',grey,true)
  infra.box([0,.237,-.461],[.621,.215,.339])
  infra.box([0,.295,-.234],[.434,.297,.114])
  for(let i=-3;i<=3;i++){
    const x=.066*i
    front.box([x,.403,-.43],[.055,.151,.218])
    front.tube([x,.213,-.623],[x,.201,-.715],.022,.018,12)
    for(const side of signs){
      wires.cable([[x+side*.013,.424,-.539],[x+side*.013,.421,-.615],
        [x+side*.013,.351,-.649],[x+side*.013,.147,-.655]],.004)
    }
  }
  const pacs=deck.add('photodetector',warm,true,'PACS-focal-unit')
  const grating=deck.add('spectrometer-mounts',silver,true)
  pacs.box([-.329,.288,.066],[.511,.301,.434])
  pacs.box([-.39,.22,.379],[.384,.16,.216])
  pacs.box([-.205,.25,.492],[.157,.195,.18])
  for(let i=0;i<9;i++)grating.box([-.54+i*.036,.339,.267],[.015,.144,.093])
  for(let i=0;i<5;i++)grating.box([-.402,.4,.202-i*.051],[.389,.103,.013])
  // Two PACS photometer mosaics. Represent the 16×16 subarray packages,
  // not an extra 2,560 electrically active thermometers.
  const blue=deck.add('blue-eight-subarrays','#527c9e',true)
  const red=deck.add('red-two-subarrays','#a7695b',true)
  for(let i=0;i<4;i++)for(let j=0;j<2;j++)
    blue.box([-.321+i*.027,.438,.059+j*.027],[.026,.011,.026])
  for(let i=0;i<2;i++)red.box([-.293+i*.034,.439,-.069],[.033,.01,.033])
  deck.finish(c,herschelScale)
  spireInstrument(c)
}

export function buildHerschel(c:Context){
  bus(c);screen(c)
  cryostat(c);helium(c)
  telescope(c);instruments(c)
}
