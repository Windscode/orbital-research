import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { loadTypeScript } from './load-typescript.mjs'
import { telescope } from './check-telescope.mjs'
import { near, vec } from './check-model-mechanics.mjs'
import { measureFootprint } from './model-visibility-raster.mjs'

const id='juice'
const { model,vehicle,vertices,box,contact,meshes,hits,endRings,done }=telescope(id,1)
const { juiceSensorsMm,juiceRpwiPaper }=loadTypeScript('src/juice/reference.ts')
const json=JSON.parse(readFileSync('public/models/juice.json','utf8'))
assert.equal(json.coordinateScale.unitsPerMetre,1)
assert.equal(json.coordinateScale.builder,'src/juice/juiceModel.ts')
assert.equal(json.physicalScaleKnown,false)
assert.deepEqual(json.parts,vehicle.model.parts)
assert.deepEqual(json.review,vehicle.model.review)
assert.equal(model.parts.length,14)
assert.ok(model.meshes.length<=135)
const ids=model.parts.map(p=>p.id).sort()
assert.deepEqual(json.review.features.map(p=>p.partId).sort(),ids)
assert.ok(vehicle.sources.some(s=>s.url===juiceRpwiPaper))
for(const [value,source] of [
  [/27\.7 m.*7\.7 m/,/s11214-026-01289-4/],
  [/16\.8 × 27\.1 × 13\.7/,/isas\.jaxa/],
  [/2\.5 m/,/s11214-026-01289-4/],
  [/2\.54 m/,/thalesaleniaspace/],
  [/7\.1984 m.*10\.0863 m/,/juice_jmag_v02\.ti/],
  [/23,560/,/juice-spacecraft-specs/],
])assert.ok([...vehicle.dimensions,...vehicle.publicData].some(r=>
  value.test(r.value)&&source.test(r.sourceUrl)),String(value))

const dim=name=>box(name).getSize(vec())
const center=name=>box(name).getCenter(vec())
const agree=(a,b,eps=2e-6)=>near(a.distanceTo(b),0,eps)
const local=([x,y,z])=>vec(y,-x,z).multiplyScalar(.001)
const X=vec(1,0,0),Y=vec(0,1,0),Z=vec(0,0,1)

// §3.4. Reconstruct each plate from actual corners in the assembled scene.
// Check the framing datum, card orientation, cell perimeter, normal and area.
const points=vertices('solar-honeycomb')
assert.equal(points.length,24*10)
near(box('solar').min.x,-13.85,1e-6)
near(box('solar').max.x,13.85,1e-6)
near(dim('solar').z,7.7)
let area=0,cells=0
const groups=[[],[]]
for(let i=0;i<10;i++) {
  const panel=new T.Box3().setFromPoints(points.slice(24*i,24*i+24))
  const m=panel.getCenter(vec())
  groups[+(m.x>0)].push(m)
  agree(panel.getSize(vec()),vec(3.447,.022,2.48))
  const name='solar-cells-'+(i+1),v=vertices(name)
  assert.equal(v.length,4*124*19)
  for(let n=0;n<v.length;n+=4) {
    const [a,b,c,d]=v.slice(n,n+4)
    near(a.distanceTo(b),.04)
    near(a.distanceTo(d),.08)
    near(a.y-panel.max.y,.00038)
    assert.ok(panel.min.x<=a.x&&panel.max.x>=c.x&&panel.min.z<=a.z&&panel.max.z>=c.z)
    const cross=b.clone().sub(a).cross(d.clone().sub(a))
    area+=cross.length()
    near(cross.normalize().dot(Y),1)
    cells++
  }
}
assert.equal(cells,23560)
near(area,75.392,4e-5)
for(const arm of groups) {
  const mid=arm.slice().sort((a,b)=>a.z-b.z)[2]
  assert.equal(arm.length,5)
  assert.equal(arm.filter(p=>Math.abs(p.z-mid.z)<1e-5).length,3)
  const lateral=arm.filter(p=>Math.abs(p.z-mid.z)>1)
  for(const q of lateral)near(Math.abs(q.z-mid.z),2.61)
  near(lateral[0].x,lateral[1].x)
  const inline=arm.filter(p=>Math.abs(p.z-mid.z)<1e-5).sort((a,b)=>a.x-b.x)
  near(lateral[0].x,inline[1].x)
  near(inline[1].x-inline[0].x,3.447+.084)
  near(inline[2].x-inline[1].x,3.447+.084)
}
for(const key of ids)if(key!=='solar')assert.ok(Math.max(Math.abs(box(key).min.x),box(key).max.x)<4)
assert.ok(contact('solar-wing-root','body'))
for(const n of ['antenna-primary','antenna-edge']) {
  near(dim(n).x,2.5)
  near(dim(n).z,2.5)
}
assert.ok(contact('antenna','body'))
assert.ok(contact('mga','body'))

