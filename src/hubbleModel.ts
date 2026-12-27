import type {ModelBuilderContext as Context,Point3 as P} from './modelTypes'
import {Part,Detail,X,Y,Z,zero,signs,add,span,move,cross,unit,reference,type Profile} from './modelDetail'
import {buildHubblePayload,hubbleDisplayScale as scale} from './hubblePayload'

// HST after STS-125. Metric stations approximate Fig. 3 in Lallo (2012)
// using the SM4 media guide, chapter 5. No antenna or array telemetry.
// +Y = +V1. -X = +V3 (door side), -Z = +V2. See hubblePayload.ts.
const {PI,sin,cos,sqrt,max,abs}=Math,tau=2*PI,deg=PI/180
const silver='#c4d0cf',polish='#e1e8ea',nickel='#99aab3',iron='#5c7180',shade='#364653',dark='#1c2732',deep='#0b141d'
const gold='#deaf51',bronze='#a18150',white='#edf2ef'
const at=(r:number,h:number,a:number):P=>[r*cos(a),h,r*sin(a)]
const radial=(a:number):P=>at(1,0,a)
const tangent=(a:number):P=>at(1,0,a+PI/2)

// Faceted sheets are radial sectors. This avoids a stack of coincident
// shell skins and keeps an actual opening wherever an instrument looks out.
function sheet(m:Detail,r:number,low:number,high:number,left:number,right:number,n:number){
  for(let i=0;i<n;i++){
    const a=left+(right-left)*i/n,b=left+(right-left)*(i+1)/n
    m.face(at(r,low,a),at(r,high,a),at(r,high,b),at(r,low,b))
  }
}
function rail(m:Detail,a:number,r:number,low:number,high:number,depth=.098){
  m.cable([at(r,low,a),at(r+depth,low,a),at(r+depth,high,a),at(r,high,a)],.016,6)
}
function arcRail(m:Detail,a:number,b:number,r:number,h:number,n=5){
  const p=[at(r,h,a)]
  for(let i=0;i<=n;i++)p.push(at(r+.089,h,a+(b-a)*i/n))
  m.cable([...p,at(r,h,b)],.016,6)
}

