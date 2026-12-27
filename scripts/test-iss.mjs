import { buildVehicleModel } from './model-workshop.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as THREE from 'three'
import {loadTypeScript} from './load-typescript.mjs'
import {verifyExportedGeometry} from './verify-exported-geometry.mjs'

const {selectConfiguration}=loadTypeScript('src/flightConfigurations.ts')
const {partVisible,initialModelView}=loadTypeScript('src/modelView.ts')
const read=name=>JSON.parse(readFileSync('research/'+name+'.json','utf8'))
const record=name=>read(name).find(row=>row.id==='iss')
const v=record('vehicles'),review=v.model.review
for(const copy of ['model-research-v8','model-research-surface-v8'])assert.deepEqual(record(copy),review)
const audit=read('vehicle-audit-v26').entries.find(row=>row.id==='iss')
assert.match(audit.boundary,/2021、2023、2026/)
assert.match(review.configuration,/2026 年 11 月 5 日.*八组传统.*八组卷展/)
assert.match(v.history.join(''),/2015 年.*团结号对地口.*宁静号前方.*2021 年.*Prichal/)
assert.match(v.publicData.map(x=>x.value).join(''),/2026-11-05.*3B.*160 kW.*215 kW/)
const refs=new Set(v.sources.map(s=>s.url))
for(const row of [...v.dimensions,...v.publicData,...v.systems,...v.model.parts,...review.features]){
  assert.ok(refs.has(row.sourceUrl),row.sourceUrl)
}
for(const source of review.sources)assert.ok(refs.has(source.url))
const model=buildVehicleModel(v,new THREE.Plane())
model.root.updateMatrixWorld(true)
const parts=model.parts.map(p=>p.id)
assert.equal(parts.length,19)
assert.deepEqual(parts,v.model.parts.map(p=>p.id))
assert.deepEqual(parts,review.features.map(q=>q.partId))
assert.ok(model.meshes.length<640,'static batch count')
for(const m of model.meshes){
  assert.ok(m.name&&parts.includes(m.userData.partId))
  assert.ok(m.matrixWorld.elements.every(Number.isFinite))
  for(const k of ['position','normal'])assert.ok(m.geometry.getAttribute(k).array.every(Number.isFinite))
}
const scale=model.parts[0].group.scale.x

// Physical contact test. Walk rendered triangles in common station metres.
// AABB overlap alone would let a hollow collar float away from its socket.
const cache=new WeakMap()
const get=name=>{const o=model.root.getObjectByName(name);assert.ok(o,name);return o}
const vec=(...v)=>new THREE.Vector3(...v),temp=vec(),ray=new THREE.Ray()
const tol=.004
function soup(mesh){
  if(cache.has(mesh))return cache.get(mesh)
  const a=mesh.geometry.getAttribute('position'),ind=mesh.geometry.index
  const p=Array.from({length:a.count},(_,i)=>vec().fromBufferAttribute(a,i)
    .applyMatrix4(mesh.matrixWorld).sub(model.root.position).divideScalar(scale))
  const tri=[]
  for(let k=0;k<ind.count;k+=3){
    const t=new THREE.Triangle(p[ind.getX(k)],p[ind.getX(k+1)],p[ind.getX(k+2)])
    const box=new THREE.Box3().setFromPoints([t.a,t.b,t.c]).expandByScalar(tol)
    tri.push({t,box})
  }
  const data={tri,box:new THREE.Box3().setFromPoints(p).expandByScalar(tol)}
  cache.set(mesh,data)
  return data
}
function edgesHit(t,f){
  for(const [a,b] of [[t.a,t.b],[t.b,t.c],[t.c,t.a]]){
    if(f.closestPointToPoint(a,temp).distanceToSquared(a)<tol*tol)return true
    ray.origin.copy(a)
    ray.direction.subVectors(b,a).normalize()
    if(ray.intersectTriangle(f.a,f.b,f.c,false,temp)&&temp.distanceToSquared(a)<=a.distanceToSquared(b)+1e-8)return true
  }
  return false
}
function connected(left,right){
  for(const x of left)for(const y of right){
    if(!x.box.intersectsBox(y.box))continue
    for(const p of x.tri){
      if(!p.box.intersectsBox(y.box))continue
      for(const q of y.tri){
        if(p.box.intersectsBox(q.box)&&(edgesHit(p.t,q.t)||edgesHit(q.t,p.t)))return true
      }
    }
  }
  return false
}

