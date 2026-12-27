import * as T from 'three'
import { Part, col, cross, move, reference, signs, X, Y, Z, type Detail, type Profile } from './modelDetail'
import type { ModelBuilderContext as Context, Point3 as P } from './modelTypes'
import { mexReference as ref } from './marsExpressReference'

// MEX_SPACECRAFT metres from the launch interface. The display permutes
// (Xb,Yb,Zb) to (Yb,Zb,Xb). FK/CK resolve the wing sides and boresights.
// See public/repro/mex_structure.py for conflicts with the draft SPK/DSK.
export const mexScale = .24
const {pins,sight}=ref
const navy='#273746', black='#151e26', shield='#484e55', titanium='#9da9ac'
const silver='#cad3d3', gold='#bd8a44', honey='#dfb163', bronze='#81572f'
const frost='#d7d8c8', glass='#497993', copper='#bb7049', wire='#e6cea1'
const {PI,cos,sin}=Math
const pt=(x:number,y:number,z:number):P=>[y,z,x]
const map=(a:readonly number[])=>pt(a[0],a[1],a[2])
const anchor=(k:keyof typeof pins)=>map(pins[k])
const look=(k:keyof typeof sight)=>map(sight[k])
const cylinder=(d:Detail,p:P,v:P,a:number,b:number,r:number,n=24)=>{
  d.tube(move(p,v,a),move(p,v,b),r,r,n)
}
function collar(d:Detail,p:P,v:P,a:number,b:number,inner:number,outer:number,n=24) {
  d.lathe([[outer,a],[outer,b],[inner,b],[inner,a],[outer,a]],p,v,n)
}
const pin=(p:P,u:P,v:P,r:number,t:number)=>move(move(p,u,r*cos(t)),v,r*sin(t))

