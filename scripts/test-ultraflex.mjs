import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {loadTypeScript} from './load-typescript.mjs'
import {verifyExportedGeometry} from './verify-exported-geometry.mjs'
import {inspectAssembly,near,vec} from './check-model-mechanics.mjs'

const json=path=>JSON.parse(readFileSync(path,'utf8'))
const hash=file=>createHash('sha256').update(readFileSync(file)).digest('hex')
const {buildVehicleModel}=loadTypeScript('src/modelGeometry.ts')
const {initialModelView,partVisible}=loadTypeScript('src/modelView.ts')
const {modelTours}=loadTypeScript('src/modelTours.ts')
const record=(file,id)=>json('research/'+file+'.json').find(x=>x.id===id)
const lucy=json('public/data/lucy/platform.json'),insight=json('public/data/insight/arm.json')
const {lucyGeometry:L}=loadTypeScript('src/lucyGeometry.ts')
const {insightGeometry:I}=loadTypeScript('src/insightGeometry.ts')
assert.deepEqual(L,lucy.model)
assert.deepEqual(I,insight.model)
const matrix=r=>new T.Matrix3().set(...r.flat())
const quat=([w,x,y,z])=>new T.Quaternion(x,y,z,w)
const rot=q=>new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(q))
const direction=(r,i)=>vec(...r.map(row=>row[i]))
const at=(xy,d,s)=>vec(...xy).addScaledVector(d,s)
const close=(a,b,tol=1e-10)=>near(a.distanceTo(b),0,tol)
function sameRotation(r,s,tol=1e-11){
  near(r.determinant(),1,tol)
  near(s.determinant(),1,tol)
  r.elements.forEach((x,k)=>near(x,s.elements[k],tol))
}

function assemble(id,family,scale,span){
  const v=record('vehicles',id)
  for(const path of ['model-research-v8','model-research-'+family+'-v8'])assert.deepEqual(record(path,id),v.model.review)
  const sourceURLs=new Set(v.sources.map(q=>q.url))
  assert.equal(sourceURLs.size,v.sources.length)
  for(const row of [...v.model.parts,...v.model.review.features,...v.systems,...v.dimensions,...v.publicData]){
    assert.ok(sourceURLs.has(row.sourceUrl),row.sourceUrl)
  }
  for(const row of [...v.dataProducts,...v.model.review.sources])assert.ok(sourceURLs.has(row.url),row.url)
  const model=buildVehicleModel(v,new T.Plane())
  verifyExportedGeometry(v,model)
  const ids=model.parts.map(q=>q.id)
  assert.deepEqual(ids,v.model.parts.map(q=>q.id))
  assert.deepEqual(ids,v.model.review.features.map(q=>q.partId))
  assert.equal(new Set(ids).size,ids.length)
  for(const step of modelTours[id].steps){
    const state={...initialModelView,...step.state}
    assert.ok(ids.includes(state.selected)&&partVisible(state.selected,state))
    for(const hidden of state.hidden)assert.ok(ids.includes(hidden))
    if(step.focus)assert.ok(ids.includes(step.focus)&&partVisible(step.focus,state))
    if(state.mode==='internal'){
      assert.ok(model.meshes.some(m=>m.userData.layer==='internal'&&m.userData.partId===state.selected))
    }
  }
  assert.ok(model.meshes.length<=240)
  assert.ok(model.meshes.reduce((n,m)=>n+m.geometry.index.count/3,0)<90000)
  for(const item of model.parts)near(item.group.scale.x,scale)
  const scan=inspectAssembly(model,scale)
  const wings=model.parts.filter(g=>/^(solar|array-)/.test(g.id))
  const bounds=wings.reduce((b,g)=>b.union(scan.box(g.group)),new T.Box3())
  near(bounds.min.x,-span/2)
  near(bounds.max.x,span/2)
  // Any disconnected batch can indicate a component orphaned by a move.
  // The 3.5 mm tolerance includes intentional offsets for thin PV traces.
  const connected=scan.connected()
  for(const g of wings)assert.ok(scan.contact('body',g.group))
  return {...scan,model,connected,v}
}

for(const data of [lucy,insight]){
  for(const p of data.usedProducts){
    assert.match(p.sha256,/^[0-9a-f]{64}$/)
    assert.ok(p.bytes>0)
    assert.equal(new URL(p.url).pathname.split('/').pop(),p.filename)
  }
}

