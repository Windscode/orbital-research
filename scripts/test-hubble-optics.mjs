import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {telescope} from './check-telescope.mjs'
import {vec,near} from './check-model-mechanics.mjs'

const {model,vertices,box,contact,cast,endRings,get,done}=telescope('hubble',.4)
const {PI,sin,cos,tan,sqrt}=Math
const diameter=points=>2*Math.max(...points.map(q=>Math.hypot(q.x,q.z)))
const exterior=box('body-end-flanges'),aft=box('aft-shroud-aft-honeycomb-bulkhead')
near(exterior.max.y-aft.min.y,13.2)
near(diameter(vertices('aft-shroud-aft-honeycomb-bulkhead')),4.3)
near(diameter(vertices('scm-clamp-base')),72*.0254)
near(aft.min.y-box('scm-mating-ring').min.y,24*.0254)
near(box('aperture-door-rim').getSize(vec()).z,3)
const [first,last]=['aperture-door-black-inner-face','aperture-door-reflective-outer-face'].map(n=>box(n).getCenter(vec()))
near(last.sub(first).normalize().angleTo(vec(0,1,0)),105*PI/180,1e-5)

const panels=model.meshes.filter(m=>m.name==='photovoltaic-panel')
for(const sign of [-1,1]){
  const cells=panels.filter(m=>Math.sign(box(m).getCenter(vec()).z)===sign)
  assert.equal(cells.length,4)
  const shape=new T.Box3().setFromPoints(cells.flatMap(vertices)).getSize(vec())
  near(shape.y,7.1);near(shape.z,2.6)
  cells.forEach(m=>assert.ok(contact(m,'solar-lithium-aluminium-frames')))
}
for(const [a,b] of [
  ['solar-dual-drive-masts','equipment'],['antenna-hga-gimbals','body'],
  ['aperture-door-hinge-drive','body'],['aft-shroud','scm'],
  ['ota-primary-with-central-bore','ota-mirror-edge-bands'],
  ['ota-secondary-mirror','ota-mirror-edge-bands'],
  ['ota-secondary-housing','frame-secondary-spider-hub'],
  ['wfc3-radiator','wfc3-equipment-rail'],
  ['wfc3','fps'],['avionics','fps'],['frame','fps'],['frame','equipment'],
])assert.ok(contact(a,b),a+' detached from '+b)

for(const [id,x,z] of [['cos',-1,1],['stis',-1,-1],['acs',1,1],['nicmos',1,-1]]){
  const node=id+'-axial-enclosure',q=box(node).getCenter(vec())
  assert.equal(Math.sign(q.x),x)
  assert.equal(Math.sign(q.z),z)
  assert.ok(box(node).max.y<box('wfc3-radial-enclosure').min.y)
  assert.ok(contact(id,'fps'),id)
}
const cosSize=box('cos-axial-enclosure').getSize(vec())
near(cosSize.y,86*.0254);near(cosSize.x,35*.0254);near(cosSize.z,35*.0254)
assert.equal(model.meshes.filter(m=>m.name==='fine-guidance-sensor-bay').length,3)
assert.equal(model.meshes.filter(m=>m.name==='wfc3-pickoff-mirror').length,1)
const pickNormal=vec(0,0,1).applyQuaternion(get('wfc3-pickoff-mirror').quaternion)
near(vec(0,-1,0).reflect(pickNormal).x,1)

const pName='ota-primary-with-central-bore',sName='ota-secondary-mirror'
near(diameter(vertices(pName)),2.4)
near(2*Math.min(...vertices(pName).map(q=>Math.hypot(q.x,q.z))),.6)
near(diameter(vertices(sName)),.281)
// Exclude the larger actuator backing plate behind the mirror cell.
near(diameter(vertices('ota-secondary-housing').filter(v=>v.y<2.23)),.310)
const vertex=n=>get(n).getWorldPosition(vec()).sub(model.root.position).divideScalar(.4)
near(vertex(sName).y-vertex(pName).y,4.906888)