function entrance(c:Context){
  const p=new Part('body',[0,.91,.24])
  const base=p.add('light-shield-lined-barrel',dark),lining=p.add('ten-internal-vanes',deep)
  const frames=p.add('external-ribs',silver),edges=p.add('rim-seals',shade)
  const joints=p.add('blanket-seams',iron),grips=p.add('crew-handrails',gold)
  const bright=p.add('reflective-trim',polish),rings=p.add('end-flanges',nickel)
  base.tube([0,6.6,0],[0,2.6,0],1.5,1.5,64,true)
  base.tube([0,2.6,0],[0,-1.4,0],1.469,1.469,64,true)
  for(let i=0;i<10;i++){
    const h=2.744+i*.403
    lining.tube([0,h-.016,0],[0,h+.016,0],1.512,1.295,56,true)
  }
  for(const h of [-1.39,2.6,6.551]){
    const r=h<0?1.466:1.495
    rings.band(h-.041,h+.049,r,1.576)
    edges.tube([0,h+.012,0],[0,h+.032,0],1.583,1.583,64,true)
  }
  // Alternating MLI sections, shallow corner tucks and tension seams give
  // the two cylindrical skins distinct lighting, without random textures.
  const panels=['#afbec6','#c0ccd3','#aabcc6','#cbd6da','#bac9d0'].map((v,i)=>p.add('blanket-'+i,v))
  const stations=[-1.4,-.36,.83,1.72,2.6,3.89,5.225,6.56]
  for(let j=0;j<stations.length-1;j++){
    const h0=stations[j],h1=stations[j+1],r=j<4?1.513:1.538
    for(let i=0;i<16;i++){
      const a=tau*i/16,b=tau*(i+1)/16
      const center=at(r+.023,(h0+h1)*.5+.18*sin(i*7+j*3),(a+b)/2+.061*sin(i*3-j))
      const panel=panels[(j*3+i*3+Math.floor(i/2))%panels.length]
      const corners=[at(r,h0,a),at(r,h1,a),at(r+.008,h1,(a+b)/2),at(r,h1,b),at(r,h0,b),at(r+.008,h0,(a+b)/2)]
      for(let k=0;k<corners.length;k++){
        const x=corners[k],y=corners[(k+1)%corners.length]
        const crease=move(span(span(x,y,.48),center,.173),radial((a+b)/2),.016*sin(i*7-j*4+k*9))
        panel.face(x,y,crease)
        panel.face(x,crease,center)
        panel.face(crease,y,center)
      }
      joints.tube(at(r,h0,a),at(r,h1,a),.008,.008,5)
    }
    frames.tube([0,h0-.023,0],[0,h0+.023,0],r+.028,r+.028,64,true)
    bright.tube([0,h0-.006,0],[0,h0+.006,0],r+.033,r+.033,64,true)
  }
  for(const s of signs){
    const a=s*PI/2
    for(const h of [-.58,1.88,4.175,5.646])rail(grips,a+.145,1.5,h,h+.55)
    for(let i=0;i<4;i++)arcRail(grips,i*PI/2+.22,i*PI/2+1.27,1.5,s<0?2.576:6.437)
    const q=(r:number,h:number)=>at(r,h,a)
    frames.tube(q(1.506,3.217),q(1.765,3.217),.123,.115,12)
    joints.tube(q(1.726,3.217),q(1.86,3.217),.072,.072,12)
  }
  // The four external magnetic torquers are on the forward shell. Two
  // RMS fixtures at the -V3 HGA support use schematic grapple targets.
  const bars=p.add('four-magnetic-torquers',shade),collars=p.add('torquer-clamps',nickel)
  for(let i=0;i<4;i++){
    const a=(i+.5)*PI/2
    bars.tube(at(1.594,-1.107,a),at(1.594,2.358,a),.06,.06,10)
    for(const y of [-1.017,.009,1.029,2.277]){
      collars.block(at(1.565,y,a),[.145,.087,.175],radial(a),Y)
      bright.tube(at(1.594,y-.023,a),at(1.594,y+.023,a),.086,.086,10)
    }
  }
  const target=p.add('grapple-targets',dark)
  for(const s of signs){
    const a=.344*s
    collars.tube(at(1.497,.016,a),at(1.683,.016,a),.21,.145,20)
    target.tube(at(1.66,.016,a),at(1.711,.016,a),.14,.14,24)
    frames.tube(at(1.697,.016,a),at(1.854,.016,a),.031,.053,10)
    for(let i=0;i<4;i++)bright.block(move(at(1.711,.016,a),i%2?tangent(a):Y,(i<2?1:-1)*.085),
      [.011,i%2?.013:.082,i%2?.082:.013],radial(a),Y)
  }
  p.finish(c,scale)

  const door=new Part('aperture-door',[-.76,.87,0])
  const angle=105*deg,u:P=[cos(angle),sin(angle),0],v:P=[-sin(angle),cos(angle),0]
  const hinge:P=[-1.527,6.657,0],q=reference(hinge,u,v,Z)
  const rim=door.add('rim',nickel),black=door.add('black-inner-face',deep)
  const skin=door.add('reflective-outer-face',white),braces=door.add('backbone',silver)
  const drive=door.add('hinge-drive',iron),clamp=door.add('hinge-pin',bronze)
  rim.tube(q(1.5,-.042,0),q(1.5,.042,0),1.5,1.5,64)
  black.tube(q(1.5,-.041,0),q(1.5,-.049,0),1.463,1.463,64)
  skin.tube(q(1.5,.041,0),q(1.5,.05,0),1.467,1.467,64)
  for(const s of signs){
    braces.block(q(.679,.073,s*.451),[1.377,.065,.075],u,v,Z)
    drive.tube(q(0,0,s*.277),q(0,0,s*.59),.114,.114,14)
    for(const t of signs)drive.block([-1.451,6.535,s*(.46+t*.108)],[.187,.341,.06],X,Y)
    rim.tube(q(0,0,s*.455),q(.42,0,s*.946),.039,.039,8)
    braces.tube(q(.603,.053,s*.991),q(2.512,.053,s*.991),.016,.016,6)
  }
  clamp.tube(q(0,0,-.67),q(0,0,.67),.071,.071,12)
  braces.block(q(2.986,0,0),[.117,.119,.196],u,v)
  door.finish(c,scale)
}