// Rebuild the relative attitude from raw-label quaternions, independent
// of the sampled gimbal chain. The input calibration is shared.
assert.equal(lucy.utc,'2023-11-01T16:54:09.460Z')
assert.equal(lucy.observation,3607)
assert.equal(lucy.sclk,'1/0752129588-39714')
assert.ok(lucy.sclkRoundTripErrorSeconds<.0005)
near(lucy.rangeToTargetCenterKm,454.169530238161)
near(lucy.phaseDeg,47.738724124)
const labelPath='public/data/lucy/'+lucy.label
assert.equal(hash(labelPath),'3819e246bcc56260e8e4e17897550d7594e7087d9f314dc2cffd8afdfe074552')
const rawLabel=readFileSync(labelPath,'utf8')
for(const text of [lucy.utc,lucy.start,lucy.stop,lucy.sclk])assert.ok(rawLabel.includes(text),text)
for(const p of lucy.usedProducts)if(p.filename!==lucy.label)assert.ok(lucy.labelKernelList.includes(p.filename))
const [camera,spacecraft]=['Instrument','Spacecraft'].map(k=>{
  const att=lucy.labelAttitudes[k]
  const q=quat(att.quaternionScalarFirst)
  near(q.length(),1)
  const r=rot(q)
  sameRotation(r,matrix(att.toJ2000))
  return r
})
const relative=spacecraft.clone().transpose().multiply(camera)
sameRotation(relative,matrix(lucy.lorriToSpacecraftFromLabel))
sameRotation(relative,matrix(lucy.lorriToSpacecraftFromKernels))
const display=matrix(lucy.spacecraftToDisplay)
sameRotation(display.clone().multiply(matrix(lucy.ippToSpacecraft)),matrix(L.ippToModel))
close(vec(0,0,-1).applyMatrix3(camera),vec(...lucy.lorriAxisJ2000))
for(const [key,axis] of Object.entries(L.axes)){
  const sample=lucy.directions[key]
  const rawAxis=vec(...sample.boresight).normalize().applyMatrix3(matrix(sample.toSpacecraft))
  close(rawAxis,vec(...sample.axisSC))
  close(rawAxis.applyMatrix3(display),vec(...axis))
}
assert.ok(vec(...L.ralphAxis).angleTo(vec(...L.axes.leisa))>.05)
const lu=assemble('lucy','spacecraft',.42,15.82)
assert.match(lu.v.model.review.configuration,/3607/)
assert.match(lu.v.dimensions.map(v=>v.value).join(' '),/15\.82 m.*15\.8 m/)
for(const x of [-1,1]){
  const id=x===1?'array-seam':'array-latched'
  // All ten drawn vertices, independent of the centre-spacing formula.
  for(const [a,b] of lucy.diagram.positiveWingXZ_m){
    lu.vertexNear(id+'-collector-bus',[x*a,.205+.00035*L.wing.radius,b-.841])
  }
  assert.ok(lu.contact(id+'-hub-and-yoke',id+'-radial-ribs'))
}
assert.ok(lu.box('deployment-seam').min.x>0)
near(lu.box('hga-rim').getSize(vec()).x,2)
near(lu.box('body-composite-core').getSize(vec()).x,.6604)
for(const [label,dir] of [
  ['llorri-stop',L.axes.lorri],['ltes-stop',L.axes.tes],
  ['ttcam-baffle-ttcam1',L.axes.ttcam1],['ttcam-baffle-ttcam2',L.axes.ttcam2],
  ['lralph-shade',L.ralphAxis],
]){
  const axis=vec(...dir),[,front]=lu.endRings(label,axis)
  assert.deepEqual(lu.hits(front.clone().addScaledVector(axis,.002),axis),[],label+' blocked')
}
for(const [id,r] of [['llorri',.104],['ltes',.076]]){
  const d=vec(...L.axes[id==='llorri'?'lorri':'tes'])
  const [a]=lu.endRings(id+'-stop',d)
  const distances=lu.vertices(id+'-primary').map(p=>p.clone().sub(a).cross(d).length())
  near(Math.max(...distances),r)
}
for(const id of ['llorri','ltes','lralph','ttcam']){
  assert.ok(lu.contact('pointing-platform-carbon-bench',id),id)
  assert.ok(!lu.contact('body',id),id+' collides with forward deck')
}
assert.ok(lu.contact('body','pointing-platform-base'))
assert.ok(!lu.contact('ttcam-truss','llorri-baffle'))
assert.ok(!lu.contact('ttcam-truss','ltes-baffle'))
assert.ok(!lu.contact('llorri-primary','llorri-mount'))

