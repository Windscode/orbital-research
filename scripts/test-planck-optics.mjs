import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {loadTypeScript} from './load-typescript.mjs'
import {vec,near} from './check-model-mechanics.mjs'
import {telescope} from './check-telescope.mjs'
const {planckScale,groove}=loadTypeScript('src/planckModel.ts')
const {feeds,planckRay,planckDesign:t}=loadTypeScript('src/submm/optics.ts')
const d=telescope('planck',planckScale),v=p=>vec(...p)
const table=JSON.parse(readFileSync('src/submm/rimo.json','utf8'))
const counts=[30,44,70,100,143,217,353,545,857].map(n=>feeds.filter(f=>f.band===n).length)
assert.deepEqual(counts,[2,3,6,4,8,8,8,4,4])
assert.equal(table.detectors.length,74)
assert.deepEqual(feeds.filter(f=>!f.valid).map(f=>f.ref),['143-8','545-3'])
assert.deepEqual(table.hfi857,{OMEGA_F:24.37,FWHM:4.638,FWHMGAUS:4.216})
near(Math.sqrt(24.37*4*Math.LN2/Math.PI),4.638,.001)
near(d.box('solar').getSize(vec()).x,4.2)
near(d.box('primary').max.y-d.box('solar').min.y,4.2,.01)
near(v(t.los).angleTo(vec(0,1,0))*180/Math.PI,85)
near(v(t.pr.axis).angleTo(v(t.sr.axis))*180/Math.PI,10.1)
near(v(t.pr.vertex).distanceTo(v(t.i)),.706027)
near(v(t.sr.vertex).distanceTo(v(t.i)),.481737)
near(v(t.sr.axis).angleTo(v(t.forward))*180/Math.PI,21.27)
near(v(t.focal).sub(v(t.sr.vertex)).dot(v(t.sr.vertical)),-.10842)
near(v(t.focal).sub(v(t.sr.vertex)).dot(v(t.sr.axis)),-1.02683)
for(const r of [.161,.84,1.729]){
  assert(groove(0,r)+.02<groove(1,r)&&groove(1,r)+.02<groove(2,r))
}
for(const pair of [['bus','solar'],['bus','structure'],['structure','primary'],['structure','secondary'],
  ['baffle','vg3'],['structure','vg1'],['structure','vg2'],['structure','vg3'],['cryo','lfi'],['lfi','focal-plane']])
  assert(d.contact(...pair),'missing contact '+pair)
for(const [label,s,rx,ry,y0,outer,chord] of [
  ['primary',t.pr,.75,.75,1.03885,1.55598,1.88679],
  ['secondary',t.sr,.5093,.3903,-.32815,1.05096,1.04323],
]){
  const surface=d.vertices(label+'-ellipsoid')
  const project=p=>p.clone().sub(v(s.vertex)).dot(v(s.vertical))
  const rim=[]
  for(const p of surface){
    const a=p.clone().sub(v(s.vertex)),z=a.dot(v(s.axis))
    near(a.lengthSq()+s.K*z*z-2*s.R*z,0,1e-6)
    const q=(a.x/rx)**2+((project(p)-y0)/ry)**2
    assert(q<1.000001)
    if(q>.99999)rim.push(p)
  }
  assert.equal(rim.length,80)
  rim.sort((a,b)=>project(a)-project(b))
  near(rim[0].distanceTo(rim.at(-1)),chord)
  near(d.box(label+'-rear-face').getSize(vec()).x,outer)
}

const segment=(a,b,front=.003,back=0)=>{
  const dir=v(b).sub(v(a))
  return d.cast(v(a),dir,dir.length()-back,front)
}
const centre=v(t.focal)
let rays=0,max=0
for(const [n,r] of [[1,0],[14,.33],[22,.53],[40,.7],[46,.741]]){
  for(let k=0;k<n;k++){
    const a=k/n*2*Math.PI
    const q=planckRay(r*Math.sin(a),r*Math.cos(a))
    assert.equal(segment(q.entry,q.primary,0,-.015)[0]?.name,'primary-ellipsoid')
    assert.equal(segment(q.primary,q.secondary,.012,-.012)[0]?.name,'secondary-ellipsoid')
    assert.deepEqual(segment(q.secondary,q.end,.012,.027),[])
    max=Math.max(max,v(q.end).distanceTo(centre))
    rays++
  }
}
assert.equal(rays,123)
assert(max<.004&&max>.003)
for(const {ray,lfi,ref} of feeds){
  const {entry,primary,secondary,axis,end}=ray
  // A full line from the sky must land in the correct family of feed
  // throats. The far crossing of the parent ellipsoid is needed for LFI24.
  assert.equal(segment(entry,primary,0,-.012)[0]?.name,'primary-ellipsoid',ref)
  assert.equal(segment(primary,secondary,.008,-.008)[0]?.name,'secondary-ellipsoid',ref)
  const stop=v(end).addScaledVector(v(axis),-.16)
  const hit=segment(secondary,stop.toArray(),.01)[0]
  assert.equal(hit?.name,(lfi?'lfi':'focal-plane')+'-throats',ref)
  const a=hit.point.clone().sub(v(end)).dot(v(axis))
  assert(a<-.03&&a>-.126)
  near(v(end).sub(centre).dot(v(t.forward)),0)
  assert(v(end).distanceTo(centre)<(lfi?.162:.076))
}
d.done('123 entrance rays + 47 RIMO horn sightlines, 2 clipped ellipsoids, max radial departure in reference plane '+(max*1000).toFixed(3)+' mm')
