import type {ModelBuilderContext as Context,Point3 as P} from './modelTypes'
import {Part, X, Y, Z, move, unit, span, reference, signs, cross, type Detail} from './modelDetail'
import {AC_SIZE, AL_SIZE, BASIC_ANGLE, RAD, detectors, type Instrument} from './gaia/instrument'
import {combinerLevel, commonNormal, focusOrigin, gaiaPath, mirrorPoint, type Fold} from './gaia/relay'

// −Y spin axis. +Z bisects the two sight lines. The orientation of the
// reconstructed folded train is conventional. Positions here are metres.
export const gaiaScale=.46
const {PI,sin,cos}=Math
const tau=2*PI
const alloy='#b6c6c8',sic='#526470',silver='#cedbd8',carbon='#253342'
const black='#182530',warm='#d3ae69',gold='#a6773b',dark='#373638'
const disc=(a:number,r:number,y:number):P=>[r*sin(a),y,r*cos(a)]
const radial=(a:number)=>disc(a,1,0)
const tangent=(a:number)=>disc(a+PI/2,1,0)
const shadeY=-1.736

function service(c:Context) {
  const bus=new Part('bus',[.58,-.76,.36])
  const skin=bus.add('service-housing',dark),rail=bus.add('radial-frames',alloy)
  const covers=bus.add('avionics-panels','#706349'),stud=bus.add('feedthroughs',warm)
  const shadow=bus.add('thruster-cores',black)
  skin.tube([0,shadeY,0],[0,-.795,0],1.47,1.68,12)
  rail.disc(shadeY,.063,1.781,48)
  rail.disc(-.791,.027,1.682,48)
  for(let i=0;i<12;i++){
    const a=(i+.5)*PI/6,n=radial(a),u=tangent(a)
    const p=disc(a,1.516,-1.24),v=unit(disc(a,1.45,-1.6),disc(a,1.61,-.88))
    const at=reference(p,u,v,cross(u,v))
    covers.block(at(0,0,.025),[.757,.865,.043],u,v)
    for(const s of signs){
      rail.block(at(s*.368,0,.049),[.014,.877,.023],u,v)
      rail.block(at(0,s*.423,.049),[.749,.014,.023],u,v)
      stud.block(at(.322,s*.333,.058),[.043,.067,.029],u,v)
      rail.tube(disc(a+s*.237,1.617,-.819),disc(a+s*.234,1.64,-.769),.045,.051)
    }
    const holes=i%3===0?4:0
    if(holes){
      const rack=at(0,-.148,.079)
      rail.block(rack,[.483,.129,.11],u,Y)
      for(let j=0;j<4;j++){
        const start=move(rack,u,(j-1.5)*.106)
        const axis=unit(start,move(move(start,n,1),u,(j-1.5)*.231))
        shadow.tube(start,move(start,axis,.105),.038,.018)
        stud.tube(move(start,axis,.098),move(start,axis,.185),.018,.041,16,true)
        shadow.tube(move(start,axis,.105),move(start,axis,.183),.013,.035,16,true)
      }
    }else{
      shadow.block(at(0,-.069,.057),[.548,.53,.026],u,v)
      rail.block(at(0,-.069,.073),[.491,.488,.014],u,v)
      for(let j=-3;j<4;j++) skin.block(at(0,-.069+.064*j,.084),[.484,.019,.009],u,v)
    }
    const thruster=at(-.178,.284,.076)
    stud.tube(thruster,move(thruster,n,.114),.028,.047,18,true)
    shadow.tube(move(thruster,n,-.029),move(thruster,n,.056),.04,.022,18)
    rail.cable([at(.317,.121,.055),at(.213,.277,.062),thruster],.009)
  }
  bus.finish(c,gaiaScale)

  // The PAA is an electronically steered 14-facet truncated pyramid.
  const paa=new Part('phased-array',[0,-1,.08])
  const rim=paa.add('mounting-ring',alloy),substrate=paa.add('array-tiles',carbon)
  const tile=paa.add('paired-subarrays','#75746a'),slots=paa.add('apertures',black)
  rim.band(shadeY-.081,shadeY-.021,.465,.529,64)
  rim.tube([0,shadeY-.073,0],[0,shadeY-.109,0],.493,.39,14)
  substrate.tube([0,shadeY-.099,0],[0,shadeY-.327,0],.373,.162,14)
  tile.disc(shadeY-.33,.014,.166,28)
  slots.disc(shadeY-.343,.013,.118,36)
  const p=PI/14
  for(let j=0;j<14;j++){
    const a=(2*j+1)*p,u=tangent(a)
    const top=disc(a,.373*cos(p),shadeY-.099),bottom=disc(a,.162*cos(p),shadeY-.327)
    const v=unit(bottom,top),n=cross(u,v)
    for(const side of signs){
      const row=paa.add('sub-'+j+'-'+side,warm,false,'Gaia-PAA-subarray')
      for(let k=0;k<6;k++){
        const t=(k+.52)/6
        const d=(.162+.211*t)*sin(p)
        const origin=move(span(bottom,top,t),u,side*d/2)
        tile.block(move(origin,n,.002),[d-.003,.049,.008],u,v)
        row.tube(move(origin,n,.004),move(origin,n,.01),.016,.017,10)
        slots.tube(move(origin,n,.01),move(origin,n,.013),.012,.012,10)
      }
    }
  }
  paa.finish(c,gaiaScale)
}