function shell(c:Context) {
  const part=new Part('bus',[-.36,-.18,-.72])
  const steel=part.add('edge-rails',titanium)
  const core=part.add('internal-rails',titanium,true)
  const casework=part.add('panels',navy)
  const blanket=part.add('thermal-blanket',shield)
  const seam=part.add('foil-seams',gold)
  const goldLeaf=part.add('patches',honey)
  const radiator=part.add('radiator',frost)
  const skin=part.add('attachment-bolts',silver)
  const [a,b,h]=pins.top, [d,,low]=pins.base
  // Two end frames and the sides of the platform. The SPK gives eight
  // approximate structural corners, not the insulated outer envelope.
  for(const sx of signs) {
    for(const sy of signs) {
      const base=pt(sx*d,sy*b,low), top=pt(sx*a,sy*b,h)
      steel.tube(base,top,.025,.025,8)
      core.tube(pt(sx*.682,sy*.762,.237),pt(sx*.682,sy*.762,h),.024,.024,8)
      for(const [z,w] of [[low,d],[h,a]]) {
        const q=pt(sx*w,sy*b,z)
        steel.tube(q,pt(0,sy*b,z),.024,.024,8)
        if(z===h&&sx>0) {
          // Carry the top rail around the spectrometer apertures.
          steel.cable([q,pt(.873,sy*b,z),pt(.873,0,z)],.015,8)
        } else steel.tube(q,pt(sx*w,0,z),.024,.024,8)
      }
    }
    const sy=sx
    const ring:P[]=[pt(-d,sy*.833,low),pt(d,sy*.833,low),pt(a,sy*.833,h),pt(-a,sy*.833,h)]
    casework.plate(ring,pt(0,sy*.018,0))
    for(let row=0;row<3;row++)for(let j=0;j<3;j++){
      const z0=.266+row*.45,z1=z0+.43
      const u0=(j-1.5)*.45,u1=u0+.438
      const face=(x:number,z:number,depth=.853)=>pt(x,sy*depth,z)
      const v=[face(u0,z0),face(u1,z0),face(u1,z1),face(u0,z1)]
      const hub=face(.44*u0+.56*u1,.54*z0+.46*z1,.865)
      for(let i=0;i<4;i++)blanket.face(v[i],v[(i+1)%4],hub)
      seam.cable([v[0],v[1],v[2],v[3],v[0]],.005)
      for(const x of [u0+.019,u1-.019])skin.tube(face(x,z0+.02,.85),face(x,z0+.02,.867),.008,.008,6)
    }
    const face=[pt(sx*d,-b,low),pt(sx*d,b,low),pt(sx*a,b,h),pt(sx*a,-b,h)]
    casework.plate(face,pt(-sx*.027,0,0))
    for(const [j,loc] of [-.61,-.20,.21,.62].entries()) {
      const u=pt(sx*.783,loc,.96),axis=pt(-sx*(d-a),0,h-low)
      const vert=new T.Vector3(...axis).normalize().toArray()
      const outward=cross(X,vert)
      const base=move(u,outward,sx*.009)
      const panel=sx>0 && j>=2?radiator:blanket
      panel.block(base,[.38,1.27,.017],X,vert,outward)
      for(const t of [-.625,0,.625])seam.block(move(base,vert,t),[.385,.013,.026],X,vert,outward)
      if(panel===radiator)for(let k=0;k<10;k++)
        steel.block(move(move(base,vert,-.565+.124*k),outward,.009),[.377,.006,.005],X,vert,outward)
      else for(const [x,y] of [[-.154,.542],[.13,-.484],[.005,.11]]) {
        const q=move(move(base,X,x),vert,y)
        goldLeaf.block(q,[.048,.08,.023],X,vert,outward)
      }
    }
  }
  // Deck apertures on the +Xb side. Leave room for HRSC, SRC and the
  // various spectrometers instead of capping their light paths with a plate.
  const deck=part.add('science-deck','#827151')
  const tile=(x:number,end:number,y:number,to:number)=>{
    deck.box(pt((x+end)/2,(y+to)/2,1.637),pt(end-x,to-y,.027))
  }
  tile(-.803,.346,-.844,.844)
  tile(.346,.864,-.844,-.806)
  tile(.346,.864,-.574,-.482)
  tile(.346,.864,-.13,.033)
  tile(.346,.864,.412,.519)
  tile(.346,.864,.812,.844)
  tile(.346,.50,-.806,-.574)
  tile(.346,.511,-.482,-.13)
  tile(.346,.503,.033,.412)
  tile(.825,.864,-.574,.519)
  tile(.642,.864,.519,.812)
  for(const j of [-.827,-.514,-.076,.426,.827])seam.box(pt(.610,j,1.65),pt(.492,.016,.019))
  for(const j of [-.715,-.333,.314])goldLeaf.box(pt(j,0,1.647),pt(.022,1.647,.018))
  for(const s of signs){
    const hi=pt(.843,s*.817,1.635)
    steel.tube(pt(.733,s*.815,1.424),hi,.013,.013,8)
    steel.tube(pt(.731,s*.619,1.479),hi,.013,.013,8)
  }
  core.box(pt(0,0,.225),pt(1.674,1.679,.034))
  core.box(pt(0,0,1.151),pt(1.429,1.607,.026))
  for(const side of signs) {
    core.box(pt(side*.577,0,1.333),pt(.017,1.54,.351))
    core.box(pt(side*.629,0,.679),pt(.036,1.518,.855))
    for(let i=0;i<3;i++) {
      const q=pt(side*.528,-.53+.53*i,.642)
      part.add('power-units','#75818b',true).box(q,pt(.168,.452,.656))
      for(let j=0;j<5;j++)part.add('avionics-fins',gold,true).box(move(q,Y,-.254+j*.123),pt(.179,.45,.02))
    }
  }
  // The empty Beagle 2 mounting footprint remains on the deck.
  const lander=part.add('separation-ring',silver)
  collar(lander,[0,1.65,0],Y,-.019,.017,.267,.297,60)
  collar(seam,[0,1.65,0],Y,.012,.028,.208,.223,48)
  for(let i=0;i<12;i++){
    const p=pin([0,1.65,0],X,Z,.238,PI*i/6)
    skin.box(p,[.034,.048,.104],-PI*i/6+PI/2)
  }
  part.finish(c,mexScale)
}