// Recessed star tracker windows are visible in NASA S125E007225. Their
// centre positions and elliptical outlines are a local fit to the photo.
// NTRS 19940031106, Fig. 1 and accompanying text give the nominal directions.
function starTrackers(c:Context,outer:Part){
  const plate=outer.add('fhst-window-panel',polish),edge=outer.add('fhst-aperture-rims',dark)
  const tracks=new Part('trackers',[.89,-.51,.23])
  const hood=tracks.add('internal-baffles',shade,true)
  const stops=tracks.add('knife-edges',dark,true),supports=tracks.add('supports',nickel,true)
  const vis=tracks.add('entrance-lenses','#4a899e',true)
  const r=2.15,top=-4.023,divider=-4.676,bot=-6.057
  for(const side of [0,...signs]){
    const a=side*.381,cy=side?-5.367:-4.335
    const dx=side?.116:.099,dy=side?.525:.211
    const da=side?.138:.139,dh=side?.687:.297
    const h0=side?bot:divider,h1=side?divider:top
    if(side){
      sheet(plate,r,h0,h1,side*PI/6,a+side*da,1)
      sheet(plate,r,h0,h1,0,a-side*da,4)
      sheet(plate,r,divider,top,side*.139,side*PI/6,6)
    }
    sheet(plate,r,h0,cy-dh,a-da,a+da,5)
    sheet(plate,r,cy+dh,h1,a-da,a+da,5)

    const q=at(r,cy,a),f:P=side?[sqrt(3/8),-sqrt(3/8),side*.5]:X
    const mount=move(q,f,side?-1.192:-.992)
    const u=cross(Y,f),v=cross(f,u)
    const tube=tracks.add(side===0?'normal-axis':side>0?'oblique-z-plus':'oblique-z-minus',deep,true)
    const pos=(h:number)=>move(mount,f,h)
    supports.tube([1.058,mount[1],mount[2]],mount,.146,.123,16)
    tube.tube(mount,pos(.25),.124,.13,24)
    vis.tube(pos(.242),pos(.257),.107,.106,24)
    stops.tube(pos(.248),pos(.409),.131,.139,24,true)
    const where=(i:number)=>{
      const t=tau*i/32,b=cos(t),h=sin(t),k=1/max(abs(b),abs(h))
      const slit=at(r,cy+h*dy,a+b*dx)
      // Project the tangent of each point on the lip back to an inner
      // circular stop. This keeps the flared shroud open along each ray.
      const start=pos(.407)
      const delta:P=[slit[0]-start[0],slit[1]-start[1],slit[2]-start[2]]
      const dot=(x:P)=>delta[0]*x[0]+delta[1]*x[1]+delta[2]*x[2]
      const tangent=unit(zero,add(move(zero,u,dot(u)),move(zero,v,dot(v))))
      return {slit,cap:at(r,cy+h*k*dh,a+b*k*da),ring:move(start,tangent,.137)}
    }
    for(let i=0;i<32;i++){
      const a=where(i),b=where(i+1)
      plate.face(a.slit,a.cap,b.cap,b.slit)
      hood.face(a.slit,b.slit,b.ring,a.ring)
      edge.tube(a.slit,b.slit,.023,.023,5)
      for(let k=1;k<=4;k++)stops.tube(span(a.slit,a.ring,k/5),span(b.slit,b.ring,k/5),.012,.012,5)
    }
  }
  tracks.finish(c,scale)
}

