import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {loadTypeScript} from './load-typescript.mjs'
import {telescope} from './check-telescope.mjs'
import {vec,near} from './check-model-mechanics.mjs'

const scale=.345
const {model,cast,vertices,vertexNear,contact,box,done}=telescope('jwst',scale)
const data=JSON.parse(readFileSync('public/data/jwst/pupil.json','utf8'))
const {webbPupil}=loadTypeScript('src/webbPupil.ts')
assert.deepEqual(data.segments,webbPupil)
const {PI,sin,cos,sqrt,hypot}=Math
const primary=model.meshes.filter(m=>m.userData.feature==='primary-mirror-segment')
const span=(list)=>new T.Box3().setFromPoints(list).getSize(vec())
assert.equal(primary.length,18)
for(const [group,count] of [['instruments',12],['wing-v2-minus',3],['wing-v2-plus',3]]){
  assert.equal(primary.filter(m=>m.userData.partId===group).length,count)
}
assert.equal(model.meshes.filter(m=>m.name==='secondary-mirror-support-arm').length,3)
const aperture=primary.flatMap(vertices)
near(span(aperture).x,data.outline.extent_m[0]);near(span(aperture).y,data.outline.extent_m[1])
near(Math.max(...aperture.map(p=>hypot(p.x,p.y)))*2,6.603462779)
near(box('round-secondary-mirror').min.z,7.169)
near(box('round-secondary-mirror').getSize(vec()).x,.738)
near(box('aft-optics-steering-flat').min.z,1.0478)
near(box('aft-optics-steering-flat').getSize(vec()).x,.1725)
near(box('aft-optics-tertiary').getSize(vec()).x,.728)
near(box('aft-optics-tertiary').getSize(vec()).y,.517)
function sag(r2,R,K){
  return r2/(R+sqrt(R*R-(1+K)*r2))
}
let polygons=0
for(const s of data.segments){
  const mesh=primary.find(m=>m.userData.segment===s.id)
  assert.ok(mesh,s.id)
  for(const [x,y] of s.corners)vertexNear(mesh,[x,y,sag(x*x+y*y,15.8797,-.9967)])
  // Integrate every projected triangle, independent of the Python polygon sum.
  const points=vertices(mesh),ix=mesh.geometry.index
  const at=i=>points[ix.getX(i)]
  for(let i=0;i<ix.count;i+=3){
    const a=at(i),b=at(i+1),c=at(i+2)
    polygons+=Math.abs((b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y))/2
  }
}
near(polygons,data.outline.projected_polygons_m2,1e-5)
near(data.outline.projected_polygons_m2-data.outline.support_shadow_m2,25.779072906,2e-9)

// The prescription solver here uses fixed point iteration on sag. The
// public Python check uses a quadratic and explicit physical-sheet test.
function hit(p,d,r,k,z,offset=0){
  let h=z
  const atZ=v=>p.clone().addScaledVector(d,(v-p.z)/d.z)
  for(let i=0;i<9;i++){
    const v=atZ(h)
    h=z+sag(v.x*v.x+(v.y-offset)**2,r,k)
  }
  const q=atZ(h)
  const n=vec(-q.x,offset-q.y,r-(1+k)*(q.z-z)).normalize()
  const reflected=d.clone().reflect(n)
  near(reflected.length(),1,1e-12)
  return [q,reflected]
}
function first(p,d,expected){
  const crossing=cast(p,d)[0]
  assert.equal(crossing?.name,expected)
  return crossing.point
}
let samples=0
for(const ref of Object.values(data.mechanical_samples)){
  const [u,v]=ref.V2_V3_arcsec.map(t=>t*PI/648000)
  const direction=vec(-sin(u)*cos(v),-sin(v),-cos(u)*cos(v))
  const exits=[]
  let maxSM=0,maxFSM=0
  for(const s of data.segments)for(const dx of [-.22,.22]){
    const x=s.center[0]+dx,y=s.center[1]
    const a=vec(x,y,sag(x*x+y*y,15.8797,-.9967))
    const b0=direction.clone().reflect(vec(-x,-y,15.8797-.0033*a.z).normalize())
    const [b,b1]=hit(a,b0,1.7789,-1.6598,7.169)
    const [c,c1]=hit(b,b1,3.0162,-.6595,-.7963,-.00019)
    const f=c.clone().addScaledVector(c1,(1.0478-c.z)/c1.z)
    const f1=c1.clone().reflect(vec(0,0,1))
    const refExit=f.clone().addScaledVector(f1,(-1.96-f.z)/f1.z)
    if(s.id===ref.example_segment&&dx<0)[a,b,c,f].forEach((p,i)=>{
      near(vec(...ref.example_path_m[i]).distanceTo(p),0,1e-9)
    })
    maxSM=Math.max(maxSM,hypot(b.x,b.y))
    maxFSM=Math.max(maxFSM,hypot(f.x,f.y+.00236))
    exits.push(refExit)
    // Surface normals above are analytic, not interpolated polygon normals.
    // Check the actual first rendered intersection at each successive bounce.
    const m0=primary.find(m=>m.userData.segment===s.id)
    const m=first(a.clone().addScaledVector(direction,-8),direction,m0.name)
    const n=first(m,b0,'round-secondary-mirror')
    const o=first(n,b1,'aft-optics-tertiary')
    const w=first(o,c1,'aft-optics-steering-flat')
    const final=first(w,f1,'nircam-entry-reference')
    for(const [nominal,mesh] of [[a,m],[b,n],[c,o],[f,w],[refExit,final]])
      near(nominal.distanceTo(mesh),0,.0008)
    samples++
  }
  near(maxSM,ref.max_secondary_radius_m,6e-9)
  near(maxFSM,ref.max_FSM_radius_m,6e-9)
  const mean=exits.reduce((sum,v)=>sum.add(v),vec()).multiplyScalar(1/exits.length)
  near(mean.distanceTo(vec(...ref.exit_centroid_at_V1_minus_1p96_m)),0,9e-9)
}

