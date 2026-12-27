import * as THREE from 'three'
import type {ModelBuilderContext,Point3} from './modelTypes'

// Permanent ISS modules after Prichal, plus four separately removable pairs
// of roll-out arrays. This is a geometric comparison, not an attitude file.
// Local display axes at the centre of Destiny are starboard, forward, zenith.
// The nominal lengths below are in metres before one shared display scale.
// The dossier lists sources, measurement endpoints and schematic details.
type P=Point3
type C=ModelBuilderContext
const {sin,cos,PI}=Math,T=2*PI,deg=PI/180
const O:P=[0,0,0],X:P=[1,0,0],Y:P=[0,1,0],Z:P=[0,0,1]
const L:P=[-1,0,0],aft:P=[0,-1,0],down:P=[0,0,-1]
const signs=[-1,1] as const
const plus=(a:P,b:P,k=1):P=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]]
const sub=(a:P,b:P)=>plus(a,b,-1)
const times=(a:P,k:number):P=>[k*a[0],k*a[1],k*a[2]]
const cross=(a:P,b:P):P=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=(v:P):P=>times(v,1/Math.hypot(...v))
const polar=(y:number,r:number,a:number):P=>[r*cos(a),y,r*sin(a)]
const repeat=(n:number,f:(index:number)=>void)=>{for(let i=0;i<n;i++)f(i)}
const white='#f0efe7',ice='#d2d8dc',silver='#adb6bd',titanium='#7d8991',steel='#565f68'
const warm='#ddd1bc',linen='#ccba99',ebony='#222b34',black='#171e27',glass='#203b50'
const brass='#bf8953',foil='#d6a565',gold='#edc079',tape='#b6573d',blue='#26486a'

// Small details are batched per finish and local assembly. Disconnected
// strips and hinge lines need no textures and survive a standalone GLB export.
class Batch {
  pos:number[]=[]
  idx:number[]=[]
  face(...corners:P[]){
    const k=this.pos.length/3
    for(const p of corners)this.pos.push(...p)
    for(let j=2;j<corners.length;j++)this.idx.push(k,k+j-1,k+j)
  }
  rect(p:P,u:P,v:P){
    const a=times(u,.5),b=times(v,.5)
    this.face(sub(sub(p,a),b),sub(plus(p,a),b),plus(plus(p,a),b),plus(sub(p,a),b))
  }
  prism(p:P,u:P,v:P,w:P){
    for(const [a,b,c] of [[u,v,w],[v,w,u],[w,u,v]]){
      this.rect(plus(p,c,.5),a,b)
      this.rect(plus(p,c,-.5),b,a)
    }
  }
  box(p:P,[x,y,z]:P){this.prism(p,[x,0,0],[0,y,0],[0,0,z])}
  // 'normal' is independent of the axis joining the end centres so the
  // pressurised mating adapters can have parallel, offset end rings.
  tube(a:P,b:P,r:number,r1=r,n=20,caps=true,normal:P=sub(b,a)){
    const z=unit(normal),u=unit(cross(Math.abs(z[2])<.9?Z:Y,z)),v=cross(z,u)
    const k=this.pos.length/3,lo:P[]=[],hi:P[]=[]
    for(let i=0;i<n;i++){
      const d=plus(times(u,cos(i*T/n)),v,sin(i*T/n))
      const p=plus(a,d,r),q=plus(b,d,r1)
      this.pos.push(...p,...q)
      const m=k+i*2,l=k+((i+1)%n)*2
      this.idx.push(m,l,l+1,m,l+1,m+1)
      if(caps){lo.push(p);hi.push(q)}
    }
    if(caps){this.face(...lo.reverse());this.face(...hi)}
  }
  barrel(a:number,b:number,r:number,r1=r,caps=false,n=28){
    this.tube([0,a,0],[0,b,0],r,r1,n,caps)
  }
  rod(a:P,b:P,r=.046){this.tube(a,b,r,r,5,false)}
  private buffer?:THREE.BufferGeometry
  geometry(){
    if(this.buffer)return this.buffer
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.pos,3))
    g.setIndex(this.idx);g.computeVertexNormals()
    this.buffer=g
    return g
  }
}

class Section {
  batches=new Map<string,{name:string,color:string,batch:Batch,outer:boolean}>()
  children:Section[]=[]
  constructor(readonly root:THREE.Group,readonly node:THREE.Group){}
  child(name:string,p:P=O,axis:P=Y){
    const g=new THREE.Group()
    g.name=name;g.position.set(...p)
    g.quaternion.setFromUnitVectors(new THREE.Vector3(...Y),new THREE.Vector3(...axis).normalize())
    this.node.add(g)
    const child=new Section(this.root,g)
    this.children.push(child)
    return child
  }
  ink(color:string,name='fittings',outer=true){
    const key=color+name+String(outer)
    let item=this.batches.get(key)
    if(!item){
      item={name,color,outer,batch:new Batch()}
      this.batches.set(key,item)
    }
    return item.batch
  }
  finish(c:C){
    for(const {name,color,batch,outer} of this.batches.values()){
      if(!batch.idx.length)continue
      const m=c.mesh(this.root,batch.geometry(),color,O,outer)
      m.name=this.node.name+'-'+name
      if(!outer)m.userData.layer='internal'
      if(this.node!==this.root)this.node.add(m)
      const mat=m.material as THREE.MeshStandardMaterial
      if([titanium,steel,brass,gold,foil,silver].includes(color))mat.metalness=.42
      if(name.includes('cells')||color===glass)mat.roughness=.33
    }
    for(const child of this.children)child.finish(c)
  }
}
function part(c:C,id:string,d:P){
  const g=c.group(id,new THREE.Vector3(...d))
  g.scale.setScalar(.115)
  return new Section(g,g)
}

// U.S. and partner pressure modules. NASA Reference Guide to the ISS
// (2010), pp. 47–62, 99–100. Later changes use the 2022 component view
// in NASA NTRS 20250002285, Fig. 1, and the assembly elements register.
const h=9.02,u=-7.02,side=2.32,node3=-6.75
const fgb=-11.96,sm=fgb-12.99,ros=-.7112,hub=sm-1.46