function propulsion(c:Context) {
  const part=new Part('propulsion',[.16,-1.26,.28])
  const core=part.add('mount',titanium)
  const sleeve=part.add('thrust-cone',shield)
  const foil=part.add('shrouds',honey)
  const main=part.add('400N-bell','#654b3d')
  const lip=part.add('bell-lips',silver)
  const rcs=part.add('10N-jets',navy)
  const copperLine=part.add('feed-lines',copper)
  collar(core,[0,0,0],Y,0,.216,.486,.533,64)
  collar(lip,[0,0,0],Y,0,.02,.48,.546,64)
  sleeve.lathe([[.204,.058],[.498,.155],[.498,.211],[.455,.212],[.16,.086],[.204,.058]],[0,0,0],Y,64)
  for(const sx of signs)for(const sy of signs) {
    const foot=pt(sx*.786,sy*.797,.134)
    foil.box(foot,pt(.152,.146,.164))
    core.tube(pt(sx*.71,sy*.707,.198),pt(sx*.826,sy*.84,.079),.056,.056,10)
    for(const side of signs){
      const p=pt(sx*(.786+.029*side),sy*(.797+.031*side),.054)
      cylinder(foil,p,Y,-.034,.026,.032,12)
      rcs.lathe([[.018,.002],[.012,-.045],[.023,-.137],[.017,-.136],[.007,-.044],[.018,.002]],p,Y,14)
      collar(lip,p,Y,-.138,-.129,.018,.024,14)
      copperLine.cable([p,move(p,Y,.113),pt(sx*.477,sy*.401,.168),pt(sx*.355,sy*.291,.185)],.006)
    }
    core.tube(pt(sx*.332,sy*.333,.217),pt(sx*.31,sy*.31,.028),.035,.035,12)
  }
  main.lathe([[.133,-.228],[.112,-.176],[.078,-.098],[.047,-.02],[.033,.044],[.056,.084],
    [.055,.179],[.027,.16],[.023,.046],[.041,-.024],[.071,-.102],[.104,-.18],[.126,-.228],[.133,-.228]],[0,0,0],Y,48)
  collar(lip,[0,0,0],Y,-.229,-.216,.126,.136,48)
  for(const z of [.075,.137,.161])cylinder(core,[0,0,0],Y,z,z+.012,.062)
  cylinder(core,[0,0,0],Y,.16,.22,.08)
  for(let i=0;i<8;i++) {
    const t=PI*i/4
    core.tube(pin([0,.119,0],X,Z,.055,t),pin([0,.074,0],X,Z,.212,t),.012,.012,8)
  }
  part.finish(c,mexScale)
  const tank=new Part('tanks',[-.59,-1.14,.33])
  const metal=tank.add('equivalent-volume',titanium,true)
  const girth=tank.add('retainers',gold,true)
  const line=tank.add('pipework',copper,true)
  // Equivalent volumes for the published 270 litre tanks. Locations
  // and plumbing are illustrative, not inferred flight tank internals.
  const r=(3*.270/(4*PI))**(1/3)
  for(const sign of signs) {
    const p=pt(0,sign*.411,.684)
    metal.put(new T.SphereGeometry(r,32,20),p)
    collar(girth,p,Y,-.017,.017,r-.003,r+.007,40)
    for(const k of signs)cylinder(girth,p,Y,k*(r-.008),k*.456,.068)
    line.cable([move(p,Y,-r),move(p,Y,-.492),pt(0,sign*.166,.144),pt(0,sign*.067,.147)],.014)
  }
  tank.finish(c,mexScale)
}

function attitude(c:Context) {
  const part=new Part('adcs',[.56,-.85,.95])
  const frame=part.add('star-brackets',bronze)
  const cut=part.add('star-tracker-shades',navy)
  const lens=part.add('star-trackers',glass)
  const rim=part.add('star-tracker-rims',titanium)
  for(const name of ['starA','starB'] as const){
    const p=anchor(name),v=look(name)
    frame.box(p,pt(.19,.211,.147))
    collar(cut,p,v,.034,.314,.099,.11)
    collar(rim,p,v,.28,.315,.098,.113)
    collar(rim,p,v,.12,.138,.098,.116)
    cylinder(lens,p,v,.135,.15,.1)
    frame.tube(pt(.793,p[0],.474),move(move(p,v,.227),cross(X,v),.111),.021,.021,8)
  }
  const wheels=part.add('four-reaction-wheels','#74848f',true)
  const hub=part.add('wheel-hubs',honey,true)
  for(const sx of signs)for(const sy of signs){
    const p=pt(sx*.214,sy*.205,1.218)
    cylinder(wheels,p,Y,-.061,.059,.157)
    cylinder(hub,p,Y,-.066,.082,.061)
    collar(hub,p,Y,.043,.067,.137,.159)
  }
  part.finish(c,mexScale)
}
// Solar and RF equipment