// InSight. Check the tabulated reference transformation, not just
// precomputed constants against another file written by the same script.
assert.equal(insight.utc,'2019-05-23T02:22:59.069095Z')
assert.equal(hash('public/data/mars-seis/s0173a.quakeml.xml'),insight.catalogSha256)
assert.ok(readFileSync('public/data/mars-seis/s0173a.quakeml.xml','utf8').includes(insight.utc))
assert.deepEqual(insight.bracketUtc,['2019-05-19T12:42:10.069950Z','2019-05-26T18:13:38.140241Z'])
assert.ok(insight.sampleSeparationSeconds>7*86400)
near(insight.endpointDifferenceM.wrist*1000,.09843,.0001)
const toDisplay=matrix(insight.mechanicalToDisplay)
const toPayload=matrix([[-1,0,0],[0,-1,0],[0,0,1]])
const northEastDown=matrix(insight.survey.idaToSite)
const deckBase=vec(...insight.displayOriginSM)
let worst=0
const locations=insight.survey.coordinates
assert.equal(Object.keys(locations).length,21)
for(const [name,xyz] of Object.entries(locations)){
  const point=vec(...xyz.slice(0,3))
  const ida=point.clone().sub(vec(-.775084,-.283362,.956056)).applyMatrix3(toPayload)
  const site=ida.clone().applyMatrix3(northEastDown)
  const residuals=[...ida.toArray(),...site.toArray()].map((v,k)=>Math.abs(v-xyz[k+3]))
  worst=Math.max(worst,...residuals)
  if(I.survey[name])close(point.sub(deckBase).applyMatrix3(toDisplay),vec(...I.survey[name]))
}
near(worst,.00010304656214732422,1e-11)
assert.equal(insight.survey.estimatedAccuracyM,.01)
near(Math.hypot(...[6,7].map(i=>locations.wtsGround[i]-locations.seisGround[i])),.0649339664582412,1e-10)
near(Math.hypot(...[6,7].map(i=>locations.hp3Ground[i]-locations.seisGround[i])),1.2072161736822449,1e-10)
close(vec(0,0,1).applyMatrix3(northEastDown.clone().transpose()).applyMatrix3(toPayload).applyMatrix3(toDisplay),vec(...I.siteDown))
for(const [key,xyz] of Object.entries(insight.mechanicalCoordinates)){
  close(vec(...xyz).sub(deckBase).applyMatrix3(toDisplay),vec(...I.joints[key]))
}
for(const [name,r] of Object.entries(insight.rawCk)){
  assert.equal(r.recordIndicesOneBasedInSegment[1]-r.recordIndicesOneBasedInSegment[0],1)
  near(r.interpolationFraction,.4937648305041857,1e-8)
  const ref=r.reference==='INSIGHT_PAYLOAD'?toPayload:matrix(insight.rotationFrames[r.reference])
  const [a,b]=r.quaternionsScalarFirst.map(quat)
  const pose=ref.clone().multiply(rot(a.slerp(b,r.interpolationFraction)).transpose())
  if(name.endsWith('_IDC_REF')){
    // The camera FK has fitted angles. A nominal 90-degree rotation
    // misses the instrument-frame optical axis by several milliradians.
    for(const [axis,angle] of [[vec(0,1,0),-.389],[vec(1,0,0),-.865],[vec(0,0,1),89.16]]){
      pose.multiply(rot(new T.Quaternion().setFromAxisAngle(axis,angle*Math.PI/180)))
    }
    sameRotation(pose,matrix(insight.rotationFrames.INSIGHT_IDA_IDC))
  }else sameRotation(pose,matrix(insight.rotationFrames[name]))
}
const {joints:j,rotation:r,survey:s}=I
close(at(j.elevation,direction(r.elevation,0),.9753).addScaledVector(direction(r.elevation,2),-.1384),vec(...j.elbow))
close(at(j.elbow,direction(r.elbow,0),.8568),vec(...j.wrist))
close(at(j.wrist,direction(r.hand,1),-.0409),vec(...j.grapple))
assert.equal(insight.naifPoints.grapple,-189127)
assert.notEqual(insight.naifPoints.grapple,-189130)
const ins=assemble('insight','surface',.85,6)
assert.match(ins.v.model.review.configuration,/S0173a/)
assert.match(ins.v.limitations.join(''),/407/)
near(ins.box('body-deck-top').getSize(vec()).x,1.56*.993)
for(const [name,a,b,width] of [['upper-arm','elevation','elbow',.9753],['forearm','elbow','wrist',.8568]]){
  const axis=direction(r[a],0)
  const [start,end]=ins.endRings('ida-'+name,axis)
  close(start,at(j[a],axis,.033*width),1e-6)
  close(end,at(j[a],axis,.967*width),1e-6)
  assert.ok(ins.contact('ida-'+name,'ida-link-clevis'))
  assert.ok(ins.contact('ida-'+b,'ida-joint-shafts'))
}
for(const [name,xyz] of [['scoop',j.scoop],['blade',j.blade]]){
  const [start,end]=ins.endRings('ida-'+name+'-edge',direction(r.hand,1))
  close(start.lerp(end,.5),vec(...xyz),1e-6)
}
assert.ok(ins.contact('body','ida-azimuth'))
assert.ok(ins.contact('ida-forearm','cameras-brackets'))
for(let i=1;i<=6;i++){
  const centre=ins.box('body-fiducial-'+i).getCenter(vec())
  close(centre,vec(...j['target'+i]),.0004)
}
for(const id of ['east','west']){
  const f=r[id],d=direction(f,2)
  near(Math.asin(d.y)*180/Math.PI,28,.003)
  const flange=s[id==='east'?'riseEast':'riseWest']
  ins.vertexNear('rise-flange-'+id,flange)
  const [_,centre]=ins.endRings('rise-flange-'+id,d)
  close(centre,at(flange,direction(f,1),-.0381),1e-6)
  assert.deepEqual(ins.hits(centre.clone().addScaledVector(d,.151),d),[])
  const wind=s[id==='east'?'windEast':'windWest']
  ins.vertexNear('apss-wind-'+id,at(wind,vec(1,0,0),id==='east'?.029:-.029))
  const temp=s[id==='east'?'tempEast':'tempWest']
  close(ins.box('apss-thermometer-'+id).getCenter(vec()),vec(...temp),1e-6)
}
for(const name of ['near','far']){
  const g=insight.radiometer[name],d=vec(...I.radAxes[name])
  close(vec(...g.axis).normalize().applyMatrix3(matrix(r.rad)),d)
  assert.equal(g.boundaries.length,18)
  near(-Math.asin(d.y)*180/Math.PI,name==='near'?55:25,.02)
  const points=ins.vertices('rad-'+name+'-baffles')
  assert.equal(points.length,3*22)
  for(let i=0;i<3;i++){
    const [,face]=ins.endRings(points.slice(22*i,22*(i+1)),d)
    for(const ray of [g.axis,...g.boundaries]){
      const edge=vec(...ray).applyMatrix3(matrix(r.rad))
      assert.ok(d.angleTo(edge)<.18)
      assert.deepEqual(ins.hits(face,edge,m=>m.userData.partId!=='rad').map(h=>h.name),[])
    }
  }
}
for(const key of ['idc','icc']){
  const d=direction(r[key],2)
  const [,end]=ins.endRings('cameras-'+key.toUpperCase()+'-rim',d)
  close(end,at(j[key],d,.023),1e-6)
  const hits=ins.hits(end,d)
  if(key==='icc')assert.deepEqual(hits,[])
  else assert.ok(hits.length&&hits.every(m=>m.name.startsWith('ida-grapple')||m.name==='ida-rotary-collars'))
}
for(const name of ['wts','seis','hp3']){
  const origin=vec(...s[name+'Ground']),hook=vec(...s[name+'Hook'])
  close(ins.box(name+'-hook-ball').getCenter(vec()),hook,1e-6)
  const diff=hook.clone().sub(origin).normalize()
  const [low]=ins.endRings(name+'-hook-disc',diff)
  near(low.clone().sub(origin).cross(diff).length(),0)
}
assert.ok(!ins.contact('wts','seis'),'Shield must not touch the instrument')
assert.ok(ins.contact('tether','seis-umbilical'))
assert.ok(ins.contact('tether','wts-chain-mail'))
assert.ok(ins.contact('tether','hp3-tether-cartridge'))
assert.ok(ins.contact('tether','body'))
for(const branch of ['east','west']){
  assert.ok(!ins.contact('propulsion-tank-'+branch,'legs'))
  assert.ok(!ins.contact('propulsion-tank-'+branch,'equipment-thermal-enclosure'))
}
const up=vec(...s.wtsHook).sub(vec(...s.wtsGround)).normalize()
const base=vec(...s.wtsGround)
const pt=ins.vertices('wts-dome').map(p=>p.clone().sub(base))
near(Math.max(...pt.map(p=>p.dot(up))),.35)
near(Math.max(...pt.map(p=>p.clone().cross(up).length())),.345)
for(const p of ins.vertices('seis')){
  const a=p.clone().sub(base),h=a.dot(up),rad=a.cross(up).length()
  assert.ok(rad<.334&&h<.35-.23*(rad/.345)**2-.01)
}
const opened=modelTours.insight.steps.find(q=>q.state.selected==='seis')
assert.ok(!partVisible('wts',{...initialModelView,...opened.state}))
for(const {model} of [lu,ins]){
  model.meshes.forEach(m=>m.geometry.dispose())
  model.materials.forEach(m=>m.dispose())
}
console.log(`PASS: Lucy 3607 + InSight S0173a, ${lu.connected} + ${ins.connected} connected batches. Both GLBs, wing vertices, five Lucy apertures, CK interpolation, 21 survey points, four joints, antennas, shield clearance and two radiometer fields of view checked.`)