function cbm(g:Section,p:P,axis:P,r=1.03,closed=true){
  const at=(s:number)=>plus(p,axis,s)
  g.ink(titanium).tube(at(-.22),at(-.09),r+.12,r+.12,24,false)
  g.ink(ice).tube(at(-.09),p,r,r,24,true)
  if(closed){
    g.ink(steel).tube(p,at(.018),r*.83,r*.83,20)
    g.ink(silver).tube(at(.018),at(.035),r*.68,r*.68,20)
    g.ink(ebony).tube(at(.035),at(.06),.106,.106,12)
  }
}
function cabin(g:Section,len:number,r:number,panels:number,tint:string,stem=false){
  const d=stem ? .5 : .65
  g.ink(silver,'pressure-shell',false).barrel(.17,len-.17,r-.14,r-.14,false)
  const rack=g.ink(linen,'utility-racks',false)
  for(const a of [PI/4,3*PI/4,5*PI/4,7*PI/4]){
    const er=polar(0,1,a),et=polar(0,1,a+PI/2)
    repeat(panels,i=>rack.prism(polar(d+(len-2*d)*(i+.5)/panels,r-.64,a),
      times(er,.74),[0,(len-2*d)/panels-.09,0],times(et,.96)))
  }
  for(const s of signs)cbm(g,[0,s>0?len:0,0],[0,s,0],1.04,false)
  g.ink(ice,'cones').barrel(.145,d,1.06,r-.04)
  g.ink(ice,'cones').barrel(len-d,len-.145,r-.04,1.06)
  repeat(panels,i=>{
    const a=d+(len-2*d)*i/panels,b=d+(len-2*d)*(i+1)/panels
    g.ink(i%3===0?tint:white,'shield').barrel(a,b,r)
    g.ink(silver).barrel(a-.031,a+.031,r+.025)
  })
  g.ink(silver).barrel(len-d-.031,len-d+.031,r+.025)
  const row=g.ink(silver),clips=g.ink(titanium)
  repeat(12,k=>{
    const a=(k+.5)*T/12,et=polar(0,1,a+PI/2),er=polar(0,1,a)
    row.rod(polar(d,r,a),polar(len-d,r,a),.016)
    for(const y of [d+.15,len-d-.15]){
      clips.prism(polar(y,r+.022,a),times(er,.037),[0,.11,0],times(et,.095))
    }
    if(k%3!==1)return
    // Sectioned handrails with separate stand-offs along the panel seams.
    repeat(panels,j=>{
      const y0=d+(len-2*d)*j/panels+.13,y1=d+(len-2*d)*(j+1)/panels-.13
      const a0=polar(y0,r+.128,a),a1=polar(y1,r+.128,a)
      g.ink(brass).rod(a0,a1,.035)
      for(const p of [a0,a1])clips.rod(p,plus(p,er,-.2),.043)
      row.prism(polar(y0+.18,r+.027,a+.24),times(er,.055),[0,.21,0],times(et,.24))
    })
  })
}
function mainSpine(g:Section){
  const destiny=g.child('Destiny',[0,-4.6,0])
  cabin(destiny,9.2,2.15,6,ice)
  cbm(destiny,[0,4.74,-2.24],down,.61,false)
  destiny.ink(glass,'observation-window').tube([0,4.74,-2.23],[0,4.74,-2.252],.45,.45,28)
  for(const [label,base,len,radial] of [['Unity',-10.1,5.5,u],['Harmony',4.6,6.7,h]] as const){
    const m=g.child(label,[0,base,0])
    cabin(m,len,2.15,label==='Unity'?3:4,ice,true)
    for(const n of [X,L,Z,down])cbm(m,plus([0,radial-base,0],n,side),n,1.06,n===down)
  }
  // Forward and aft service jumpers. Carry the lines around the necks
  // of the modules, keeping the nadir observation window clear.
  for(const t of signs)for(const s of signs){
    for(let i=0;i<3;i++){
      const x=1.43+i*.117
      const p:P=[s*x,3.58*t,-1.63+i*.125]
      const b=plus(p,[.21*s,.56*t,-.16]),e=plus(b,Y,1.02*t)
      const cable=g.ink(i===2?ice:steel,'lab-jumpers')
      cable.rod(p,b,.056)
      cable.rod(b,e,.056)
      cable.rod(e,plus(p,Y,2.24*t),.056)
    }
  }
  // Fixed service lines running between nodes and the Lab.
  for(const s of signs){
    const tubing=g.ink(titanium)
    repeat(3,j=>{
      const a=.63+j*.064
      const p:P=[s*2.29*cos(a),-4.52,2.29*sin(a)]
      tubing.rod(p,plus(p,Y,9.04),.055)
      for(const t of signs)tubing.rod([p[0],t*4.52,p[2]],[p[0]*.64,t*4.59,p[2]*.64],.055)
    })
  }
}

// JSC 65795 Rev. H, figs. 4.2.1-1/-2, 4.2.1.2.1-1 to -6 and
// 4.2.1.2.2-1. Local +Y points from the PMA to the approaching vehicle.
// Hard-capture faces are 0.642 m apart. The rear mating hardware and
// the forward petals account for the longer (1.077 m) free envelope.
// Radial fittings, petal cutouts and clocking are illustrative.
function stationAdapter(id:Section){
  const hard=.642,soft=hard-.006,lip=soft+.2,rear=lip-1.077
  const shell=id.ink(ice,'adapter-shell'),hcs=id.ink(silver,'hard-ring')
  const scs=id.ink(brass,'fixed-ring'),guides=id.ink('#647f97','guide-petals')
  const inset=id.ink(steel,'recesses'),hooks=id.ink(titanium,'capture-hooks')
  const fittings=id.ink(silver),targets=id.ink(black,'targets')
  const ring=(g:Batch,y:number,lo:number,hi:number)=>repeat(48,i=>{
    const a=i*T/48,b=(i+1)*T/48
    g.face(polar(y,lo,a),polar(y,lo,b),polar(y,hi,b),polar(y,hi,a))
  })
  const shoe=(g:Batch,angle:number,r:number,y:number,radial:number,axial:number,width:number)=>{
    g.prism(polar(y,r,angle),polar(0,radial,angle),[0,axial,0],polar(0,width,angle+PI/2))
  }
  id.node.userData={role:'IDA',hardPlane:hard,softPlane:soft,guideTip:lip}
  shell.barrel(0,.53,.768,.792,false,48)
  shell.barrel(.53,hard-.012,.792,.727,false,48)
  hcs.barrel(0,.04,.801,.801,false,48)
  hcs.barrel(hard-.021,hard,.728,.728,false,48)
  ring(hcs,hard,.628,.728)
  ring(inset,hard+.0008,.632,.646)
  inset.barrel(.079,soft-.057,.578,.58,false,48)
  inset.barrel(.078,.083,.579,.579,true,36)
  // Central cap at the end of the illustrated passage. It recedes
  // behind the fixed ring instead of closing the outer mating face.
  fittings.barrel(.083,.095,.411,.405,true,36)
  fittings.barrel(.095,.117,.034,.034,true,12)
  scs.barrel(soft-.058,soft,.62155,.62155,false,48)
  scs.barrel(soft-.058,soft,.58,.58,false,48)
  ring(scs,soft,.58,.62155)
  ring(hcs,soft-.057,.578,.631)
  repeat(12,i=>{
    const a=(i+.5)*T/12
    shoe(shell,a,.799,.284,.088,.35,.242)
    shoe(inset,a,.682,hard+.002,.049,.004,.17)
    for(const s of signs)shoe(hooks,a+s*.061,.6875,hard+.012,.032,.024,.067)
    shoe(fittings,a,.844,.262,.033,.057,.139)
  })
  // Two pin / socket pairs on the 1.375 m bolt circle. The outlying
  // pin and socket prevent an arbitrary 120-degree clocking.
  for(const a of [PI/2+.0364,-PI/6]){
    fittings.tube(polar(hard,.6875,a),polar(hard+.048,.6875,a),.018,.015,10)
    fittings.tube(polar(hard+.048,.6875,a),polar(hard+.063,.6875,a),.015,.006,10)
    const socket=PI-a
    inset.tube(polar(hard,.6875,socket),polar(hard+.003,.6875,socket),.022,.022,12)
  }
  repeat(3,j=>{
    const a=T*j/3
    // Narrow annular strips and four triangular openings in each guide,
    // on the 45° inner cone, from 1200 to 800 mm diameter.
    const at=(t:number,h:number):P=>polar(soft+h,.60-h,a+t*deg)
    const ribbon=(a:number,b:number,h0:number,c:number,d:number,h1:number)=>
      guides.face(at(a,h0),at(b,h0),at(d,h1),at(c,h1))
    for(const s of signs){
      repeat(5,i=>ribbon(s*6*i,s*6*(i+1),0,s*5.76*i,s*5.76*(i+1),.012))
      ribbon(s*26.5,s*28.8,.012,s*7.6,s*9.8,.186)
      ribbon(s*.95,s*3,.012,s*10,s*12,.151)
      ribbon(s*.95,s*1.65,.012,s*.95,s*1.65,.186)
      repeat(3,i=>ribbon(s*3.3*i,s*3.3*(i+1),.186,s*3*i,s*3*(i+1),.2))
    }
    ribbon(-1,1,.012,-1,1,.186)
    shoe(hooks,a+PI/3,.551,soft-.037,.091,.07,.158)
    shoe(inset,a+PI/3,.502,soft-.034,.019,.04,.105)
    // Rear prongs of the adapter overlap the mating collar on the PMA.
    const tip=polar(rear,.678,a+PI/3)
    for(const s of signs){
      const base=polar(.017,.737,a+PI/3+s*.152)
      hooks.tube(base,tip,.024,.018,10,true,Y)
    }
    // Stand-offs with optical targets on the adapter's perimeter.
    const q=[PI/2,PI,PI*1.25][j]
    hooks.rod(polar(.32,.778,q),polar(.32,1.139,q),.045)
    targets.tube(polar(.279,1.139,q),polar(.361,1.139,q),.055,.055,12)
    fittings.tube(polar(.361,1.139,q),polar(.365,1.139,q),.031,.031,12)
  })
}