function tent(c:Context) {
  const tent=new Part('thermal-tent',[.19,.97,-.2])
  const panels=['#34373a','#45494c','#3c4042','#343739','#494d50'].map((v,i)=>tent.add('thermal-skins-'+i,v))
  const tape=tent.add('bond-lines','#777c7b'),lip=tent.add('aperture-baffles',black)
  const roof=tent.add('insulated-lid','#c8cfcc'),tabs=tent.add('attachments',gold)
  const liner=tent.add('black-interior','#10171e')
  const max=1.748,min=1.717
  const arc=BASIC_ANGLE*RAD/2,half=27.25*RAD
  const edges=[-PI,-PI+.344,-arc-half,-arc+half,arc-half,arc+half,PI-.344,PI]
  const isPort=(theta:number)=>Math.abs(Math.abs(theta)-arc)<half
  for(let i=0;i<edges.length-1;i++){
    const start=edges[i],end=edges[i+1]
    const count=Math.ceil(82*(end-start)/tau)
    const port=isPort((start+end)/2),radiator=Math.abs((start+end)/2)>PI-.344
    const base=radiator?-.215:-.801
    const intervals=port?[[base,.441],[1.055,1.141]]:[[base,1.141]]
    for(let j=0;j<count;j++){
      const a=start+(end-start)*j/count,b=start+(end-start)*(j+1)/count
      const make=(r:number,h:number)=>disc(a,r,h)
      for(const [lo,hi] of intervals){
        const p=make(max,lo),s=make(max,hi)
        const bands=Math.ceil((hi-lo)/.226)
        const fold=(k:number,right:boolean)=>{
          const seam=k===0||k===bands
          const ripple=seam?0:.011*Math.abs(sin(7.6*i+11.3*k+(right?j+1:j)*5.33))
          return disc(right?b:a,max-ripple,lo+(hi-lo)*k/bands)
        }
        for(let k=0;k<bands;k++){
          const cell=panels[(i*2+Math.floor(j/3)+Math.floor(k/3))%panels.length]
          const left=fold(k,false),right=fold(k,true),up=fold(k+1,true),end=fold(k+1,false)
          const node=disc((a+b)/2,max-.016-.007*sin(7.9*i+9.3*k+1.8*j),lo+(hi-lo)*(k+.43)/bands)
          cell.face(left,right,node)
          cell.face(right,up,node)
          cell.face(up,end,node)
          cell.face(end,left,node)
        }
        liner.face(make(min,lo),make(min,hi),disc(b,min,hi),disc(b,min,lo))
        if(j%3===0)tape.tube(p,s,.006,.006,6)
        if(port){
          const y=lo===base?hi:lo
          lip.face(make(max,y),disc(b,max,y),disc(b,min-.08,y),make(min-.08,y))
          tape.tube(make(max,y),disc(b,max,y),.013,.013,8)
        }
        if(radiator)tape.tube(p,disc(b,max,lo),.013,.013,8)
      }
      const corner=disc(b,max,1.141)
      tape.face(make(max,1.141),corner,disc(b,1.684,1.171),make(1.684,1.171))
      liner.face(make(max,1.141),make(min,1.141),disc(b,min,1.141),corner)
      liner.face(make(min,base),make(max,base),disc(b,max,base),disc(b,min,base))
      if(j%4===0)tabs.box(make(1.645,1.173),[.069,.021,.133],a)
    }
    if(port)for(const theta of [start,end]){
      lip.face(disc(theta,max,.441),disc(theta,min-.08,.441),disc(theta,min-.08,1.055),disc(theta,max,1.055))
      tape.tube(disc(theta,max,.441),disc(theta,max,1.055),.012)
    }
    if(radiator){
      const side=start===-PI?end:start
      lip.tube(disc(side,max,-.792),disc(side,max,-.21),.017)
    }
  }
  roof.disc(1.164,.014,1.684,96)
  liner.disc(1.155,.004,1.673,96)
  tape.band(1.16,1.176,1.677,1.689,96)
  // The warm-electronics radiator sits in a separate opening, behind the FPA.
  const radiator=tent.add('warm-radiator',silver)
  radiator.box([0,-.51,-1.68],[1.169,.545,.106])
  for(let k=0;k<16;k++)tape.box([(k-7.5)*.069,-.511,-1.735],[.004,.516,.008])
  for(const sign of signs){
    lip.box([0,-.51+sign*.271,-1.716],[1.174,.024,.06])
    lip.box([sign*.572,-.51,-1.716],[.027,.542,.06])
  }
  tent.finish(c,gaiaScale)
}