// RIME is not a 16 m magnetometer boom. Both rods run parallel to Xsc.
// Each 8 m monopole should have 4 separately constructed tube segments.
for(const s of [1,-1]) {
  const key=s>0?'rime-minus-X':'rime-plus-X',span=dim(key)
  near(span.y,8)
  near(center(key).y,s*4)
  const midpoint=center(key)
  near(Math.max(...vertices(key).map(p=>Math.hypot(p.x-midpoint.x,p.z-midpoint.z))),.02)
  assert.ok(box(key).min.z>box('body').max.z)
  const mesh=meshes(key)[0]
  assert.equal(mesh.geometry.index.count,4*14*4*3)
  assert.ok(contact(key,'rime-insulators'))
}
near(dim('rime').y,16)
assert.ok(contact('rime-mounts','body'))
const r=2*Math.PI/360

// Derive boresights independently in the adapter frame. J-MAG IK v02
// table and its worked example are separate checks on axis signs and units.
const base=local([1380.1,-857.4,168.2])
const B=vec(0,-Math.sin(39*r),-Math.cos(39*r))
const U=X.clone().negate(),V=B.clone().cross(U)
const projection=(v,axis)=>v.clone().sub(base).dot(axis)
const axial=vertices('mag-boom-cfrp').map(q=>projection(q,B))
near(Math.min(...axial),0)
near(Math.max(...axial),10.6)
near(Math.acos(B.dot(Z))/r,141)
near(base.z-base.y*B.z/B.y,center('solar-honeycomb').z)
const sites=[
  ['MAGIBS',7.1984,.0737,.1219,7.200],
  ['MAGOBS',10.0863,-.1167,.0019,10.087],
  ['MAGSCA',10.4224,.0036,.1503,10.423],
]
for(const [label,x,y,z,radius] of sites) {
  const key='jmag-'+label,p=center(key)
  near(projection(p,B),x)
  near(projection(p,U),y)
  near(projection(p,V),z)
  near(p.distanceTo(base),radius,.00051)
  assert.ok(contact('jmag-sensor-brackets',key))
}
const ibs=center('jmag-MAGIBS'),obs=center('jmag-MAGOBS'),sca=center('jmag-MAGSCA')
near(obs.distanceTo(ibs),2.8966564467)
near(sca.distanceTo(local([0,-1077.3,1804.6])),12.565,.001)
near(sca.distanceTo(local([-1233.8,26.5,1502.5])),13.175,.001)
assert.ok(contact('mag-boom-fittings','body'))
assert.ok(contact('mag-boom-cfrp','jmag-sensor-brackets'))
assert.ok(contact('mag-boom-cfrp','rpwi-boom-interface'))

// Tables 5, 7, 8 of the RPWI instrument paper. Use the positions, not
// rounded pair labels. Check the measured radial distances as well as AABBs.
assert.deepEqual(juiceSensorsMm,{
  LP1:[2484,2895,4377],LP2:[1455,-3238,5303],
  LP3:[1455,-3238,-1849],LP4:[-2768,2686,4432],
  SCM:[6541,-857,-6205],RWI:[6750,-836,-6719],
})
const probes=['LP1','LP2','LP3','LP4'].map(label=>{
  const key='langmuir-'+label,p=center(key)
  agree(p,local(juiceSensorsMm[label]))
  for(const q of vertices(key))near(q.distanceTo(p),.05)
  assert.ok(contact('langmuir-links-'+label,'langmuir-central-hinges'))
  assert.ok(contact('langmuir-links-'+label,'langmuir-preamp-connectors'))
  assert.ok(contact('langmuir-insulating-stubs',key))
  return p
})
agree(probes[1].clone().sub(probes[2]),vec(0,0,7.152))
near(probes[0].distanceTo(probes[1]),Math.hypot(1.029,6.133,.926))
const scm=local(juiceSensorsMm.SCM)
near(scm.clone().sub(base).cross(B).length(),0,.0005)
near(projection(scm,B),8.20077)
agree(center('rpwi-rwi-reference'),local(juiceSensorsMm.RWI))
const uvw=[[-.8749,.3303,-.3541],[.2683,-.2779,-.9224],[-.4031,-.902,.1546]]
for(const [i,k] of ['U','V','W'].entries()) {
  const e=local(uvw[i]).normalize()
  // Opposite cylinders can have differently clocked polygonal rings.
  // Use the two cap centres, not the axis-aligned bounding-box centre.
  const key='rpwi-rwi-'+k,cloud=vertices(key)
  const [a,b]=endRings(cloud,e)
  const p=a.clone().lerp(b,.5)
  const coords=cloud.map(q=>q.clone().sub(p).dot(e))
  near(Math.max(...coords),1.25)
  near(Math.min(...coords),-1.25)
  // Minimum distance of each U/V/W axis to the 80 mm MAG tube.
  const separation=Math.abs(p.sub(base).dot(e.cross(B).normalize()))
  assert.ok(separation>.04+.005)
}

