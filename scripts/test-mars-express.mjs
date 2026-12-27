import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {loadTypeScript} from './load-typescript.mjs'
import {telescope} from './check-telescope.mjs'
import {vec,near} from './check-model-mechanics.mjs'

const id='mars-express'
const {mexReference:r}=loadTypeScript('src/marsExpressReference.ts')
const {mexScale}=loadTypeScript('src/marsExpressModel.ts')
const {flightConfigurations,selectConfiguration}=loadTypeScript('src/flightConfigurations.ts')
const {modelTours}=loadTypeScript('src/modelTours.ts')
const {initialModelView,partVisible}=loadTypeScript('src/modelView.ts')
const {model,contact,vertices,vertexNear,box,endRings,hits,done}=telescope(id,mexScale)
const data=JSON.parse(readFileSync('public/data/hrsc/pass.json','utf8'))
const {PI,cos,sin}=Math
const axis=([x,y,z])=>vec(y,z,x)
const pin=key=>axis(r.pins[key]),sight=key=>axis(r.sight[key]).normalize()
const col=(m,j)=>axis(m.map(row=>row[j]))
const project=(m,p)=>axis(m.map(row=>row.reduce((n,a,j)=>n+a*p[j],0)))
const named=n=>model.meshes.filter(m=>m.name===n)
const close=(a,b,e=1e-6)=>near(a.distanceTo(b),0,e)
const Y=vec(0,1,0)
const X=vec(1,0,0)
const Z=vec(0,0,1)
const clear=(p,d,label)=>assert.deepEqual(hits(p,d).map(m=>m.name),[],label)
assert.equal(model.parts.length,18)
assert.equal(mexScale,.24)
assert.ok(model.meshes.length<135,'Large draw-call regression')
assert.equal(r.utc,'2005-06-19T12:00:00Z')

// Preserve both sign conventions. Local +Y runs outwards along a board.
// Changing the signs of both wing and mount would defeat a span-only test.
const twoBoards=vertices('solar-panel-envelopes')
assert.equal(twoBoards.length,2*4*24)
for (let n=0;n<2;n++) {
  const w=r.wings[n],rot=w.localToBody,origin=axis(w.root)
  const u=col(rot,0),v=col(rot,1),normal=col(rot,2)
  assert.equal(w.frame,n?'MEX_SA-Y':'MEX_SA+Y')
  near(origin.x,n?.8738:-.8738)
  near(origin.y,1.4385)
  near(w.draft[1],-origin.x)
  near(v.dot(X),n?1:-1)
  near(origin.dot(v),.8738)
  close(u.clone().cross(v),normal,2e-9)
  close(normal,n?vec(0,-.662267038,-.74926789):vec(0,-.661769959,-.749706957),1e-8)
  const back=vertices('solar-backsheets').filter(q=>q.x*v.x>0)
  const front=vertices('solar-cell-strings').filter(q=>q.x*v.x>0)
  assert.ok(front.every(q=>q.clone().sub(origin).dot(normal)>.011))
  assert.ok(back.every(q=>q.clone().sub(origin).dot(normal)<-.024))
  let edge=1.57
  for(const [a,b] of w.boards){
    assert.ok(a[1]>edge && a[1]-edge<.062)
    near(b[0]-a[0],1.822546)
    for(const x of [a[0],b[0]])for(const y of [a[1],b[1]])for(const z of [a[2],b[2]])
      vertexNear('solar-panel-envelopes',origin.clone().add(project(rot,[x,y,z])),2e-6)
    edge=b[1]
  }
  near(edge,5.116305)
}
near(box('solar').min.x,-5.990105)
near(box('solar').max.x,5.990105)
near(box('solar').getSize(vec()).x*mexScale,2.8752504)
for(const [a,b] of [
  ['bus','solar-two-drive-roots'],['solar-yoke','solar-hinges'],['solar-hinges','solar-panel-envelopes'],
  ['hga-standoffs','bus'],['hga-tripod','hga-secondary-reflector'],['hga-outer-hoop','hga-reflector'],
  ['radar-box','bus'],['marsis-dipole','radar-box'],['marsis-monopole','radar-box'],
  ['propulsion','bus'],['hrsc','hrsc-src'],['hrsc','hrsc-ccd'],['adcs','bus'],
])assert.ok(contact(a,b),a+' to '+b)
assert.equal(contact('hga-standoffs','hga-reflector'),false,'Rear struts crossed RF surface')
const hoop=vertices('hga-outer-hoop').map(point=>point.clone().sub(pin('hga')))
const normal=sight('hga')
near(Math.max(...hoop.map(q=>q.cross(normal).length())),.825)
near(normal.angleTo(Z.clone().negate())*180/PI,5.0104,.003)
const base=vertices('propulsion-10N-jets')
assert.equal(base.length,8*(14+1)*6)
const tanks=vertices('tanks-equivalent-volume')
for(const sign of [-1,1]){
  const p=vec(sign*.411,.684,0)
  const radius=Math.max(...tanks.filter(q=>q.x*sign>0).map(q=>q.distanceTo(p)))
  near(4*PI*radius**3*1000/3,270,.0002)
}
const mach=named('MARSIS-20m-arm')
assert.equal(mach.length,2)
for(const [i,rod] of mach.entries()){
  const key=i?'B':'A'
  const dir=Z.clone().multiplyScalar(i?-1:1)
  const [base,tip]=endRings(rod,dir)
  close(base,pin('boom'+key))
  close(tip,pin('end'+key),2e-6)
  near(tip.distanceTo(base),20)
  near(rod.geometry.parameters.radiusTop,.019)
}
const [start,end]=endRings('MARSIS-7m-arm',Y.clone().negate())
near(start.distanceTo(end),7)
near(start.y,.35)
near(end.y,-6.65)
near(named('MARSIS-7m-arm')[0].geometry.parameters.radiusBottom,.010)
near(box('marsis-dipole').getSize(vec()).z,41.4)
assert.equal(vertices('marsis-dipole-tape-hinges').length,2*12*13*5)