function adapters(g:Section){
  // 28 in eccentricity. PMA-1 joins Unity and Zarya. PMA-2 / IDA-2 and
  // PMA-3 / IDA-3 project forward and to zenith from Harmony respectively.
  for(const [name,origin,axis] of [['PMA1',[0,-10.1,0],aft],['PMA2',[0,11.3,0],Y],['PMA3',[0,h,side],Z]] as [string,P,P][]){
    const m=g.child(name,origin,axis)
    const delta=name==='PMA1'?ros:-ros
    const pos=(t:number):P=>[0,1.86*t,delta*t]
    repeat(5,i=>{
      const t=i/5
      // 2010 Reference Guide p.62, 1.90 / 1.37 m at the shell end rings.
      m.ink(ebony,'offset-sleeve').tube(pos(t),pos(t+.2),.95-.265*t,.95-.265*(t+.2),36,false,Y)
      m.ink(titanium).tube(pos(t),pos(t+.025),.99-.265*t,.99-.265*t,36,false,Y)
      if(i<4)for(const s of signs){
        const a=plus(pos(t),X,s*(.981-.265*t))
        const b=plus(pos(t+.2),X,s*(.981-.265*(t+.2)))
        m.ink(steel).rod(a,b,.029)
      }
    })
    m.ink(steel).tube(pos(.915),pos(1),.776,.776,36,true,Y)
    if(name==='PMA1')continue
    stationAdapter(m.child('IDA'+name.at(-1),pos(1)))
  }
}

// A readable static kinematic chain. Joint centres are construction aids.
// The shoulder/end stack and the two links sum to the stated nominal length.
function arm(g:Section,name:string,start:P,n:P,a:P,b:P,length:number,count=7){
  const chain=g.child(name,start),link=length*.396,stack=length*.104
  const p=times(unit(n),stack),q=plus(p,unit(a),link),t=plus(q,unit(b),link),tip=plus(t,unit(n),-stack)
  const radius=length<12?.13:.174
  const wrap=chain.ink(white,'boom'),ring=chain.ink(black,'bands'),cam=chain.ink(titanium,'cameras')
  for(const [x,y] of [[p,q],[q,t]]){
    const d=sub(y,x)
    wrap.tube(x,y,radius,radius,12)
    for(const k of [.09,.18,.8,.89])ring.tube(plus(x,d,k),plus(x,d,k+.027),radius+.018,radius+.018,12,false)
    const mount=plus(x,d,.29)
    cam.box(mount,[.43,.42,.43])
    ring.tube(mount,plus(mount,Z,.35),.12,.1,10)
  }
  for(const [x,y] of [[O,p],[tip,t]]){
    const d=sub(y,x)
    ring.tube(x,plus(x,d,.26),radius*1.74,radius*1.6,14)
    wrap.tube(plus(x,d,.26),y,radius*.98,radius*.98,12)
    cam.tube(plus(x,d,.22),plus(x,d,.34),radius*1.68,radius*1.68,14)
  }
  const points=[plus(p,unit(n),-.59*stack),plus(p,unit(n),-.31*stack),p,q,t,
    plus(t,unit(n),-.31*stack),plus(t,unit(n),-.59*stack)]
  if(count===6)points.splice(1,1)
  const axes=[n,X,Y,Y,Y,X,n]
  if(count===6)axes.splice(1,1)
  points.forEach((v,i)=>{
    const joint=chain.child(name+'-joint-'+(i+1),v,axes[i])
    const r=radius*1.63
    joint.ink(ice,'joint').barrel(-r,r,r,r,true,14)
    joint.ink(steel,'cap').barrel(r,r+.048,.69*r,.69*r,true,12)
  })
}

function scienceLabs(k:Section,c:Section){
  const pm=k.child('Kibo-PM',[-side,h,0],L)
  cabin(pm,11.2,2.2,7,ice)
  cbm(pm,[0,8.03,2.33],Z,1.06,false)
  const elm=k.child('Kibo-ELM-PS',[-side-8.03,h,2.33],Z)
  cabin(elm,3.9,2.2,2,white,true)
  const ef=k.child('Kibo-EF',[-side-11.2,h,0],L)
  ef.ink(titanium,'deck').box([0,2.8,0],[4.86,5.6,.72])
  ef.ink(ice).box([0,2.8,.4],[4.98,5.57,.14])
  for(const s of signs){
    repeat(4,i=>{
      const y=.78+i*1.34
      ef.ink(steel).box([s*2.4,y,0],[.32,.83,.66])
      ef.ink(i%3?white:foil).box([s*2.93,y,-.05],[1.1,1.04,i%2?.8:1.16])
      ef.ink(black).tube([s*2.88,y,.33],[s*2.88,y,.72],.21,.22,10)
    })
    ef.ink(silver).rod([s*1.9,.14,.59],[s*1.9,5.52,.59],.086)
  }
  // JEMRMS main arm only, without the removable fine arm.
  k.ink(titanium).box([-12.58,h+1.36,1.67],[.67,.8,.76])
  arm(k,'JEMRMS',[-12.58,h+1.36,1.96],Z,[-.65,.58,.43],[-.56,-.71,-.32],10,6)
  const col=c.child('Columbus',[side,h,0],X)
  cabin(col,6.9,2.25,4,warm)
  // Forward-facing exposed platform. Instruments are representative.
  const rail=c.ink(titanium)
  rail.box([6.32,h+2.29,-.66],[5.32,.35,.39])
  for(let i=0;i<6;i++){
    const x=4.25+i*.84
    rail.rod([x,h+1.62,-1.16],[x,h+2.72,-.71],.082)
    c.ink(i%2?ice:gold).box([x,h+2.84,-.66],[.65,.91,.76])
  }
  for(const s of signs)for(const j of signs){
    c.ink(silver).box([9.26,h+s*.94,j*.93],[.68,1.05,.93])
    c.ink(steel).box([9.61,h+s*.94,j*.93],[.08,.86,.74])
  }
}

