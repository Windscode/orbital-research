import { buildVehicleModel } from './model-workshop.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {loadTypeScript} from './load-typescript.mjs'
import {verifyExportedGeometry} from './verify-exported-geometry.mjs'
import {inspectAssembly,near} from './check-model-mechanics.mjs'

const json=path=>JSON.parse(readFileSync(path,'utf8'))
const {modelTours}=loadTypeScript('src/modelTours.ts')

export function telescope(id,scale,category='spacecraft'){
  const row=file=>json('research/'+file+'.json').find(item=>item.id===id)
  const vehicle=row('vehicles')
  const model=buildVehicleModel(vehicle,new T.Plane())
  const scan=inspectAssembly(model,scale)
  const printed=json('public/models/index.json').models.find(v=>v.id===id)
  const ids=vehicle.model.parts.map(p=>p.id).sort()
  const sources=new Set(vehicle.sources.map(s=>s.url))
  assert.equal(new Set(ids).size,ids.length)
  assert.deepEqual(model.parts.map(p=>p.id).sort(),ids)
  assert.deepEqual(printed.groups.slice().sort(),ids)
  assert.deepEqual(printed.sources,vehicle.sources)
  for(const m of [...vehicle.model.parts,...vehicle.dimensions,...vehicle.systems,...vehicle.publicData])
    assert.ok(sources.has(m.sourceUrl),'Unlisted source '+m.sourceUrl)
  for(const file of ['model-research-v8','model-research-'+category+'-v8'])
    assert.deepEqual(row(file),vehicle.model.review)
  for(const item of vehicle.model.review.features){
    assert.ok(ids.includes(item.partId)&&sources.has(item.sourceUrl))
  }
  for(const {focus,state} of modelTours[id].steps){
    const hidden=state.hidden||[]
    for(const part of [state.selected,...hidden,focus,state.explodeOnly].filter(Boolean))
      assert.ok(ids.includes(part),id+' missing tour part '+part)
    assert.ok(!hidden.includes(state.selected)&&!hidden.includes(focus))
    if(state.mode==='internal')
      assert.ok(scan.meshes(state.selected).some(m=>!m.material.userData.external))
  }
  for(const p of model.parts)near(p.group.scale.x,scale)
  assert.equal(scan.connected(),model.meshes.length)
  verifyExportedGeometry(vehicle,model)
  // Unlike the outer-shell inspection in check-model-mechanics, optical
  // tests must include every internal mirror, stop and support.
  const cast=(origin,direction,maxDistance=50,nearDistance=1e-5)=>{
    const p=origin.clone().multiplyScalar(scale).add(model.root.position)
    const ray=new T.Raycaster(p,direction.clone().normalize(),nearDistance*scale,maxDistance*scale)
    return ray.intersectObjects(model.meshes,false).map(hit=>({
      name:hit.object.name,
      point:hit.point.clone().sub(model.root.position).divideScalar(scale),
      distance:hit.distance/scale
    }))
  }
  const done=message=>{
    const triangles=model.meshes.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0)
    console.log('PASS '+id+' | '+ids.length+' assemblies, '+model.meshes.length+' connected draw batches, '+triangles+' triangles | '+message)
    for(const m of model.meshes)m.geometry.dispose()
    for(const m of model.materials)m.dispose()
  }
  return {...scan,cast,done,model,vehicle}
}