function solar(c:Context) {
  const part=new Part('solar',[1.38,.58,-.75])
  const gimbal=part.add('two-drive-roots',titanium)
  const axle=part.add('drive-clamps',bronze)
  const fork=part.add('yoke',frost)
  const wireway=part.add('yoke-cable',gold)
  const frames=part.add('panel-envelopes','#9aaab0')
  const edge=part.add('rails',silver)
  const hinge=part.add('hinges',honey)
  const substrate=part.add('substrate',navy)
  const cells=[part.add('cell-strings','#20487a'),part.add('cell-strings-alt','#315589')]
  const leads=part.add('current-buses','#95a8ba')
  const back=part.add('backsheets','#655340')
  const stiff=part.add('back-ribs','#c29762')
  for(const side of ref.wings){
    const origin=map(side.root), u=map(col(side.localToBody,0))
    const v=map(col(side.localToBody,1)), w=map(col(side.localToBody,2))
    const at=reference(origin,u,v,w)
    function box(d:Detail,x:number,y:number,z:number,l:number,b:number,h:number) {
      d.block(at(x,y,z),[l,b,h],u,v,w)
    }
    cylinder(gimbal,origin,v,-.087,.087,.156)
    cylinder(axle,origin,v,.051,.126,.117)
    cylinder(gimbal,origin,v,.126,.282,.061)
    box(fork,0,.258,0,.174,.119,.035)
    for(const k of signs){
      fork.tube(at(k*.068,.294,0),at(k*.195,.689,0),.024,.024,8)
      axle.tube(at(k*.194,.667,0),at(k*.194,.774,0),.03,.03,10)
      fork.tube(at(k*.18,.758,0),at(k*.89,1.546,0),.023,.023,8)
      wireway.cable([at(k*.03,.064,.046),at(k*.073,.256,.036),at(k*.199,.695,.022),
        at(k*.199,.772,.018),at(k*.876,1.524,.015),at(k*.878,1.647,.017)],.012)
    }
    box(fork,0,.768,0,1.311,.042,.026)
    box(fork,0,1.552,0,1.815,.043,.026)
    for(const k of signs) {
      const profile=[at(k*.63,.747,-.005),at(k*.675,.747,-.005),at(k*.924,1.403,-.005),
        at(k*.924,1.572,-.005),at(k*.864,1.572,-.005),at(k*.864,1.416,-.005)]
      fork.plate([profile[0],profile[1],profile[2],profile[5]],move([0,0,0],w,.021))
      fork.plate([profile[5],profile[2],profile[3],profile[4]],move([0,0,0],w,.021))
      fork.tube(at(0,.757,0),at(k*.33,1.557,0),.018,.018,8)
    }
    for(const [j,[a,b]] of side.boards.entries()) {
      const x=(a[0]+b[0])/2, y=(a[1]+b[1])/2
      const l=b[0]-a[0], h=b[1]-a[1], width=l-.072, length=h-.064
      box(frames,x,y,(a[2]+b[2])/2,l,h,b[2]-a[2])
      box(substrate,x,y,b[2]+.001,width+.018,length+.02,.002)
      // Tiled blue areas are illustrative cell groups, not a cell census.
      for(let m=0;m<10;m++)for(let k=0;k<4;k++) {
        const cx=x+((m+.5)/10-.5)*width, cy=y+((k+.5)/4-.5)*length
        box(cells[(j+m+Math.floor(k/2))%2],cx,cy,b[2]+.0026,width/10-.008,length/4-.007,.0015)
      }
      for(let k=0;k<20;k++)box(leads,x+((k+.5)/20-.5)*width,y,b[2]+.0036,.0026,length-.004,.0007)
      box(back,x,y,a[2]-.001,l-.04,h-.04,.002)
      for(let k=0;k<4;k++)box(stiff,x+((k+.5)/4-.5)*l,y,a[2]-.002,.018,h-.032,.004)
      for(const sign of signs) {
        const hx=x+sign*(l/2-.026), py=j?side.boards[j-1][1][1]:1.57
        box(edge,x+sign*(l/2-.01),y,b[2]+.002,.016,h,.004)
        box(hinge,hx,(a[1]+py)*.5,.002,.054,a[1]-py+.063,.022)
        hinge.tube(at(hx-.055,(a[1]+py)*.5,.013),at(hx+.055,(a[1]+py)*.5,.013),.022,.022,10)
        box(stiff,x,y+sign*(h/2-.035),a[2]-.002,l-.012,.021,.006)
      }
    }
  }
  part.finish(c,mexScale)
}