// Independent entrance checks and unobstructed central rays at the
// centred scan setting. Fixed RIME brackets must not clip the optics.
for(const [label,d] of [['JANUS',.116],['GALA',.25],['SWI',.29]]) {
  const key='instruments-'+label
  const p=center(key)
  const radii=vertices(key).map(q=>Math.hypot(q.x-p.x,q.y-p.y))
  near((label==='SWI'?Math.max(...radii):Math.min(...radii))*2,d)
  assert.deepEqual(hits(vec(p.x,p.y,box(key).max.z+.005),Z).map(m=>m.name),[])
}
for(const [name,count,div] of [['425N',1,48],['22N',8,14],['10N',12,14]]) {
  assert.equal(vertices('propulsion-'+name).length,count*(div+1)*7)
}
for(const fluid of ['MMH','NTO']) {
  const radius=dim('propulsion-'+fluid).x/2
  near(4*Math.PI*radius**3/3,1.63)
}
assert.ok(box('propulsion-NTO').max.z<box('propulsion-MMH').min.z)

const { modelTours }=loadTypeScript('src/modelTours.ts')
const { modelViewpoint,partViews,detailView }=loadTypeScript('src/modelViewpoints.ts')
const { initialModelView,partVisible }=loadTypeScript('src/modelView.ts')
const { measureMeshes,fitGeometry }=loadTypeScript('src/meshFraming.ts')
const { meshAppearance,modelLayers }=loadTypeScript('src/modelLayers.ts')
const samples=measureMeshes(model),layers=modelLayers(model)
assert.deepEqual(Object.keys(partViews[id]).sort(),ids)
assert.equal(modelTours[id].reading[1],'#/research?view=rpwi')
for(const [width,height] of [[320,338],[930,532]]) {
  for(const {state,focus} of modelTours[id].steps) {
    const s={...initialModelView,...state},detail=detailView(id,s)
    const shown=samples.filter(({part,mesh})=>partVisible(part.id,s)&&
      meshAppearance(part.id,mesh.material.userData.external,s,layers).visible)
    const region=focus?shown.filter(({part,mesh})=>part.id===focus&&(!detail||mesh.name.startsWith(detail.prefix))):shown
    if(s.spot)assert.equal(region.length,1)
    assert.ok(region.length)
    const eye=vec(...modelViewpoint(id,s))
    const f=fitGeometry(region,eye,width/height,35,1.16)
    const camera=new T.PerspectiveCamera(35,width/height,Math.max(.002,.016*f.distance),500)
    camera.up.copy(f.up)
    camera.position.copy(f.center).addScaledVector(eye.normalize(),f.distance)
    camera.lookAt(f.center)
    camera.updateMatrixWorld()
    const {surfaces}=measureFootprint(shown,camera,width,height,()=>false)
    const pixels=name=>surfaces.get(meshes(name)[0])??0
    const count=region.reduce((a,m)=>a+(surfaces.get(m.mesh)??0),0)
    if(process.argv.includes('--describe'))console.log(width,s.selected,s.spot??'',count,s.selected==='langmuir'?probes.map((_,i)=>pixels('langmuir-LP'+(i+1))):'')
    assert.ok(count>(detail?500:55),s.selected+' '+s.spot+' visibility at '+width+': '+count)
    if(s.selected==='langmuir')for(let i=1;i<=4;i++)assert.ok(pixels('langmuir-LP'+i)>0,'LP'+i+' hidden at '+width)
  }
}
// Optional cross-check against ESA Science Fleet's own public preview.
// This tests the orientation and relative aspect, never a scale in metres.
if(process.argv.includes('--silhouette')) {
  const sharp=(await import('sharp')).default
  const {data,info}=await sharp('public/images/esa-fleet-v25/juice.webp')
    .extractChannel('alpha').raw().toBuffer({resolveWithObject:true})
  assert.deepEqual([info.width,info.height],[520,158])
  // Homographies through the four outer corners of the three-panel column.
  // The normalised rectangle is one board wide and three boards high.
  function basis([a,b,c,d]) {
    const frame=new T.Matrix3().set(a[0],b[0],c[0],a[1],b[1],c[1],1,1,1)
    const q=vec(...d,1).applyMatrix3(frame.clone().invert())
    return frame.multiply(new T.Matrix3().set(q.x,0,0,0,q.y,0,0,0,q.z))
  }
  const source=[[121,66],[202,48],[266,115],[154,155]]
  const h=basis([[0,0],[1,0],[1,3],[0,3]]).multiply(basis(source).invert())
  const point=(x,y)=>{
    const p=vec(x,y,1).applyMatrix3(h)
    return [p.x/p.z,p.y/p.z]
  }
  const runs=x=>{
    const rows=Array.from({length:info.height},(_,y)=>y).filter(y=>data[info.width*y+x]>132)
    return [point(x,rows[0]),point(x,rows.at(-1))]
  }
  for(const [where,x] of [['outer',106],['inner',291]]) {
    const [a,b]=runs(x)
    near(a[1],1,.12)
    near(b[1],2,.12)
    near(b[1]-a[1],1,.12)
    console.log(where,'x='+x,'normalised transverse interval',a[1].toFixed(3),b[1].toFixed(3))
  }
  near(runs(11)[0][0],-1,.12)
  near(runs(291)[0][0],2,.12)
}
done('27.7 × 7.7 m span, '+cells+' cells, MAG and RPWI centres, 2.5 m HGA, 16 m RIME, optical entrances and tour views')
