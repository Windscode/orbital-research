import * as THREE from 'three'
import {hardware, vec} from './missionHardware'
import type {ModelBuilderContext, Point3} from './modelTypes'

type C = ModelBuilderContext
type P = Point3
const {sin, cos, tan, PI: pi} = Math
const tau = 2*pi
const silver = '#c6cdd0', alloy = '#a3afb8', pale = '#ebeae2', graphite = '#1a2330'
const foil = '#cf8a2b', gold = '#e2a746', edge = '#f5ca78', shadow = '#845524'

// Display axes: +Z is the approach direction, +Y points through the return
// capsule, X joins the solar drives. These are not flight coordinate frames.
// Dimensions are proportions from the publications indexed in the dossier.
// Oct 2025 arm image and Dec 2026 exhibition models constrain different details.
const wingRadius = 4.7/2, span = 15, reflectorRadius = 1.5/2
const sectors = 10, pitch = tau/sectors, flatRadius = wingRadius*cos(pitch/2)
const wingCentre = span/2 - flatRadius, driveHeight = .15

// Disjoint quads allow folded facets to have individual normals. Reusing one
// sector's indexed buffers for both wings keeps the glTF and draw count small.
class Patches {
  positions:number[]=[]
  indices:number[]=[]
  patch(...points:P[]){
    const first=this.positions.length/3
    for(const point of points)this.positions.push(...point)
    for(let j=2;j<points.length;j++)this.indices.push(first,first+j-1,first+j)
  }
  geometry(orientFront=false){
    // Reverse the mirrored triangles only for the planar cell layers. They
    // face +Z in the fan frame and should never shine through the backing.
    if(orientFront)for(let k=0;k<this.indices.length;k+=3){
      const a=this.indices[k]*3,b=this.indices[k+1]*3,d=this.indices[k+2]*3,p=this.positions
      if((p[b]-p[a])*(p[d+1]-p[a+1])<(p[b+1]-p[a+1])*(p[d]-p[a]))
        [this.indices[k+1],this.indices[k+2]]=[this.indices[k+2],this.indices[k+1]]
    }
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    return g
  }
}
function finish(m:THREE.Mesh,name:string,metalness?:number,roughness?:number){
  m.name=name
  const material=m.material as THREE.MeshStandardMaterial
  if(metalness!==undefined)material.metalness=metalness
  if(roughness!==undefined)material.roughness=roughness
  return m
}

// Turn +Y primitive to local normal n. The first given radius is the base.
function barrel(c:C,g:THREE.Group,name:string,p:P,n:P,r:number,h:number,color:string,rt=r){
  const item=c.cylinder(g,r,h,p,color,rt,true)
  item.quaternion.setFromUnitVectors(vec(0,1,0),vec(...n).normalize())
  return finish(item,name)
}
function hoop(c:C,g:THREE.Group,name:string,p:P,n:P,r:number,t:number,color:string){
  const item=c.mesh(g,new THREE.TorusGeometry(r,t,6,48),color,p,true)
  item.quaternion.setFromUnitVectors(vec(0,0,1),vec(...n).normalize())
  return finish(item,name)
}