const links=[["frame","instruments"],["frame","backplane"],["wing-v2-minus","instruments"],["wing-v2-plus","instruments"],["aos","aft-optics"],["aos","instruments"],["backplane","instruments"],["backplane","radiators"],["nircam","backplane"],["niriss","backplane"],["nirspec","backplane"],["miri","backplane"],["backplane","tower"],["tower","body"],["tower","heatshield"],["spreaders","body"],["spreaders","heatshield"],["trim","spreaders"],["solar","body"],["avionics","body"],["propulsion","body"],["antenna","body"]]
for(const [a,b] of links)assert.ok(contact(a,b),a+' detached from '+b)
const layers=model.meshes.filter(m=>m.userData.feature==='sunshield-membrane')
assert.equal(layers.length,5)
for(const [i,layer] of layers.entries()){
  const size=span(vertices(layer))
  if(i===0){near(size.x,14.162);near(size.z,21.197)}
  else{
    const previous=span(vertices(layers[i-1]))
    assert.ok(size.x<previous.x&&size.z<previous.z)
  }
  assert.ok(contact(layer,'spreaders')&&contact(layer,'tower'))
}
// Probe through the faces rather than assuming clearances at shared corners.
let n=0,minGap=Infinity,maxGap=0
for(let i=-21;i<=21;i++)for(let j=-32;j<=32;j++){
  const x=(i+.0197)/3,z=(j+.143)/3-1.116
  const p=vec(x,-8,z).multiplyScalar(scale).add(model.root.position)
  const hits=new T.Raycaster(p,vec(0,1,0)).intersectObjects(layers,false)
  hits.forEach((h,k)=>assert.equal(h.object,layers[k]))
  if(hits.length===5){
    for(let k=1;k<5;k++){
      const gap=(hits[k].distance-hits[k-1].distance)/scale
      minGap=Math.min(minGap,gap);maxGap=Math.max(maxGap,gap)
    }
    n++
  }
}
assert.ok(n>1300&&minGap>.037&&minGap<.041&&maxGap>.249&&maxGap<.28)
assert.equal(model.meshes.filter(m=>m.name.startsWith('propulsion-mre-')).length,8)
assert.equal(model.meshes.filter(m=>m.name.startsWith('propulsion-scat-')).length,4)
const pv=model.meshes.filter(m=>m.name.startsWith('solar-array-panel-'))
assert.equal(pv.length,5)
const station=pv.flatMap(vertices).map(p=>p.dot(vec(0,.232,-1).normalize()))
near(Math.max(...station)-Math.min(...station),6)
near(span(pv.flatMap(vertices)).x,2.15)
done(samples+' four-reflection NIRCam paths, 108 projected vertices and '+n+' five-layer profiles')