function communications(c:Context) {
  const part=new Part('hga',[-.21,.58,-1.32])
  const p=anchor('hga'), axis=look('hga')
  const a=cross(Y,axis), b=cross(axis,a)
  const frame=part.add('standoffs',titanium)
  const under=part.add('rear-face','#aa814e')
  const skin=part.add('reflector','#4d535b')
  const rim=part.add('outer-hoop',honey)
  const strut=part.add('tripod','#c1c7c6')
  const feed=part.add('feed-horn',gold)
  const sub=part.add('secondary-reflector',silver)
  const shade=part.add('feed-mouth',black)
  const curve=(r:number)=>.236*(r/.825)**2
  const shape:Profile=Array.from({length:15},(_,j)=>{
    const r=.078+(.815-.078)*j/14
    return [r,curve(r)]
  })
  skin.lathe(shape,p,axis,64)
  under.lathe(shape.map(([r,z]):[number,number]=>[r,z-.022]).reverse(),p,axis,64)
  collar(rim,p,axis,.204,.241,.808,.825,72)
  cylinder(frame,p,axis,-.252,-.018,.165)
  cylinder(feed,p,axis,-.028,.071,.083)
  feed.tube(move(p,axis,.065),move(p,axis,.182),.06,.112,32,true)
  collar(feed,p,axis,.176,.19,.098,.116,32)
  cylinder(shade,p,axis,.173,.178,.105,32)
  sub.lathe([[0,.447],[.071,.462],[.135,.478],[.134,.494],[.056,.484],[0,.484]],p,axis,40)
  for(let j=0;j<12;j++){
    const t=PI*j/6
    const q=(r:number,z:number)=>pin(move(p,axis,z),a,b,r,t)
    // A straight chord would punch through the RF surface.
    const support=Array.from({length:9},(_,i)=>{
      const r=.133+.635*i/8
      return q(r,curve(r)-.032)
    })
    frame.cable(support,.012,8)
    if(j%4===0){
      strut.tube(q(.72,curve(.72)),q(.107,.475),.012,.012,10)
      cylinder(rim,q(.72,curve(.72)),axis,-.026,.016,.03,12)
    }
    if(j%3===0)frame.tube(q(.52,curve(.52)-.032),q(.327,-.207),.019,.019,8)
  }
  part.finish(c,mexScale)
  const relay=new Part('relay',[-.38,.77,-.86])
  const patch=relay.add('MELACOM',frost)
  const rail=relay.add('rings','#817e70')
  const beam=relay.add('low-gain-masts',titanium)
  const wafer=relay.add('low-gain-heads',gold)
  for(const s of signs) {
    const p=pt(0,s*.563,1.65)
    cylinder(rail,p,look('relay'),-.015,.016,.251,48)
    cylinder(patch,p,look('relay'),.014,.024,.237,48)
    collar(rail,p,look('relay'),.017,.025,.101,.109,32)
    for(let i=0;i<8;i++)cylinder(rail,pin(p,X,Z,.209,i*PI/4),Y,.021,.028,.008,8)
    const mast=anchor(s===1?'lga1':'lga2'),axis:P=[0,s,0]
    cylinder(beam,mast,axis,-.269,.063,.015)
    cylinder(wafer,mast,axis,-.005,.031,.044)
    cylinder(beam,mast,axis,.03,.137,.012)
    cylinder(wafer,mast,axis,.131,.15,.033)
    cylinder(beam,mast,axis,-.266,-.224,.054)
  }
  relay.finish(c,mexScale)
}
// Radar, cameras and spectrometers

