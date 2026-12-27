import assert from 'node:assert/strict'
import * as THREE from 'three'

export const vec=(...v)=>new THREE.Vector3(...v)
export const near=(a,b,tol=1e-5)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b} (tolerance ${tol})`)

// Compare world-space geometry in unscaled model metres. This is a mesh
// consistency check. It cannot establish manufacturing clearances.
export function inspectAssembly(model,scale,tol=.0035){
  model.root.updateMatrixWorld(true)
  const cache=new WeakMap(),temp=vec(),ray=new THREE.Ray()
  const get=name=>{
    if(typeof name!=='string')return name
    const node=model.root.getObjectByName(name)
    assert.ok(node,'Missing model node '+name)
    return node
  }
  const meshes=name=>{
    const list=[]
    get(name).traverse(m=>{if(m.isMesh)list.push(m)})
    return list
  }
  function soup(mesh){
    if(cache.has(mesh))return cache.get(mesh)
    const a=mesh.geometry.getAttribute('position'),ind=mesh.geometry.index
    const normals=mesh.geometry.getAttribute('normal')
    const points=Array.from({length:a.count},(_,i)=>{
      near(vec().fromBufferAttribute(normals,i).length(),1,1e-4)
      return vec().fromBufferAttribute(a,i).applyMatrix4(mesh.matrixWorld).sub(model.root.position).divideScalar(scale)
    })
    assert.ok(points.length>2&&points.every(v=>Number.isFinite(v.lengthSq())),mesh.name)
    const tri=[],at=i=>points[ind?ind.getX(i):i]
    for(let k=0;k<(ind?.count??a.count);k+=3){
      const t=new THREE.Triangle(at(k),at(k+1),at(k+2))
      assert.ok(t.getArea()>1e-11,'Degenerate triangle in '+mesh.name)
      const box=new THREE.Box3().setFromPoints([t.a,t.b,t.c]).expandByScalar(tol)
      tri.push({t,box})
    }
    const data={tri,points,box:new THREE.Box3().setFromPoints(points).expandByScalar(tol)}
    cache.set(mesh,data)
    return data
  }
  const vertices=name=>meshes(name).flatMap(m=>soup(m).points)
  const box=name=>new THREE.Box3().setFromPoints(vertices(name))
  const vertexNear=(name,p,tolerance=1e-5)=>{
    const q=Array.isArray(p)?vec(...p):p
    assert.ok(vertices(name).some(v=>v.distanceTo(q)<tolerance),name+' at '+q.toArray())
  }
  // AABB contact alone accepts a loose shaft inside an empty collar.
  // Test edge intersections and point-to-triangle distances both ways.
  function edgesHit(t,f){
    for(const [a,b] of [[t.a,t.b],[t.b,t.c],[t.c,t.a]]){
      if(f.closestPointToPoint(a,temp).distanceToSquared(a)<tol*tol)return true
      ray.origin.copy(a)
      ray.direction.subVectors(b,a).normalize()
      if(ray.intersectTriangle(f.a,f.b,f.c,false,temp)&&temp.distanceToSquared(a)<=a.distanceToSquared(b)+1e-11)return true
    }
    return false
  }
  function contact(a,b){
    const left=meshes(a).map(soup),right=meshes(b).map(soup)
    for(const x of left)for(const y of right){
      if(!x.box.intersectsBox(y.box))continue
      for(const p of x.tri){
        if(!p.box.intersectsBox(y.box))continue
        for(const q of y.tri){
          if(p.box.intersectsBox(q.box)&&(edgesHit(p.t,q.t)||edgesHit(q.t,p.t)))return true
        }
      }
    }
    return false
  }
  // Each draw batch must connect to the main body. Parts sharing one
  // material may contain several fittings, so check key joints separately.
  function connected(list=model.meshes){
    const visited=new Set([list[0]])
    for(const a of visited)for(const b of list)if(!visited.has(b)&&contact(a,b))visited.add(b)
    assert.deepEqual(list.filter(m=>!visited.has(m)).map(m=>m.name),[],'Detached draw batches')
    return visited.size
  }
  function hits(position,dir,accept=()=>true){
    const p=position.clone().multiplyScalar(scale).add(model.root.position)
    const ray=new THREE.Raycaster(p,dir.clone().normalize(),1e-6)
    return ray.intersectObjects(model.meshes.filter(m=>accept(m)&&m.userData.layer!=='internal'),false).map(t=>t.object)
  }
  // Resolve the centres of circular end rims by averaging UNIQUE points
  // in each extreme plane. Duplicate meridians would bias this direction.
  function endRings(name,dir,epsilon=1e-6){
    const d=dir.clone().normalize(),v=Array.isArray(name)?name:vertices(name)
    const distances=v.map(a=>a.dot(d))
    const ends=[Math.min(...distances),Math.max(...distances)].map(h=>{
      const points=[]
      v.forEach((p,i)=>{
        if(Math.abs(distances[i]-h)<epsilon&&!points.some(q=>q.distanceTo(p)<epsilon))points.push(p)
      })
      assert.ok(points.length>=6,'No circular rim perpendicular to the requested axis on '+(Array.isArray(name)?'selected points':get(name).name))
      return points.reduce((a,b)=>a.add(b),vec()).divideScalar(points.length)
    })
    near(ends[1].clone().sub(ends[0]).normalize().dot(d),1,1e-8)
    return ends
  }
  return {get,meshes,vertices,vertexNear,box,contact,connected,hits,endRings}
}