// Independent quadratic intersection and vector reflection, distinct
// from Newton iteration and meridional angles in hubble_optics.py.
function mirror(p,d,y,R,K){
  const u=p.clone().sub(vec(0,y,0))
  const A=d.dot(d)+K*d.y*d.y,B=2*(d.dot(u)+K*d.y*u.y-R*d.y)
  const C=u.dot(u)+K*u.y*u.y-2*R*u.y,disc=sqrt(B*B-4*A*C)
  const along=Math.min(...[(-B-disc)/(2*A),(-B+disc)/(2*A)].filter(q=>q>0))
  assert.ok(Number.isFinite(along))
  p.addScaledVector(d,along)
  const n=vec(p.x,(1+K)*(p.y-y)-R,p.z).normalize()
  d.reflect(n)
  near(d.length(),1,1e-11)
  return p.clone()
}
const design=[11.04,-1.0022985,1.358,-1.496,4.906072]
const reported=[11.04170,-1.013236,1.358065,-1.496,4.906888]
function trace(r,t,[R,K,r2,k2,sep]){
  const p=vec(r*cos(t),7,r*sin(t)),d=vec(0,-1,0)
  const a=mirror(p,d,0,R,K),b=mirror(p,d,sep,r2,k2)
  const axial=p.y-p.x*d.y/d.x
  const fixed=p.x-(1.5+p.y)*d.x/d.y
  return {a,b,d,axial,fixed}
}
for(const [table,delta,outer] of [[design,-.221125,5.576154],[reported,-34.255524,799.829028]]){
  const low=trace(.4,0,table),high=trace(1.2,0,table)
  near(1000*(high.axial-low.axial),delta,1.1e-6)
  near(1e6*high.fixed,outer,1e-6)
}
assert.match(readFileSync('public/repro/hubble_optics.py','utf8'),/-1\.013236/)
let beams=0
for(const r of [.4,.5,.6,.7,.8,.9,1,1.1,1.19])for(let i=0;i<24;i++){
  // Avoid truss vanes and the edge of the inscribed mesh polygon.
  const t=(i+.5)*PI/12,{a,b,d}=trace(r,t,reported),base=vertex(pName)
  const primary=cast(vec(a.x,7,a.z),vec(0,-1,0))[0]
  assert.equal(primary.name,pName)
  near(primary.point.distanceTo(a.clone().add(base)),0,.00019)
  const secondary=cast(primary.point,b.clone().sub(a))[0]
  assert.equal(secondary.name,sName)
  near(secondary.point.distanceTo(b.clone().add(base)),0,.00019)
  const entry=cast(secondary.point,d)[0]
  assert.equal(entry.name,'wfc3-pickoff-mirror')
  assert.equal(cast(entry.point,d.reflect(pickNormal))[0].name,'wfc3-radial-enclosure')
  beams++
}
for(let i=0;i<4;i++){
  const t=(i+.5)*PI/2
  assert.equal(cast(vec(.82*cos(t),7,.82*sin(t)),vec(0,-1,0))[0].name,'frame-secondary-spider')
}
assert.notEqual(cast(vec(.36,7,0),vec(0,-1,0))[0].name,pName)

// Three independent +/-4 degree full-angle FOV checks. Use the measured
// mesh cylinders to get axes before tracing through the curved cutouts.
let rays=0
for(const sign of [0,-1,1]){
  const axis=sign?vec(sqrt(3/8),-sqrt(3/8),.5*sign):vec(1,0,0)
  const node='trackers-'+(sign===0?'normal-axis':sign>0?'oblique-z-plus':'oblique-z-minus')
  const [a,b]=endRings(node,axis),p=b.clone().addScaledVector(axis,.008)
  near(a.distanceTo(b),.25)
  const u=vec(0,1,0).cross(axis).normalize(),v=axis.clone().cross(u)
  for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
    const d=axis.clone().addScaledVector(u,tan(i*PI/180)).addScaledVector(v,tan(j*PI/180))
    assert.deepEqual(cast(p,d).map(h=>h.name),[],node+' FOV '+[i,j].join(','))
    rays++
  }
}
done('SM4, opposed SA3 wings, three fixed head trackers, '+rays+' open tracker rays and '+beams+' aperture-to-camera paths')