// The on-orbit monitor image resolves a transverse hinge, a centreline in each
// fan, stepped gaps around the seams, and short jumpers. Cell count, grouping,
// shallow creases and copper tone are illustrative, not an electrical design.
function fanBuffers(){
  const membrane=new Patches(), backing=new Patches(), fold=new Patches()
  const fields=[new Patches(),new Patches()], traces=new Patches(), contacts=new Patches()
  const slope=tan(pitch/2), inner=.276
  for(const s of [-1,1]){
    const a=flatRadius,b=inner
    const y=(r:number)=>s*(r*slope-.003)
    membrane.patch([b,0,.001],[a,0,.001],[a,y(a),-.004],[b,y(b),-.004])
    membrane.patch([a,y(a),-.004],[a,0,.001],[a,0,-.026],[a,y(a),-.032])
    // Accordion reverse. The fan half is made of sloping facets, rather
    // than one flat ‘disc’ painted identically on front and back.
    for(let j=0;j<5;j++){
      const back=(r:number,i:number):P=>[r,y(r)*i/5,-.026-(i%2)*.006]
      backing.patch(back(b,j),back(b,j+1),back(a,j+1),back(a,j))
    }
    const depth=.007, rows=22, step=(a-b-.045)/rows, width=.042
    for(let row=0;row<rows;row++){
      const x=b+.018+row*step, end=x+step-.0018
      const count=Math.floor((x*slope-.02)/width)
      const u=.013, v=u+count*width
      traces.patch([x,s*u,depth],[end+.0019,s*u,depth],[end+.0019,s*v,depth],[x,s*v,depth])
      for(let column=0;column<count;column++){
        const l=s*(u+column*width+.00085),r=s*(u+(column+1)*width-.00085)
        const cap=s*.004, z=depth+.0025
        fields[Number((column+row*3+s+1)%7<2)].patch(
          [x,l+cap,z],[x+.004,l,z],[end,l,z],[end,r-cap,z],[end-.004,r,z],[x,r,z])
      }
      if(row%3===1&&count>=4){
        const start=width*(1+row%Math.max(1,count-3))
        contacts.patch([x-.002,s*start,.012],[x+.006,s*start,.012],
          [x+.006,s*(start+.069),.012],[x-.002,s*(start+.069),.012])
      }
      if(row%4===2){
        const strip=(r:number,f:number):P=>[r,s*(r*slope-f),.012]
        fold.patch(strip(x,.003),strip(end,.003),strip(end,.015),strip(x,.015))
      }
    }
  }
  fold.patch([inner,-.006,.011],[flatRadius,-.006,.011],[flatRadius,.006,.011],[inner,.006,.011])
  fold.patch([inner,.009,-.034],[flatRadius,.009,-.034],[flatRadius,-.009,-.034],[inner,-.009,-.034])
  return {skin:membrane.geometry(),back:backing.geometry(),seam:fold.geometry(),
    main:fields[0].geometry(true),alternate:fields[1].geometry(true),grid:traces.geometry(true),wiring:contacts.geometry(true)}
}

function arrays(c:C){
  const fan=fanBuffers()
  const {detailRod,mesh,box}=c
  for(const s of [-1,1]){
    const g=c.group(s<0?'solar-l':'solar-r',vec(s*1.58,0,0))
    const centre:P=[s*wingCentre,driveHeight,0]
    const h=barrel(c,g,'solar-drive',[s*1.04,driveHeight,0],[s,0,0],.134,.184,silver,.1)
    barrel(c,g,'solar-drive-bearing',[s*1.142,driveHeight,0],[s,0,0],.094,.063,graphite)
    finish(box(g,[.17,.165,.14],[s*1.207,driveHeight,0],gold,true),'drive-yoke')
    // A horizontal hinge line in the membrane's own coordinate frame.
    const pivot=new THREE.Group()
    pivot.position.set(...centre)
    pivot.rotation.x=-.28
    pivot.name='wing-hub-frame'
    g.add(pivot)
    const x=(r:number)=>s*(r-wingCentre)
    const joint=span/2-2*flatRadius-.075
    pivot.add(finish(box(g,[joint-1.24,.066,.073],[x((joint+1.24)/2),0,0],graphite,true),'wing-inboard-spar'))
    pivot.add(finish(detailRod(g,[x(1.24),-.032,.037],[x(joint),-.032,.037],.013,silver,true),'wing-power-trunk'))
    for(const at of [1.32,joint-.112,joint+.105]){
      pivot.add(finish(box(g,[.055,.095,.1],[x(at),0,0],gold,true),'spar-collar'))
    }
    pivot.add(barrel(c,g,'wing-fold-hinge',[x(joint),0,0],[0,0,1],.099,.145,alloy))
    pivot.add(barrel(c,g,'hinge-pin',[x(joint),0,.08],[0,0,1],.045,.027,graphite))
    for(const k of [-1,1]){
      pivot.add(finish(box(g,[flatRadius+.019,.034,.046],[-s*(flatRadius/2+.022),k*.023,.04],graphite,true),'wing-outboard-spar'))
      pivot.add(finish(detailRod(g,[-s*flatRadius,k*.038,.064],[0,k*.038,.064],.007,silver,true),'spar-edge'))
    }
    for(let i=0;i<sectors;i++){
      const a=i*pitch
      const attach=(geo:THREE.BufferGeometry,name:string,color:string,m=.2,r=.54,bias=0)=>{
        const part=finish(mesh(g,geo,color,undefined,true),name,m,r)
        part.rotation.z=a
        // At phone-scale perspective framing a depth-buffer step can exceed
        // a cell's physical stand-off. Bias only the top layers of the sheet.
        if(bias){
          const mat=part.material as THREE.MeshStandardMaterial
          mat.polygonOffset=true
          mat.polygonOffsetUnits=-bias
          if(geo!==fan.seam)mat.side=THREE.FrontSide
        }
        pivot.add(part)
      }
      attach(fan.skin,'flexible-fan','#d58d37',.38,.48)
      attach(fan.back,'wing-back-film',i%2?'#a4632e':'#ad6b32',.47,.56)
      attach(fan.seam,'fan-centre-tape','#f0bb66',.45,.48,1)
      attach(fan.grid,'cell-interstices','#6c7078',.2,.54,1)
      attach(fan.main,'pv-cell-field',i%2?'#182a47':'#1c304e',.29,.34,2)
      attach(fan.alternate,'pv-cell-highlights','#243956',.26,.35,2)
      attach(fan.wiring,'pv-interconnects','#e1dac8',.36,.46,3)
      const p=(r:number,z:number):P=>[r*cos(a),r*sin(a),z]
      pivot.add(finish(detailRod(g,p(.22,-.049),p(flatRadius,-.049),.014,shadow,true),'wing-rear-rib'))
      pivot.add(finish(detailRod(g,p(.255,.052),p(.32,.052),.021,alloy,true),'hub-catch'))
    }
    for(const [r,z,t,col] of [[.333,.005,.124,graphite],[.267,.077,.035,'#26334a'],[.221,.102,.029,'#111c2c'],[.145,-.114,.14,silver]] as const)
      pivot.add(barrel(c,g,'wing-hub',[0,0,z],[0,0,1],r,t,col))
    pivot.add(hoop(c,g,'hub-track',[0,0,.086],[0,0,1],.271,.009,silver))
    // One indexed sheet of alternating rim shoes and fastener heads.
    const shoes=new Patches()
    for(let i=0;i<40;i++){
      const a=i*tau/40
      const p=(r:number,t:number,z:number):P=>[r*cos(a+t),r*sin(a+t),z]
      if(i%2)shoes.patch(p(.28,-.045,.069),p(.327,-.05,.069),p(.327,.05,.069),p(.28,.045,.069))
      shoes.patch(p(.177,-.029,.119),p(.19,-.027,.119),p(.19,.027,.119),p(.177,.029,.119))
    }
    pivot.add(finish(mesh(g,shoes.geometry(),silver,undefined,true),'hub-shoes'))
    h.userData.side=s<0?'left':'right'
  }
}