function aftShell(c:Context){
  const p=new Part('aft-shroud',[-.41,-.48,-1.19])
  const side=p.add('service-door-sheets','#a4b6bf'),face=p.add('axial-door-surface',nickel)
  const radialDoors=p.add('radial-hatches',silver),edges=p.add('door-perimeters',iron)
  const trim=p.add('silver-inlays',polish),liner=p.add('rib-bands',shade)
  const grips=p.add('eva-handrails',gold),fasten=p.add('crew-interface-latches',bronze)
  const A=PI/6,finish=-6.6,begin=-3.1
  for(let i=0;i<16;i++){
    const a=(i+.5)*PI/8,b=a+PI/8
    // Leave the -V3 radial position clear for the WFC3 radiator and
    // the three FHST ports. The -V3 lower longerons stay behind the skin.
    const lo=max(A,a),hi=Math.min(tau-A,b)
    if(hi>lo){
      sheet(i%4===0?face:side,2.15,-6.524,-4.023,lo,hi,5)
      sheet(radialDoors,2.15,-4.023,-3.146,lo,hi,5)
      for(let j=0;j<5;j++){
        const h=-6.157+.439*j
        sheet(trim,2.155,h-.005,h+.005,lo,hi,5)
      }
      edges.tube(at(2.147,-6.511,lo),at(2.147,-3.119,lo),.023,.023,6)
    }
    const outside=a>A&&a<tau-A
    if(outside){
      for(const y of [-4.911,-6.263])rail(grips,a,2.143,y,y+.648)
      for(const y of [-6.261,-4.326,-3.328])fasten.block(at(2.162,y,a+.048),[.061,.139,.054],radial(a),Y)
    }
  }
  sheet(face,2.15,-6.53,-6.057,-A,A,16)
  sheet(radialDoors,2.15,-3.178,-3.139,-.493,.493,14)
  for(const s of signs){
    sheet(radialDoors,2.15,-4.023,-3.138,s*.492,s*A,1)
    for(const y of [-3.157,-4.033])arcRail(grips,s*.098,s*.438,2.143,y)
    for(const y of [-4.976,-5.953])rail(grips,s*.527,2.131,y,y+.768)
  }
  starTrackers(c,p)
  for(const y of [-6.526,-4.028,-3.159]){
    liner.band(y-.042,y+.042,2.077,2.16)
    trim.tube([0,y-.009,0],[0,y+.009,0],2.178,2.178,80,true)
  }
  edges.band(begin-.051,begin,1.494,2.149)
  const back=p.add('aft-honeycomb-bulkhead',silver)
  back.disc(finish+.047,.094,2.15,80)
  const ribs=p.add('three-pin-support-beams',iron)
  for(let i=0;i<12;i++){
    const a=tau*i/12
    if(i%4===0)ribs.block(at(1.023,-6.606,a),[2.038,.087,.087],radial(a),Y)
    else edges.block(at(1.436,-6.603,a),[1.347,.025,.032],radial(a),Y)
    if(i%4!==0){
      fasten.tube(at(1.79,-6.592,a+.187),at(1.79,-6.633,a+.187),.089,.089,12)
      liner.tube(at(1.79,-6.624,a+.187),at(1.79,-6.647,a+.187),.065,.065,12)
    }
    if(i%4===2){
      edges.tube(at(1.516,-6.591,a),at(1.516,-6.65,a),.135,.135,16)
      trim.tube(at(1.516,-6.646,a),at(1.516,-6.674,a),.114,.114,16)
    }
  }
  p.finish(c,scale)

  // STS-125 Press Kit. Overall capture assembly, not a docking tunnel.
  const scm=new Part('scm',[0,-1.08,.21])
  const shell=scm.add('clamp-base',nickel),mating=scm.add('mating-ring',polish)
  const clamp=scm.add('three-sets-of-jaws',gold),brace=scm.add('support-webs',silver)
  const slots=scm.add('dark-insets',shade)
  const radius=36*.0254,h=finish-24*.0254
  shell.band(finish-.148,finish-.072,.647,radius)
  shell.band(h+.064,h+.135,.622,.779)
  mating.band(h,h+.078,.621,.813)
  slots.band(h+.061,h+.086,.801,.817)
  for(let i=0;i<12;i++){
    const a=tau*i/12
    brace.tube(at(.697,h+.132,a),at(.788,finish-.144,a+PI/12),.037,.037,8)
    brace.tube(at(.697,h+.132,a),at(.788,finish-.144,a-PI/12),.037,.037,8)
    if(i%4===0){
      shell.tube(at(.782,finish-.022,a),at(.782,finish-.172,a),.105,.105,12)
      for(const s of signs)clamp.block(at(.78,finish-.075,a+s*.146),[.193,.15,.049],radial(a),Y)
    }
    slots.block(at(.723,h+.002,a),[.066,.008,.048],radial(a),Y)
    if(i%4===2)clamp.block(at(.776,h+.046,a),[.112,.071,.127],radial(a),Y)
  }
  scm.finish(c,scale)
}

