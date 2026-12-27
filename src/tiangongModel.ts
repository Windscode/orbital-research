import * as THREE from 'three'
import {vec} from './missionHardware'
import type {ModelBuilderContext, Point3} from './modelTypes'

type P=Point3
type C=ModelBuilderContext
const {PI,sin,cos,sqrt}=Math,tau=2*PI
const X:P=[1,0,0],Y:P=[0,1,0],Z:P=[0,0,1]
const ice='#e9e8df',enamel='#f4f2e9',grey='#c2c8c7',alloy='#a2aab0',steel='#79818b'
const seam='#606876',black='#202933',glass='#223746',tape='#bd5544',foil='#c88d43'
const brass='#e0b368',pale='#eddaac',ochre='#9a6434',blue='#2e5377',panel='#1e303f'

// 2022-11-03 after Mengtian's transfer. Only the three permanent modules.
// Display frame, not a GNC coordinate system. +Y forward, +Z nadir, -X Wentian
// (station right), +X Mengtian (station left). Origin at the node centre.
// Layout in approximate metres before one shared display reduction. Section
// boundaries are read from Wang et al., doi:10.34133/space.0035, Figs. 2–4.
// Origins in those side views are the forward or inboard mating planes.
// Tianhe 19..959, seams at 185,493,780,902 px. Wentian 99..971, seams 570,693.
// Mengtian 100..972, load section 509..731, cargo lock 542..670. The stations
// below round these readings, not manufacturing coordinates or tolerances.
const scale=.2,port=1.85,aft=16.6-port
const wt={work:9.67,resource:12.2},mt={work:8.4,resource:12.95}
const lab=17.9,drive=17.52
const point=(x:number,r:number,angle:number):P=>[x,r*cos(angle),r*sin(angle)]
const direction=(angle:number):P=>[0,cos(angle),sin(angle)]
const array=(n:number,fn:(i:number)=>void)=>{for(let i=0;i<n;i++)fn(i)}
const signs=[-1,1] as const
const plus=(p:P,normal:P,d:number):P=>[p[0]+d*normal[0],p[1]+d*normal[1],p[2]+d*normal[2]]

// Batch small repeated fittings in their own named meshes. Separate vertices
// per facet preserve hard edges. No texture files, billboards or borrowed mesh.
class Facets {
  pos:number[]=[]
  index:number[]=[]
  face(...v:P[]){
    const k=this.pos.length/3
    for(const p of v)this.pos.push(...p)
    for(let i=2;i<v.length;i++)this.index.push(k,k+i-1,k+i)
  }
  rod(a:P,b:P,r:number,sides=5){
    const n=vec(...b).sub(vec(...a)).normalize()
    const u=n.clone().cross(Math.abs(n.x)>.9?vec(0,1,0):vec(1,0,0)).normalize()
    const v=n.clone().cross(u)
    const off=(p:P,i:number)=>vec(...p).addScaledVector(u,r*cos(tau*i/sides))
      .addScaledVector(v,r*sin(tau*i/sides)).toArray() as P
    for(let i=0;i<sides;i++)this.face(off(a,i),off(a,i+1),off(b,i+1),off(b,i))
  }
  geometry(){
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.pos,3))
    g.setIndex(this.index)
    g.computeVertexNormals()
    return g
  }
}

type Fitting={
  root:THREE.Group;holder:THREE.Group;tag:string;geometry:THREE.BufferGeometry
  color:string;outer:boolean;placement:THREE.Object3D
}

// Bake identical named fittings into one local buffer per material and part.
// Keep the primary body sections, moving joint units and separate wings
// addressable. The geometry remains indexed, including all hard seams.
function combined(items:Fitting[]){
  const pos:number[]=[],norm:number[]=[],idx:number[]=[]
  const vertex=new THREE.Vector3(),nm=new THREE.Matrix3()
  for(const {placement,geometry} of items){
    const start=pos.length/3,p=geometry.getAttribute('position'),n=geometry.getAttribute('normal')
    placement.updateMatrix()
    nm.getNormalMatrix(placement.matrix)
    for(let k=0;k<p.count;k++){
      vertex.fromBufferAttribute(p,k).applyMatrix4(placement.matrix)
      pos.push(vertex.x,vertex.y,vertex.z)
      vertex.fromBufferAttribute(n,k).applyNormalMatrix(nm)
      norm.push(vertex.x,vertex.y,vertex.z)
    }
    const seq=geometry.index
    for(let k=0;k<(seq?.count??p.count);k++)idx.push(start+(seq?seq.getX(k):k))
  }
  const mesh=new THREE.BufferGeometry()
  mesh.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  mesh.setAttribute('normal',new THREE.Float32BufferAttribute(norm,3))
  mesh.setIndex(idx)
  return mesh
}

class Shop {
  jobs:Fitting[]=[]
  finish(){
    const batches=new Map<string,Fitting[]>()
    for(const job of this.jobs){
      const {holder,tag,color,outer,placement}=job
      const movable=placement.userData.stage!==undefined
      const key=[holder.id,tag,color,outer,movable?placement.id:0].join('/')
      const list=batches.get(key)
      if(list)list.push(job)
      else batches.set(key,[job])
    }
    for(const batch of batches.values()){
      const {root,holder,tag,geometry,color,outer,placement}=batch[0]
      const m=this.c.mesh(root,batch.length===1?geometry:combined(batch),color,[0,0,0],outer)
      holder.add(m)
      m.name=tag
      if(batch.length===1){
        m.position.copy(placement.position)
        m.quaternion.copy(placement.quaternion)
        m.scale.copy(placement.scale)
        Object.assign(m.userData,placement.userData)
      }else m.userData.count=batch.length
      if(!outer)m.userData.layer='internal'
      const mat=m.material as THREE.MeshStandardMaterial
      if([alloy,steel,foil,brass,pale].includes(color)){
        mat.metalness=.51
        mat.roughness=.45
      }
      if(tag==='cell-strings'||tag==='alternate-strings'){
        mat.metalness=.25
        mat.roughness=.34
      }
    }
  }

  shapes=new Map<string,THREE.BufferGeometry>()
  constructor(readonly c:C){}
  cached(key:string,build:()=>THREE.BufferGeometry){
    let g=this.shapes.get(key)
    if(!g){g=build();this.shapes.set(key,g)}
    return g
  }
  part(id:string,d:P,location:P=[0,0,0],rotation=0){
    const root=this.c.group(id,vec(...d))
    root.scale.setScalar(scale)
    const local=new THREE.Group()
    local.name=id+'-coordinates'
    local.position.set(...location)
    local.rotation.z=rotation
    root.add(local)
    return new Assembly(this,root,local)
  }
}