function radar(c:Context) {
  // The launch container remains with the orbiter. Omit the doors'
  // articulation and the material inside rather than guessing a latch state.
  const box=new Part('radar-box',[.98,-.27,.2])
  const frame=box.add('mount',bronze)
  const panel=box.add('container',honey)
  const joints=box.add('hinges',titanium)
  const dark=box.add('access-panels',shield)
  frame.box(pt(0,.856,.401),pt(1.552,.066,.186))
  for(const t of [-.697,-.315,.315,.697]){
    frame.box(pt(t,.897,.424),pt(.054,.157,.196))
    joints.tube(pt(t,.919,.291),pt(t,.919,.521),.012,.012,10)
  }
  for(let j=0;j<3;j++){
    panel.box(pt(0,.916,.346+.066*j),pt(j===2?1.37:1.538,.089,.058))
    dark.box(pt(0,.961,.346+.066*j),pt(j===2?1.32:1.49,.006,.033))
    for(const s of signs)joints.tube(pt(s*.283,.968,.365+.066*j),pt(s*.396,.968,.365+.066*j),.011,.011,8)
  }
  box.finish(c,mexScale)
  const pair=new Part('marsis-dipole',[.2,.25,1.28])
  const hinge=pair.add('tape-hinges',bronze)
  const metal=pair.add('rod-ferrules',silver)
  for(const name of ['A','B'] as const) {
    const q=anchor(name==='A'?'boomA':'boomB'),v=pt(Math.sign(q[2]),0,0)
    cylinder(metal,q,v,.038,.149,.026)
    // A representative joint every 1/13 of the deployed length. No
    // stiffness, thermal deformation or deployment kinetics are implied.
    for(let j=1;j<13;j++){
      const a=20*j/13
      collar(hinge,q,v,a-.029,a+.029,.018,.0207,12)
    }
  }
  const g=pair.finish(c,mexScale)
  for(const [a,b] of [['boomA','endA'],['boomB','endB']] as const)
    c.detailRod(g,anchor(a),anchor(b),.019,'#dfd1a9',true).name='MARSIS-20m-arm'
  const mono=new Part('marsis-monopole',[.65,-1.21,-.2])
  const foot=pt(-.676,.895,.35)
  cylinder(mono.add('release',titanium),foot,Y,-.109,-.024,.025)
  const straps=mono.add('hinges',bronze)
  for(let j=1;j<=5;j++)collar(straps,foot,Y,-j*1.3-.019,-j*1.3+.019,.0095,.011,10)
  c.detailRod(mono.finish(c,mexScale),foot,move(foot,Y,-7),.01,'#dfd7be',true).name='MARSIS-7m-arm'
}