function equipment(c:Context){
  const p=new Part('equipment',[-.55,-.29,.88])
  const shell=p.add('ssm-cylinder',iron),rims=p.add('bulkhead-edges',silver)
  const doors=p.add('insulation-doors',silver),tiles=p.add('radiator-tiles','#adc0cc')
  const darkTiles=p.add('blue-insulation','#849bb1'),fittings=p.add('door-latches',nickel)
  const brackets=p.add('bay-frames',polish),grips=p.add('service-handrails',gold)
  const lugs=p.add('aft-trunnions',shade),wheel=p.add('raised-bay-panels',iron)
  shell.tube([0,-3.1,0],[0,-1.4,0],2.113,2.113,72,true)
  rims.band(-3.1,-3.033,1.465,2.15,64)
  rims.band(-1.472,-1.40,1.469,2.15,64)
  for(let i=0;i<6;i++){
    const a=i*PI/3
    shell.block(at(1.632,-2.724,a),[.429,.307,.257],radial(a),Y)
    fittings.block(at(1.914,-2.732,a),[.426,.273,.234],radial(a),Y)
  }
  // Ten numbered bays interrupted by two trunnion mounts, Fig. 5-6 and
  // section "Equipment Section". Plates and gaps are not measured widths.
  for(let i=0;i<12;i++){
    const bay=[8,9,10,0,1,2,3,4,0,5,6,7][i]
    const a=(i-5.5)*PI/6,u=radial(a),w=tangent(a)
    const q=reference(at(2.076,-2.253,a),u,Y,w)
    const r=bay===0?darkTiles:bay===9||bay===6?tiles:doors
    sheet(r,2.147,-3.028,-1.478,a-.254,a+.254,7)
    for(const s of signs){
      brackets.block(q(.011,0,s*.527),[.067,1.609,.042],u,Y,w)
      fittings.block(q(.049,s*.327,-.476),[.069,.143,.063],u,Y,w)
      if(bay!==0)arcRail(grips,a-.152,a+.152,2.134,s<0?-2.971:-1.532,3)
    }
    if(!bay){
      lugs.tube(q(.001,0,0),q(.209,0,0),.242,.186,10)
      brackets.tube(q(.193,0,0),q(.368,0,0),.086,.086,10)
      continue
    }
    const tile=[5,6,9].includes(bay)?darkTiles:tiles
    for(let j=0;j<4;j++){
      const b=a-.195+j*.13
      sheet(tile,2.157,-2.841,bay===2||bay===3?-2.153:-1.679,b-.061,b+.061,2)
    }
    for(const s of signs)brackets.block(q(.056,s*.579,0),[.091,.017,.81],u,Y,w)
    if(bay===6||bay===9){
      wheel.block(q(.128,0,0),[.202,.629,.592],u,Y,w)
      doors.block(q(.239,0,0),[.049,.557,.53],u,Y,w)
      grips.cable([q(.247,0,-.17),q(.316,0,-.17),q(.316,0,.17),q(.247,0,.17)],.016,6)
    }else if(bay===2||bay===3){
      brackets.block(q(.089,.292,0),[.058,.527,.801],u,Y,w)
      for(const s of signs)fittings.block(q(.128,.288,s*.241),[.025,.196,.246],u,Y,w)
    }
    rail(grips,a+.213,2.121,-2.526,-2.02)
  }

  // Secondary, semicircular equipment section on the -V3 side.
  const ota=p.add('ota-half-ring',nickel),plates=p.add('ota-bay-doors',silver)
  for(let i=0;i<9;i++){
    const a=(i-4)*PI/9,u=radial(a),w=tangent(a)
    const q=reference(at(1.762,-1.019,a),u,Y,w)
    ota.block(q(-.046,0,0),[.53,.758,.507],u,Y,w)
    plates.block(q(.219,0,0),[.043,.694,.569],u,Y,w)
    if(i!==1&&i!==7){
      fittings.block(q(.245,0,0),[.031,.428,.391],u,Y,w)
      grips.cable([q(.246,.137,-.097),q(.307,.137,-.097),q(.307,.137,.097),q(.246,.137,.097)],.012,6)
    }
  }
  p.finish(c,scale)
}