// Foil wrinkles follow the edges of the sewn panels. Use deterministic
// ridges; the same snapshot can be rebuilt without textures or random seeds.
function blanket(c:C,g:THREE.Group,at:P,width:number,height:number,rotation:THREE.Euler,color:string){
  const rows=29,cols=34,positions:number[]=[],indices:number[]=[]
  const noise=(i:number,j:number)=>{
    const t=sin(i*51.13+j*83.047+at[2]*23+at[0]*51)*841.05
    return t-Math.floor(t)-.5
  }
  for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
    const pin=i===0||j===0||i===cols||j===rows
    const x=(i+(pin?0:.6*noise(i,j)))/cols,y=(j+(pin?0:.6*noise(j+14,i)))/rows
    const tension=Math.min(1,13*Math.min(x,y,1-x,1-y))
    const ridge=sin(18*x+53*y+3*cos(14*x))+cos(13*y+79*x+3*sin(7*y))
    const seam=sin(pi*x)*sin(pi*y)
    const displacement=tension*(.0065*ridge+.013*noise(i+41,j+9)+.002*seam)
    positions.push((x-.5)*width,(y-.5)*height,displacement)
    if(i<cols&&j<rows){
      const a=i*(rows+1)+j,b=a+rows+1
      if(noise(i+13,j)<0)indices.push(a,b,b+1,a,b+1,a+1)
      else indices.push(a,b,a+1,a+1,b,b+1)
    }
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const surface=finish(c.mesh(g,geo,color,at,true),'thermal-blanket',.54,.37)
  surface.rotation.copy(rotation)
}

