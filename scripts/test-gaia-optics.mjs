import assert from 'node:assert/strict'
import {loadTypeScript} from './load-typescript.mjs'
import {telescope} from './check-telescope.mjs'
import {near,vec} from './check-model-mechanics.mjs'

const {gaiaScale}=loadTypeScript('src/gaiaModel.ts')
const {gaiaPath,sag,focusOrigin}=loadTypeScript('src/gaia/relay.ts')
const {detectors,chipAt,fieldAngles,fieldPosition}=loadTypeScript('src/gaia/instrument.ts')
const {model,done,cast,box,contact,vertices,get}=telescope('gaia',gaiaScale)

const chips={SM:14,AF:62,BP:7,RP:7,RVS:12,WFS:2,BAM:2}
assert.equal(detectors.length,106)
assert.equal(new Set(detectors.map(d=>d.name)).size,106)
for(const [kind,count] of Object.entries(chips)){
  // Each batch contains one BoxGeometry per chip. Evaluate its front plane
  // and both axes, including the slight rotation of the RVS bank.
  const points=vertices('CCD-'+kind)
  assert.equal(points.length,24*count)
  for(let j=0;j<count;j++){
    const pts=points.slice(j*24,j*24+24)
    const centre=pts.reduce((acc,p)=>acc.add(p),vec()).divideScalar(pts.length)
    const dx=centre.x*1000,dy=(centre.y-focusOrigin[1])*1000
    const chip=chipAt(dx,dy)
    assert.equal(chip.kind,kind)
    near(dx,chip.al,.0002)
    near(dy,chip.ac,.0002)
    near(Math.max(...pts.map(p=>p.z)),focusOrigin[2],2e-7)
    for(const p of pts){
      const x=p.x-centre.x,y=p.y-centre.y
      near(Math.abs(x*Math.cos(chip.turn)+y*Math.sin(chip.turn)),.0225,2e-7)
      near(Math.abs(y*Math.cos(chip.turn)-x*Math.sin(chip.turn)),.02949,2e-7)
    }
  }
}
// Exercise the nominal focal-plane origin, use the instrument drawing
// independently of the geometry and make sure adjacent chips have clear gaps.
const byName=name=>detectors.find(d=>d.name===name)
near(byName('AF7_4').al,20.3)
near(byName('AF7_4').ac,0)
assert.equal(byName('AF9_4'),undefined)
assert.equal(chipAt(136,0).name,'WFS2')
assert.equal(chipAt(-451,60).name,'WFS1')
assert.equal(chipAt(375.48,163.18).name,'RVS1_7')
assert.equal(chipAt(471.2,-19.8).name,'RVS3_4')
assert.equal(chipAt(424,-61),undefined)
for(const c of detectors){
  for(const x of [-22.49,22.49])for(const y of [-29.48,29.48]){
    const al=c.al+x*Math.cos(c.turn)-y*Math.sin(c.turn)
    const ac=c.ac+x*Math.sin(c.turn)+y*Math.cos(c.turn)
    assert.equal(chipAt(al,ac),c)
  }
}

const axes=[1,2].map(i=>vec(...gaiaPath(i).sight))
near(axes[0].angleTo(axes[1])*180/Math.PI,106.5,1e-8)
assert.ok(axes[0].x<0&&axes[1].x>0)
const m4n=[1,2].map(i=>vec(...gaiaPath(i).folds[3].normal))
near(m4n[0].angleTo(m4n[1])*180/Math.PI,53.25,1e-8)
const span=(points,u)=>{const d=points.map(p=>p.dot(u));return Math.max(...d)-Math.min(...d)}
for(const k of ['x','z'])near(box('sunshield').getSize(vec())[k],10)
const batches=name=>model.meshes.filter(m=>m.name===name)
assert.equal(batches('SiC-torus-section').length,17)
assert.equal(batches('sunshield-frame').length,12)
assert.equal(batches('Gaia-PAA-subarray').length,28)
for(const m of batches('Gaia-PAA-subarray')) assert.equal(m.geometry.index.count/(10*12),6)
// The common dark material also contains the 36-sided centre cap.
assert.equal((get('phased-array-apertures').geometry.index.count-36*12)/(10*12),168)
for(const name of ['primary-p','primary-f','secondary-p','secondary-f','tertiary-p','tertiary-f',
                    'combiner','relay','focal-plane','bus']){
  assert.ok(contact(name,'optical-bench'),name+' has no joint on the bench')
}

