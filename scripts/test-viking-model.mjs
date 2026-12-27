import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {loadTypeScript as load} from './load-typescript.mjs'
import {vec,near,inspectAssembly} from './check-model-mechanics.mjs'
import {telescope} from './check-telescope.mjs'

const id='viking-1-lander',d=telescope(id,1,'surface')
const json=file=>JSON.parse(readFileSync(file,'utf8'))
const data=json('public/data/viking/stereo.json').trenches
const f=json('research/viking-camera-v19.json').frames[0]
const vl=load('src/viking/lander.ts'),k=load('src/viking/kinematics.ts'),opt=load('src/viking/stereo.ts')
const v=p=>vec(...p),asView=xyz=>v(k.display(xyz))
const down=vec(0,-1,0),up=vec(0,1,0)
const sample=data.ties[0]
assert.deepEqual(data.frames.map(q=>q.file),['11D185.BB2','12D186.BB2'])
assert.deepEqual(sample.pick,[519,203,505,294])
const point=asView(sample.midpoint)
for(const [i,eye] of opt.eyes.entries()){
  const {normal,front}=vl.scanHead(i)
  const E=asView(eye),p=E.clone().addScaledVector(asView(opt.ray(data.frames[i],i,opt.pixel(sample.pick,i)).u),sample.ranges[i])
  near(p.distanceTo(point),sample.missMm/2000,1e-7)
  const direction=E.clone().sub(p).normalize()
  const hit=d.cast(p,direction)[0]
  assert.equal(hit.name,'cameras-tilt-mirror-'+(i+1))
  near(hit.point.distanceTo(E),0)
  const reflected=direction.reflect(v(normal))
  near(reflected.distanceTo(down),0)
  const objective=d.cast(E,reflected)[0]
  assert.equal(objective.name,'cameras-objective-'+(i+1))
  near(objective.distance,.113)
  const base=d.box('scan-camera-fixed-body-'+(i+1))
  near(base.getSize(vec()).x,.256)
  near(base.getCenter(vec()).x,i?-.411:.411)
  near(base.getCenter(vec()).z,.472)
  near(base.min.y,0)
  const cap=d.box('scan-camera-moving-head-'+(i+1))
  near(cap.max.y,.556)
  const L=vec().crossVectors(up,v(front))
  for(const q of d.vertices('scan-camera-window-'+(i+1))){
    assert.ok(Math.abs(q.clone().sub(E).dot(L))<=.036)
    assert.ok(q.clone().sub(E).dot(v(front))>.05)
  }
}
const first={az:f.azimuth[0],el:f.centerElevation,diode:f.filter,step:f.interval,origin:[1,1]}
const {x,y}=f.landmarks[0]
const sight=opt.ray(first,1,[x,y])
assert.ok(sight.cone<0)
const foot=d.cast(asView(opt.eyes[1]),asView(sight.u),2,.16)
assert.equal(foot[0].name,'landing-footpad-dish-3')
near(foot[0].distance,1.539207,1e-5)

// Primary strut and side members are independently constrained by
// the dimensions in Fig. 151 and the two clevis offsets in Fig. 8.
const joints=[]
for(const [i,stroke] of [.070,.032,.083].entries()){
  const g=k.leg(i)
  const J=asView(g.joint),U=asView(g.upper)
  joints.push(J)
  near(J.distanceTo(U),1.2957-stroke)
  for(const clevis of [g.inner,g.outer]){
    near(asView(clevis).distanceTo(J),Math.hypot(.6833,11.78*.0254))
    d.vertexNear('legs-hinge-blocks',asView(clevis))
  }
  d.vertexNear('legs-sliding-sections',J)
  d.vertexNear('legs-sliding-sections',U)
  const p=k.pad(i),shell='landing-footpad-dish-'+(i+1)
  for(let j=0;j<48;j++){
    d.vertexNear(shell,asView(p.rim(j*Math.PI/24)))
    d.vertexNear('footpads-skirt',asView(p.skirt(j*Math.PI/24)))
  }
  near(k.leg(i,0).radius,1.397,.0001)
  near(g.radial,[.058653,.029930,.067004][i],1e-6)
  near(g.vertical,[-.100538,-.046363,-.118850][i],1e-6)
}
assert.equal(d.vehicle.model.engineCount,3)
for(let i=0;i<3;i++)assert.ok(joints[i].distanceTo(joints[(i+1)%3])>2.49)