function platform(c:C){
  const {box,cylinder,detailRod,mesh}=c
  const g=c.group('bus',vec(0,0,0))
  // Internal load path and two decks are schematic. Bare edges are kept
  // separate from the skins for clipping and for the isolated return capsule.
  for(const y of [-.76,.76])finish(box(g,[1.932,.044,1.78],[0,y,0],alloy),'load-deck')
  finish(cylinder(g,.444,1.52,[0,0,0],shadow),'central-load-path')
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      const x=.958*s,z=.89*t
      finish(detailRod(g,[x,-.79,z],[x,.79,z],.034,edge),'platform-corner')
      finish(box(g,[.365,.59,.364],[s*.62,-.07,t*.56],graphite),'equipment-volume')
    }
    blanket(c,g,[s*.98,0,0],1.824,1.61,new THREE.Euler(0,s*pi/2,0),s>0?'#c59757':'#c7b286')
    blanket(c,g,[0,0,s*.912],1.96,1.61,new THREE.Euler(0,s<0?pi:0,0),s>0?foil:silver)
    blanket(c,g,[0,s*.805,0],1.96,1.824,new THREE.Euler(-s*pi/2,0,0),silver)
    for(const y of [-.804,.804]){
      finish(box(g,[1.967,.02,.024],[0,y,s*.912],pale,true),'deck-edging')
      finish(box(g,[.023,.022,1.838],[s*.98,y,0],silver,true),'deck-edging')
    }
    // Blanketed brackets and cable runs on the sidewalls.
    const x=s*1.006
    for(let j=0;j<3;j++){
      const z=.47-.47*j
      finish(box(g,[.043,.37,.39],[x,-.419,z],j===1?graphite:shadow,true),'sidewall-housing')
      finish(box(g,[.02,.333,.357],[s*1.04,-.419,z],j%2?alloy:gold,true),'sidewall-cover')
    }
    for(const y of [-.17,.427]){
      finish(detailRod(g,[x,y,-.791],[x,y,.8],.014,pale,true),'sidewall-conduit')
      for(const z of [-.694,-.11,.24,.693])finish(box(g,[.05,.068,.032],[x,y,z],graphite,true),'cable-retainer')
    }
    finish(detailRod(g,[x,.427,.8],[x,-.17,.8],.014,silver,true),'sidewall-conduit')
  }
  // Open-frame conical cradle below the sample return capsule.
  barrel(c,g,'capsule-adapter-base',[0,.835,-.08],[0,1,0],.476,.093,alloy,.442)
  barrel(c,g,'capsule-adapter-seat',[0,1.076,-.08],[0,1,0],.255,.046,graphite)
  for(let j=0;j<6;j++){
    const a=tau*j/6
    const on=(r:number,y:number,b:number):P=>[r*cos(a+b),y,-.08+r*sin(a+b)]
    const rib=[on(.448,.875,-.091),on(.448,.875,.091),on(.232,1.07,.23),on(.232,1.07,-.23)]
    finish(c.face(g,rib,silver,true),'capsule-cradle-web')
    for(const side of [-1,1])finish(detailRod(g,on(.445,.875,.09*side),on(.235,1.07,.23*side),.018,pale,true),'capsule-cradle-rail')
  }
  // Small national marking on the inclined instrument deck. All five stars
  // are geometric outlines with the small ones oriented to the main star.
  const badge=finish(box(g,[.247,.008,.165],[-.54,.867,-.471],'#be2530',true),'national-marking')
  badge.rotation.y=.55
  for(const [x,y,r] of [[5,15,3],[10,18,1],[12,16,1],[12,13,1],[10,11,1]]){
    const shape=new THREE.Shape()
    const a=r===3?pi/2:Math.atan2(15-y,5-x)
    for(let i=0;i<10;i++){
      const b=a+i*pi/5,R=r*(i%2?.382:1)
      const u=.0082*(x-15+R*cos(b)),v=.0082*(y-10+R*sin(b))
      if(!i)shape.moveTo(u,v)
      else shape.lineTo(u,v)
    }
    shape.closePath()
    const star=finish(mesh(g,new THREE.ShapeGeometry(shape),'#f4cf57',[0,.005,0],true),'flag-star')
    star.rotation.x=-pi/2
    badge.add(star)
  }
  finish(box(g,[.217,.055,.152],[-.54,.838,-.471],alloy,true),'plate-support').rotation.y=.55
}

