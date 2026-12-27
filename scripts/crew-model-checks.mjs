import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { loadTypeScript } from './load-typescript.mjs'
import { verifyExportedGeometry } from './verify-exported-geometry.mjs'

const { buildVehicleModel } = loadTypeScript('src/modelGeometry.ts')
const vehicles=JSON.parse(readFileSync('research/vehicles.json','utf8'))
const near=(a,b,eps=0.00001)=>assert.ok(Math.abs(a-b)<eps,a+' != '+b+' ± '+eps)
const norm=v=>new THREE.Vector3(...v).normalize()

// A sphere is a capsule with coinciding endpoints. A positive margin
// certifies the entire triangle, including faces crossing its centre.
function verifyClearance(name,axis,radius,other,verts,tolerance=0){
  let least=Infinity
  for(const m of other){
    const ps=verts(m),idx=m.geometry.index?.array??ps.map((_,i)=>i)
    for(let i=0;i<idx.length;i+=3) {
      const tri=[ps[idx[i]],ps[idx[i+1]],ps[idx[i+2]]]
      const center=tri[0].clone().add(tri[1]).add(tri[2]).divideScalar(3)
      const nearAxis=axis.distanceSq()<1e-18?axis.start:axis.closestPointToPoint(center,true,new THREE.Vector3())
      const dir=center.sub(nearAxis).normalize()
      // For long triangles find the normal between the closest points.
      // Squared distance to a convex triangle is convex along the axis.
      function gap(d) {
        return Math.min(...tri.map(p=>p.dot(d)))-Math.max(axis.start.dot(d),axis.end.dot(d))-radius
      }
      let margin=gap(dir)
      if(margin<=0){
        const face=new THREE.Triangle(...tri),delta=axis.delta(new THREE.Vector3())
        let l=0,h=1
        for(let k=0;k<28 && margin<=0;k++){
          const t=(l+h)*0.5
          const p=axis.at(t,new THREE.Vector3())
          const d=face.closestPointToPoint(p,new THREE.Vector3()).sub(p)
          if(d.dot(delta)>0)l=t
          else h=t
          margin=Math.max(margin,gap(d.normalize()))
        }
      }
      assert.ok(margin>-tolerance,name+' intersects '+m.name+' '+margin)
      least=Math.min(least,margin)
    }
  }
  assert(Number.isFinite(least))
}

// Transform actual vertex coordinates, not the corners of local bounding
// boxes. Keep the original local origin for comparing manufacturer stations.
function measure(id,scale) {
  const v=vehicles.find(v=>v.id===id)
  const built=buildVehicleModel(v,new THREE.Plane())
  verifyExportedGeometry(v,built)
  const ids=v.model.parts.map(p=>p.id).sort()
  assert.deepEqual(built.parts.map(p=>p.id).sort(),ids)
  assert.deepEqual([...new Set(v.model.review.features.map(f=>f.partId))].sort(),ids)
  assert.deepEqual(JSON.parse(readFileSync('public/models/'+id+'.json','utf8')).review,v.model.review)
  built.root.position.set(0,0,0)
  built.root.updateMatrixWorld(true)
  const meshes=built.meshes
  const points=new Map()
  for(const m of meshes){
    assert.ok(ids.includes(m.userData.partId),m.name+' part')
    const g=m.geometry,p=g.getAttribute('position'),n=g.getAttribute('normal')
    assert.ok(p.count>=3,m.name)
    const list=[]
    for(let i=0;i<p.count;i++){
      const a=new THREE.Vector3().fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld).divideScalar(scale)
      assert(Number.isFinite(a.lengthSq()),m.name+' nonfinite')
      const normal=new THREE.Vector3().fromBufferAttribute(n,i)
      assert(normal.length()>0.998,m.name+' zero normal')
      list.push(a)
    }
    points.set(m,list)
    const indices=g.index?.array??list.map((_,i)=>i)
    for(let i=0;i<indices.length;i+=3){
      const tri=new THREE.Triangle(list[indices[i]],list[indices[i+1]],list[indices[i+2]])
      assert(tri.getArea()>1e-12,m.name+' degenerate triangle')
    }
  }
  const named=(name,part)=>meshes.filter(m=>(part===undefined||part===m.userData.partId)&&
    (typeof name==='string'?m.name===name:name.test(m.name)))
  const count=(name,n,part)=>assert.equal(named(name,part).length,n,id+'/'+name)
  const verts=v=>(Array.isArray(v)?v:v.isMesh?[v]:named(v)).flatMap(m=>points.get(m))
  const box=v=>{
    const b=new THREE.Box3().setFromPoints(verts(v))
    assert(!b.isEmpty(),String(v))
    return b
  }
  const extent=(v,dir)=>{
    const d=norm(dir)
    let lo=Infinity,hi=-Infinity
    for(const p of verts(v)) {const u=p.dot(d);lo=Math.min(lo,u);hi=Math.max(hi,u)}
    assert(Number.isFinite(lo+hi))
    return hi-lo
  }
  const size=v=>box(v).getSize(new THREE.Vector3())
  console.log(id,meshes.length,'meshes / XYZ physical envelope (m)',size(meshes).toArray().map(n=>+n.toFixed(4)))
  return {v,meshes,named,count,verts,box,size,extent}
}

// Check round tanks against every other mesh that overlaps their AABB.
// Include support hardware and pass-throughs. Allow contact at the shell.
function verifyVessels({meshes,box,verts,size},tanks){
  const bounds=new Map(meshes.map(m=>[m,box(m)]))
  for(const m of tanks){
    const bb=bounds.get(m),c=bb.getCenter(new THREE.Vector3())
    const r=size(m).x/2,h=Math.max(0,size(m).y/2-r)
    const line=new THREE.Line3(new THREE.Vector3(c.x,c.y-h,c.z),new THREE.Vector3(c.x,c.y+h,c.z))
    const others=meshes.filter(u=>u!==m&&bounds.get(u).intersectsBox(bb))
    if(others.length) verifyClearance(m.name,line,r,others,verts,2e-6)
  }
}

export { near, norm, verifyClearance, verifyVessels, measure }