const benchY=.287
const station=(angle:number)=>disc(angle,1.424/cos(angle-PI/4*Math.round(angle*4/PI)),benchY)
function bench(c:Context) {
  const bench=new Part('optical-bench',[-.66,.56,.37])
  const ferrule=bench.add('SiC-joint-collars','#81939a',true)
  const clamps=bench.add('trim-pads',alloy,true)
  const rods=bench.add('isolation-legs','#927858',true)
  // ~3 m quasi-octagon, 17 brazed sections per Gaia Collaboration 2016.
  // The divisions of the eight sides are schematic.
  let k=0
  for(let i=0;i<8;i++){
    const a=i*PI/4
    const p=station(a-PI/8),q=station(a+PI/8)
    const n=i===4?3:2,u=unit(p,q)
    for(let j=0;j<n;j++){
      const d=bench.add('sector'+k++,sic,true,'SiC-torus-section')
      const x=span(p,q,j/n),y=span(p,q,(j+1)/n)
      d.tube(x,y,.111,.111,16)
      ferrule.tube(move(x,u,-.016),move(x,u,.016),.118,.118,16)
      clamps.tube(move(x,Y,.111),move(x,Y,.125),.033,.029,8)
      clamps.tube(x,move(x,Y,.115),.018,.018,8)
    }
  }
  for(const a of [0,2.106,-2.106]){
    const root=disc(a,1.478,-.77)
    clamps.tube(move(root,Y,-.025),move(root,Y,.03),.105,.087,16)
    for(const side of signs){
      const end=station(a+.219*side)
      rods.tube(root,end,.026,.034)
      clamps.tube(span(root,end,.87),end,.044)
      clamps.tube(root,span(root,end,.117),.045)
    }
  }
  for(const sign of signs)
    clamps.tube([.011+sign*.489,-.27,-1.375],station(PI-sign*.338),.021,.027)
  bench.finish(c,gaiaScale)
}

