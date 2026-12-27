import assert from 'node:assert/strict'
import {loadTypeScript} from './load-typescript.mjs'
import {near,vec} from './check-model-mechanics.mjs'
import {telescope} from './check-telescope.mjs'

const {herschelScale,spireGrid,tankProfile}=loadTypeScript('src/herschelModel.ts')
const {herschelRay,herschelDesign:design,herschelInterface}=loadTypeScript('src/submm/optics.ts')
const d=telescope('herschel',herschelScale),v=p=>vec(...p)

near(d.box('shade-frame').max.y-d.box('bus').min.y,7.4)
near(d.box('shade-frame').getSize(vec()).x,4,.02)
assert(d.box('solar').max.y<d.box('sunshade').min.y)
assert(d.box('solar').max.z<0)
near(d.box('primary-paraboloid').getSize(vec()).x,3.5)
near(d.box('secondary-hyperboloid').getSize(vec()).x,.30811)
near(design.m2.vertex[1]-design.m1.vertex[1],1.587555)
for(const [group,R,K,vertex] of [
  ['primary-paraboloid',3.49902,-1,1.44],['secondary-hyperboloid',.3452,-1.279,3.027555],
]){
  for(const p of d.vertices(group)){
    const z=p.y-vertex
    near(p.x*p.x+p.z*p.z+(K+1)*z*z,2*R*z,1.1e-6)
  }
}
const aperture=d.vertices('primary-paraboloid').map(p=>Math.hypot(p.x,p.z))
near(Math.min(...aperture),.28)
near(Math.max(...aperture),1.75)
for(const part of ['rear-ribs','mirror-blanket'])for(const p of d.vertices(part))
  assert.ok(p.y<1.44+(p.x*p.x+p.z*p.z)/(2*3.49902),part+' crosses M1')
const solids=name=>d.get(name).geometry.index.count/36
assert.equal(solids('rear-ribs-twelve-sectors'),12*8)
// Fourteen rectangular multiplier packs. Ignore the separate collars and
// support bands batched into the same gold draw call.
const multipliers=d.vertices('hifi-lo-seven-multiplier-pairs').filter(p=>
  p.z< -1.105 && p.z> -1.168 && p.y>0)
assert.equal(multipliers.length,14*24)
assert.equal(solids('instruments-blue-eight-subarrays'),8)
assert.equal(solids('instruments-red-two-subarrays'),2)
assert.equal(d.get('hexapod-six-legs').geometry.index.count,6*10*12)
assert.equal(d.get('hifi-lo-seven-windows').geometry.index.count,7*16*12)

for(const [a,b] of [
  ['sunshade','shade-frame'],['solar','sunshade'],['solar','shade-frame'],['shade-frame','bus'],
  ['shade-frame','cryostat'],['bus','cryostat'],['hifi-lo','cryostat'],['cryostat','shields'],
  ['shields','helium-tank'],['cryostat','hexapod'],['hexapod','secondary'],['hexapod','primary'],
  ['primary','rear-ribs'],['mirror-blanket','rear-ribs'],['helium-tank','instruments'],['instruments','spire'],
  ['spire','pmw'],
])assert(d.contact(a,b),'missing joint '+a+' '+b)

// This is a constraint used to choose the schematic profile, not an
// independent measurement of the flight vessel, its wall or actual fill.
let litres=0
for(let i=1;i<tankProfile.length;i++){
  const [a,y0]=tankProfile[i-1],[b,y1]=tankProfile[i]
  litres+=1000*Math.PI/3*(a*a+a*b+b*b)*(y1-y0)
}
near(litres,2367,.5)

for(const [band,cx,cy,total] of [[500,.423,.337,43],[350,.52,.368,88],[250,.61,.324,139]]){
  const {nodes}=spireGrid(band)
  assert.equal(nodes.length,total)
  assert.equal(new Set(nodes.map(p=>p.join(','))).size,total)
  for(const [x,y] of nodes){
    const p=vec(cx+x,cy+y,.178)
    const hit=d.cast(p,vec(0,0,-1),.015)[0]
    assert.equal(hit?.name,(band===350?'pmw':'spire')+'-absorbers')
    near(hit.point.z,.171035)
  }
}

function effectiveAperture(model){
  let lo=1.55,hi=1.75
  for(let i=0;i<44;i++){
    const x=(lo+hi)/2
    if(herschelRay(x,0,0,model).passes)lo=x
    else hi=x
  }
  return lo+hi
}
near(effectiveAperture(design),3.2831912347,1e-8)
near(effectiveAperture(herschelInterface),3.2834769012,1e-8)
for(const model of [design,herschelInterface]){
  near(effectiveAperture(model),3.28,.005)
  assert(!herschelRay(1.71,0,0,model).passes)
  const f=herschelRay(0,.3,1/60,model).end[0]
  near(-f/Math.tan(Math.PI/10800),28.5,.025)
}

const cast=(a,b,front=.003,back=.003)=>{
  const dir=v(b).sub(v(a))
  return d.cast(v(a),dir,dir.length()-back,front)
}
let clear=0,obscured=0,afterPrimary=0
for(const r of [.32,.6,.98,1.29,1.59,1.625])for(let k=0;k<36;k++){
  const a=k/36*Math.PI*2
  const q=herschelRay(r*Math.sin(a),r*Math.cos(a))
  assert(q.passes)
  const first=cast(q.entry,q.primary,.001,-.012)[0]
  assert(first)
  if(first.name!=='primary-paraboloid'){
    assert.match(first.name,/^(hexapod|secondary)-/)
    obscured++
    continue
  }
  const second=cast(q.primary,q.secondary,.0025,-.001)[0]
  if(second?.name==='hexapod-six-legs'){
    afterPrimary++
    obscured++
    continue
  }
  assert.equal(second?.name,'secondary-hyperboloid')
  assert.deepEqual(cast(q.secondary,q.end,.005,.096),[])
  assert(Math.hypot(q.end[0],q.end[2])<.0005)
  clear++
}
assert.equal(clear,192)
assert.equal(obscured,24)
assert(afterPrimary>0)
d.done('216 sampled rays ('+afterPrimary+' blocked after M1), 3.28319 m stop-limited diameter, 270 photometer apertures, ideal tank '+litres.toFixed(2)+' L')