function hrsc(c:Context) {
  // Camera envelope 515 × 300 × 260 mm, from HRSC paper, Table 1.
  // The shared electronics, mechanical flanges, barrel and baffle depths
  // are illustrative. Keep the rectangular scanner and round SRC separate.
  const p=anchor('hrsc')
  const a=map(col(ref.hrsc,0)), b=map(col(ref.hrsc,1)), w=map(col(ref.hrsc,2))
  const at=reference(p,a,b,w)
  const camera=new Part('hrsc',[.55,1.26,.75])
  const shell=camera.add('camera-case','#baa97e')
  const line=camera.add('retainers',silver)
  const shade=camera.add('rectangular-baffle','#263543')
  const lip=camera.add('stops',black)
  const glassCell=camera.add('lens-cell',shield)
  const cabling=camera.add('thermal-conduit',wire)
  const block=(d:Detail,x:number,y:number,z:number,l:number,k:number,h:number)=>d.block(at(x,y,z),[l,k,h],a,b,w)
  block(shell,-.061,0,-.209,.254,.287,.08)
  block(line,-.06,0,-.251,.26,.3,.013)
  block(line,-.061,0,-.165,.257,.298,.009)
  for(const s of signs) {
    block(shell,.001,s*.088,-.077,.127,.013,.175)
    block(shell,.001,s*.129,-.078,.134,.038,.162)
    block(shell,s*.054,0,-.074,.01,.167,.177)
    block(line,.003,s*.093,-.04,.122,.012,.034)
    block(line,-.18,s*.078,-.052,.014,.019,.214)
    block(line,-.111,s*.08,.035,.148,.014,.016)
    block(shade,s*.051,0,.135,.011,.226,.242)
    block(shade,0,s*.108,.135,.102,.009,.242)
    block(line,s*.054,0,.251,.008,.231,.012)
    block(line,0,s*.111,.251,.108,.009,.012)
    for(let j=0;j<6;j++) {
      const z=.056+j*.034
      block(lip,s*.044,0,z,.005,.205,.004)
      block(lip,0,s*.102,z,.089,.006,.004)
    }
    for(const t of signs)cylinder(line,at(s*.054,t*.111,.251),w,-.005,.006,.003,8)
    cabling.cable([at(.055,s*.133,-.208),at(.066,s*.149,-.179),at(.061,s*.133,-.029),at(.048,s*.101,.011)],.006)
  }
  block(glassCell,0,0,0,.099,.168,.008)
  cylinder(glassCell,p,w,.003,.0155,.023,32)
  collar(glassCell,p,w,.003,.022,.0185,.033,32)
  collar(line,p,w,.017,.023,.0192,.028,32)
  const group=camera.finish(c,mexScale)
  const optic=c.cylinder(group,.175/(2*5.6),.003,at(0,0,.017),glass,undefined,true)
  optic.name='HRSC-aperture'
  optic.quaternion.setFromUnitVectors(new T.Vector3(...Y),new T.Vector3(...look('hrsc')).normalize())

  const src=new Part('hrsc-src',[.67,1.13,.32])
  const q=pt(.423,.669,1.4246),v=look('src')
  const tube=src.add('tube',navy)
  const bracket=src.add('brackets',silver)
  const corrector=src.add('corrector','#6a9aaa')
  const dark=src.add('secondary',black)
  cylinder(tube,q,v,-.177,.094,.062)
  collar(tube,q,v,.087,.251,.055,.063,42)
  for(const z of [-.147,-.037,.067,.238])collar(bracket,q,v,z,z+.012,.061,.065,40)
  cylinder(corrector,q,v,.211,.219,.056,48)
  cylinder(dark,q,v,.219,.224,.018,32)
  collar(dark,q,v,.226,.231,.052,.056,40)
  for(const s of signs)bracket.tube(move(q,v,.067),at(-.083,s*.088,-.158),.008,.008,8)
  src.finish(c,mexScale)

  const bank=new Part('hrsc-ccd',[-.48,.81,.54])
  const frame=bank.add('focal-plane','#32524f',true)
  const plate=bank.add('three-plates',titanium,true)
  const trace=bank.add('bonds',gold,true)
  block(frame,0,0,-.163,.092,.158,.007)
  for(const start of [0,3,6]){
    const y=-(ref.ccd[start][1]+ref.ccd[start+2][1])/2
    block(plate,0,y,-.159,.056,.033,.002)
  }
  const tones=['#333e44','#b44e37','#43505a','#416cbc','#17252e','#4e8461','#43505a','#8f4866','#333e44']
  for(const [x,y] of ref.ccd)for(const s of signs)for(const j of [-1,0,1]){
    const end=s*.018144-x
    trace.cable([at(end,-y+j*.00045,-.1574),at(s*.025,-y+j*.002,-.156),
      at(s*.036,-y+j*.002,-.160)],.00024,5)
  }
  const sensors=bank.finish(c,mexScale)
  const basis=new T.Matrix4().makeBasis(new T.Vector3(...a),new T.Vector3(...b),new T.Vector3(...w))
  for(const [index,[x,y]] of ref.ccd.entries()){
    // The conjugate behind the optics reverses both direction coordinates.
    // 5184 active pixels × 7 micrometres. Strip width alone is exaggerated.
    const mesh=c.box(sensors,[.036288,.00155,.0016],at(-x,-y,-.1574),tones[index])
    mesh.name='HRSC-line-detector'
    mesh.userData.layer='internal'
    mesh.quaternion.setFromRotationMatrix(basis)
  }
}
// Remaining science instruments