function capsule(c:C){
  const g=c.group('capsule',vec(0,1.56,0))
  // Spherical cap smoothly tangent to a conical forebody. The shoulder radius
  // and cone slopes here are visual proportions; no aerothermal fit is implied.
  const z=-.08,R=.295,phi=.46
  const cap=Array.from({length:12},(_,i)=>{
    const a=phi*i/11
    return new THREE.Vector2(R*sin(a),1.476-R*(1-cos(a)))
  })
  const rim=.369
  const level=cap.at(-1)!.y-(rim-cap.at(-1)!.x)*tan(phi)
  cap.push(new THREE.Vector2(rim,level))
  finish(c.mesh(g,new THREE.LatheGeometry(cap,64),pale,[0,0,z],true),'return-spherical-cone',.14,.72)
  hoop(c,g,'ablator-shoulder',[0,level,z],[0,1,0],rim,.009,silver)
  barrel(c,g,'return-backshell',[0,(level+1.114)/2,z],[0,1,0],.218,level-1.114,'#adb3b3',rim)
  barrel(c,g,'capsule-interface',[0,1.105,z],[0,1,0],.21,.033,gold)
  finish(c.cylinder(g,.098,.158,[0,1.204,z],graphite),'sample-container-envelope')
  finish(c.cylinder(g,.103,.026,[0,1.292,z],silver),'container-cover')
  for(let i=0;i<8;i++){
    const a=i*tau/8
    finish(c.detailRod(g,[.22*cos(a),1.115,z+.22*sin(a)],[rim*cos(a),level,z+rim*sin(a)],.004,silver,true),'backshell-joint')
  }
}

function antenna(c:C){
  const g=c.group('hga',vec(0,.12,-1.48))
  const {mesh,detailRod}=c
  // Unlike the generic prime-focus reflector this one has four stays,
  // a small secondary and a central horn, visible in the rear exhibit photo.
  const base:P=[.013,.114,-1.082],axis:P=[.052,.19,-1]
  barrel(c,g,'dish-mount',[0,.11,-.985],[0,0,-1],.205,.16,graphite,.135)
  const r=reflectorRadius, curve=(t:number)=>.196*t*t
  const profile=Array.from({length:17},(_,i)=>new THREE.Vector2(r*i/16,curve(i/16)))
  const dish=finish(mesh(g,new THREE.LatheGeometry(profile,64),'#e8e8df',base,true),'high-gain-primary',.25,.66)
  dish.quaternion.setFromUnitVectors(vec(0,1,0),vec(...axis).normalize())
  dish.add(hoop(c,g,'high-gain-rim',[0,curve(1),0],[0,1,0],r,.012,alloy))
  for(let j=0;j<4;j++){
    const a=tau*(j+.5)/4
    const at=(t:number,y:number):P=>[r*t*cos(a),y,r*t*sin(a)]
    dish.add(finish(detailRod(g,at(.478,curve(.478)),at(.207,.525),.017,silver,true),'secondary-stay'))
    dish.add(barrel(c,g,'stay-foot',at(.478,curve(.478)),[0,1,0],.029,.02,alloy))
  }
  dish.add(barrel(c,g,'secondary-reflector',[0,.525,0],[0,1,0],.141,.026,alloy,.164))
  dish.add(hoop(c,g,'secondary-rim',[0,.538,0],[0,1,0],.165,.009,graphite))
  dish.add(barrel(c,g,'feed-stem',[0,.092,0],[0,1,0],.023,.188,silver))
  dish.add(barrel(c,g,'feed-horn',[0,.233,0],[0,1,0],.035,.104,pale,.061))
  dish.add(barrel(c,g,'feed-aperture',[0,.288,0],[0,1,0],.057,.007,graphite))
}