// A point on the outer rim of the f/5.6 entrance pupil and three IK
// directions per detector. Start outside the cover glass. This detects
// cosmetic baffles crossing lines of sight, not an aberration or MTF test.
const lens=named('HRSC-aperture')[0],scanner=pin('hrsc'),w=col(r.hrsc,2)
const boresight=Y.clone().applyQuaternion(lens.quaternion)
close(boresight,sight('hrsc'),1e-8)
near(lens.geometry.parameters.radiusTop,.175/(2*5.6))
const detectors=named('HRSC-line-detector')
assert.equal(detectors.length,9)
let count=0
for(const [i,sensor] of data.sensors.entries()){
  const [x,y]=sensor.points[1].map(a=>a/1000)
  near(x,r.ccd[i][0]);near(y,r.ccd[i][1])
  const mesh=detectors[i]
  near(mesh.geometry.parameters.width,5184*7e-6)
  close(mesh.position,scanner.clone().add(project(r.hrsc,[-x,-y,-.1574])))
  assert.equal(mesh.userData.layer,'internal')
  for (const [x,y] of sensor.points)for(let j=0;j<16;j++){
    const theta=j*PI/8
    const a=project(r.hrsc,[.0156*cos(theta),.0156*sin(theta),.017])
    const d=project(r.hrsc,[x,y,175]).normalize()
    clear(scanner.clone().add(a).addScaledVector(d,.0025),d,'Baffle obstruction '+sensor.key)
    count++
  }
}
assert.equal(count,432)
near(r.srcFocalMm,984.76)
near(sight('vmc').angleTo(Y)*180/PI,18.697,.01)
near(w.dot(Y),.999983,.000001)
for(const [k,p,distance] of [
  ['starA',pin('starA'),.151],['starB',pin('starB'),.151],
  ['vmc',pin('vmc'),.061],['spicam',pin('spicam'),.061],
  ['src',axis([.423,.669,1.4246]),.235],
  ['pfs',pin('pfs').add(vec(-.063,.174,0)),.045],
  ['long',pin('pfs').add(vec(.063,.174,0)),.045],
  ['omega',axis([.749,.251,1.623]),.044],['visible',axis([.645,.346,1.623]),.044],
])clear(p.addScaledVector(sight(k),distance),sight(k),k+' line of sight')
const plan=flightConfigurations[id]
assert.equal(plan.reading[1],'#/research?view=hrsc')
assert.equal(modelTours[id].reading[1],plan.reading[1])
for (const [key,n] of [['packed',0],['dipole',2],['operational',3]]){
  const mode=selectConfiguration(id,key)
  assert.equal(mode.key,key)
  const visible=m=>partVisible(m.userData.partId,{...initialModelView,hidden:mode.removed})
  const nodes=model.meshes.filter(visible)
  assert.equal(nodes.filter(m=>/^MARSIS-.*-arm$/.test(m.name)).length,n)
  assert.ok(nodes.some(m=>m.userData.partId==='radar-box'))
  assert.ok(nodes.some(m=>m.userData.partId==='solar'))
  assert.equal(nodes.some(m=>m.name==='MARSIS-7m-arm'),n===3)
}
assert.equal(selectConfiguration(id,'packed','marsis-monopole').key,'operational')
done('3 radar stages, 8 panel bounds, 432 HRSC rim rays, 9 other boresights and two equivalent tank volumes')