function crossCabins(q:Section,t:Section,dome:Section){
  const lock=q.child('Quest',[side,u,0],X)
  cbm(lock,O,aft,1.01,false)
  lock.ink(ice,'equipment-lock').barrel(.15,.56,1,2)
  lock.ink(white,'equipment-lock').barrel(.56,1.8,2,2)
  lock.ink(ice,'equipment-lock').barrel(1.8,2.55,2,.86)
  lock.ink(white,'crew-lock').barrel(2.55,5.22,.85,.85)
  lock.ink(ice,'crew-lock').barrel(5.22,5.5,.85,.53,true)
  lock.ink(steel).barrel(2.45,2.53,.97,.97,false)
  lock.ink(titanium,'inside-hatch',false).barrel(2.54,2.56,.82,.82,true)
  for(const a of [-.64,0,.64,PI-.64,PI+.64]){
    const p=polar(1.13,2.24,a)
    lock.ink(silver,'gas-tank-covers').prism(p,polar(0,.91,a),[0,1.86,0],polar(0,1.02,a+PI/2))
    for(const s of signs)lock.ink(titanium).rod(plus(p,Y,s*.72),polar(1.13+s*.72,1.65,a),.1)
  }
  cbm(lock,[0,4.11,-.94],down,.56)
  for(const s of signs)lock.ink(brass).rod([s*.7,2.63,-.58],[s*.7,5.15,-.58],.049)

  const n=t.child('Tranquility',[-side,u,0],L)
  cabin(n,6.7,2.15,4,ice,true)
  for(const a of [X,L,Z,down])cbm(n,plus([0,-node3-side,0],a,side),a,1.03,a===Z)
  const pmm=t.child('Leonardo',[node3,u+side,0],Y)
  cabin(pmm,6.67,2.25,4,warm)
  pmm.ink(silver,'end-dome').barrel(6.33,6.68,1.69,.85,true)
  const beam=t.child('BEAM',[node3,u-side,0],aft)
  const curve=[[0,1.03],[.44,1.3],[.92,1.48],[1.51,1.61],[2.88,1.61],[3.54,1.33],[3.98,.91]]
  curve.slice(1).forEach(([y,r],i)=>{
    const [a,b]=curve[i]
    beam.ink(white,'inflatable-skin').barrel(a,y,b,r,i===5,32)
    beam.ink(ice).barrel(a,a+.036,b+.026,b+.026,false)
    repeat(16,j=>beam.ink(ice).rod(polar(a,b,j*T/16),polar(y,r,j*T/16),.026))
  })
  const bishop=t.child('Bishop',[-side-6.7,u,0],L)
  bishop.ink(ice,'bell').barrel(0,.42,1.02,1.11)
  bishop.ink(white,'bell').barrel(.42,1.38,1.11,.92)
  bishop.ink(titanium,'end').barrel(1.38,1.76,.92,.29,true)
  repeat(6,i=>bishop.ink(steel).box(polar(.6,1.1,T*i/6),[.23,.44,.23]))

  // ESA: 2.955 m maximum diameter, 1.5 m high, six trapezoidal windows
  // and a circular 0.80 m window on the Earth-facing end.
  const m=dome.child('Cupola',[node3,u,-side],down)
  m.ink(ice,'berth').barrel(0,.28,1.015,1.4775,true)
  m.ink(titanium,'skirt').barrel(.28,.41,1.4775,1.365)
  m.ink(white,'window-frames').barrel(.41,1.4,1.365,.595,false,6)
  m.ink(ice,'window-frames').barrel(1.4,1.475,.595,.595,true)
  m.ink(glass,'round-window').barrel(1.475,1.5,.4,.4,true)
  repeat(6,i=>{
    const a=PI/6+T*i/6,rad=polar(0,1,a),tan=polar(0,1,a+PI/2)
    const v1=polar(.52,1.125,a),v2=polar(1.32,.59,a)
    m.ink(glass,'trapezoid-windows').face(plus(v1,tan,.526),plus(v1,tan,-.526),
      plus(v2,tan,-.23),plus(v2,tan,.23))
    const base=polar(.42,1.29,a),end=polar(.96,1.83,a)
    m.ink(ice,'open-shutters').face(plus(base,tan,.53),plus(base,tan,-.53),
      plus(end,tan,-.29),plus(end,tan,.29))
    m.ink(silver).rod(plus(base,tan,-.56),plus(base,tan,.56),.048)
    m.ink(silver).rod(base,plus(base,rad,-.15),.082)
  })
  m.ink(ice,'open-shutters').tube([.875,1.5,0],[.875,1.55,0],.416,.416,18)
  m.ink(titanium).rod([.425,1.49,0],[.635,1.49,0],.051)
}