// Solve each sagged surface along an arbitrary ray. This is independent of
// the unfolded matrix in relay.ts. Tiny perturbations only test first order.
function trace(view,al,ac,eta,zeta) {
  const {sight,folds}=gaiaPath(view)
  const dr=vec(...sight),u=vec(0,-1,0).cross(dr)
  let d=dr.negate().addScaledVector(u,-eta).add(vec(0,zeta,0)).normalize()
  let p=vec(...folds[0].centre).addScaledVector(u,al).add(vec(0,-ac,0)).addScaledVector(d,-2)
  const points=[]
  for(const f of folds){
    const n=vec(...f.normal),b=vec(...f.u),c=vec(...f.v)
    const orig=p.sub(vec(...f.centre))
    let step=-orig.dot(n)/d.dot(n)
    for(let i=0;i<5;i++){
      const q=orig.clone().addScaledVector(d,step)
      const delta=sag(f,q.dot(b),q.dot(c))-q.dot(n)
      step+=delta/d.dot(n)
    }
    const q=orig.clone().addScaledVector(d,step)
    const h=q.dot(b),v=q.dot(c),eps=1e-6
    const na=(sag(f,h+eps,v)-sag(f,h-eps,v))/(2*eps)
    const nb=(sag(f,h,v+eps)-sag(f,h,v-eps))/(2*eps)
    d=d.reflect(n.addScaledVector(b,-na).addScaledVector(c,-nb).normalize())
    p=q.add(vec(...f.centre))
    points.push(p.clone())
  }
  const t=(focusOrigin[2]-p.z)/d.z
  return {points,tangent:d,hit:p.addScaledVector(d,t)}
}

let samples=0
for(const view of [1,2]){
  const {points,sight,distances,folds,power}=gaiaPath(view)
  const dirs=points.slice(1).map((p,i)=>vec(...p).sub(vec(...points[i])).normalize())
  const suffix=view===1?'p':'f'
  const names=['primary-'+suffix+'-mirror','secondary-'+suffix+'-mirror','tertiary-'+suffix+'-mirror',
    'combiner-M4-'+view,'relay-M5','relay-M6','CCD-AF']
  for(let i=0;i<dirs.length;i++){
    // Mesh-level obstruction check, including supports and all hidden surfaces.
    const hit=cast(vec(...points[i]),dirs[i],distances[i]+.00001)[0]
    assert.equal(hit?.name,names[i])
    near(hit.distance,distances[i],.000002)
    if(i<6) near(dirs[i].clone().reflect(vec(...folds[i].normal)).distanceTo(dirs[i+1]),0,1e-11)
  }
  const [dx,dy]=points[7]
  const v=(dy-focusOrigin[1])*1e3
  near(v,view===1?-37.5:37.5)
  assert.equal(chipAt(dx*1000,v).name,view===1?'AF7_3':'AF7_5')
  const {eta,zeta,phi}=fieldAngles(view,dx*1000,v)
  near(eta,0);near(zeta,0);near(phi*180/Math.PI,view===1?53.25:-53.25)
  near(fieldPosition(view,.01,0).al,-350)
  near(fieldPosition(view,0,.001).ac,v-35)

  const s=vec(...sight),along=vec(0,-1,0).cross(s)
  near(span(vertices(names[0]),along),1.45,2e-6)
  near(span(vertices(names[0]),vec(0,1,0)),.50,2e-6)
  for(let x=-7;x<=7;x++)for(let y=-4;y<=4;y++){
    const start=vec(...points[0]).addScaledVector(along,x*.1035).add(vec(0,y*.0623,0))
    assert.equal(cast(start,dirs[0],4.35)[0]?.name,names[0])
    samples++
  }
  assert.ok(power.k1>0&&power.k2<0&&power.k3>0)
  assert.ok(power.intermediateFromM2>0&&power.intermediateFromM2<distances[2])
  for(let i=0;i<4;i++){
    const args=[0,0,0,0],h=1e-6
    args[i]=h
    const a=trace(view,...args)
    args[i]=-h
    const b=trace(view,...args)
    const slope=a.hit.clone().sub(b.hit).multiplyScalar(.5/h)
    if(i<2) near(slope.length(),0,2e-6)
    else {
      near(a.points[3].distanceTo(b.points[3])/(2*h),0,2e-6)
      // Measure in the local plane normal to the chief ray. Projecting
      // instead on the common substrate lengthens AL by 1/cos(incidence).
      const normal=dirs[6]
      near(slope.clone().projectOnPlane(normal).length(),35,2e-6)
      near(slope.x,i===2?-35/Math.abs(normal.z):0,2e-6)
      near(slope.y,i===3?-35:0,2e-6)
    }
  }
}
done(samples+' entrance samples, dual six-mirror traces to AF7_3 / AF7_5, Gaussian EFL and pupil, 106 CCDs, 168 PAA elements')