class Assembly {
  constructor(readonly shop:Shop,readonly root:THREE.Group,readonly local:THREE.Group){}
  frame(name:string,at:P){
    const child=new THREE.Group()
    child.position.set(...at)
    child.name=name
    this.local.add(child)
    return new Assembly(this.shop,this.root,child)
  }
  mesh(tag:string,geometry:THREE.BufferGeometry,color:string,at:P=[0,0,0],outer=true){
    const placement=new THREE.Object3D()
    placement.position.set(...at)
    this.shop.jobs.push({root:this.root,holder:this.local,tag,geometry,color,outer,placement})
    return placement
  }
  box(name:string,at:P,size:P,color:string,outer=true){
    const m=this.mesh(name,this.shop.cached('cube',()=>new THREE.BoxGeometry()),color,at,outer)
    m.scale.set(...size)
    return m
  }
  // The given point is at the midpoint. r0 is measured at the negative end.
  tube(name:string,at:P,axis:P,r0:number,length:number,color:string,r1=r0,sides=32,outer=true,open=false){
    const key=[r1/r0,sides,open].join('/')
    const geo=this.shop.cached(key,()=>new THREE.CylinderGeometry(r1/r0,1,1,sides,1,open))
    const m=this.mesh(name,geo,color,at,outer)
    m.scale.set(r0,length,r0)
    m.quaternion.setFromUnitVectors(vec(...Y),vec(...axis).normalize())
    return m
  }
  barrel(name:string,a:number,b:number,r:number,color:string,rt=r,open=false){
    return this.tube(name,[(a+b)/2,0,0],X,r,b-a,color,rt,56,true,open)
  }
  rod(name:string,a:P,b:P,r:number,color:string,outer=true){
    const d=vec(...b).sub(vec(...a))
    return this.tube(name,vec(...a).addScaledVector(d,.5).toArray() as P,
      d.toArray() as P,r,d.length(),color,r,10,outer)
  }
  hoop(name:string,p:P,n:P,r:number,w:number,color:string,steps=32){
    const key='hoop/'+w/r+'/'+steps
    const g=this.shop.cached(key,()=>new THREE.TorusGeometry(1,w/r,6,steps))
    const m=this.mesh(name,g,color,p)
    m.scale.setScalar(r)
    m.quaternion.setFromUnitVectors(vec(...Z),vec(...n).normalize())
    return m
  }
  ball(name:string,p:P,r:number,color:string){
    const m=this.mesh(name,this.shop.cached('sphere',()=>new THREE.SphereGeometry(1,48,24)),color,p)
    m.scale.setScalar(r)
    return m
  }
  plate(name:string,x:number,r:number,a:number,size:P,color:string){
    const m=this.box(name,point(x,r,a),size,color)
    m.rotation.x=a
    return m
  }
  // Recessed mounting pad with an annular target and a central capture stem.
  foot(x:number,r:number,a:number,small=false){
    const n=direction(a),s=small ? .72 : 1
    this.plate('grapple-base',x,r+.03,a,[s*.55,.10,s*.51],alloy)
    this.tube('grapple-socket',point(x,r+.107,a),n,s*.203,.086,black)
    this.tube('grapple-guide',point(x,r+.162,a),n,s*.172,.063,grey,s*.126)
    this.tube('grapple-stem',point(x,r+.24,a),n,s*.046,.128,brass)
    this.tube('grapple-knob',point(x,r+.31,a),n,s*.067,.044,steel)
  }
}

// Detail model of the external interface only. Axial extents include guide tips.
// Visitors are omitted, so these are interfaces, not an
// assertion that each hatch was clear on the date of the T assembly.
function collar(g:Assembly,name:string,p:P,axis:P,berth=false){
  const port=g.frame(name,plus(p,axis,berth ? -.003 : -.173))
  port.local.quaternion.setFromUnitVectors(vec(...Z),vec(...axis))
  port.tube('interface-cone',[0,0,-.60],Z,1.02,.62,grey,.85,48)
  port.tube('interface-cylinder',[0,0,-.24],Z,.85,.20,alloy)
  port.tube('compression-band',[0,0,-.142],Z,.878,.072,berth?steel:foil)
  port.tube('capture-ring',[0,0,-.068],Z,.86,.082,ice)
  port.tube(name+'-face',[0,0,-.016],Z,.822,.032,steel)
  if(!berth){
    port.tube('docking-recess',[0,0,.001],Z,.718,.005,black)
    port.tube('closed-inner-cover',[0,0,.005],Z,.46,.01,grey)
    port.hoop('hatch-gasket',[0,0,.013],Z,.44,.018,alloy)
    port.hoop('docking-seal',[0,0,.011],Z,.70,.026,alloy)
    // Three guide sectors and alternating clamps, only on the visit side.
    const petals=new Facets()
    array(3,i=>{
      const t=tau*i/3
      const f=(a:number,r:number,z:number):P=>[r*cos(t+a),r*sin(t+a),z]
      petals.face(f(-.39,.688,.032),f(.39,.688,.032),f(.25,.512,.173),f(-.25,.512,.173))
      petals.face(f(-.25,.512,.173),f(.25,.512,.173),f(.21,.49,.157),f(-.21,.49,.157))
    })
    port.mesh('three-guide-sectors',petals.geometry(),alloy)
  }
  const tabs=new Facets()
  array(12,i=>{
    const a=i*tau/12
    const q=(r:number,f:number):P=>[r*cos(a+f),r*sin(a+f),.003]
    tabs.face(q(.744,-.05),q(.814,-.05),q(.814,.05),q(.744,.05))
  })
  port.mesh('interface-latches',tabs.geometry(),berth?brass:ice)
}

// Thin cylindrical insulation panels, not tank segments. Stagger latches
// around discontinuities, keep larger equipment clear of the split lines.
function covers(g:Assembly,a:number,b:number,r:number,n:number,tag:string){
  const seals=new Facets(),clips=new Facets()
  for(let i=0;i<n;i++){
    const x=a+(b-a)*i/n,y=a+(b-a)*(i+1)/n
    g.barrel(tag+'-shield',x+.004,y-.004,r,i%3===1?ice:enamel,r,true)
    if(i)g.barrel('shield-joint',x-.012,x+.012,r+.004,alloy,r+.004,true)
    const count=r>1.7?12:10
    array(count,k=>{
      const ang=(k+.5)*tau/count
      const at=(t:number,offset:number):P=>point(t,r+.004,ang+offset/r)
      seals.face(at(x,.007),at(y,.007),at(y,-.007),at(x,-.007))
      for(const u of [x+.14,y-.14]){
        const q=(d:number,f:number):P=>point(u+d,r+.009,ang+f/r)
        clips.face(q(-.045,.036),q(.045,.036),q(.045,-.036),q(-.045,-.036))
      }
    })
  }
  g.mesh(tag+'-longitudinal-joints',seals.geometry(),grey)
  g.mesh(tag+'-shield-latches',clips.geometry(),steel)
  g.barrel('shield-start-ring',a-.02,a+.02,r+.018,alloy,r+.018,true)
  g.barrel('shield-end-ring',b-.02,b+.02,r+.018,alloy,r+.018,true)
}

