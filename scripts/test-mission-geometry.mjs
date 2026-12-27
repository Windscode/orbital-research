import {verifyExportedGeometry} from './verify-exported-geometry.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as THREE from 'three'
import {loadTypeScript} from './load-typescript.mjs'
const {buildVehicleModel}=loadTypeScript('src/modelGeometry.ts')
const {lageosLayout}=loadTypeScript('src/lageosModel.ts')
const {measureMeshes,fitGeometry}=loadTypeScript('src/meshFraming.ts')
const vehicles=JSON.parse(readFileSync('research/vehicles.json','utf8'))
const near=(a,b,epsilon=.00001)=>assert.ok(Math.abs(a-b)<epsilon,a+' vs '+b)
const sites=lageosLayout()
assert.equal(sites.length,426)
for(const side of [1,-1]){
  const half=sites.filter(s=>s.side===side)
  assert.deepEqual(Array.from({length:10},(_,i)=>half.filter(s=>s.ring===i+1).length),[32,32,31,31,27,23,18,12,6,1])
}
assert.deepEqual(sites.filter(s=>s.infrared).map(s=>[s.side,s.ring,s.number]),[[1,10,1],[-1,3,1],[-1,3,11],[-1,3,21]])
const positions=sites.filter(s=>s.infrared).map(s=>s.direction.clone().multiplyScalar(298.07))
near(positions[1].x,273,.02);near(-positions[1].z,27.76,.02);near(positions[1].y,-116.38,.02)
for(const a of sites)for(const b of sites)if(a!==b)assert.ok(a.direction.distanceTo(b.direction)*300>2*23.813)
const missionIds=['bepicolombo','lro','ladee','odyssey','queqiao-2','lageos-1']
const seen=new Set()
let peak=0,count=0
for(const vehicle of vehicles){
  const model=buildVehicleModel(vehicle,new THREE.Plane())
  verifyExportedGeometry(vehicle,model)
  const samples=measureMeshes(model)
  const named=name=>model.meshes.filter(mesh=>mesh.name===name)
  const inPart=id=>model.parts.find(p=>p.id===id).group
  if(missionIds.includes(vehicle.id)){
    seen.add(vehicle.id)
    assert.deepEqual(new Set(vehicle.model.parts.map(p=>p.id)),new Set(model.parts.map(p=>p.id)))
    const sourceSet=new Set(vehicle.sources.map(s=>s.url))
    for(const row of [...vehicle.model.parts,...vehicle.publicData,...vehicle.dimensions])assert.ok(sourceSet.has(row.sourceUrl))
    assert.ok(vehicle.dataProducts.length>=2)
    if(vehicle.id==='bepicolombo'){
      const {flightConfigurations,selectConfiguration}=loadTypeScript('src/flightConfigurations.ts')
      const {modelAddress}=loadTypeScript('src/modelAddress.ts')
      const route='#/vehicles?model=bepicolombo&assembly=separated'
      assert.equal(modelAddress(route,'bepicolombo','heatshield'),'#/vehicles?model=bepicolombo&part=heatshield&assembly=separated')
      assert.equal(modelAddress(route),'#/vehicles')
      assert.equal(modelAddress(route,'lro'),'#/vehicles?model=lro')
      assert.equal(selectConfiguration(vehicle.id,'mio','solar').key,'cruise')
      assert.equal(selectConfiguration(vehicle.id,'separated','heatshield').key,'separated')
      const modes=flightConfigurations[vehicle.id].modes
      assert.deepEqual(modes.map(s=>model.parts.filter(p=>!s.removed.includes(p.id)).length),[13,9,7,2])
      assert.ok(!modes[2].removed.includes('heatshield')&&modes[2].removed.includes('payload'))
      assert.equal(named('ion-thruster').length,4)
      assert.equal(named('mio-cell-face').length,8)
      assert.equal(named('mtm-monitor-camera').length,3)
      const sensors=named('mpo-mag-sensor')
      assert.equal(sensors.length,2)
      const assembly=JSON.parse(readFileSync('research/bepi-assembly-v26.json'))
      const expected=code=>{
        const [x,y,z]=assembly.points[-code]
        return new THREE.Vector3(-x,-z-.85,-y)
      }
      near(sensors[0].position.distanceTo(sensors[1].position),.8)
      sensors.forEach((mesh,i)=>near(mesh.position.distanceTo(expected(121891+i)),0))
      near(named('mpo-medium-gain-antenna')[0].position.distanceTo(expected(121043)),0)
      for(const [i,camera] of named('mtm-monitor-camera').entries()){
        const ray=new THREE.Vector3(0,1,0).applyQuaternion(camera.quaternion)
        near(camera.position.clone().addScaledVector(ray,.009).distanceTo(expected(652951+10*i)),0)
      }
      const body=named('mpo-bus')[0].geometry.parameters
      assert.deepEqual([body.width,body.depth,body.height],[2.4,2.2,1.7])
      near(named('mio-octagon')[0].geometry.parameters.radiusTop,.9)
      near(named('mio-octagon')[0].geometry.parameters.height,1.1)
      near(named('mio-phased-array')[0].position.y+.4-(1.53-.55),2.4)
      near(named('mpo-radiator')[0].geometry.parameters.width,3.7)
      assert.equal(named('mtm-solar-panel').length,10)
      assert.equal(named('mpo-solar-panel').length,3)
      const panelTips=name=>new THREE.Box3().setFromPoints(named(name).flatMap(m=>{
        m.updateMatrix()
        const attr=m.geometry.getAttribute('position')
        return Array.from({length:attr.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(attr,i).applyMatrix4(m.matrix))
      }))
      near(panelTips('mtm-solar-panel').getSize(new THREE.Vector3()).x,30.1336)
      const vertices=m=>{
         m.updateMatrix()
         const attr=m.geometry.getAttribute('position')
         return Array.from({length:attr.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(attr,i).applyMatrix4(m.matrix))
      }
      named('mpo-solar-panel').forEach((m,i)=>{
        const points=vertices(m)
        for(let k=0;k<4;k++)near(Math.min(...points.map(p=>p.distanceTo(expected(121914+4*i+k)))),0)
      })
      const plusSide=named('mtm-solar-panel').flatMap(vertices)
      for(let code=652111;code<=652114;code++)near(Math.min(...plusSide.map(p=>p.distanceTo(expected(code)))),0)
      // -X is shown using the mirrored positive span, not the SPK's signed +X point.
      assert.ok(assembly.points[-652124][0]>0 && panelTips('mtm-solar-panel').max.x>15)
      const mpoFace=new THREE.Vector3(0,1,0).applyQuaternion(named('mpo-solar-panel')[0].quaternion)
      const mtmFace=new THREE.Vector3(0,1,0).applyQuaternion(named('mtm-solar-panel')[0].quaternion)
      near(mpoFace.dot(mtmFace),-.0006503441)
    }
    if(vehicle.id==='lro'){
      assert.equal(named('narrow-angle-camera').length,2)
      assert.equal(named('wide-angle-camera').length,1)
      const wing=model.meshes.filter(m=>m.name.startsWith('rigid-wing'))
      assert.equal(wing.length,3)
      const points=wing.flatMap(m=>{
        const attr=m.geometry.getAttribute('position')
        return Array.from({length:attr.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(attr,i).add(m.position))
      })
      const bounds=new THREE.Box3().setFromPoints(points)
      near(bounds.max.z-bounds.min.z,168*.0254)
      near(bounds.max.x-.66,126*.0254)
      assert.ok(bounds.min.x>.66)
    }
    if(vehicle.id==='ladee'){
      assert.equal(named('body-mounted-panel').length,30)
      assert.ok(inPart('science').children.every(m=>Math.abs(m.position.y-.296)<.06||m.position.y>1))
    }
    if(vehicle.id==='queqiao-2'){
      const radii=['lunar-link','earth-link'].map(name=>Math.max(...named(name)[0].geometry.parameters.points.map(p=>p.x)))
      near(radii[0]/radii[1],7)
    }
    if(vehicle.id==='odyssey'){
      const span=new THREE.Box3().setFromObject(inPart('lattice'),true).getSize(new THREE.Vector3())
      assert.ok(span.x>6&&span.x<6.2)
      assert.equal(inPart('wheels').children.length,4)
    }
    if(vehicle.id==='lageos-1'){
      for(const s of sites.filter(s=>s.infrared)){
        const ray=new THREE.Raycaster(s.direction.clone().multiplyScalar(298.07/300).setY(3*s.side),new THREE.Vector3(0,-s.side,0))
        assert.equal(ray.intersectObjects(model.meshes,false)[0]?.object.userData.partId,'infrared')
      }
      const shell=model.meshes.find(m=>m.name==='aluminium-shell-north')
      const data=shell.geometry.getAttribute('position')
      let min=1
      for(let i=0;i<data.count;i++)min=Math.min(min,data.getY(i))
      assert.ok(min>=-1e-6)
      // Inspect the actual through-bore, body, equatorial band and prism faces.
      const core=named('brass-core')[0].geometry.getAttribute('position')
      const points=Array.from({length:core.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(core,i).multiplyScalar(300))
      const radial=p=>Math.hypot(p.x,p.z)
      near(Math.max(...points.filter(p=>Math.abs(p.y)>10).map(radial))*2,317.6,.0001)
      near(Math.max(...points.map(radial)),162,.0001)
      assert.ok(Math.min(...points.map(radial))>9.525)
      near(Math.max(...points.map(p=>p.y))*2,275,.0001)
      near(named('axis-stud')[0].geometry.parameters.radiusTop*600,19.05)
      let mirrors=0
      for(const side of [1,-1])for(const infrared of [true,false]){
        const prefix=(infrared?'ge-':'silica-')+(side===1?'north':'south')
        const rows=sites.filter(s=>s.infrared===infrared&&s.side===side)
        const front=named(prefix+'-face-0')[0].geometry.attributes.position
        const planes=[0,1,2].map(k=>named(prefix+'-plane-'+k)[0].geometry.attributes.position)
        const stride=front.count/rows.length
        assert.equal(stride,12)
        rows.forEach(({direction:n,east,north,alpha},k)=>{
          const vertex=(attr,i)=>new THREE.Vector3().fromBufferAttribute(attr,k*stride+i).multiplyScalar(300)
          const center=vertex(front,0),tip=vertex(planes[0],0)
          near(center.dot(n),298.07,.0001)
          near(tip.distanceTo(center),27.8384,.0001)
          const normals=planes.map((plane,i)=>{
            const edge=vertex(plane,1).sub(tip)
            const local=edge.clone().addScaledVector(n,-edge.dot(n))
            near(local.length(),19.05,.0001)
            const dir=THREE.MathUtils.degToRad(alpha+120*i)
            near(local.normalize().dot(east),-Math.sin(dir),.00001)
            near(local.dot(north),Math.cos(dir),.00001)
            const normal=edge.cross(vertex(plane,stride-1).sub(tip)).normalize()
            for(let j=1;j<stride;j++)near(vertex(plane,j).sub(tip).dot(normal),0,.0001)
            return normal
          })
          // Float32 mesh tolerances are coarser than the optical parameters.
          normals.forEach((p,i)=>near(p.dot(normals[(i+1)%3]),Math.sin((infrared?0:1.25)*Math.PI/(180*3600)),.0000025))
          mirrors++
        })
      }
      assert.equal(mirrors,426)
    }
  }
  // Project the original (not cached) vertices through the rendering camera.
  for(const [amount,ratio,direction] of [[0,1.66,[.95,.48,2]],[1.23,.67,[0,1,0]],[2.5,2.2,[-2,1,.7]]]){
    const eye=new THREE.Vector3(...direction).normalize()
    for(const part of model.parts)part.group.position.copy(part.base).addScaledVector(part.direction,amount)
    model.root.updateMatrixWorld(true)
    const f=fitGeometry(samples,eye,ratio,35,1.16)
    const cameras=[
      new THREE.PerspectiveCamera(35,ratio,.01,10000),
      new THREE.OrthographicCamera(-f.halfWidth,f.halfWidth,f.halfHeight,-f.halfHeight,.01,10000)
    ]
    for(const camera of cameras){
      camera.position.copy(f.center).addScaledVector(eye,f.distance)
      camera.up.copy(f.up)
      camera.lookAt(f.center);camera.updateMatrixWorld()
      const v=new THREE.Vector3(),projection=new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      let coverage=0
      for(const mesh of model.meshes){
        const matrix=new THREE.Matrix4().multiplyMatrices(projection,mesh.matrixWorld)
        const attr=mesh.geometry.getAttribute('position')
        for(let i=0;i<attr.count;i++){
          v.fromBufferAttribute(attr,i).applyMatrix4(matrix)
          coverage=Math.max(coverage,Math.abs(v.x),Math.abs(v.y))
          if(!Number.isFinite(coverage)||Math.abs(v.z)>1)assert.fail(vehicle.id+' invalid projection')
        }
      }
      assert.ok(coverage<=1/1.16+.0001,vehicle.id+' viewport overflow '+coverage)
      if(camera.isOrthographicCamera)near(coverage,1/1.16,.0001)
      peak=Math.max(peak,coverage);count++
    }
  }
  model.meshes.forEach(m=>m.geometry.dispose());model.materials.forEach(m=>m.dispose())
}
assert.deepEqual(seen,new Set(missionIds))
console.log('PASS all exported mesh data and transforms, mission geometry, antenna ratios and 426 laser reflectors. '+count+' actual-mesh views in frame. Peak NDC '+peak.toFixed(5)+'.')