function shield(c:Context) {
  const shield=new Part('sunshield',[0,-.74,-.65])
  const frame=shield.add('composite-support',carbon)
  const pin=shield.add('fittings',alloy),tab=shield.add('gold-tapes',warm)
  const backing=shield.add('solar-face','#b0a595')
  const films=['#b9bec2','#cdd0cb','#adb9bb','#c2c9c9','#d2d4cf'].map((v,i)=>shield.add('sheet-'+i,v))
  const solar=new Part('solar',[.2,-1,-.4])
  const mounts=solar.add('panel-substrate',carbon),traces=solar.add('interconnects','#6782a1')
  const cells=[solar.add('indigo-cells','#1a3657'),solar.add('blue-cells','#234974')]
  function photovoltaic(a:number,r:number,y:number,w:number,h:number,cols:number,rows:number) {
    const u=tangent(a),v=radial(a)
    const at=reference(disc(a,r,y),u,v,[0,-1,0])
    mounts.block(at(0,0,0),[w+.033,h+.033,.038],u,v)
    const dx=w/cols,dy=h/rows
    traces.block(at(0,0,.019),[w,h,.004],u,v)
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const q=at((i-(cols-1)/2)*dx,(j-(rows-1)/2)*dy,.023)
      cells[(i+j)%2].block(q,[dx-.004,dy-.004,.005],u,v)
    }
  }
  for(let i=0;i<12;i++){
    const a=i*PI/6,u=tangent(a)
    const edge=shield.add('rib'+i,dark,false,'sunshield-frame')
    // Two pivot bearings support each of the twelve rectangular CFRP frames.
    for(const sign of signs){
      const point=(r:number,y:number)=>move(disc(a,r,shadeY+y),u,.407*sign)
      pin.tube(point(1.68,.002),point(1.756,.002),.054,.057)
      edge.tube(point(1.73,0),point(4.92,0),.022,.02,8)
      frame.tube(point(1.835,0),move(disc(a,3.73,shadeY),u,.035*sign),.012,.012,8)
      for(const t of [1.93,3.23,4.88]) tab.tube(point(t-.049,0),point(t+.049,0),.039,.039,8)
      edge.tube(point(4.92,0),disc(a,4.937,shadeY),.024,.024,8)
    }
    const lanes=12
    function vertex(j:number,k:number,back=false):P {
      const theta=a+(j/lanes-.5)*PI/6
      const r=[1.733,1.96,2.39,3.059,3.119,3.65,4.31,4.92,5][k]
      const seam=j===0||j===lanes||k===8||k===0
      const fold=seam?0:.011*sin(13*j+5*k+i)+.009*sin(9*k+i*j)-.011*(j%2)
      // The upper side and the Sun-facing backing are separated. Tiny
      // corrugations only give the insulation a visual change in slope.
      return disc(theta,r,shadeY+(back?-.035:(k===8?0:.034)+fold))
    }
    for(let j=0;j<lanes;j++){
      for(let k=0;k<8;k++){
        const layer=k===3?tab:films[(i*11+Math.floor(j*.29)+Math.floor(k*.32))%films.length]
        const p=vertex(j,k),q=vertex(j+1,k),r=vertex(j+1,k+1),s=vertex(j,k+1)
        const t=sin(3.17*j+12.73*i+20.6*k)
        const centre=move(span(span(p,q,.46+.17*t),span(s,r,.46-.061*t),.531+.073*t),Y,.008*t)
        const accent=films[(i+j*7+k*9)%films.length]
        layer.face(p,s,centre)
        layer.face(centre,s,r)
        ;(k===3?layer:accent).face(centre,r,q)
        layer.face(centre,q,p)
      }
      backing.face(vertex(j,0,true),vertex(j+1,0,true),vertex(j+1,8,true),vertex(j,8,true))
      pin.face(vertex(j,8,true),vertex(j+1,8,true),vertex(j+1,8),vertex(j,8))
    }
    for(let j=0;j<8;j++) pin.tube(vertex(0,j),vertex(0,j+1),.011,.011,6)
    for(const side of signs) {
      const bottom=move(disc(a,1.753,shadeY-.036),u,.394*side)
      const top=move(disc(a,4.913,shadeY-.036),u,.394*side)
      pin.tube(bottom,top,.014,.014,6)
      tab.tube(bottom,vertex(side===1?12:0,8,true),.009,.009,6)
      tab.tube(top,vertex(side===1?12:0,8,true),.011,.011,6)
    }
    tab.block(disc(a,4.79,shadeY+.035),[.68,.017,.148],u,Y)
    if(i%2===0){
      photovoltaic(a,3.175,shadeY-.05,.739,2.582,6,20)
      photovoltaic(a,1.127,shadeY-.043,.752,.93,6,8)
    }
  }
  shield.finish(c,gaiaScale)
  solar.finish(c,gaiaScale)
}