// The ROS arrays are not part of the eight USOS power channels. The FGB
// arrays are shown partially retracted for HRS clearance (NTRS 20250002285,
// p. 3). The accordion pitch and the MLM array angle are illustrative.
function russianArrays(g:Section,p:P,half:number,width:number,fold=false,yaw=0){
  const span:P=[cos(yaw),sin(yaw),0],w:P=[-sin(yaw),cos(yaw),0]
  const chord=plus(times(w,cos(.43)),Z,-sin(.43)),normal=cross(span,chord)
  const dark=g.ink(blue,'array-cells'),sheets=g.ink('#334e64','alternate-cells')
  const rails=g.ink(ice,'array-frames')
  for(const s of signs){
    const end=times(span,s)
    const start=plus(p,end,2.48)
    rails.tube(plus(p,end,1.2),start,.2,.145,10)
    const n=fold?10:14
    const at=(i:number,t:number)=>plus(plus(plus(p,end,2.48+i*(half-2.48)/n),chord,width*t),normal,fold&&i%2?.84:0)
    repeat(n,i=>{
      const a=at(i,-.5),b=at(i,.5),c=at(i+1,.5),d=at(i+1,-.5)
      const panel=i%3?dark:sheets
      panel.face(a,b,c,d)
      rails.rod(a,b,.029)
      rails.rod(a,d,.044);rails.rod(b,c,.044)
      for(const t of [-.25,0,.25])rails.rod(at(i,t),at(i+1,t),.017)
    })
    rails.rod(at(n,-.5),at(n,.5),.038)
  }
}
// Station side of the probe and drogue mechanism. Open outlines denote
// the position of a docking seat, not an occupancy record. The four
// lateral Prichal interfaces have distinct closed covers in this view.
function russianDock(g:Section,p:P,n:P,profile:'joined'|'seat'|'side'='joined'){
  const at=(r:number)=>plus(p,n,r),joined=profile==='joined'
  g.ink(ice).tube(at(-.446),at(-.14),.86,.77,24,joined)
  g.ink(steel).tube(at(-.14),at(-.062),.796,.796,24,joined)
  if(joined){
    g.ink(silver,'port-rim').tube(at(-.062),p,.712,.712,24)
    return
  }
  const u=unit(cross(n,n[0]===0?X:Y)),v=cross(n,u)
  const point=(a:number,r:number,t=0)=>plus(plus(at(t),u,r*cos(a)),v,r*sin(a))
  const side=profile==='side',rim=g.ink(silver,'port-rim')
  const outer=side?.739:.65,inner=side?.581:.4
  rim.tube(at(-.062),p,outer,outer,32,false)
  rim.tube(at(-.1),p,inner,inner,32,false)
  repeat(32,i=>{
    const a=i*T/32,b=(i+1)*T/32
    rim.face(point(a,inner),point(a,outer),point(b,outer),point(b,inner))
    rim.face(point(b,inner,-.062),point(b,.796,-.062),point(a,.796,-.062),point(a,inner,-.062))
  })
  if(side){
    g.ink(linen,'side-cover').tube(at(-.069),at(-.013),.582,.58,32)
    g.ink(titanium).tube(at(-.013),p,.25,.25,24)
    return
  }
  g.ink(titanium,'drogue').tube(at(-.281),at(-.1),.077,.4,32,false)
  g.ink(black,'docking-cone').tube(at(-.29),at(-.24),.09,.09,16)
  repeat(8,j=>{
    const a=T*(j+.5)/8
    g.ink(brass,'locks').tube(point(a,.699,-.11),point(a,.699,-.035),.042,.042,8)
    rim.rod(point(a,.607,-.045),point(a,.722,-.045),.027)
  })
}
function rusBody(g:Section,points:number[][],shade:string){
  for(let i=1;i<points.length;i++){
    const [a,r]=points[i-1],[b,R]=points[i]
    g.ink(i%3?shade:ice,'insulation').barrel(a,b,r,R)
    g.ink(silver,'bands').barrel(a,a+.055,r+.037,r+.037)
    if(b-a<.42)continue
    repeat(12,k=>{
      const q=k*T/12+PI/12
      g.ink(k%3?ice:brass).rod(polar(a,r+.024,q),polar(b,R+.024,q),k%3?.018:.032)
    })
  }
}
function rosCore(g:Section,n:Section){
  const f=g.child('Zarya',[0,fgb,ros],aft)
  russianDock(f,O,aft)
  rusBody(f,[[.4,.82],[.89,1.38],[2.18,1.38],[3.2,2.05],[5.38,2.05],
    [7.49,2.05],[9.64,2.05],[11.34,2.05],[12.61,.848]],warm)
  russianDock(f,[0,12.99,0],Y)
  russianDock(f,[0,1.54,-1.546],down)
  repeat(6,i=>{
    const a=T*i/6+.22
    f.ink(titanium).rod(polar(3.9,2.128,a),polar(11.3,2.128,a),.099)
  })
  russianArrays(g,[0,fgb-5.2,ros],5.94,3.22,true)

  const service=g.child('Zvezda',[0,sm,ros],aft)
  russianDock(service,O,aft)
  rusBody(service,[[.419,.86],[1,1.364],[1.99,1.364],[2.53,1.16],[3.19,1.46],
    [5.5,1.46],[6.64,2.1],[8.37,2.1],[10.71,2.1],[11.88,1.9],[12.711,.812]],ice)
  russianDock(service,[0,13.1,0],Y,'seat')
  for(const s of signs){
    russianDock(service,[0,1.46,s*1.546],[0,0,s])
    service.ink(black).tube([s*1.13,11.3,0],[s*1.13,12.53,0],.217,.39,14)
    service.ink(titanium).tube([s*1.13,12.5,0],[s*1.13,12.56,0],.404,.41,14,false)
  }
  repeat(5,i=>{
    const p:P=[0,3.38+i*.45,-1.455]
    service.ink(titanium).tube(p,plus(p,down,.063),.197,.197,14)
    service.ink(glass,'viewports').tube(plus(p,down,.064),plus(p,down,.083),.142,.142,14)
  })
  service.ink(titanium).rod([0,10.54,1.8],[0,10.54,3.6],.074)
  service.ink(ice,'antenna').tube([0,10.54,3.6],[0,10.77,3.75],.24,.76,22,false)
  russianArrays(g,[0,sm-5.83,ros],14.85,3.04)

  const poisk=g.child('Poisk',[0,hub,ros+1.546],Z)
  const rassvet=g.child('Rassvet',[0,fgb-1.54,ros-1.546],down)
  for(const [m,len,r] of [[poisk,4.9,1.275],[rassvet,6,1.175]] as const){
    russianDock(m,O,aft)
    rusBody(m,[[.43,.77],[1.11,r],[len/2,r],[len-.99,r],[len-.42,.792]],white)
    russianDock(m,[0,len,0],Y,'seat')
    if(m===poisk)for(const s of signs)cbm(m,[s*(r+.06),len*.51,0],[s,0,0],.525)
    else for(const a of [.65,PI-.65])m.ink(titanium).rod(polar(1.09,r,a),polar(5,r,a),.081)
  }

  const top=ros-1.546,mlm=n.child('Nauka',[0,hub,top],down)
  russianDock(mlm,O,aft)
  rusBody(mlm,[[.425,.874],[1.48,2.05],[3.41,2.05],[5.45,2.05],[7.78,2.05],
    [9.8,2.05],[11.24,1.39],[12.19,1.39],[12.68,.812]],warm)
  russianDock(mlm,[0,13.1,0],Y)
  russianArrays(n,[0,hub,top-6.45],11.8,3.28,false,-PI/4)
  n.ink(titanium).box([1.425,hub+1.425,top-2.25],[.694,.694,.715])
  arm(n,'ERA',[1.596,hub+1.596,top-2.25],[1,1,0],[.36,.33,-.86],[-.32,-.4,-.89],11.3)
  const sphere=n.child('Prichal',[0,hub,top-14.97])
  const wall=sphere.ink(white,'node-shell'),seams=sphere.ink(ice,'seams')
  for(const d of [X,L,Y,aft,Z,down]){
    // Six annular spherical patches leave all six seats clear. A closed
    // sphere would obstruct the throat of the nadir docking cone.
    const u=d[1]===0?Y:X,v=cross(d,u)
    const point=(a:number,t:number)=>{
      const lo=Math.asin(.764/1.63),hi=Math.atan(1/Math.max(Math.abs(sin(a)),Math.abs(cos(a))))
      const e=lo+(hi-lo)*t,r=1.63*sin(e)
      return plus(plus(times(d,1.63*cos(e)),u,r*cos(a)),v,r*sin(a))
    }
    repeat(32,i=>{
      const a=T*i/32,b=T*(i+1)/32
      repeat(4,j=>wall.face(point(a,j/4),point(a,(j+1)/4),point(b,(j+1)/4),point(b,j/4)))
      if(i%4===0)repeat(4,j=>seams.rod(point(a,j/4),point(a,(j+1)/4),.022))
    })
    sphere.ink(titanium,'node-collars').tube(times(d,1.391),times(d,1.486),.747,.89,32,false)
    russianDock(sphere,times(d,1.87),d,d===Z?'joined':d===down?'seat':'side')
  }
}