function rails(g:Assembly,a:number,b:number,r:number,angles:number[],segments=3){
  const hand=new Facets(),feet=new Facets()
  for(const t of angles){
    for(let i=0;i<segments;i++){
      const u=a+(b-a)*i/segments+.072,v=a+(b-a)*(i+1)/segments-.072
      hand.rod(point(u,r+.126,t),point(v,r+.126,t),.021)
      for(const x of [u,v])feet.rod(point(x,r-.016,t),point(x,r+.128,t),.025)
    }
  }
  g.mesh('eva-handrails',hand.geometry(),brass)
  g.mesh('handrail-brackets',feet.geometry(),grey)
}

// The cutaway uses a representative pressure wall and rows of cabinet
// envelopes. Only broad functions are known, no flight rack map is inferred.
function inside(g:Assembly,a:number,b:number,r:number,rows:number){
  g.tube('pressure-volume',[(a+b)/2,0,0],X,r-.13,b-a,steel,r-.13,40,true,true)
  const stage=rows>2?'laboratory-rack-envelope':'equipment-envelope'
  for(const s of signs){
    const base=(r-.68)*s
    g.box('cabin-deck',[(a+b)/2,0,s*(r-.92)],[b-a-.16,2.24,.054],alloy,false)
    array(rows,i=>{
      const w=(b-a-.45)/rows,x=a+.225+w*(i+.5)
      g.box(stage,[x,base,0],[w-.04,.56,1.65],i%2?grey:ice,false)
      g.box('rack-face',[x,base-s*.29,0],[w-.15,.031,1.39],i%3===0?blue:steel,false)
      g.box('rack-tray',[x,base-s*.31,.19],[w-.29,.031,.58],grey,false)
      g.box('rack-handle',[x,base-s*.346,-.478],[w*.42,.066,.047],pale,false)
    })
  }
}


// Exterior service runs. Cover plate positions and clamp spacing are
// illustrative. The repeated straps are drawn as short curved patches.
function serviceRuns(g:Assembly,x0:number,x1:number,r:number,angles:number[]){
  const conduit=new Facets(),bands=new Facets(),plates=new Facets()
  for(const a of angles){
    for(const offset of [-.04,.04]){
      conduit.rod(point(x0,r+.036,a+offset/r),point(x1,r+.036,a+offset/r),.031,6)
    }
    for(let j=0;j<9;j++){
      const x=x0+(x1-x0)*(j+.2)/8.4
      const p=(v:number,w:number,h:number):P=>point(x+v,r+h,a+w/r)
      bands.face(p(-.033,-.103,.079),p(-.033,.103,.079),p(.033,.103,.079),p(.033,-.103,.079))
      for(const s of signs){
        bands.face(p(-.033,s*.103,.079),p(.033,s*.103,.079),p(.033,s*.158,-.012),p(-.033,s*.158,-.012))
      }
      if(j===1||j===7){
        const body=(v:number,w:number):P=>point(x+v,r+.024,a+w/r)
        plates.face(body(-.18,.135),body(-.18,.384),body(.18,.384),body(.18,.135))
        for(const v of [-.145,-.046,.048,.142]){
          const line=(d:number,w:number):P=>point(x+v+d,r+.033,a+w/r)
          bands.face(line(-.017,.161),line(-.017,.369),line(.017,.369),line(.017,.161))
        }
      }
    }
  }
  g.mesh('exterior-service-runs',conduit.geometry(),grey)
  g.mesh('service-retainers',bands.geometry(),alloy)
  g.mesh('access-insets',plates.geometry(),seam)
}

function dish(g:Assembly,at:P,n:P,r:number){
  const h=g.frame('tracking-antenna',at)
  h.local.quaternion.setFromUnitVectors(vec(...Y),vec(...n).normalize())
  const points=Array.from({length:12},(_,i)=>new THREE.Vector2(r*i/11,.30*r*(i/11)**2))
  h.mesh('antenna-reflector',new THREE.LatheGeometry(points,36),grey)
  h.hoop('reflector-rim',[0,r*.30,0],Y,r,.016,alloy)
  h.tube('antenna-shaft',[0,-.16,0],Y,.106,.4,steel)
  const struts=new Facets()
  array(3,i=>{
    const t=tau*i/3
    struts.rod([.95*r*cos(t),.269*r,.95*r*sin(t)],[0,r*.67,0],.011)
  })
  h.mesh('antenna-stays',struts.geometry(),steel)
  h.tube('antenna-feed',[0,.69*r,0],Y,.045,.094,foil)
}

function camera(g:Assembly,p:P,n:P){
  const h=g.frame('panoramic-camera',p)
  h.local.quaternion.setFromUnitVectors(vec(...Y),vec(...n).normalize())
  h.tube('camera-column',[0,.12,0],Y,.057,.29,alloy)
  h.box('camera-housing',[0,.285,0],[.23,.17,.147],ice)
  h.tube('camera-lens-barrel',[0,.287,.105],Z,.072,.082,black)
  h.tube('camera-glass',[0,.287,.149],Z,.055,.017,blue)
}