function curvedMirror(part:Part,m:Fold,order:number) {
  const opt=part.add('mirror',order===1?'#93b8cd':'#a8c6d2',true)
  const back=part.add('substrate',sic,true),upper=part.add('edges',alloy,true)
  const truss=part.add('rear-ribs','#81969e',true)
  const pos=(a:number,b:number,delta=0)=>move(mirrorPoint(m,a*m.width/2,b*m.height/2,order===1),m.normal,delta)
  const d=order===1?.027:.017
  const extent=order===1?.119:order===3?.054:.034
  const steps=(n:number)=>Array.from({length:n*2+1},(_,i)=>{
    const j=(i-n)/n
    return j*Math.abs(j)
  })
  const grid=steps(order===1?16:order===2?7:10)
  const rows=steps(order===1?8:5)
  for(let k=1;k<grid.length;k++)for(let j=1;j<rows.length;j++){
    const l=grid[k-1],r=grid[k],b=rows[j-1],t=rows[j]
    for(const [colour,z] of [[opt,0],[back,-d]] as const){
      const p=pos(l,b,z),q=pos(r,b,z),a=pos(r,t,z),e=pos(l,t,z)
      if(z===0){colour.face(p,q,a);colour.face(p,a,e)}
      else{colour.face(p,e,a);colour.face(p,a,q)}
    }
    for(const sign of signs){
      if(sign<0?k===1:k===grid.length-1)
        upper.face(pos(sign,b),pos(sign,t),pos(sign,t,-d),pos(sign,b,-d))
      if(sign<0?j===1:j===rows.length-1)
        upper.face(pos(l,sign),pos(r,sign),pos(r,sign,-d),pos(l,sign,-d))
    }
  }
  // Ribbed, lightweight backs on the SiC blanks. Rib pitch is illustrative.
  const count=order===1?14:order===3?8:4,ac=order===1?4:2
  function rib(x0:number,y0:number,x1:number,y1:number){
    truss.face(pos(x0,y0,-d+.001),pos(x0,y0,-extent),pos(x1,y1,-extent),pos(x1,y1,-d+.001))
  }
  for(let i=0;i<count;i++)for(let j=0;j<ac;j++){
    const u=2*i/count-1,v=2*j/ac-1,r=u+2/count,h=v+2/ac
    rib(u,v,r,v)
    rib(u,v,u,h)
    if(i===count-1)rib(r,v,r,h)
    if(j===ac-1)rib(u,h,r,h)
    if((i+j)%2)rib(r,v,u,h)
    else rib(u,v,r,h)
  }
  return (x:number,y:number)=>pos(x,y,-extent+.004)
}