function instruments(c:Context) {
  const o=new Part('omega',[.28,.96,1.08])
  const casework=o.add('cryostat','#897851')
  const wall=o.add('slit-housing',navy)
  const aperture=o.add('slits',black)
  const edge=o.add('flanges',titanium)
  const conduit=o.add('harness',wire)
  // The instrument pin is below the deck. Bring the optical heads up
  // through it. Only their viewing directions are calibrated.
  const omega=anchor('omega')
  casework.box(move(move(omega,Z,-.067),Y,.182),pt(.282,.327,.39))
  casework.box(pt(.607,.172,1.49),pt(.17,.267,.213))
  for(const [x,y,key] of [[.749,.251,'omega'],[.645,.346,'visible']] as const) {
    const p=pt(x,y,1.623),w=look(key)
    cylinder(edge,p,w,-.06,.019,.084,32)
    cylinder(wall,p,w,.013,.032,.071)
    collar(edge,p,w,.021,.038,.062,.076)
    cylinder(aperture,p,w,.031,.035,.047)
    edge.box(move(p,Y,.036),pt(.012,.09,.004),-PI/4)
    conduit.cable([move(p,Y,-.032),pt(.535,y,1.574),pt(.523,.09,1.52),pt(.523,.09,1.26)],.009)
  }
  o.finish(c,mexScale)
  const pfs=new Part('pfs',[-.59,1,.89])
  const interferometer=pfs.add('spectrometer',honey)
  const bracket=pfs.add('brackets',silver)
  const head=pfs.add('scanner',shield)
  const channels=pfs.add('channels',black)
  const p=anchor('pfs')
  interferometer.box(p,pt(.29,.312,.333))
  bracket.box(move(p,Y,.158),pt(.309,.312,.029))
  for(const [s,k] of [[-1,'pfs'],[1,'long']] as const){
    const q=move(move(p,X,s*.063),Y,.174),v=look(k)
    cylinder(head,q,v,-.02,.039,.057)
    collar(bracket,q,v,.024,.041,.045,.057)
    cylinder(channels,q,v,.037,.041,.042)
  }
  for(const sign of signs)bracket.box(move(p,Z,sign*.134),pt(.017,.328,.356))
  pfs.finish(c,mexScale)

  const uv=new Part('spicam',[-.91,1.03,1.11])
  const box=uv.add('UV-IR-body',titanium)
  const optics=uv.add('UV-IR-stops',navy)
  const slots=uv.add('apertures',glass)
  const solar=uv.add('occultation-collimator',honey)
  const q=anchor('spicam')
  box.box(move(q,Y,-.115),pt(.138,.228,.251))
  optics.box(move(q,Y,.012),pt(.119,.205,.029))
  for(const s of signs){
    const v=look('spicam'), center=move(q,X,s*.046)
    cylinder(slots,center,v,.025,.036,.029)
    collar(box,center,v,.027,.057,.027,.036)
  }
  const sun=move(q,Y,-.022),d=look('occultation')
  cylinder(solar,sun,d,.037,.139,.027)
  cylinder(optics,sun,d,.133,.144,.021)
  uv.finish(c,mexScale)

  const camera=new Part('vmc',[-1.1,1.25,.59])
  const lens=camera.add('wide-angle-port',glass)
  const hood=camera.add('shade',black)
  const bracketV=camera.add('camera',frost)
  const v=look('vmc'),cam=anchor('vmc')
  bracketV.box(move(cam,Y,-.063),pt(.139,.127,.153))
  cylinder(hood,cam,v,-.023,.036,.033)
  collar(bracketV,cam,v,.019,.033,.028,.036)
  cylinder(lens,cam,v,.031,.038,.025)
  camera.finish(c,mexScale)

  const plasma=new Part('aspera',[-1.21,.84,-.49])
  const rail=plasma.add('bases',titanium)
  const stack=plasma.add('analyser',shield)
  const foils=plasma.add('covers',honey)
  const slotsA=plasma.add('intakes',black)
  const main=anchor('aspera'),ima=anchor('ima')
  const out:P=[-1,0,0]
  rail.box(move(main,Y,-.059),pt(.253,.331,.104))
  rail.box(move(main,X,-.085),pt(.222,.215,.218))
  cylinder(foils,main,out,.13,.182,.112,24)
  cylinder(stack,main,out,.165,.209,.093,32)
  cylinder(rail,main,out,.201,.221,.081,24)
  cylinder(slotsA,main,out,.22,.225,.063,24)
  for(let k=0;k<6;k++){
    const t=k*PI/3
    cylinder(rail,pin(main,Y,Z,.095,t),out,.151,.207,.012,8)
  }
  rail.box(move(ima,X,.106),pt(.179,.182,.244))
  cylinder(stack,ima,out,-.064,.049,.074,32)
  for(let k=0;k<4;k++){
    const z=-.044+k*.024
    collar(foils,ima,out,z,z+.008,.072,.081,24)
  }
  cylinder(slotsA,ima,out,.046,.056,.058)
  plasma.finish(c,mexScale)
}

export function buildMarsExpress(c:Context) {
  shell(c)
  propulsion(c)
  attitude(c)
  solar(c)
  communications(c)
  radar(c)
  hrsc(c)
  instruments(c)
}
