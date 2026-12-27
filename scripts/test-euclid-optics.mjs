import assert from 'node:assert/strict'
import * as T from 'three'
import {telescope} from './check-telescope.mjs'
import {vec,near} from './check-model-mechanics.mjs'

// Scope and literature references in public/repro/euclid_pupil.py.
// Compare world-space meshes (including all optical elements), independent
// of the procedural builder. Check ordered clear paths, not image quality.
const {model,cast,vertices,vertexNear,contact,get,done,vehicle}=telescope('euclid',1)
const {hypot,PI}=Math
const units=(...p)=>vec(...p).normalize()
const X=vec(1,0,0),Y=vec(0,1,0),Z=vec(0,0,1)
const azimuth=PI/4
const orient=p=>p.clone().applyAxisAngle(Y,azimuth)
const at=(x,y,z)=>orient(vec(x,y,z)).addScaledVector(Y,2.506)
const range=(pts,n)=>{const u=pts.map(p=>p.dot(n));return Math.max(...u)-Math.min(...u)}
const extent=(mesh,n)=>range(vertices(mesh),n)
const paths=(p,q)=>
  cast(p,q.clone().sub(p),p.distanceTo(q)+1e-5).map(s=>s.name)
const groupCount=(mesh,n)=>assert.equal(vertices(mesh).length/24,n,mesh+' box count')
const withoutHga=model.meshes.filter(m=>m.userData.partId!=='antenna').flatMap(vertices)
near(range(withoutHga,Y),4.70,.005)
near(2*Math.max(...withoutHga.map(p=>hypot(p.x,p.z))),3.7,.015)
assert.ok(Math.min(...vertices('antenna').map(p=>p.y))<-.8)
near(extent('antenna-700mm-reflector',vec().crossVectors(Y,units(-.161,-.085,1)).normalize()),.70,.001)
near(extent('baseplate-sic',orient(X)),2.50)
near(extent('baseplate-sic',orient(Z)),2.15)
groupCount('solar-panel-edges',6)
groupCount('trackers-tripod',3)
groupCount('frame-three-vanes',3)
const numbers=(mesh,faceCount)=>get(mesh).geometry.index.count/(3*faceCount)
near(numbers('propulsion-ten-hydrazine',5*16*2),10)
near(numbers('propulsion-six-cold-gas',5*16*2),6)
near(numbers('tank-nitrogen',2*24*12),4)

// Use actual entrance and blocking apertures separately. The support term
// uses published mean shadows, not a silhouette of the engineering sketch.
const m1=vertices('instruments-m1-silver').map(p=>p.clone().applyAxisAngle(Y,-azimuth))
const r=p=>hypot(p.x,p.z)
near(Math.max(...m1.map(r)),.625)
near(Math.min(...m1.map(p=>hypot(p.x-.041,p.z))),.36729/2)
const stops=vertices('instruments-stops').map(p=>p.clone().applyAxisAngle(Y,-azimuth))
const entrance=Math.min(...stops.filter(p=>r(p)>.4).map(r))
const stop=Math.max(...stops.filter(p=>r(p)<.3).map(p=>hypot(p.x-.041,p.z)))
near(entrance,.6)
near(stop,.1975)
const area=PI*(entrance**2-stop**2)-3*.44*.012
assert.equal(area.toFixed(4),'0.9926')
near(PI*(stop**2-(.36729/2)**2),.01659001,2e-7)
const secondary=at(-.051,1.756,0)
vertexNear('secondary-m2-convex',secondary)
near(extent('secondary-m2-convex',orient(X)),.35)
near(extent('frame-spider-ring',orient(X)),1.5)
const poles=vertices('frame-hexapod')
assert.equal(poles.length%6,0)
for(let j=0;j<6;j++){
  const side=poles.slice(j*poles.length/6,(j+1)*poles.length/6)
  // Geometrical separation of opposite longitudinal vertices.
  near(side[0].distanceTo(side[11]),1.65)
}
let primaryRays=0
for(const radius of [.32,.48,.575])for(let i=0;i<24;i++){
  const angle=2*PI*(i+.157)/24
  const p=at(radius*Math.sin(angle),2.33,radius*Math.cos(angle))
  const hit=cast(p,vec(0,-1,0),2.35)[0]
  if(hit?.name==='frame-three-vanes')continue
  assert.equal(hit?.name,'instruments-m1-silver')
  const end=cast(hit.point,secondary.clone().sub(hit.point),2)[0]
  assert.equal(end?.name,'secondary-m2-convex')
  primaryRays++
}
assert.ok(primaryRays>60)