// S0 and two strings of 1,3,4,5,6. The alpha joints sit between 3 and
// 4. Z1 on Unity is a separate vertical truss. Outboard stationing is
// interpolated between the public span and the inward attachments.
const height=5.55,inner=31.08,outer=(108.5-39*.3048)/2
function girder(g:Section,start:number,end:number,d:number,panels:number,wrap=false){
  const vertices:P[]=[[-1.65,1.14],[.9,1.67],[1.77,1.13],[1.77,-1.13],[.88,-1.67],[-1.65,-1.14]]
    .map(([y,z]):P=>[0,d*y,d*z+height])
  const at=(i:number,j:number)=>plus(vertices[i%6],X,start+(end-start)*j/panels)
  const ribs=g.ink(warm,'longerons'),lace=g.ink(titanium,'braces'),lids=g.ink(linen,'covers')
  repeat(6,i=>{
    ribs.rod(at(i,0),at(i,panels),.121)
    repeat(panels,j=>{
      const a=at(i,j),b=at(i+1,j),c=at(i+1,j+1),v=at(i,j+1)
      ribs.rod(a,b,.092)
      if(wrap&&[0,1,3,4].includes(i))lids.face(a,b,c,v)
      if(j%2)lace.rod(a,c,.063)
      else lace.rod(b,v,.063)
      if(i===2||i===5)lace.rod(j%2?b:a,j%2?v:c,.055)
    })
    ribs.rod(at(i,panels),at(i+1,panels),.11)
  })
  if(wrap)repeat(panels,i=>{
    const x=start+(end-start)*(i+.5)/panels,w=Math.abs(end-start)/panels
    g.ink(i%3===2?foil:silver,'equipment').box([x,0,height],[w-.16,2.75,1.95])
    g.ink(steel).box([x,1.381,height],[w-.26,.12,.22])
  })
}
function backbone(g:Section){
  const z1=g.child('Z1',[0,u,side])
  z1.ink(silver,'berth').tube(O,[0,0,.32],1.03,1.19,28,true)
  for(const s of signs)for(const t of signs){
    const a:P=[s*1.36,t*1.24,0],b:P=[s*1.36,t*1.24,3.47]
    z1.ink(titanium).rod(a,b,.095)
    z1.ink(silver).rod(a,[-b[0],b[1],b[2]],.067)
    z1.ink(silver).rod(a,[b[0],-b[1],b[2]],.067)
    z1.ink(white,'gyros').tube([s*.68,t*.58,1.73],[s*.68,t*.58,2.96],.553,.553,10)
  }
  z1.ink(silver).box([0,0,3.39],[3.04,2.86,.34])
  for(const s of signs){
    z1.ink(white).box([s*.96,0,3.62],[.81,2.49,.17])
    z1.ink(steel).rod([s*.925,-1.13,3.74],[s*.925,1.13,3.74],.051)
  }
  z1.ink(ice).box([0,0,.49],[2.55,2.45,.85])
  for(const s of signs){
    const end:P=[s*2.29,s*.61,4.89]
    const n:P=[s*.36,s*.22,.895]
    z1.ink(steel).rod([s*1.1,0,3.42],end,.096)
    z1.ink(white,'Ku-reflectors').tube(end,plus(end,n,.33),.16,.995,24,false)
    z1.ink(ice).rod(end,plus(end,n,.768),.064)
    z1.ink(black).tube(plus(end,n,.75),plus(end,n,.89),.115,.115,10)
  }
  const s0=g.child('S0')
  girder(s0,-6.7,6.7,1,6,true)
  for(const s of signs)for(const t of signs){
    const root:P=[s*1.24,t*2.27,1.82]
    const tip:P=[s*2.21,t*1.09,height-1.36]
    const sideBrace:P=[s*3.91,t*1.05,height-1.32]
    s0.ink(ice).box(root,[.35,.56,.43])
    s0.ink(silver,'lab-struts').rod(root,tip,.15)
    s0.ink(warm,'lab-struts').rod(root,sideBrace,.132)
    s0.ink(steel).rod([s*1.69,t*2.02,2.74],[s*3.14,t*1.05,height-1.32],.092)
  }
  for(const s of signs){
    const tag=s===1?'S':'P'
    const m=g.child(tag+'1')
    girder(m,6.7*s,20.4*s,1,6,true)
    const three=g.child(tag+'3')
    girder(three,s*20.4,s*25.24,.98,4)
    for(const j of signs){
      const start:P=[25.2*s,j*.91,height-.86],stop:P=[25.2*s,j*.91,height+.86]
      three.ink(silver).rod(start,stop,.11)
    }
    const sarj=three.child(tag+'-alpha-joint',[s*25.08,0,height],times(X,s))
    sarj.ink(titanium,'race').barrel(0,.72,1.607,1.607,true,32)
    sarj.ink(warm,'insulation').barrel(.18,.54,1.72,1.72,false,32)
    repeat(12,j=>sarj.ink(steel).box(polar(.35,1.696,j*T/12),[.29,.44,.32]))
    girder(g.child(tag+'5'),s*33.34,s*36.71,.71,2)
    for(const [k,start,end,center] of [[4,25.8,33.34,inner],[6,36.71,47,outer]]){
      const m=g.child(tag+k)
      girder(m,s*start,s*end,.8,k===6?4:3,true)
      const axle=m.ink(titanium,'drive-housing')
      axle.tube([s*(end-.45),0,height],[s*center,0,height],1.17,.98,16)
      for(const j of signs){
        axle.tube([s*center,0,height],[s*center,1.84*j,height],.63,.525,20)
        m.ink(ice,'beta-assembly').tube([s*center,1.66*j,height],[s*center,1.97*j,height],.759,.759,20)
      }
      const count=k===6?6:4
      repeat(count,j=>{
        const x=s*(start+.87+j*1.13)
        m.ink(unitColor(j),'orbital-replacement-units').box([x,0,height+1.21],[.95,1.57,.52])
        m.ink(titanium).box([x,0,height+1.49],[.33,1.05,.08])
      })
    }
  }
  // Service ducts and stand-offs above the S0, P1, S1 bays.
  for(const s of signs){
    const ducts=g.ink(steel,'service-runs')
    for(const j of [-1,1]){
      const x0=1.28*s,x1=19.87*s,y=.18+.24*j
      const z=height+1.63+j*.048
      ducts.rod([x0,y,z],[x1,y,z],.063)
      repeat(9,i=>{
        const x=s*(1.64+i*2.18)
        g.ink(ice,'clamps').box([x,y,z],[.13,.19,.19])
      })
    }
    for(const x of [2.1,5.7,8.2,13.9,17.35]){
      const a=x*s
      g.ink(silver,'junction-boxes').box([a,-.87,height+1.432],[.77,.96,.28])
      g.ink(ice,'junction-boxes').box([a,-.87,height+1.59],[.56,.52,.08])
    }
    g.ink(silver,'transporter-rails').box([0,1.968,height+s*1.05],[40.46,.31,.17])
    g.ink(steel,'transporter-rails').box([0,2.153,height+s*1.05],[40.44,.096,.21])
  }
}
function unitColor(i:number){return [white,warm,silver][i%3]}

function hardware(m:Section,g:Section){
  // The collimator/tank silhouette of AMS-02 at the inboard zenith
  // attachment on S3. External pallets are not a dated payload manifest.
  const ams=g.child('AMS-02',[21.91,0,height+1.5],Z)
  ams.ink(silver).box([0,.19,0],[2.57,.48,3.3])
  ams.ink(white,'tracker').barrel(.32,2.49,1.23,1.23,true,16)
  ams.ink(steel,'tracker').barrel(2.48,2.82,1.17,1.02,true,16)
  ams.ink(black,'aperture').barrel(2.82,2.89,.86,.86,true,16)
  for(const s of signs)ams.ink(foil,'radiators').box([1.293*s,1.58,0],[.13,2.72,2.5])
  for(const [x,z] of [[-23.34,1],[-22.41,-1],[24.23,1],[22.49,-1]]){
    const d=g.child('external-carrier-'+x,[x,0,height+z*1.46],[0,0,z])
    d.ink(titanium,'rail').box([0,.12,0],[1.86,.4,3.17])
    for(let i=0;i<3;i++){
      const y=(i-1)*1.06
      d.ink(i===0?gold:ice,'equipment').box([0,.82,y],[1.73,1.1-i*.18,.88])
      d.ink(steel,'connectors').box([0,1.42-i*.09,y],[.65,.14,.5])
    }
  }
  const p=m.child('mobile-base',[6.84,2.34,height])
  p.ink(titanium).box([0,.086,0],[5.6,.52,2.71])
  p.ink(ice).box([0,.53,0],[5.68,.45,3.12])
  for(const d of [-1,0,1]){
    p.ink(titanium).box([d*1.13,.772,0],[.97,.045,2.49])
    p.ink(silver).box([d*1.13,.847,0],[.856,.143,2.33])
    p.ink(steel).box([d*1.13,.93,0],[.53,.054,.52])
  }
  for(const s of signs)for(const t of signs){
    const a:P=[s*2.08,.79,t*.92]
    p.ink(steel).tube(a,plus(a,Y,.29),.32,.23,14)
    p.ink(gold).tube(plus(a,Y,.28),plus(a,Y,.37),.218,.218,12)
    p.ink(silver).box([s*2.175,-.17,t*1.03],[1.04,.29,.45])
  }
  // Canadarm2, CSA data sheet. Three shoulder, one elbow, three wrist.
  arm(m,'Canadarm2',[8.92,3.50,height+.92],Y,[.72,.25,.65],[.1,.66,-.74],17)
}