// Outward coordinate +X runs from the docking plane towards the aft end
// of each laboratory. For Tianhe +X starts at the node, going aft.
function tianhe(g:Assembly){
  covers(g,1.21,5.98,1.4,3,'small-cabin')
  g.barrel('node-neck',1.02,1.29,1.138,seam,1.4)
  g.barrel('node-girth-ring',1.15,1.24,1.421,alloy)
  g.barrel('transition-skirt',5.98,7.14,1.399,grey,2.1,true)
  g.barrel('transition-inboard-flange',5.91,6.037,1.412,steel)
  g.barrel('transition-outboard-flange',7.07,7.24,2.119,steel)
  covers(g,7.2,11.58,2.1,2,'large-cabin')
  g.barrel('cabin-aft-bulkhead',11.535,11.59,2.1,grey)
  inside(g,7.29,11.48,2.1,2)
  g.tube('small-pressure-wall',[3.615,0,0],X,1.27,4.59,steel,1.27,40,false,true)
  for(const s of signs){
    g.box('living-bay-envelope',[3.65,.79*s,0],[3.9,.56,1.28],grey,false)
    g.box('living-bay-panel',[3.65,.494*s,0],[3.36,.052,.88],blue,false)
    g.box('bay-opening',[2.68,.454*s,0],[.84,.028,.66],black,false)
  }
  rails(g,1.54,5.88,1.4,[-.61,.72,2.42,3.78],3)
  rails(g,7.34,11.33,2.1,[-.62,2.23,3.84,4.79],3)
  for(const a of [0,PI]){
    g.foot(3.16,1.4,a)
    g.foot(8.8,2.1,a)
    g.plate('thermal-interface',10.3,2.12,a,[1.25,.1,.57],grey)
    g.plate('thermal-grid',10.3,2.185,a,[.96,.03,.39],steel)
    for(const offset of [-.36,-.14,.08,.30]){
      g.plate('thermal-grid-fin',10.3+offset,2.208,a,[.084,.018,.42],alloy)
    }
  }
  g.foot(3.62,1.4,PI/2)
  g.foot(10.45,2.1,PI/2)
  for(const a of [-1.03,-2.11]){
    g.plate('equipment-foot',8.29,2.15,a,[1.46,.23,.68],grey)
    g.plate('equipment-tile',8.29,2.29,a,[1.22,.045,.5],steel)
    g.tube('round-observation-fixture',point(4.22,1.447,a),direction(a),.179,.12,black)
    g.tube('port-window',point(4.22,1.518,a),direction(a),.126,.031,blue)
  }
  serviceRuns(g,7.38,11.33,2.1,[1.136,3.386])
  serviceRuns(g,1.58,5.77,1.4,[.997,2.011])
  dish(g,[4,0,-1.76],[.21,.18,-1],.579)
  camera(g,[1.88,-1.31,-.44],[0,-.9,-.26])
  camera(g,[8.1,1.97,.64],[.07,1,.44])
  // Schematic exterior plumbing on the short conical transition.
  const pipes=new Facets()
  for(const a of [-.54,-.35,.46,.57,2.73,2.82,3.49,3.62,4.26,5.02]){
    pipes.rod(point(6,1.45,a),point(7.12,2.14,a),.028)
  }
  g.mesh('inter-section-harness',pipes.geometry(),alloy)
}

function node(g:Assembly){
  g.ball('node-pressure-shell',[0,0,0],1.392,ice)
  collar(g,'forward-docking-port',[-port,0,0],[-1,0,0])
  collar(g,'radial-docking-port',[0,0,port],Z)
  for(const s of signs){
    collar(g,s<0?'wentian-berth':'mengtian-berth',[0,s*port,0],[0,s,0],true)
    // Transfer fixtures bordering the nose. Neither is a sixth docking port.
    const p:P=[-.951,.96*s,-.36],n:P=[-.705,.705*s,-.09]
    g.tube('transfer-capture-base',p,n,.202,.20,grey)
    g.tube('transfer-capture-socket',plus(p,n,.165),n,.142,.18,steel)
    g.tube('transfer-capture-target',plus(p,n,.269),n,.098,.048,black)
    for(const v of signs){
      const q:P=[-.71,s*.778,.938*v]
      g.tube('node-camera-base',q,[-.5,s*.55,.7*v],.128,.165,alloy)
      g.tube('node-camera-window',plus(q,[-.5,s*.55,.7*v],.084),[-.5,s*.55,.7*v],.077,.045,glass)
    }
  }
  g.tube('node-airlock-neck',[0,0,-1.35],Z,.69,.23,alloy,.73)
  g.tube('zenith-eva-hatch',[0,0,-1.484],Z,.46,.093,grey)
  g.hoop('node-eva-seal',[0,0,-1.531],Z,.433,.033,steel)
  g.hoop('node-eva-rail',[0,0,-1.742],Z,.723,.022,brass)
  array(5,i=>{
    const a=i*tau/5
    g.rod('node-eva-handrail-post',[.576*cos(a),.576*sin(a),-1.43],[.723*cos(a),.723*sin(a),-1.749],.021,grey)
  })
  // Short passages just inside the six penetrations. The aft one leads
  // into the small section. The zenith hatch has no docking hardware.
  for(const a of [X,Y,Z])g.tube('node-passage', [0,0,0],a,.475,a===Z?2.41:2.58,grey,.475,24,false,true)
}

function nozzles(g:Assembly,x:number,r:number,a:number){
  const p=point(x,r,a)
  g.plate('reaction-control-base',x,r,a,[.51,.21,.31],alloy)
  for(const s of signs){
    const axis=vec(s*.61,.8*cos(a),.8*sin(a)).normalize().toArray() as P
    const stem=plus(p,X,.116*s)
    g.tube('thruster-neck',plus(stem,axis,.146),axis,.061,.18,steel)
    g.tube('thruster-bell',plus(stem,axis,.256),axis,.056,.17,foil,.108,20,true,true)
    g.tube('thruster-throat',plus(stem,axis,.263),axis,.076,.033,black)
  }
}

function resources(g:Assembly){
  g.barrel('resource-drum',11.58,13.74,2.061,ice)
  g.barrel('resource-inner-joint',11.59,11.746,2.124,steel)
  g.barrel('aft-red-band',13.667,13.757,2.094,tape)
  g.barrel('aft-bulkhead',13.753,13.789,2.012,alloy)
  g.tube('rear-passage',[13,0,0],X,.66,2.91,grey,.66,36,false,true)
  collar(g,'aft-cargo-port',[aft,0,0],X)
  const straps=new Facets()
  array(12,i=>{
    const a=(i+.5)*tau/12
    straps.rod(point(11.69,2.064,a),point(13.69,2.069,a),.018)
    straps.rod(point(13.80,.988,a),point(13.80,1.958,a),.037)
  })
  g.mesh('resource-radial-stiffeners',straps.geometry(),steel)
  for(const a of [.18,PI+.18,1.74,4.88]){
    nozzles(g,12.73,2.12,a)
    g.plate('avionics-cover',12.67,2.08,a+.39,[1.09,.105,.54],grey)
    g.plate('connector-recess',12.25,2.15,a+.39,[.21,.04,.385],steel)
    const p=point(13.953,1.542,a)
    g.tube('aft-engine-mount',p,X,.229,.31,steel,.158)
    g.tube('aft-engine-bell',plus(p,X,.252),X,.123,.279,ochre,.236,24,true,true)
    g.tube('aft-engine-throat',plus(p,X,.259),X,.169,.022,black)
  }
  // Hall hardware is represented functionally. Public data do not fix
  // individual thruster coordinates or which unit was firing.
  for(const a of [PI/4,3*PI/4,5*PI/4,7*PI/4]){
    const p=point(13.94,1.527,a)
    g.tube('electric-engine-envelope',p,X,.212,.273,alloy)
    g.tube('electric-outlet',plus(p,X,.151),X,.173,.035,black)
    g.hoop('annular-channel',plus(p,X,.187),X,.115,.029,grey,24)
    g.tube('central-pole',plus(p,X,.196),X,.065,.081,steel)
  }
}