// Adjacency follows triangle intersections, not hierarchy or part labels.
// Compare shallow groups: the shoulder of JEMRMS must be on its pedestal,
// not embedded in Kibo's logistics module. Check reachability at every epoch.
const groups=[]
model.root.traverse(node=>{
  const faces=node.children.filter(m=>m.isMesh&&m.userData.layer!=='internal')
  if(faces.length)groups.push({name:node.name,part:faces[0].userData.partId,faces:faces.map(soup)})
})
const links=new Map(groups.map(g=>[g.name,new Set()]))
assert.equal(links.size,groups.length)
for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){
  const a=groups[i],b=groups[j]
  if(connected(a.faces,b.faces)){
    links.get(a.name).add(b.name);links.get(b.name).add(a.name)
  }
}
const contact=(a,b)=>assert.ok(links.get(a)?.has(b),a+' / '+b)
for(const [anchor,...connections] of [
 ['Destiny','Unity','Harmony','S0'],['Unity','PMA1','Tranquility','Quest','Z1'],
 ['PMA1','Zarya'],['Zarya','Rassvet','Zvezda'],['Zvezda','Poisk','Nauka'],['Nauka','Prichal'],
 ['Harmony','PMA2','PMA3','Kibo-PM','Columbus'],['PMA2','IDA2'],['PMA3','IDA3'],
 ['Tranquility','Cupola','BEAM','Bishop','Leonardo'],['Kibo-PM','Kibo-EF','Kibo-ELM-PS'],
 ['Canadarm2','mobile-base'],['S3','AMS-02'],['mobile-base','frame'],
 ['kibo','JEMRMS'],['nauka','ERA'],
]){
  for(const name of connections)contact(anchor,name)
}
for(const name of ['Kibo-ELM-PS','Kibo-EF','Kibo-PM']){
  assert.ok([...links.get(name)].every(k=>!k.startsWith('JEMRMS')))
}
for(const side of ['S','P']){
  const path=['S0',side+'1',side+'3',side+'-alpha-joint',side+'4',side+'5',side+'6']
  for(let i=1;i<path.length;i++)contact(path[i-1],path[i])
  contact(side+'1','radiators')
  for(const j of [1,2,3]){
    const unit=side+'1-HRS-'+j
    contact('radiators',unit)
    assert.equal(get(unit+'-face').geometry.index.count,8*36)
  }
  for(const k of ['4','6']){
    const unit=side+k+'-PVR'
    contact(side+k,'pvr');contact('pvr',unit)
    assert.equal(get(unit+'-face').geometry.index.count,7*36)
  }
}

const near=(a,b,tol=1e-5)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
const centre=name=>get(name).getWorldPosition(vec()).sub(model.root.position).divideScalar(scale)
const axis=(name,n=[0,1,0])=>vec(...n).transformDirection(get(name).matrixWorld)
const size=name=>new THREE.Box3().setFromObject(get(name),true).getSize(vec()).divideScalar(scale)
near(size('solar').x,108.5);near(size('solar').y,73)
near(centre('IDA2').y-(centre('Zvezda').y-13.1),51,.3)
near(centre('PMA2').distanceTo(centre('IDA2')),Math.hypot(1.86,28*.0254))
assert.ok(centre('Kibo-PM').x<0&&centre('Columbus').x>0)
assert.ok(centre('Quest').x>0&&centre('Tranquility').x<0)
assert.ok(centre('Leonardo').y>centre('Tranquility').y&&centre('BEAM').y<centre('Tranquility').y)
assert.equal(get('Cupola-trapezoid-windows').geometry.index.count,6*6)
near(size('Cupola-round-window').x,.8)
for(const [arm,count,length] of [['Canadarm2',7,17],['ERA',7,11.3],['JEMRMS',6,10]]){
  const joints=groups.filter(g=>g.name.startsWith(arm+'-joint-'))
  assert.equal(joints.length,count)
  const [a,b,c]=[count-4,count-3,count-2].map(i=>centre(arm+'-joint-'+i))
  near(centre(arm).distanceTo(a)*2+a.distanceTo(b)+b.distanceTo(c),length)
}