// The six main heat rejection units sit on the P1 / S1
// radiator beams. The four photovoltaic units turn with the alpha joints.
// NASA ATCS Overview p. 14 and Operating an Outpost, ch. 11, Fig. 7.
function radiator(g:Section,count:number,width:number,pitch:number){
  const paint=g.ink(white,'face'),trim=g.ink(silver,'hinges')
  repeat(count,i=>{
    const y=(i+.5)*pitch
    paint.box([0,y,0],[width,pitch-.034,.035])
    trim.box([0,i*pitch,.005],[width+.005,.052,.095])
    for(const s of signs){
      const x=s*(width/2-.12)
      g.ink(ice,'fluid-lines').box([x,y,.032],[.071,pitch,.026])
      g.ink(ice,'fluid-lines').box([x,y,-.032],[.071,pitch,.026])
      g.ink(titanium,'end-flexures').box([x,i*pitch,.003],[.26,.13,.132])
    }
    repeat(5,j=>{
      const x=(j-2)*width/6
      g.ink(ice,'fluid-lines').rect([x,y,.022],[.034,0,0],[0,pitch-.042,0])
    })
  })
  trim.box([0,count*pitch,.005],[width,.052,.095])
}
function cooling(h:Section,p:Section){
  let hrs:Section|undefined,pvr:Section|undefined
  for(const s of signs){
    const tag=s<0?'P':'S',z=height+.4,n:P=[0,-cos(.26),sin(.26)]
    const a:P=[s*13.55,-2.02,z]
    h.ink(silver,'radiator-beam').tube([s*7.53,-2.02,z],[s*19.55,-2.02,z],.244,.244,12)
    for(const end of [7.8,19.25]){
      h.ink(titanium,'rotary-joint').tube([s*end,-1.31,z],[s*end,-2.09,z],.44,.44,16)
    }
    for(const j of [-1,0,1]){
      const origin=plus(a,X,3.9*j)
      const b=h.child(tag+'1-HRS-'+(j+2),plus(origin,n,1.7),n)
      for(const r of signs){
        const mount=plus(origin,X,1.297*r)
        h.ink(ice,'hinge-struts').rod(plus(origin,X,.75*r),plus(mount,n,1.75),.094)
        h.ink(titanium,'hinge-struts').rod(mount,plus(mount,n,1.75),.055)
      }
      if(hrs)b.batches=hrs.batches
      else{radiator(b,8,3.4,2.7);hrs=b}
    }
    for(const [k,x] of [[4,28.4],[6,43.48]]){
      const b=p.child(tag+k+'-PVR',[x*s,0,height-1.59],down)
      p.ink(titanium,'deployment-box').box([x*s,0,height-1.37],[3.42,.77,.61])
      if(pvr)b.batches=pvr.batches
      else{radiator(b,7,3.12,1.79);pvr=b}
    }
  }
}