const fm1=at(.090,-.578,0),fm2=at(.141,-.561,.345),m3=at(-1.06,-.57,.045)
const plate=at(-.016,-.581,-.159),fm3=at(-.576,-.614,-.609),vis=at(-.022,-.58,.647)
const direction=(a,b)=>b.clone().sub(a).normalize()
const nir=direction(m3,plate)
const dirs=n=>{
  const h=vec().crossVectors(Y,n).normalize()
  return [h,vec().crossVectors(n,h).normalize()]
}
const nearInfra=p=>plate.clone().addScaledVector(nir,p)
const mirrors=[
  ['relays-fom1',secondary,fm1,fm2,.358,.215],
  ['relays-fom2',fm1,fm2,m3,.283,.229],
  ['relays-m3',fm2,m3,plate,.535,.406],
  ['dichroic-117mm',m3,plate,fm3,.117,.117],
  ['vis-fold-fom3',plate,fm3,vis,.358,.215]
]
for(const [name,from,p,to,w,h] of mirrors){
  const inc=direction(from,p),out=direction(p,to)
  const n=out.clone().sub(inc).normalize(),points=vertices(name)
  const x=vec().crossVectors(Math.abs(n.y)>.3?orient(Z):Y,n).normalize(),y=vec().crossVectors(n,x).normalize()
  const tolerance=name==='dichroic-117mm'?.0003:1e-5
  near(range(points,x),w,tolerance)
  near(range(points,y),h,tolerance)
  const hits=cast(from,inc,from.distanceTo(p)+1e-5)
  assert.ok(hits.length&&hits.every(hit=>hit.name===name),name+' has a clear incident leg')
  near(hits[0].point.distanceTo(p),0,1e-6)
  // Recover the drawn central tangent from a triangle. This is a check of
  // the folds only. It does not determine any off-axis conic coefficients.
  const mesh=get(name),ix=mesh.geometry.index
  const tri=new T.Triangle()
  let matched=false
  for(let i=0;i<ix.count;i+=3){
    tri.set(...[i,i+1,i+2].map(j=>points[ix.getX(j)]))
    if(tri.closestPointToPoint(p,vec()).distanceTo(p)>5e-7)continue
    const reflected=inc.clone().reflect(tri.getNormal(vec()))
    if(reflected.distanceTo(out)<3e-5){matched=true;break}
  }
  assert.ok(matched,name+' centre reflects into the next station')
}
// A 6×6 detector has a real central gap. Continue through the centre until
// the substrate. Test individual detector centres separately below.
assert.deepEqual([...new Set(paths(fm3,vis.clone().addScaledVector(direction(fm3,vis),.003)))],['vis-sic-beams'])
assert.deepEqual([...new Set(paths(plate,nearInfra(.86)))],[
 'dichroic-117mm','nisp-collimator','nisp-filters-y',
 'nisp-triplet-1','nisp-triplet-2','nisp-triplet-3','nisp-array-cold-plate'
])
const [u,v]=dirs(direction(vis,fm3))
near(extent('vis-6x6-ccd',u),.3027)
near(extent('vis-6x6-ccd',v),.3366)
const fill=36*4096*4132*12e-6**2/(.3027*.3366)
near(fill,.861,.0005)
groupCount('vis-6x6-ccd',36)
groupCount('fgs-ccds',4)
groupCount('nisp-array-4x4-h2rg',16)
const [i,j]=dirs(nir)
near(extent('nisp-filters-y',i),.130,.0005)
for(const id of ['rgs000','rgs180','rgs270','bgs000'])near(extent('nisp-grisms-'+id,i),.14,.0005)
const sensorSizes=(name,x,y,w,h,look)=>{
  const data=vertices(name)
  for(let k=0;k<data.length;k+=24){
    const die=data.slice(k,k+24)
    near(range(die,x),w);near(range(die,y),h)
    const center=new T.Box3().setFromPoints(die).getCenter(vec())
    const hit=cast(center.clone().addScaledVector(look,.064),look.clone().negate(),.066)
    if(name.startsWith('vis-'))assert.ok(hit.some(t=>t.name===name)&&hit.every(t=>t.name===name||t.name==='vis-quadrants'||t.name==='vis-sic-beams'))
    else assert.equal(hit[0].name,name)
  }
}
sensorSizes('vis-6x6-ccd',u,v,4096*12e-6,4132*12e-6,direction(vis,fm3))
sensorSizes('nisp-array-4x4-h2rg',i,j,2040*18e-6,2040*18e-6,nir.clone().negate())
near(16*(2048**2-2040**2),523264)

for(const [a,b] of [
 ['frame','secondary'],['frame','baseplate'],['baseplate','instruments'],
 ['baseplate','dichroic'],['baseplate','relays'],['baseplate','vis-fold'],
 ['baseplate','nisp'],['baseplate','vis'],['vis','fgs'],['vis','vis-shutter'],
 ['nisp','nisp-array'],['nisp','nisp-filters'],['nisp','nisp-grisms'],
 ['cavity','baffle'],['cavity','radiators'],['body','heatshield'],
 ['solar','heatshield'],['body','antenna'],['body','propulsion']
])assert.ok(contact(a,b),a+' and '+b+' must touch')
for(const [a,b] of [
 ['tank','antenna'],['avionics','trackers'],['avionics','propulsion'],
 ['baseplate','nisp-filters'],['baseplate','nisp-grisms'],['relays','vis-shutter'],
 ['nisp-filters','nisp-grisms'],['dichroic','instruments'],['heatshield','cavity']
])assert.ok(!contact(a,b),a+' intersects '+b)
assert.ok(vehicle.history.some(p=>p.includes('DR1-Foundation')))
assert.ok(!vehicle.limitations.some(p=>p.includes('不将 DR1 标为已发布')))
done(primaryRays+' unvignetted sample pairs, 5 mirror/plate orientations, VIS 36 + NISP 16 active areas, pupil '+area.toFixed(4)+' m²')