// A compact transfer assembly remains folded alongside each berth. The
// actual relocation operation is not posed as an ordinary docking action.
function transfer(g:Assembly){
  const m=g.frame('transfer-assembly',[0,0,0])
  const p:P=[.44,-.91,-.24],q:P=[1.33,-1.914,-.34],r:P=[2.54,-2.21,-.33]
  for(const z of [-.086,.086]){
    m.rod('transfer-link',plus(p,Z,z),plus(q,Z,z),.051,ice)
    m.rod('transfer-link',plus(q,Z,z),plus(r,Z,z),.05,alloy)
  }
  for(const p0 of [p,q,r]){
    m.tube('transfer-pivot',p0,Z,.144,.352,grey)
    m.tube('transfer-pivot-cap',plus(p0,Z,.196),Z,.099,.055,steel)
  }
  m.box('transfer-attachment',[2.54,-2.109,-.33],[.378,.326,.45],grey)
}

function laboratory(g:Assembly,wtSide:boolean){
  const tag=wtSide?'wentian':'mengtian'
  const end=wtSide?wt.work:mt.work,shoulder=wtSide?8.87:8.18
  g.barrel(tag+'-mating-ring',0,.163,.838,steel)
  g.barrel(tag+'-docking-neck',.162,.676,.828,grey)
  g.hoop('berth-seal',[.168,0,0],X,.839,.046,black)
  g.barrel('forward-cone',.59,1.292,.926,wtSide?alloy:blue,2.041)
  g.barrel('transfer-ring',1.221,1.326,2.091,tape)
  const braces=new Facets()
  array(12,i=>{
    const a=(i+.5)*tau/12
    braces.rod(point(.61,.98,a),point(1.292,2.044,a),.03)
  })
  g.mesh('laboratory-shoulder-webs',braces.geometry(),grey)
  if(wtSide){
    g.barrel('wentian-forward-skirt',1.316,1.954,2.074,alloy)
    covers(g,1.935,8.102,2.1,3,tag)
    g.barrel('wentian-aft-skirt',8.1,shoulder,2.085,alloy)
    g.barrel('wentian-taper',shoulder,end,2.079,steel,1.329)
  }else{
    covers(g,1.321,shoulder,2.1,3,tag)
    g.barrel('mengtian-bulkhead',shoulder,end,2.082,steel)
    g.barrel('payload-collar',end-.08,end+.006,2.131,blue)
  }
  inside(g,1.465,shoulder-.1,2.1,wtSide?4:5)
  transfer(g)
  serviceRuns(g,1.758,shoulder-.288,2.1,wtSide?[.037,3.382,5.685]:[-.275,2.551,5.658])
  rails(g,1.56,shoulder-.21,2.10,[-.61,.779,2.32,3.776,5.19],5)
  for(const [k,a] of [.224,1.945,2.86,4.22].entries()){
    const pos=[2.65,3.87,5.52,6.99][k]
    g.foot(wtSide?pos+.207:pos,2.1,a,k%2===0)
    g.plate('equipment-patch',pos+.59,2.131,a,[.51,.1,.47],grey)
    g.plate('equipment-aperture',pos+.59,2.209,a,[.35,.086,.29],steel)
  }
  // A pair of small colour panels stand for the exterior identification
  // panels in photographs. No lettering or flight decal is reproduced.
  for(const a of [1.19,4.85]){
    g.plate('identification-patch',2.658,2.12,a,[.429,.048,.268],tape)
    g.plate('identification-strip',3.167,2.122,a,[.432,.052,.077],blue)
    g.plate('identification-strip',3.167,2.122,a+.074,[.442,.052,.055],blue)
  }
  camera(g,point(7.56,2.065,-1.51),direction(-1.51))
  camera(g,point(2.39,2.067,2.77),direction(2.77))
  if(wtSide)g.foot(4.15,2.1,PI/2)
  else {
    g.foot(5.93,2.10,PI/2,true)
    rails(g,2.23,7.18,2.1,[.46,3.35],4)
  }
}

// A cylindrical pressure lock inside an external rectangular support.
// Count refers to the published 22 interfaces, not the number occupied.
// Their precise distribution between faces is schematic.
function crewLock(g:Assembly){
  const x=(wt.work+wt.resource)/2
  g.barrel('wentian-airlock-pressure-shell',wt.work,wt.resource,1.32,grey)
  const posts=new Facets()
  for(const s of signs)for(const k of signs){
    posts.rod([wt.work,1.365*s,k*1.327],[wt.resource,1.365*s,k*1.327],.041)
    posts.rod([wt.work,1.365*s,k*1.327],[wt.work,1.30*s,0],.035)
  }
  g.mesh('airlock-platform-stringers',posts.geometry(),alloy)
  function pad(h:Assembly,x0:number,y0:number){
    h.box('wentian-payload-interface',[x0,y0,.068],[.48,.484,.063],steel)
    h.box('wentian-payload-face',[x0,y0,.117],[.372,.366,.051],panel)
    h.box('wentian-interface-key',[x0+.126,y0+.14,.152],[.061,.047,.018],brass)
  }
  for(const s of signs){
    const h=g.frame('airlock-side-platform',[x,1.359*s,0])
    h.local.rotation.x=-s*PI/2
    h.box('side-panel',[0,0,0],[2.31,2.67,.11],ice)
    for(const u of [-.74,0,.74])for(const v of [-.82,0,.82])pad(h,u,v)
  }
  const top=g.frame('zenith-platform',[x,0,-1.36])
  top.local.rotation.x=PI
  top.box('zenith-panel',[0,0,0],[2.31,2.768,.11],ice)
  for(const u of [-.54,.54])for(const v of [-.67,.67])pad(top,u,v)
  g.box('nadir-hatch-surround',[x,0,1.343],[2.33,2.782,.141],ice)
  g.tube('eva-hatch-neck',[x,0,1.452],Z,.67,.20,alloy,.653,48)
  g.tube('eva-hatch-gasket',[x,0,1.583],Z,.565,.067,black)
  // The published metre is the clear diameter, not the structural flange.
  g.tube('wentian-one-metre-opening',[x,0,1.624],Z,.5,.021,grey,.5,48)
  g.hoop('eva-seal',[x,0,1.633],Z,.517,.022,brass)
  g.hoop('eva-window-frame',[x,0,1.652],Z,.202,.04,ice)
  g.tube('eva-window',[x,0,1.66],Z,.164,.032,glass)
  g.box('eva-hinge',[x-.64,0,1.635],[.251,.485,.167],steel)
  g.rod('eva-hinge-axis',[x-.58,-.332,1.719],[x-.58,.332,1.719],.041,ice)
  const handles=new Facets()
  for(const s of signs){
    handles.rod([x-.85,.922*s,1.655],[x+.85,.922*s,1.655],.025)
    for(const k of signs)handles.rod([x+.85*k,.922*s,1.411],[x+.85*k,.922*s,1.659],.028)
  }
  g.mesh('eva-handholds',handles.geometry(),brass)
  camera(g,[x+.877,1.23,1.39],[.1,.36,1])
}