// Positions at ONE reference alpha / beta setting. NASA imagery diagram
// NTRS 20170001359 p. 5 marks the eight channels. Fore and aft are not
// permanent assignments once the outer trusses turn to follow the Sun.
const sawLength=112*.3048,sawWidth=39*.3048,rootY=73/2-sawLength
const channelList=[
  ['4B',-outer,1,2021],['2B',-outer,-1,2021],['2A',-inner,1,2026],['4A',-inner,-1,2022],
  ['3A',inner,1,2022],['1A',inner,-1,2023],['1B',outer,1,2023],['3B',outer,-1,2026],
] as const
function legacyWing(m:Section){
  const mast=m.ink(silver,'mast'),hardware=m.ink(gold,'blanket-boxes'),trim=m.ink(brass,'guides')
  const foot=m.ink(ice,'mast-canister')
  foot.barrel(1.87,2.66,.485,.485,true,24)
  for(const y of [1.96,2.19,2.59])mast.barrel(y,y+.043,.512,.512,false,24)
  foot.barrel(2.645,2.773,.522,.512,false,24)
  // Four chords enter the canister just inside its upper rim.
  const half=.322
  // Four longitudinal chords and diagonals. Mesh pattern is schematic.
  for(const s of signs)for(const j of signs){
    const x=half*s,z=half*j
    mast.rod([x,2.62,z],[x,36.37,z],.042)
    repeat(32,i=>{
      const a=2.86+i*33.51/32,b=2.86+(i+1)*33.51/32
      const nx=s===j?-x:x,nz=s===j?z:-z
      mast.rod([x,a,z],[nx,a,nz],.029)
      mast.rod([x,a,z],[nx,b,nz],.031)
    })
  }
  m.ink(ice,'mast-cap').barrel(36.19,36.5,.417,.417,true,16)
  // STS-117 press kit pp.46–47. SSU and power cabling at the base,
  // blanket restraints either side of the mast. Cable paths are schematic.
  const harness=m.ink('#9f7031','ribbon-cables')
  const unit=m.ink(titanium,'shunt-unit')
  unit.box([0,2.076,-.55],[.87,.391,.532])
  for(let k=-3;k<=3;k++)mast.box([k*.112,2.076,-.824],[.057,.35,.026])
  const a=rootY+.26,b=36.29,w=4.747
  for(const s of signs){
    const x=s*3.323
    for(const y of [rootY+.131,36.369]){
      const length=sawWidth*.5-.32
      hardware.box([s*(length/2+.32),y,0],[length,.262,.243])
      for(const side of signs){
        mast.rod([s*.26,y,.134*side],[s*2.4,y,.134*side],.069)
      }
      trim.box([x,y,.134],[w,.049,.055])
      repeat(8,i=>{
        const end=x+(i-3.5)*.626
        mast.box([end,y,-.126],[.078,.251,.052])
        trim.box([end,y,.129],[.036,.235,.046])
      })
    }
    const backing=m.ink('#a5693d','polyimide-back')
    backing.rect([x,(a+b)/2,-.026],[w,0,0],[0,b-a,0])
    // 41 strings on each blanket. The two longitudinally adjacent folds
    // of a string share one electrical label. The small grid represents
    // banks of cells without instantiating 32,800 individual cells.
    const pitch=(b-a)/41
    repeat(41,i=>{
      const y=a+(i+.5)*pitch
      const bank=m.ink(i%4===0?'#394858':'#293c52','silicon-cells')
      for(const j of signs)bank.rect([x,y+j*pitch*.25,.024],[w,0,0],[0,pitch*.5-.029,0])
      trim.rect([x,y,.026],[w,0,0],[0,.023,0])
      trim.rect([x,y-pitch*.5,.026],[w,0,0],[0,.035,0])
      m.ink('#764c34','back-traces').rect([x,y-pitch*.5,-.031],[w,0,0],[0,.042,0])
    })
    for(let j=-2;j<=2;j++){
      const cx=x+j*w/4
      trim.rect([cx,(a+b)/2,.035],[j%2?.034:.055,0,0],[0,b-a,0])
      hardware.rect([cx,(a+b)/2,-.038],[j%2?.019:.03,0,0],[0,b-a,0])
    }
    for(const j of signs){
      const edge=x+j*(w/2+.036)
      hardware.box([edge,(a+b)/2,0],[.071,b-a+.17,.086])
      trim.rod([edge,a-.097,.085],[edge,b+.056,.085],.019)
      // NTRS 20250003637 p.10. The return paths are shared near
      // the roots. The inboard and outboard runs are kept distinct.
      harness.box([edge,(a+b)/2,-.049],[.09,b-a,.014])
      const socket:P=[edge,rootY+.13,-.174]
      unit.box(socket,[.188,.143,.146])
      const port:P=[s*.375,2.148,-.57-.14*j]
      const elbow:P=[edge-s*.11,rootY-.073,port[2]]
      harness.rod(socket,elbow,.041)
      harness.rod(elbow,port,.046)
    }
  }
}
const cant=10*deg,rollY=2.51,rollZ=1.04
function rollOut(m:Section){
  // NTRS 20190032191 p. 5 for the cant. Flown blanket dimensions from
  // the 2023-06-15 EVA report replace the pre-flight diagram's estimates.
  const rails=m.ink(gold,'edge-booms'),frame=m.ink(ice,'mounting-frame')
  const length=18.2,width=6,boomRadius=6.5*.0254/2
  const plates=m.ink(titanium,'mod-kit')
  const leads=m.ink('#b98540','jumpers')
  // Coordinates of lifting pads on the original mast in the canted
  // local frame. The brackets rotate together with the beta gimbal.
  const pad=(x:number,y:number,z:number):P=>[x,
    (y-rollY)*cos(cant)+(z-rollZ)*sin(cant),
    -(y-rollY)*sin(cant)+(z-rollZ)*cos(cant)]
  m.ink('#966141','backsheet').rect([0,length*.5,-.023],[width,0,0],[0,length,0])
  for(const s of signs){
    const x=s*1.517
    const face=m.ink('#552e35','rollout-cells')
    face.rect([x,length/2,0],[2.966,0,0],[0,length,0])
    // NASA Glenn SPW 2024 slide 7 (NTRS 20240004278). Two banks,
    // each laid out as three columns of 32 module positions. The gaps
    // are graphic separators, not a model of individual cell gaps.
    repeat(32,i=>{
      const pitch=length/32
      for(const j of [-1,0,1]){
        m.ink(i%3?'#743934':'#874d40','rollout-cells')
          .rect([x+j*.963,(i+.5)*pitch,.008],[.939,0,0],[0,pitch-.023,0])
      }
      rails.rect([x,i*pitch,.018],[2.938,0,0],[0,.023,0])
    })
    for(const j of signs){
      rails.rect([x+j*.4815,length/2,.021],[.021,0,0],[0,length,0])
    }
    rails.tube([s*3.013,0,0],[s*3.013,length,0],boomRadius,boomRadius,12)
    frame.rod([s*.029,0,.057],[s*.029,length,.057],.039)
    for(const y of [0,length])rails.tube([s*.079,y,0],[s*3.14,y,0],.132,.132,12)
    frame.tube([s*3.08,length,0],[s*3.19,length,0],.209,.209,12)
    frame.box([s*1.54,-.094,-.072],[2.94,.24,.217])
    // Fig.6: short lateral brackets, longer paired struts inward
    // toward the base, and a centre member held at the upper rim.
    const key:P=[s*.486,-.107,-.235]
    const lower=pad(s*.321,1.998,.366)
    const upper=pad(s*.428,2.537,.234)
    for(const support of [lower,upper]){
      frame.rod(support,key,.04)
      plates.box(support,[.158,.126,.134])
    }
    plates.box(key,[.138,.14,.177])
    frame.rod(key,[s*.49,-.11,-.045],.062)
    frame.rod(key,pad(s*.33,2.648,.348),.035)
    // Fold seam, end restraint and power leads are a structural key,
    // not a count of flight connectors or a recovered cable drawing.
    plates.box([s*2.995,-.09,0],[.184,.314,.278])
    for(const x of [.27,.58,.91]){
      plates.box([s*x,-.165,-.159],[.213,.172,.116])
      leads.rod([s*x,-.174,-.196],[s*x,-.293,-.26],.019)
    }
    const path:P[]=[[s*.917,-.268,-.253],[s*.901,-.405,-.377],
      pad(s*.699,2.147,.385),pad(s*.644,2.066,.23),pad(s*.426,2.139,.274)]
    for(let j=1;j<path.length;j++)leads.rod(path[j-1],path[j],.026)
  }
  frame.rod(pad(0,2.695,.485),[0,-.087,-.19],.048)
  plates.box([0,-.118,-.206],[1.206,.115,.144])
  m.ink(steel,'centre-hinge').box([0,-.036,0],[.38,.49,.44])
}
function power(c:C){
  const legacy=part(c,'solar',[0,.44,.71])
  const epochs=new Map([2021,2022,2023,2026].map((year,i)=>
    [year,part(c,'irosa-'+year,[[-.83,-.36,.45,.94][i],.12,1.02+i*.34])] as const))
  let oldWing:Section|undefined,newWing:Section|undefined
  for(const [label,x,sign,year] of channelList){
    const a=legacy.child(label+'-SAW',[x,0,height],[0,sign,0])
    a.node.userData={role:'SAW',channel:label}
    if(oldWing)a.batches=oldWing.batches
    else{legacyWing(a);oldWing=a}
    const b=epochs.get(year)!.child(label+'-iROSA',[x,sign*rollY,height+rollZ],[0,sign,0])
    b.node.rotateX(cant)
    b.node.userData={role:'iROSA',channel:label,year}
    if(newWing)b.batches=newWing.batches
    else{rollOut(b);newWing=b}
  }
  return [legacy,...epochs.values()]
}

export function buildIss(c:C){
  if(c.vehicle.id!=='iss')return false
  const body=part(c,'body',O),dock=part(c,'docking',[0,.9,.93])
  const kibo=part(c,'kibo',[-1.6,.91,.23]),col=part(c,'columbus',[1.3,.92,-.2])
  const quest=part(c,'quest',[1.46,-.34,-.39]),tranquility=part(c,'tranquility',[-1.32,-.52,-.32])
  const cupola=part(c,'cupola',[-1.32,-.52,-1.44])
  const russian=part(c,'russian',[0,-1.63,.05]),nauka=part(c,'nauka',[0,-1.64,-1.29])
  const frame=part(c,'frame',[0,.12,1.45]),instruments=part(c,'instruments',[.48,.17,2.5])
  const canadarm=part(c,'canadarm',[.87,1.35,2.05])
  const radiators=part(c,'radiators',[0,-1.28,1.49]),pvr=part(c,'pvr',[0,.13,-1.1])
  mainSpine(body);adapters(dock);scienceLabs(kibo,col);crossCabins(quest,tranquility,cupola)
  rosCore(russian,nauka);backbone(frame);hardware(canadarm,instruments);cooling(radiators,pvr)
  const groups=[body,dock,kibo,col,quest,tranquility,cupola,russian,nauka,frame,
    instruments,canadarm,radiators,pvr,...power(c)]
  for(const g of groups)g.finish(c)
  return true
}