function mirrorSet(c:Context,view:1|2) {
  const path=gaiaPath(view)
  const s=view===1?-1:1, suffix=view===1?'p':'f'
  const [m1,m2,m3]=path.folds
  const primary=new Part('primary-'+suffix,[-s*.61,.91,-.43])
  const m1point=curvedMirror(primary,m1,1)
  const frame=primary.add('backbone',carbon,true),clips=primary.add('mounts',alloy,true)
  for(const a of [-.72,0,.72]){
    const pin=m1point(a,-.872)
    const joint=station(Math.atan2(pin[0],pin[2]))
    frame.tube(pin,joint,.029,.042,12)
    clips.tube(joint,span(joint,pin,.36),.057,.052)
    for(const b of signs)frame.tube(pin,m1point(a+.141*b,-.435),.016,.019)
    clips.tube(m1point(a,-.978),m1point(a,-.741),.037)
  }
  primary.finish(c,gaiaScale)

  const secondary=new Part('secondary-'+suffix,[.83*s,.22,.8])
  const m2point=curvedMirror(secondary,m2,2)
  const motors=secondary.add('M2MM-actuators',warm,true)
  const pads=secondary.add('M2MM-support',sic,true)
  const q=move(m2.centre,m2.normal,-.145)
  pads.block(q,[.244,.145,.026],m2.u,m2.v)
  for(let j=0;j<5;j++){
    const a=tau*j/5
    const root=move(move(q,m2.u,.096*sin(a)),m2.v,.051*cos(a))
    const end=m2point(.68*sin(a+.218),.622*cos(a+.218))
    pads.tube(root,end,.009,.012)
    motors.tube(span(root,end,.09),span(root,end,.74),.014,.014)
  }
  for(const sign of signs){
    const a=move(q,m2.u,sign*.087)
    const b=station(Math.atan2(q[0],q[2])+.081*sign)
    pads.tube(a,b,.021,.023)
    motors.tube(span(a,b,.52),span(a,b,.69),.026)
  }
  secondary.finish(c,gaiaScale)

  const tertiary=new Part('tertiary-'+suffix,[-s*.89,-.28,-.51])
  const m3point=curvedMirror(tertiary,m3,3)
  const mounts=tertiary.add('three-point-brackets',alloy,true)
  for(const side of [-.715,0,.715]){
    const start=m3point(side,.577)
    const end=station(Math.atan2(start[0],start[2]))
    mounts.tube(start,end,.023,.026)
    mounts.tube(m3point(side+.111,.21),span(start,end,.41),.014,.012)
  }
  tertiary.finish(c,gaiaScale)
}

function folding(c:Context){
  const combo=new Part('combiner',[.52,.43,.97])
  const seat=combo.add('mount',sic,true),bridge=combo.add('bridge',alloy,true)
  const arms=combo.add('struts','#70786d',true)
  for(const view of [1,2] as const){
    const side=view===1?-1:1
    const m=gaiaPath(view).folds[3]
    const glass=combo.add('M4-'+view,'#a7c8d2',true)
    const centre:P=[m.centre[0],combinerLevel,m.centre[2]]
    // Both planar halves meet along the central edge and share the mount.
    const w=2*(Math.abs(centre[0])-.0006)/Math.abs(m.u[0])
    glass.block(move(centre,m.normal,-.004),[w,.154,.008],m.u,m.v)
    seat.block(move(centre,m.normal,-.018),[w-.008,.177,.021],m.u,m.v)
    bridge.tube(move(centre,m.normal,-.024),[0,combinerLevel,.343],.021)
    for(const level of [combinerLevel-.064,combinerLevel+.064]){
      const attachment:P=[0,level,.343]
      bridge.tube(attachment,[0,combinerLevel,.343],.019)
      arms.tube(attachment,station(.232*side),.012,.019)
    }
  }
  combo.finish(c,gaiaScale)
  const relay=new Part('relay',[-.45,-.47,-.82])
  const carriage=relay.add('periscope-links',sic,true),keys=relay.add('brackets',alloy,true)
  const anchors=relay.add('traverse',carbon,true)
  for(const n of [4,5]){
    const m=gaiaPath(1).folds[n],normal=n===4?commonNormal:move([0,0,0],commonNormal,-1)
    const centre:P=[0,n===4?combinerLevel:focusOrigin[1],-.425]
    const v=cross(normal,X)
    relay.add('M'+(n+1),'#aec8d2',true)
      .block(move(centre,normal,-.004),[m.width,m.height,.008],X,v)
    carriage.block(move(centre,normal,-.021),[m.width+.032,m.height+.022,.028],X,v)
    for(const side of signs){
      const p=move(move(centre,X,side*(m.width+.014)/2),normal,-.019)
      const q:P=[side*.414,p[1],-.425]
      keys.tube(p,q,.021,.024)
      carriage.tube(q,[side*.414,.004,-.425],.023)
      if(n===4)anchors.tube(q,station(side*1.94),.021)
      else anchors.tube(q,[side*.51,-.486,-1.363],.021)
    }
  }
  relay.finish(c,gaiaScale)
}