function cargoLock(g:Assembly){
  g.barrel('cargo-pressure-transition',mt.work,9.04,1.51,alloy,1.258)
  g.barrel('cargo-lock-vessel',9.03,11.71,1.277,ice,1.277,true)
  g.barrel('cargo-lock-end',11.69,11.856,1.281,alloy,1.04)
  g.tube('cargo-end-cap',[11.862,0,0],X,.963,.048,grey)
  const x=10.345
  g.box('cargo-outer-coaming',[x,0,1.208],[2.221,1.981,.461],steel)
  g.box('cargo-outer-seal',[x,0,1.472],[1.865,1.792,.102],black)
  g.box('cargo-square-hatch',[x,0,1.57],[1.738,1.689,.169],alloy)
  g.box('cargo-hatch-shield',[x,0,1.668],[1.559,1.516,.051],ice)
  g.rod('powered-door-spindle',[x-1.01,-.928,1.577],[x-1.01,.928,1.577],.096,grey)
  for(const s of signs){
    g.box('door-actuator',[x-.91,s*.68,1.613],[.339,.171,.184],alloy)
    g.box('door-lock',[x+.86,s*.668,1.61],[.19,.168,.208],steel)
    g.box('transfer-runner',[9.96,s*.45,.162],[2.807,.124,.12],grey,false)
    g.box('inner-door-guide',[8.59,s*.834,0],[.23,.123,1.476],steel,false)
  }
  g.box('cargo-inner-hatch',[8.58,0,0],[.098,1.4,1.4],grey,false)
  g.box('transfer-carriage',[10.281,0,.298],[1.505,1.082,.155],foil,false)
  g.tube('transfer-turntable',[10.28,0,.428],Z,.398,.132,alloy,.398,28,false)
}

// The open load bay, not the pressure lock, carries loads to the resource
// section. Two arcs leave opposing ports through the shell. The leaves
// show their inner attachment surfaces after deployment. No later braces.
function outerBay(g:Assembly){
  g.barrel('load-forward-hoop',mt.work,9.017,2.088,grey,2.088,true)
  g.barrel('load-aft-hoop',11.759,12.29,2.092,steel,2.092,true)
  g.barrel('load-aft-taper',12.285,mt.resource,2.087,alloy,1.422,true)
  for(const x of [8.488,8.984,11.786,12.226])g.hoop('load-bay-stiffener',[x,0,0],X,2.082,.039,alloy,52)
  const shell=new Facets(),inner=new Facets(),ribs=new Facets(),wiring=new Facets()
  for(const angle of [0,PI]){
    const at=(i:number)=>angle+(i/12-.5)*1.678
    array(12,i=>{
      const p=(x:number,j:number):P=>point(x,2.085,at(j))
      shell.face(p(9,i),p(9,i+1),p(11.786,i+1),p(11.786,i))
      inner.face(point(9,1.846,at(i)),point(11.786,1.846,at(i)),
        point(11.786,1.846,at(i+1)),point(9,1.846,at(i+1)))
    })
    for(const i of [0,3,6,9,12])ribs.rod(point(8.987,2.095,at(i)),point(11.778,2.095,at(i)),.043)
    for(const side of signs){
      const a=angle+side*.839
      shell.face(point(8.993,2.095,a),point(11.781,2.095,a),point(11.781,1.846,a),point(8.993,1.846,a))
      for(const u of [.06,.14])wiring.rod(point(8.79,1.731,a-u*side),point(12.028,1.731,a-u*side),.034)
    }
    for(const x of [9.35,10.37,11.39]){
      g.plate('fixed-payload-pad',x,2.125,angle,[.622,.133,.646],grey)
      g.plate('fixed-payload-socket',x,2.206,angle,[.461,.065,.49],panel)
    }
  }
  g.mesh('load-bay-shell',shell.geometry(),ice)
  g.mesh('load-bay-liner',inner.geometry(),steel)
  g.mesh('load-bay-rails',ribs.geometry(),alloy)
  g.mesh('annular-utility-runs',wiring.geometry(),brass)
  for(const s of signs){
    const q=g.frame(s>0?'nadir-deck':'zenith-deck',[10.385,1.416,s*1.579])
    q.local.rotation.x=s>0 ? .039 : PI-.039
    const d=s
    // Each leaf is approximately the area of the corresponding aperture.
    q.box('exposure-deck',[0,1.396*d,0],[2.682,2.788,.142],grey)
    q.box('deck-back-plate',[0,1.393*d,-.082],[2.596,2.691,.031],alloy)
    const frame=new Facets()
    for(const x of [-1.274,-.439,.439,1.274]){
      frame.rod([x,.046*d,-.131],[x,2.73*d,-.131],.037)
    }
    for(const k of [0,.928,1.858,2.747]){
      frame.rod([-1.279,k*d,-.128],[1.279,k*d,-.128],.037)
    }
    q.mesh('deck-underside-ribs',frame.geometry(),ice)
    for(const x of [-.839,0,.839]){
      q.tube('exposure-hinge',[x,0,0],X,.128,.542,steel)
      q.tube('exposure-pin',[x,0,0],X,.072,.727,brass)
      for(const y of [.596,1.405,2.209]){
        q.box('deck-fixture',[x,y*d,.126],[.63,.613,.119],ice)
        q.box('deck-adapter',[x,y*d,.208],[.461,.454,.081],steel)
        q.box('deck-port',[x,y*d,.267],[.26,.233,.051],black)
      }
    }
  }
}