function contactSampler(c:C){
  const {box,detailRod,mesh}=c
  const g=c.group('sampler',vec(-.02,-.17,1.52))
  const centre=(z:number):P=>[-.077,-.056,z]
  const collar=(name:string,z:number,r:number,h:number,color:string,rt=r)=>
    barrel(c,g,name,centre(z),[0,0,1],r,h,color,rt)
  collar('sampler-root',.965,.149,.15,alloy,.12)
  collar('transfer-housing',1.142,.102,.258,silver)
  for(let j=0;j<8;j++)collar('bellows-fold',1.028+j*.028,.106,.011,j%2?silver:pale)
  for(const s of [-1,1]){
    for(const d of [-1,1]){
      const p:P=[-.077+s*(d>0?.105:.238),-.056+d*.184,.945]
      finish(box(g,[.067,.065,.057],p,alloy,true),'brace-clevis')
      finish(detailRod(g,p,[-.077+s*.086,-.056+d*.062,1.294],.015,pale,true),'sampler-brace')
    }
  }
  collar('sampler-guide',1.35,.12,.188,alloy,.086)
  collar('sampler-stroke',1.589,.067,.329,pale)
  for(const s of [-1,1]){
    finish(detailRod(g,[-.077+s*.093,-.056,1.333],[-.077+s*.093,-.056,1.765],.013,gold,true),'buffer-rail')
  }
  collar('sampler-neck',1.76,.086,.095,graphite,.091)
  collar('disc-plenum',1.833,.09,.102,silver,.183)
  collar('brush-recess',1.887,.176,.008,graphite)
  const ring=mesh(g,new THREE.CylinderGeometry(.182,.182,.102,48,1,true),silver,centre(1.935),true)
  finish(ring,'sampler-disc')
  ring.rotation.x=pi/2
  const rim=mesh(g,new THREE.RingGeometry(.151,.182,56),pale,centre(1.986),true)
  finish(rim,'sampler-face')
  hoop(c,g,'contact-lip',centre(1.987),[0,0,1],.181,.009,gold)
  // Schematic paired brush shafts. Leave the intake slot and the mouth open
  // so the two independently driven rollers can be inspected from +Z.
  for(const s of [-1,1]){
    const y=-.056+s*.054
    barrel(c,g,'opposed-brush',[-.077,y,1.947],[1,0,0],.047,.216,'#644122')
    for(let j=0;j<9;j++){
      const angle=j*tau/9
      const v=.047*cos(angle),w=.047*sin(angle)
      finish(detailRod(g,[-.184,y+v,1.947+w],[.03,y+v,1.947+w],.006,j%2?edge:gold,true),'brush-flute')
    }
    finish(box(g,[.018,.197,.066],[-.077+s*.112,-.056,1.936],alloy,true),'roller-bearing')
  }
}

function stowedMechanisms(c:C){
  const {detailRod,box}=c
  const arm=c.group('arm',vec(-1.12,.47,.646))
  // The hover arm carries the monitor camera. Do not duplicate the mutually
  // exclusive extended arm / deployed tripod poses from the mission concept.
  const joints:P[]=[[-.177,.666,1.051],[-.842,.632,1.051],[-.842,.526,1.051],[-.069,.526,1.051],[-.069,.419,1.051]]
  const link=(a:P,b:P,r:number,color:string)=>finish(detailRod(arm,a,b,r,color,true),'arm-link')
  link([-.177,.666,.924],joints[0],.068,alloy)
  for(let i=1;i<joints.length;i++)link(joints[i-1],joints[i],i%2?.023:.039,pale)
  for(const j of [0,1,3]){
    const [x,y,z]=joints[j]
    barrel(c,arm,'arm-joint',[x,y,z],[0,1,0],.055,.093,silver)
    barrel(c,arm,'joint-boss',[x,y+.062,z],[0,1,0],.032,.039,pale)
    barrel(c,arm,'joint-cap',[x,y+.085,z],[0,1,0],.021,.013,graphite)
  }
  link([-.35,.419,1.051],[.146,.419,1.051],.033,pale)
  link([.14,.419,1.051],[.2,.419,1.051],.019,gold)
  finish(box(arm,[.093,.064,.055],[-.113,.403,1.098],graphite,true),'monitor-body')
  const camera=hardware(c).lens(arm,[-.113,.402,1.139],.028,.04,[0,0,1],silver)
  camera.name='arm-monitor-camera'
  for(const [index,item] of camera.children.entries())item.name=['monitor-bezel','monitor-stop','monitor-window'][index]

  const legs=c.group('legs',vec(1.125,-.28,.595))
  const folded:P[][]=[
    [[-.899,.132,.967],[.318,.274,1.031]],
    [[.66,.47,.967],[.352,-.51,1.031]],
    [[.207,-.745,.967],[-.633,-.321,1.031]]
  ]
  for(const [base,tip] of folded){
    const mid=vec(...base).lerp(vec(...tip),.41).toArray() as P
    barrel(c,legs,'folded-leg-hinge',base,[0,0,1],.048,.143,shadow)
    finish(detailRod(legs,base,mid,.023,gold,true),'tripod-tube')
    finish(detailRod(legs,mid,tip,.016,edge,true),'tripod-slider')
    const n=vec(...tip).sub(vec(...base)).normalize()
    n.z=.65
    const normal=n.normalize().toArray() as P
    const plate=barrel(c,legs,'buffer-foot',tip,normal,.093,.015,gold,.089)
    plate.add(barrel(c,legs,'foot-bearing',[0,.015,0],[0,1,0],.039,.029,silver,.027))
    const teeth=new Patches()
    for(let i=0;i<16;i++){
      const a=tau*i/16
      const q=(r:number,t:number,y:number):P=>[r*cos(a+t),y,r*sin(a+t)]
      teeth.patch(q(.088,-.042,.005),q(.098,-.02,.021),q(.098,.02,.021),q(.088,.042,.005))
    }
    plate.add(finish(c.mesh(legs,teeth.geometry(),pale,undefined,true),'foot-perimeter'))
  }
}