function focalPlane(c:Context){
  const focal=new Part('focal-plane',[.15,-.53,-.84])
  const base=focal.add('SiC-plate','#657984',true)
  const bracket=focal.add('perimeter',alloy,true),back=focal.add('cold-fingers',gold,true)
  const frame=focal.add('chip-carriers','#162633',true)
  const guide=focal.add('bond-wires',warm,true)
  const electronics=focal.add('readout',carbon,true)
  const fronts=focal.add('covers',silver,true)
  const p=reference(focusOrigin,X,Y,Z)
  base.box(p(.011,0,-.025),[1.027,.465,.034])
  for(const sign of signs){
    bracket.box(p(.011,.226*sign,-.009),[1.049,.021,.023])
    bracket.box(p(.011+sign*.518,0,-.012),[.019,.431,.04])
    bracket.tube(p(.011+sign*.489,-.219,-.03),p(.011+sign*.489,.217,-.028),.017)
    back.box(p(.011,.232*sign,-.057),[1.039,.017,.078])
    for(let j=-9;j<10;j++)guide.tube(p(j*.053,sign*.225,.001),p(j*.053,sign*.225,.006),.005,.006,8)
  }
  const palette:Record<Instrument,string>={
    SM:'#9da5e1',AF:'#75c5bb',BP:'#55a9eb',RP:'#dd795d',RVS:'#dfae5d',BAM:'#b07da3',WFS:'#c6d4d6',
  }
  const layers=new Map<Instrument,Detail>()
  for(const chip of detectors){
    const {al,ac,turn,kind}=chip
    const origin=p(al/1000,ac/1000,0)
    const u:P=[cos(turn),sin(turn),0],v:P=[-u[1],u[0],0]
    const at=reference(origin,u,v,Z)
    let mask=layers.get(kind)
    if(!mask){
      mask=focal.add('CCD-'+kind,palette[kind],true,'CCD-'+kind)
      layers.set(kind,mask)
    }
    // One independent 45 × 58.98 mm imaging rectangle per chip. Merge
    // draw calls by detector function, retaining each set of 24 vertices.
    mask.block(at(0,0,-.001),[AL_SIZE/1000,AC_SIZE/1000,.002],u,v)
    frame.block(at(0,0,-.005),[.0477,.0601,.006],u,v)
    guide.block(at(.0231,0,-.0017),[.00061,.057,.0019],u,v)
    electronics.block(at(0,0,-.093),[.043,.055,.107],u,v)
    back.block(at(0,.023,-.091),[.039,.005,.104],u,v)
    fronts.block(at(0,0,-.147),[.035,.048,.006],u,v)
    guide.block(at(0,.017,-.151),[.024,.006,.003],u,v)
  }
  for(const [a,b] of [[.247,0],[.41,-.148]]){
    const w=a===.247?.045:.101
    bracket.box(p(a,b,-.005),[w,.069,.007])
    for(const j of signs)base.tube(p(a+j*w*.32,b,-.002),p(a+j*w*.32,b,.002),.007,.007,9)
  }
  focal.finish(c,gaiaScale)
}

export function buildGaia(c:Context) {
  service(c)
  shield(c)
  tent(c)
  bench(c)
  mirrorSet(c,1)
  mirrorSet(c,2)
  folding(c)
  focalPlane(c)
}