// The solar tracking drive hangs on an open truss, distinct from the
// tapered resource module and the exposed payload platform.
function tail(g:Assembly,wtSide:boolean){
  const a=wtSide?wt.resource:mt.resource
  const b=15.93
  g.barrel('resource-cuff',a,a+.211,1.451,steel)
  g.barrel('resource-cone',a+.208,b,1.401,wtSide?ice:grey,.855)
  g.barrel('resource-aft-cap',b,b+.236,.855,alloy,.769)
  g.barrel('axial-drive-base',16.166,17.253,.377,grey)
  g.barrel('tracking-roll-bearing',17.189,17.416,.486,steel)
  g.barrel('tracking-yoke',17.416,lab,.318,alloy)
  g.hoop('tracking-bearing-seal',[17.211,0,0],X,.488,.029,foil)
  const diagonal=new Facets(),clips=new Facets()
  for(const s of signs)for(const k of signs){
    const p:P=[a+.245,s*1.013,k*.949]
    const m:P=[a+.62,s*1.298,k*1.159]
    const r:P=[17.217,s*.638,k*.452]
    g.rod('truss-shoe',p,m,.12,alloy)
    g.rod('outboard-truss',m,r,.075,grey)
    g.rod('bearing-bracket',r,[17.361,s*.229,k*.103],.084,alloy)
    const interp=(f:number,t:number):P=>[m[0]*(1-f)+r[0]*f,t*(m[1]*(1-f)+r[1]*f),m[2]*(1-f)+r[2]*f]
    // Low-profile braces lie outside the conical skirt.
    diagonal.rod(interp(.789,1),interp(.978,-1),.026)
    diagonal.rod(interp(.809,1),[16.437,.266*s,.266*k],.033)
    diagonal.rod(interp(.794,1),interp(.794,-1),.028)
    diagonal.rod(interp(.35,1),interp(.51,1),.084)
    clips.rod(interp(.105,1),interp(.156,1),.094)
    clips.rod(interp(.83,1),interp(.887,1),.085)
  }
  g.mesh('drive-cross-braces',diagonal.geometry(),steel)
  g.mesh('truss-clamps',clips.geometry(),pale)
  for(const a0 of [-PI/2,PI/2]){
    nozzles(g,14.955,1.105,a0)
    g.plate('tail-avionics',a+.817,1.363,a0,[.867,.174,.543],grey)
    g.plate('service-access',a+.817,1.466,a0,[.58,.045,.353],steel)
  }
  if(wtSide)dish(g,[13.746,-1.321,-.441],[-.32,-.95,-.52],.465)
}

// Two links and seven symbolic rotary joints. The shoulder and wrist are
// interchangeable on the walking arm. Axis directions and elbow poses show
// articulation only. The dimension is an envelope, not a kinematic solution.
function manipulator(g:Assembly,large:boolean){
  const len=large?10.2:5,unit=len/10.2
  const z=2.422,root=large?10.45:4.15,d=large?-1:1
  const start=large?'tianhe':'wentian'
  const h=g.frame(start+'-manipulator',[root,0,z])
  // Both scales use the same seven-joint topology, not identical actuators.
  h.local.scale.setScalar(unit)
  const rise=large?1.956:2.569,lateral=large?-.778:1.324
  const shoulder:P=[0,0,1.18]
  const dx=d*sqrt(3.92**2-rise**2-lateral**2)
  const elbow:P=[dx,lateral,1.18+rise]
  const wrist:P=[2*dx,0,1.18]
  h.rod('upper-boom',shoulder,elbow,.144,ice)
  h.rod('lower-boom',elbow,wrist,.144,ice)
  for(const [a,b] of [[shoulder,elbow],[elbow,wrist]]){
    const v=vec(...b).sub(vec(...a)).normalize()
    for(const at of [.387,3.533]){
      const p=vec(...a).addScaledVector(v,at).toArray() as P
      h.tube('boom-end-clamp',p,v.toArray() as P,.158,.125,alloy)
    }
  }
  function joint(p:P,n:P,stage:string){
    const m=h.tube(start+'-arm-joint',p,n,.235,.381,grey,.235,24)
    m.userData.stage=stage
    for(const s of signs){
      h.tube('joint-boss',plus(p,n,.204*s),n,.172,.061,alloy,.172,18)
      h.tube('joint-seal',plus(p,n,.241*s),n,.121,.022,steel,.121,18)
    }
  }
  joint(elbow,Y,'elbow')
  for(const [j,end] of [shoulder,wrist].entries()){
    const x=end[0],name=j?'wrist':'shoulder'
    h.tube(start+'-end-effector',[x,0,.227],Z,.21,.43,ice,.196,28)
    h.tube('effector-datum',[x,0,.038],Z,.23,.078,black,.23,28)
    h.tube('capture-collar',[x,0,.137],Z,.223,.093,brass,.223,28)
    h.rod('joint-stack',[x,0,.372],end,.152,ice)
    joint([x,0,.49],Z,name)
    joint([x,0,.839],X,name)
    joint(end,Y,name)
    h.box('arm-camera',[x,-.254,.317],[.272,.18,.22],grey)
    h.tube('arm-lens',[x,-.258,.191],Z,.087,.084,glass,.087,20)
  }
  h.box('elbow-camera',plus(elbow,Y,-.328),[.255,.198,.235],grey)
  h.tube('elbow-optic',plus(elbow,Y,-.445),Y,.08,.051,black)
}