function instruments(c:C){
  const {box,detailRod,mesh}=c
  const g=c.group('optics',vec(-.98,1.12,-.37))
  const {lens}=hardware(c)
  function optic(name:string,p:P,r:number,length:number,axis:P=[0,0,1],color=silver){
    const head=lens(g,p,r,length,axis,color)
    head.name=name
    head.children.forEach((child,j)=>child.name=name+['-rim','-stop','-glass'][j])
    return head
  }
  // Distinct aperture classes on either side of the capsule. No instrument
  // location is asserted solely from the apparent colour of its baffle.
  const x=-.552,y=1.012
  finish(box(g,[.347,.104,.325],[x,.844,.477],alloy,true),'optical-bench')
  for(const s of [-1,1]){
    finish(box(g,[.039,.19,.268],[x+s*.147,.939,.482],gold,true),'barrel-clamp')
  }
  barrel(c,g,'long-focus-barrel',[x,y,.487],[0,0,1],.142,.327,gold)
  for(const z of [.351,.512,.626])hoop(c,g,'focus-collar',[x,y,z],[0,0,1],.144,.01,edge)
  optic('long-focus-window',[x,y,.65],.103,.109,[0,0,1],shadow)
  const shade=mesh(g,new THREE.CylinderGeometry(.121,.125,.24,40,1,true),gold,[x,y,.78],true)
  finish(shade,'long-focus-baffle')
  shade.rotation.x=pi/2
  const lining=mesh(g,new THREE.CylinderGeometry(.116,.119,.177,40,1,true),graphite,[x,y,.809],true)
  finish(lining,'baffle-blackening',.04,.93)
  lining.rotation.x=pi/2
  hoop(c,g,'baffle-mouth',[x,y,.9],[0,0,1],.119,.007,graphite)
  barrel(c,g,'instrument-base',[-.805,.903,.467],[0,1,0],.033,.209,alloy)
  barrel(c,g,'optical-cover',[-.805,1,.467],[0,0,1],.084,.056,pale)
  for(const r of [.046,.064,.077])hoop(c,g,'cover-groove',[-.805,1,.498],[0,0,1],r,.003,alloy)
  finish(box(g,[.378,.26,.402],[.517,.919,.584],pale,true),'rectangular-optical-housing')
  finish(box(g,[.312,.049,.096],[.517,1.061,.481],gold,true),'window-retainer')
  finish(box(g,[.193,.167,.105],[.517,.94,.83],graphite,true),'rectangular-shade')
  finish(box(g,[.156,.129,.015],[.517,.94,.89],'#284159',true),'rectangular-optical-window')
  finish(box(g,[.405,.017,.265],[.517,1.055,.794],silver,true),'window-visor')
  finish(box(g,[.273,.158,.099],[.686,-.391,.986],pale,true),'front-window-housing')
  for(const offset of [-.061,.061])optic('approach-window',[.686+offset,-.391,1.055],.044,.05)
  for(const top of [.354,.5]){
    finish(box(g,[.126,.136,.09],[.857,top,.979],gold,true),'small-sensor-bracket')
    barrel(c,g,'auxiliary-sensor',[.857,top,1.057],[0,0,1],.062,.075,alloy,.039)
  }
  // Two bores and a slim support between the large baffle and the visor.
  finish(box(g,[.153,.11,.182],[.015,.872,.578],silver,true),'instrument-foot')
  optic('deck-window',[.015,.967,.598],.042,.22)
  for(const s of [-1,1])finish(detailRod(g,[.015+s*.072,.867,.632],[.015,.967,.646],.013,graphite,true),'instrument-strut')
  barrel(c,g,'top-post',[.587,1.082,-.595],[0,1,0],.043,.551,silver,.014)
  barrel(c,g,'top-post-tip',[.587,1.369,-.595],[0,1,0],.026,.043,pale)
  finish(box(g,[.117,.158,.119],[.793,.891,-.314],graphite,true),'rear-sensor-foot')
  optic('rear-sensor',[.793,1.011,-.314],.061,.114,[0,1,0])
}