// Check physical aperture vertices, two independent angular rings,
// and that no exit is capped, including by the neighboring shrouds.
const outlets=[]
for(const [i,{o}] of vl.engineStations.entries()){
  const vs=d.vertices('propulsion-nozzles-'+(i+1))
  near(Math.hypot(o[0],o[2]),.885)
  near(v(o).distanceTo(v(vl.engineStations[(i+1)%3].o)),.885*Math.sqrt(3))
  for(let j=0;j<18;j++){
    const {exit,axis}=vl.nozzle(j,o)
    const n=v(axis),q=v(exit),radial=q.clone().sub(v(o)).normalize()
    near(down.angleTo(n)*180/Math.PI,j<6?12:20,1e-6)
    near(radial.dot(n),Math.sin((j<6?12:20)*Math.PI/180))
    const unique=[]
    for(const pt of vs){
      if(Math.abs(q.distanceTo(pt)-.01867)<1e-6&&Math.abs(q.clone().sub(pt).dot(n))<1e-6&&
        unique.every(u=>u.distanceTo(pt)>1e-6))unique.push(pt)
    }
    assert.equal(unique.length,10)
    near(unique.reduce((a,b)=>a.add(b),vec()).multiplyScalar(.1).distanceTo(q),0)
    for(const t of outlets)assert.ok(t.distanceTo(q)>.041)
    outlets.push(q)
    assert.equal(d.cast(q.clone().addScaledVector(n,.018),n.clone().negate(),.056).length,0)
  }
}
assert.equal(outlets.length,54)
for(const [i,s] of [1,-1].entries()){
  const m=d.box('service-generator-'+(i+1))
  near(m.getCenter(vec()).x,.652*s)
  near(m.getSize(vec()).y,15.6*.0254)
  near(d.box('service-fins-'+(i+1)).getSize(vec()).z,23*.0254)
}
const H=vl.highGain,n=v(H.axis),vtx=v(H.vertex)
let rmax=0
for(const pt of d.vertices('antenna-s-band-reflector')){
  const p=pt.clone().sub(vtx),y=p.dot(n)
  const r=p.addScaledVector(n,-y).length()
  near(y,r*r/(4*H.focus))
  rmax=Math.max(rmax,r)
}
near(rmax,.38)
near(d.box('weather').max.y,.7,.002)
const {D,tip,hinge}=k.sampler(k.operations[0],68.6)
const end=asView(tip),origin=asView(hinge)
near(end.distanceTo(origin),Math.hypot(D,.215))
d.vertexNear('collector-teeth',end)
near(end.x,-1.198953,1e-6)
near(end.z,2.698167,1e-6)
near(end.y,-1.029286,1e-6)
assert.ok(d.contact('collector','sampler'))
assert.ok(d.contact('legs','footpads'))
assert.ok(d.contact('sampler','body'))
assert.ok(d.contact('tank','body'))
assert.equal(d.model.parts.length,16)

// Optional, slower check. A shared material can hide a floating fastener
// even if every batch touches the assembly somewhere. Break each indexed
// draw back into components joined at coincident vertices. Check actual
// triangle contacts or seams within 2.5 mm, independently of batch labels.
if(process.argv.includes('--contacts')){
  const tiles=[],gap=.0025
  for(const m of d.model.meshes){
    const points=d.vertices(m),idx=m.geometry.index.array
    const normals=m.geometry.getAttribute('normal')
    const families=new Map(),groups=new Map()
    const keys=points.map(p=>p.toArray().map(x=>x.toFixed(6)).join(' '))
    for(let i=0;i<idx.length;i+=3){
      const labels=[keys[idx[i]],keys[idx[i+1]],keys[idx[i+2]]]
      for(const key of labels)if(!families.has(key))families.set(key,new Set([key]))
      const union=families.get(labels[0])
      for(const label of labels.slice(1)){
        const other=families.get(label)
        if(other===union)continue
        for(const key of other){union.add(key);families.set(key,union)}
      }
    }
    for(const j of idx){
      const family=families.get(keys[j])
      if(!groups.has(family))groups.set(family,[])
      groups.get(family).push(j)
    }
    for(const cluster of groups.values()){
      const vertices=cluster.map(j=>points[j])
      const geo=new T.BufferGeometry().setFromPoints(vertices)
      geo.setAttribute('normal',new T.Float32BufferAttribute(cluster.flatMap(j=>vec().fromBufferAttribute(normals,j).toArray()),3))
      const tile=new T.Mesh(geo,m.material)
      tile.name=m.name
      tile.position.copy(d.model.root.position)
      tile.updateMatrixWorld()
      const bounds=new T.Box3().setFromPoints(vertices).expandByScalar(gap)
      tiles.push({tile,bounds})
    }
  }
  const scan=inspectAssembly(d.model,1,gap)
  const joined=new Set([tiles[0]])
  for(const a of joined)for(const b of tiles){
    if(!joined.has(b)&&a.bounds.intersectsBox(b.bounds)&&scan.contact(a.tile,b.tile))joined.add(b)
  }
  const loose=tiles.filter(t=>!joined.has(t))
  assert.deepEqual(loose.map(({tile,bounds})=>[tile.name,bounds.getCenter(vec()).toArray()]),[])
  console.log('Joined vertex components:',joined.size,'at',gap*1000,'mm')
  for(const {tile} of tiles)tile.geometry.dispose()
}
d.done('two selected mirror paths, 12A001 → pad 3, three strut triangles, 54 apertures and sol 280 collector')