// Wing dimensions are bracketed by the published >55 m laboratory span,
// approx. 27 m single wing assembly and the Shenzhou-16 broadside photos.
// Two blankets per wing. Use deployed area for their envelope, not the
// effective cell area (about 110 m² on Wentian). Seams and cell group counts
// are illustrative. Raised relief is exaggerated for the section view.
function blanket(large:boolean){
  const first=large?4.56:2.88,last=large?27.86:14.45
  const area=large?138:67,gap=.504,span=last-first,width=area/2/span
  const rows=large?42:21,step=span/rows
  const web=new Facets(),back=new Facets(),cells=new Facets(),secondary=new Facets()
  const reverse=new Facets(),silk=new Facets(),ribbons=new Facets(),hooks=new Facets()
  const cap=new Facets(),mast=new Facets()
  const edge=width/2
  // Give each blanket two optically distinct sides. In the display pose
  // the active faces point towards zenith. The Earth-facing side shows
  // the copper-coloured backing grid and the outboard transverse band.
  for(let j=0;j<rows;j++){
    const a=first+j*step,b=a+step
    const z=(fraction:number)=>(.5-fraction)*.012*(j%2?-1:1)
    const patch=(sheet:Facets,u:number,v:number,y:number,h:number,depth:number)=>{
      const p=(x:number,t:number):P=>[x,t,z((x-a)/step)+depth]
      if(depth<0)sheet.face(p(u,y),p(u,h),p(v,h),p(v,y))
      else sheet.face(p(u,y),p(v,y),p(v,h),p(u,h))
    }
    patch(web,a,b,-edge,edge,-.012)
    patch(back,a,b,-edge,edge,.012)
    const stripe=large&&(j===31||j===32)
    for(let k=0;k<4;k++){
      const y=.086-edge+(width-.172)*k/4
      const h=y+(width-.172)/4-.018
      patch((j+2*k)%5===0?secondary:cells,a+.021,b-.022,y,h,-.018)
      patch(stripe?silk:reverse,a+.021,b-.022,y,h,.018)
      for(let u=1;u<3;u++){
        const gap=y+(h-y)*u/3
        patch(ribbons,a+.022,b-.022,gap-.0038,gap+.0038,-.023)
      }
      if(!stripe)patch(hooks,b-.088,b-.053,y+.032,y+.115,.022)
    }
    for(const d of signs){
      const r=d*edge
      patch(hooks,a+.03,b-.02,r-d*.035,r-d*.012,.021)
      cap.face([a,r,z(0)-.013],[b,r,z(1)-.013],[b,r,z(1)+.013],[a,r,z(0)+.013])
    }
    const e=.128
    mast.rod([a,-e,-.113],[b,e,-.113],.014,4)
    mast.rod([a,-e,.113],[b,e,.113],.014,4)
    mast.rod([a,-e,-.113],[a,e,-.113],.014,4)
    mast.rod([a,e,.113],[a,-e,.113],.014,4)
    for(const s of signs)mast.rod([a,s*e,-.113],[b,s*e,.113],.014,4)
  }
  return {first,last,width,gap,rows,area,
    surfaces:[
      ['folded-polyimide',web.geometry(),foil],['backing-grid',back.geometry(),'#c67939'],
      ['cell-strings',cells.geometry(),'#182746'],['alternate-strings',secondary.geometry(),'#253454'],
      ['backing-patches',reverse.geometry(),'#313146'],['collector-strips',ribbons.geometry(),'#5b7190'],
      ['blanket-jumpers',hooks.geometry(),brass],['blanket-hem',cap.geometry(),ochre],
      ...(large?[['outboard-band',silk.geometry(),'#bbb9a9']]:[]),
    ] as [string,THREE.BufferGeometry,string][],mast:mast.geometry()}
}

function wings(g:Assembly,sleeve:ReturnType<typeof blanket>,side:-1|0|1){
  const {first,last,gap,width,area}=sleeve
  const labPair=side!==0
  const driveFrame=g.frame(labPair?'two-axis-tracker':'tianhe-wing-pair',[labPair?drive:5.655,0,0])
  driveFrame.local.rotation.x=side*.156
  const tag=side<0?'wentian':side>0?'mengtian':'tianhe'
  for(const s of signs){
    const h=driveFrame.frame(tag+(s<0?'-negative-wing':'-positive-wing'),[0,0,0])
    h.local.rotation.order='ZXY'
    h.local.rotation.z=s*PI/2
    h.local.rotation.x=labPair?0:s*.156
    h.local.userData.deployedAreaM2=area
    const root=labPair ? .28 : 1.334
    h.barrel('solar-rotation-spindle',root,root+.392,.266,steel)
    h.barrel('solar-gimbal',root+.364,root+.729,.318,grey)
    h.hoop('gimbal-coupler',[root+.526,0,0],X,.324,.036,brass)
    h.barrel('wing-mast-root',root+.702,first-.192,.155,alloy)
    if(labPair){
      h.barrel('root-sleeve',root+1.08,first-.372,.212,ice)
      for(const x of [root+.954,first-.489])h.hoop('mast-band',[x,0,0],X,.202,.027,alloy)
    }
    h.box('deployment-box',[first-.146,0,0],[.34,.423,.458],alloy)
    h.mesh('deployable-lattice',sleeve.mast,grey)
    for(const s1 of signs){
      const q=h.frame(tag+'-flexible-blanket',[0,s1*(gap+width)/2,0])
      for(const [name,geo,color] of sleeve.surfaces){
        q.mesh(name,geo,color)
      }
      q.box('blanket-root-canister',[first-.107,0,0],[.233,width+.064,.174],foil)
      q.box('blanket-terminal-cap',[last+.053,0,0],[.124,width+.045,.121],brass)
      h.rod('blanket-edge-line',[first-.134,s1*(gap/2+width),0],[last+.067,s1*(gap/2+width),0],.018,foil)
      h.rod('blanket-inner-line',[first-.134,s1*gap/2,0],[last+.067,s1*gap/2,0],.017,alloy)
      for(const z of [-.113,.113]){
        h.rod('extensible-spar',[first-.048,s1*.128,z],[last+.104,s1*.128,z],.021,steel)
      }
    }
    h.box('tip-latch',[last+.051,0,0],[.134,gap+.089,.279],grey)
  }
}

export function buildTiangong(c:C){
  if(c.vehicle.id!=='tiangong')return false
  const shop=new Shop(c)
  const small=blanket(false),large=blanket(true)
  const core=(id:string,v:P)=>shop.part(id,v,[0,0,0],-PI/2)
  tianhe(core('body',[0,-.374,0]))
  node(core('docking',[0,.777,0]))
  resources(core('propulsion',[0,-1.454,0]))
  wings(core('solar',[0,-.28,-1.36]),small,0)
  manipulator(core('frame',[0,-.29,1.06]),true)
  for(const side of signs){
    const left=side<0,tag=left?'wt':'mt'
    const group=(id:string,x:number,y=0,z=0)=>shop.part(id,[x*side,y,z],[side*port,0,0],left?PI:0)
    laboratory(group(left?'wentian':'mengtian',.812),left)
    if(left)crewLock(group('wt-airlock',1.775))
    else {
      cargoLock(group('mt-airlock',1.824,0,.219))
      outerBay(group('mt-platform',1.824,.872,-.876))
    }
    tail(group(tag+'-resource',2.653),left)
    wings(group(tag+'-solar',3.648),large,side)
    if(left)manipulator(group('wt-arm',.812,0,1.122),false)
  }
  shop.finish()
  return true
}