// NASA NTRS 20170001359, p.5, forward up, port left, at the reference
// rotation only. Each new wing must meet the original mast on its own side.
const epochs=[
 ['2021','2021.11.26',['2B','4B']],
 ['2023','2023.06.15',['2B','4B','3A','4A','1A','1B']],
 ['2026','2026.11.05',['2B','4B','3A','4A','1A','1B','2A','3B']]
]
const order=[['4B','2A','3A','1B'],['2B','4A','1A','3B']]
for(const [i,row] of order.entries()){
  const sign=i?-1:1
  for(const [j,id] of row.entries()){
    const old=id+'-SAW',extra=id+'-iROSA',truss=['P6','P4','S4','S6'][j]
    contact(truss,old);contact(old,extra)
    near(centre(old).x,centre(extra).x)
    near(centre(old).y,0);near(axis(old).y,sign)
    if(j)assert.ok(centre(old).x>centre(row[j-1]+'-SAW').x)
    assert.ok(centre(extra).z>centre(old).z)
    near(axis(extra).z,Math.sin(Math.PI/18))
    near(axis(extra).dot(axis(old)),Math.cos(Math.PI/18))
    const face=get(extra+'-backsheet').geometry
    face.computeBoundingBox()
    const dimensions=face.boundingBox.getSize(vec())
    near(dimensions.x,6);near(dimensions.y,18.2)
    near(dimensions.y*axis(extra).z,3.16,.01)
    near(dimensions.y*Math.abs(axis(extra).y),17.9,.05)
    near(size(old+'-blanket-boxes').y,112*.3048)
    near(size(old+'-blanket-boxes').x,39*.3048)
    assert.equal(get(old+'-polyimide-back').geometry.index.count,2*6)
  }
}
for(const [yr,date,labels] of epochs){
  const key='power-'+yr,mode=selectConfiguration('iss',key)
  assert.equal(mode.key,key)
  assert.ok(mode.caption.includes(date))
  const shown=groups.filter(g=>partVisible(g.part,{...initialModelView,hidden:mode.removed}))
  const present=new Set(shown.map(x=>x.name))
  for(const id of order.flat()){
    assert.ok(present.has(id+'-SAW'))
    assert.equal(present.has(id+'-iROSA'),labels.includes(id))
    const batch=['2B','4B'].includes(id)?2021:['3A','4A'].includes(id)?2022:['1A','1B'].includes(id)?2023:2026
    assert.equal(get(id+'-iROSA').parent.name,'irosa-'+batch)
  }
  const seen=new Set(['Destiny'])
  for(const node of seen)for(const name of links.get(node))if(present.has(name))seen.add(name)
  assert.deepEqual(seen,present,'detached assemblies in '+key)
  for(const id of mode.removed)assert.equal(selectConfiguration('iss',key,id).key,'power-2026')
}
for(const [point,n,name] of [
 [[0,50,.7112],[0,-1,0],'IDA2-fittings'],[[0,8.3088,50],[0,0,-1],'IDA3-fittings'],
 [[0,-60,-.7112],[0,1,0],'Zvezda-docking-cone'],[[0,-26.41,-50],[0,0,1],'Prichal-docking-cone'],
 [[0,-13.5,-50],[0,0,1],'Rassvet-docking-cone'],[[0,-26.41,50],[0,0,-1],'Poisk-docking-cone'],
 [[-6.75,-7.02,-50],[0,0,1],'Cupola-round-window'],[[6.43,-7.02,-50],[0,0,1],'Quest-fittings']]){
  const p=vec(...point).multiplyScalar(scale).add(model.root.position)
  const hit=new THREE.Raycaster(p,vec(...n)).intersectObjects(model.meshes,false)[0]
  assert.equal(hit?.object.name,name)
}