function arrays(c:Context){
  const p=new Part('solar',[.04,.49,1.28]),y=-1.99
  const gimbal=p.add('dual-drive-masts',shade),metal=p.add('array-yokes',silver)
  const brace=p.add('drive-braces',nickel),grip=p.add('harness',gold)
  const line=p.add('gold-collector-strips','#cfaa66'),joint=p.add('cell-interconnects','#6185a5')
  const frames=p.add('lithium-aluminium-frames',polish),back=p.add('blanket-backs','#314359')
  const hinge=p.add('panel-hinges',bronze)
  for(const s of signs){
    const q=(x:number,h:number,z:number):P=>[x,y+h,s*z]
    const mast=(r:number)=>q(0,0,r)
    gimbal.tube(mast(2.012),mast(2.411),.246,.216,16)
    metal.tube(mast(2.399),mast(3.42),.128,.102,16)
    gimbal.tube(mast(2.525),mast(2.876),.165,.154,16)
    for(const z of [2.349,2.412,2.569,2.747,2.87,3.136,3.284])brace.tube(mast(z-.023),mast(z+.023),.191,.191,12)
    grip.cable([q(-.082,0,2.204),q(-.208,0,2.478),q(-.179,0,2.949),q(-.128,0,3.404)],.029,8)
    const base=3.344
    metal.box(q(0,0,base+1.3),[.129,.133,2.639])
    for(const sign of signs){
      brace.cable([q(.112,0,2.983),q(.086,sign*.114,base+.093),q(.006,sign*.114,base+1.19),
        q(.086,sign*.114,base+2.497),q(.026,0,base+2.593)],.027,8)
      brace.tube(q(.008,0,base+.314),q(.018,sign*.658,base+.02),.039,.039,8)
      for(let half=0;half<2;half++){
        const u0=.118,u1=3.55,w0=base+half*1.314,w1=w0+1.286
        const n=(x:number,u:number,w:number)=>q(x,sign*u,w)
        const pv=p.add('panel-'+s+'-'+sign+'-'+half,half?'#204373':'#193762',false,'photovoltaic-panel')
        const mid=(x:number)=>n(x,(u0+u1)/2,(w0+w1)/2)
        pv.box(mid(-.017),[.024,u1-u0,w1-w0])
        back.box(mid(.012),[.034,u1-u0,w1-w0])
        for(const u of [u0+.016,u1-.016])frames.box(n(0,u,(w0+w1)/2),[.078,.032,w1-w0])
        for(const w of [w0+.016,w1-.016])frames.box(n(0,(u0+u1)/2,w),[.078,u1-u0-.064,.032])
        const grid=(d:Detail,u:number,w:number,du:number,dw:number,x=-.0293)=>{
          d.face(n(x,u,w),n(x,u+du,w),n(x,u+du,w+dw),n(x,u,w+dw))
        }
        for(let i=1;i<32;i++){
          const u=u0+.038+(u1-u0-.076)*i/32
          grid(i%8?joint:line,u-.003,w0+.032,i%8?.006:.01,w1-w0-.064)
        }
        for(let i=1;i<12;i++){
          const w=w0+.038+(w1-w0-.076)*i/12
          grid(i%4?joint:line,u0+.032,w-.003,u1-u0-.064,i%4?.006:.013,-.0298)
        }
        for(let j=1;j<4;j++)brace.box(n(.031,u0+j*(u1-u0)/4,(w0+w1)/2),[.027,.029,w1-w0-.044])
        for(const w of [w0+.112,w1-.112]){
          hinge.tube(n(0,.077,w-.063),n(0,.077,w+.063),.058,.058,10)
          metal.box(n(0,.115,w),[.085,.143,.074])
        }
        for(const u of [.68,2.88])hinge.box(n(0,u,base+1.3),[.085,.134,.103])
      }
    }
  }
  p.finish(c,scale)
}