function propulsion(c:C){
  const {mesh,detailRod,box}=c
  const g=c.group('propulsion',vec(.076,-1.43,-.378))
  // Silver base, gold annular structural ring and smaller hollow black bell.
  hoop(c,g,'aft-load-ring',[0,-.884,0],[0,1,0],.6,.049,gold)
  for(let j=0;j<12;j++){
    const a=j*tau/12
    finish(detailRod(g,[.6*cos(a),-.886,.6*sin(a)],[.6*cos(a),-.802,.6*sin(a)],.023,alloy,true),'aft-ring-web')
  }
  barrel(c,g,'engine-mount',[0,-.9,0],[0,-1,0],.225,.166,alloy,.125)
  barrel(c,g,'main-chamber',[0,-1.012,0],[0,-1,0],.068,.139,graphite,.042)
  const profile=[[.066,-1.04],[.04,-1.087],[.035,-1.102],[.049,-1.135],[.083,-1.192],[.117,-1.28],[.139,-1.379],[.147,-1.462]]
  finish(mesh(g,new THREE.LatheGeometry(profile.map(([u,v])=>new THREE.Vector2(u,v)),48),graphite,undefined,true),'main-engine-bell')
  hoop(c,g,'bell-lip',[0,-1.459,0],[0,1,0],.147,.005,'#455365')
  // Representative gridded ion engine. Its relative position is based on the
  // underside of the exhibition model, not an inventory of flight thrusters.
  finish(box(g,[.61,.207,.283],[0,-.685,-1.062],pale,true),'ion-drive-base')
  for(const s of [-1,1]){
    finish(detailRod(g,[s*.212,-.705,-1.108],[s*.176,-1.027,-.936],.049,alloy,true),'ion-drive-yoke')
    finish(detailRod(g,[s*.229,-.694,-1.066],[s*.229,-.599,-.902],.038,graphite,true),'drive-bracket')
  }
  barrel(c,g,'ion-chamber',[0,-1.015,-.892],[0,-1,0],.179,.261,gold,.204)
  barrel(c,g,'ion-optics',[0,-1.15,-.892],[0,-1,0],.197,.018,'#172536')
  for(const r of [.066,.118,.166,.198])hoop(c,g,'ion-grid',[0,-1.16,-.892],[0,1,0],r,.0036,alloy)
  for(let j=0;j<6;j++){
    const d=.196*cos(j*pi/6),h=.196*sin(j*pi/6)
    finish(detailRod(g,[d,-1.161,-.892+h],[-d,-1.161,-.892-h],.0028,alloy,true),'ion-grid-spoke')
  }
  for(const s of [-1,1])for(const k of [-1,1]){
    const u=s*.935, y=k>0?-.047:.515, z=k*1.014
    const apex:P=[s*1.079,y,z]
    const block=k>0?gold:alloy
    for(const dy of [-.086,.086]){
      const base:P=[u,y+dy,k*.898]
      finish(detailRod(g,base,apex,.017,block,true),'jet-truss')
      finish(detailRod(g,base,[u,y-dy,k*1.029],.012,block,true),'jet-crossbrace')
    }
    finish(box(g,[.112,.136,.099],apex,silver,true),'jet-cluster')
    for(const n of [[s,.14,k*.18],[s*.26,-k,k*.21]] as P[]){
      const axis=vec(...n).normalize()
      const p=vec(...apex).addScaledVector(axis,.093).toArray() as P
      const nozzle=mesh(g,new THREE.CylinderGeometry(.025,.01,.093,12,1,true),alloy,p,true)
      nozzle.quaternion.setFromUnitVectors(vec(0,1,0),axis)
      nozzle.name='attitude-nozzle'
    }
  }
}

export function buildTianwen2(c:C){
  if(c.vehicle.id!=='tianwen-2')return false
  platform(c)
  arrays(c)
  capsule(c)
  antenna(c)
  contactSampler(c)
  stowedMechanisms(c)
  instruments(c)
  propulsion(c)
  return true
}