// Inspect named subassemblies as well as the broad station graph.
// An adjacent mesh elsewhere in Zvezda cannot mask a gap at its aft port.
function touch(a,b){
  assert.ok(connected([soup(get(a))],[soup(get(b))]),'detached '+a+' / '+b)
}
function localVertices(mesh){
  const a=get(mesh).geometry.getAttribute('position')
  return Array.from({length:a.count},(_,i)=>vec().fromBufferAttribute(a,i))
}
const radial=p=>Math.hypot(p.x,p.z)
touch('Zvezda-insulation','Zvezda-fittings')
touch('Prichal-node-shell','Prichal-node-collars')
touch('Prichal-node-collars','Prichal-fittings')
for(const name of ['Prichal','Rassvet','Poisk','Zvezda']){
  touch(name+'-drogue',name+'-port-rim')
  touch(name+'-drogue',name+'-docking-cone')
  assert.equal(get(name+'-locks').geometry.index.count,8*(8*6+6*6))
}
for(const id of [1,2,3]){
  const sleeve=localVertices('PMA'+id+'-offset-sleeve')
  for(const [y,r] of [[0,.95],[1.86,.685]]){
    const ring=sleeve.filter(p=>Math.abs(p.y-y)<.00001)
    assert.equal(ring.length,36)
    const centreZ=y===0?0:(id===1?-.7112:.7112)
    ring.forEach(p=>near(Math.hypot(p.x,p.z-centreZ),r))
  }
}
// JSC 65795 Rev H pp. 66–67, 70–76. Three guide petals stand 200 mm
// above a fixed soft ring set 6 mm aft of the vehicle interface plane.
for(const prefix of ['IDA2-','IDA3-']){
  const top=key=>Math.max(...localVertices(prefix+key).map(p=>p.y))
  near(top('hard-ring'),.642)
  near(top('fixed-ring'),.636)
  near(top('guide-petals'),.836)
  near(Math.min(...localVertices(prefix+'capture-hooks').map(p=>p.y)),-.241)
  near(Math.max(...localVertices(prefix+'fixed-ring').map(radial)),1.2431/2)
  near(Math.max(...localVertices(prefix+'targets').map(radial)),2.388/2)
  const cones=localVertices(prefix+'guide-petals')
  near(Math.min(...cones.map(radial)),.4)
  near(Math.max(...cones.map(radial)),.6)
  const sectors=[0,0,0]
  for(const p of cones){
    const a=Math.atan2(p.z,p.x)*3/(2*Math.PI)
    assert.ok(Math.abs(a-Math.round(a))<=.25001,'guide outside its sector')
    sectors[(Math.round(a)+3)%3]++
    near(radial(p)+p.y,.636+.600)
  }
  assert.ok(sectors[0]>0&&new Set(sectors).size===1)
  touch(prefix+'fixed-ring',prefix+'guide-petals')
  touch(prefix+'fixed-ring',prefix+'hard-ring')
}
for(const id of order.flat()){
  const wing=id+'-SAW-',extra=id+'-iROSA-'
  for(const [a,b] of [
    [wing+'mast-canister',wing+'mast'],[wing+'shunt-unit',wing+'mast-canister'],
    [wing+'ribbon-cables',wing+'shunt-unit'],[extra+'mod-kit',wing+'mast-canister'],
    [extra+'mounting-frame',wing+'mast-canister'],[extra+'mod-kit',extra+'jumpers'],
  ])touch(a,b)
  const panels=get(id+'-SAW').children.filter(m=>m.name.endsWith('-silicon-cells'))
  assert.equal(panels.reduce((n,m)=>n+m.geometry.index.count,0),2*41*2*6)
  const strips=get(id+'-iROSA').children.filter(m=>m.name.endsWith('-rollout-cells'))
  assert.equal(strips.reduce((n,m)=>n+m.geometry.index.count,0),(2+2*32*3)*6)
  const rails=localVertices(extra+'edge-booms')
  // The first 12-sided edge boom runs the full 18.2 m span.
  const i=rails.findIndex(p=>Math.abs(p.y)<1e-5&&Math.abs(p.x)>2.92&&Math.abs(p.z)<.09)
  assert.ok(i>=0)
  near(Math.hypot(Math.abs(rails[i].x)-3.013,rails[i].z),6.5*.0254/2)
}

verifyExportedGeometry(v,model)
console.log('PASS ISS: 2/6/8 roll-out arrays, 8 legacy pairs, '+groups.length+' connected groups, 20 arm joints, 8 clear sight lines and matching GLB.')