function antennas(c:Context){
  const p=new Part('antenna',[1.021,.38,.18])
  const shaft=p.add('mast-tubes',silver),yoke=p.add('hga-gimbals',iron)
  const brace=p.add('gimbal-crossbars',nickel),rim=p.add('dish-rims',polish)
  const front=p.add('parabolic-reflectors','#b3c1c8'),rear=p.add('dish-backs',shade)
  const feeds=p.add('feed-horns',bronze)
  for(const s of signs){
    const a=(x:number):P=>[x*s,-.289,0]
    yoke.box(a(1.633),[.342,.496,.438])
    shaft.tube(a(1.791),a(5.146),.058,.058,10)
    brace.tube(a(1.726),a(2.083),.105,.098,12)
    for(let i=0;i<6;i++)brace.tube(a(2.337+i*.49),a(2.373+i*.49),.077,.077,10)
    const pos=a(5.471),axis=unit(zero,[s,.19,-.28*s])
    for(const x of signs){
      yoke.tube(a(5.037),move(a(5.312),Z,x*.147),.043,.043,10)
      yoke.tube(move(a(5.312),Z,x*.147),move(pos,axis,-.076),.043,.049,10)
    }
    brace.tube(move(a(5.312),Z,-.192),move(a(5.312),Z,.192),.082,.082,14)
    yoke.tube(move(pos,axis,-.126),pos,.133,.168,16)
    const profile:Profile=[]
    for(let i=0;i<=8;i++)profile.push([.627*i/8,.139*(i/8)**2])
    rear.lathe(profile.map(([r,h])=>[r,h-.035]),pos,axis,32)
    front.lathe([...profile].reverse(),pos,axis,32)
    rim.lathe([[.601,.125],[.637,.141],[.637,.103],[.608,.094]],pos,axis,32)
    shaft.tube(move(pos,axis,-.041),move(pos,axis,.486),.023,.018,10)
    feeds.tube(move(pos,axis,.416),move(pos,axis,.49),.084,.035,12)
  }
  const lga=p.add('forward-aft-lga',white)
  for(const s of signs){
    const q=(x:number,h:number)=>at(x,s*h,s>0?.856:2.486)
    yoke.tube(q(s>0?1.493:1.984,6.398),q(s>0?1.714:2.282,6.398),.066,.066,12)
    const r=s>0?1.67:2.24
    shaft.tube(q(r,6.349),q(r,6.871),.038,.038,10)
    lga.tube(q(r,6.685),q(r,6.914),.097,.062,14)
    lga.tube(q(r,6.913),q(r,6.993),.062,.011,14)
  }
  p.finish(c,scale)
}

export function buildHubble(c:Context){
  entrance(c)
  equipment(c)
  aftShell(c)
  buildHubblePayload(c)
  arrays(c)
  antennas(c)
}
