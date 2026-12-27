import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import * as THREE from 'three'
import ts from 'typescript'
import { loadTypeScript as source } from './load-typescript.mjs'
import { verifyExportedGeometry } from './verify-exported-geometry.mjs'

const id = 'parker-solar-probe'
const read = name => JSON.parse(readFileSync('research/' + name + '.json','utf8')).find(x=>x.id===id)
const v = read('vehicles')
assert.deepEqual(v.model.review,read('model-research-v8'))
assert.deepEqual(v.model.review,read('model-research-spacecraft-v8'))
const urls = new Set(v.sources.map(s=>s.url))
for (const p of [...v.model.parts,...v.model.review.features,...v.systems,...v.dimensions])
  assert(urls.has(p.sourceUrl),p.sourceUrl)
const { assembleVehicle } = source('src/modelGeometry.ts')
const { buildSpacecraftModel } = source('src/spacecraftModels.ts')
const { setParkerConfiguration: setStop } = source('src/parker/pose.ts')
const { selectConfiguration,flightConfigurations } = source('src/flightConfigurations.ts')
const { modelAddress } = source('src/modelAddress.ts')
const { modelTours } = source('src/modelTours.ts')
const { openingModelView } = source('src/modelPartReveal.ts')
const { detailView,modelViewpoint,partViews } = source('src/modelViewpoints.ts')
const { measureMeshes,refreshMeasures,fitGeometry } = source('src/meshFraming.ts')
const vec = (...args)=>new THREE.Vector3(...args)
const near = (a,b,eps=1e-6)=>assert(Math.abs(a-b)<=eps,a+' vs '+b)
const m = assembleVehicle(v,buildSpacecraftModel)
const {root,meshes} = m
const partIds = v.model.parts.map(p=>p.id).sort()
assert.deepEqual(m.parts.map(p=>p.id).sort(),partIds)
assert.deepEqual(Object.keys(partViews[id]).sort(),partIds)
assert(meshes.length < 800 && meshes.every(x=>partIds.includes(x.userData.partId)))
assert.deepEqual(process.argv.slice(2).filter(x=>x!=='--source-only'),[])
if (!process.argv.includes('--source-only')) {
  verifyExportedGeometry(v,m)
  const record = JSON.parse(readFileSync('public/models/'+id+'.json','utf8'))
  assert.deepEqual(record.parts,v.model.parts)
  assert.deepEqual(record.review,v.model.review)
  assert.equal(record.coordinateScale.unitsPerMetre,1)
}
// Drop only the gallery centering offset to work in the construction frame.
root.position.setScalar(0)
root.updateMatrixWorld(true)
const object = name=>{
  const o = root.getObjectByName(name)
  assert(o,name)
  return o
}
const box = name=>new THREE.Box3().setFromObject(object(name),true)
const size = name=>box(name).getSize(vec())
const point = (name,x=0,y=0,z=0)=>object(name).localToWorld(vec(x,y,z))
const count = pattern=>meshes.filter(x=>pattern.test(x.name)).length
const dim = name=>object(name).geometry.parameters
const front = box('TPS-white')
near(size('heatshield').y,.115)
near(front.min.y - box('TPS-aft').max.y,.115)
near(front.max.y - point('aft-deck').y + dim('aft-deck').height/2,3.06)
near(size('HGA-reflector').x,.60)
assert.equal(count(/^TPS-pad-/),6)
for(let i=0;i<6;i++) near(box('TPS-pad-'+i).max.y,box('heatshield').min.y)
for(let i=0;i<4;i++) assert.equal(count(new RegExp('^SACS-'+i+'-fin-')),9)
assert.equal(count(/^reaction-wheel-/),4)
assert.equal(count(/^RCS-/),12)
assert.equal(count(/^EPI-Lo-wedge-/),8)
assert.equal(count(/^EPI-Lo-window$/),80)
for(const [name,n] of [['vent-20A',20],['vent-20B',20],['vent-10C',10],['battery-7',7],['aft-10-1',10],['aft-101',10]])
  assert.equal(object(name+'-blades').geometry.attributes.position.count,6*n)
const pts = object('TPS-white').geometry.attributes.position
let area=0
for(let i=0;i<pts.count;i+=3)
  area+=new THREE.Triangle(...[0,1,2].map(k=>vec().fromBufferAttribute(pts,i+k))).getArea()
near(area,4.474)
near(2*Math.sqrt(area/Math.PI),2.387,1e-3)

// Independently read only the upper face of the museum's immutable NASA
// display model. The Draco decoder is the installed Three.js dependency.
// The original model is never a client-side dependency of the schematic.
async function referenceFace(){
  const file = readFileSync('public/data/nasa-models/'+id+'.glb')
  assert.equal(createHash('sha256').update(file).digest('hex'),'4d26e84efd29a78c5d07e474f6272bb111668b58da5a7555e305a65c72ddb1c5')
  const n=file.readUInt32LE(12)
  const doc=JSON.parse(file.toString('utf8',20,20+n))
  const item=doc.nodes.find(x=>x.name==='Instruments')
  const d=doc.meshes[item.mesh].primitives[0].extensions.KHR_draco_mesh_compression
  const directory='node_modules/three/examples/jsm/libs/draco/gltf/'
  // This Emscripten wrapper uses CommonJS globals inside a type:module package.
  const module={exports:{}}
  new Function('module','exports','require','__dirname',readFileSync(directory+'draco_wasm_wrapper.js','utf8'))(
    module,module.exports,createRequire(import.meta.url),directory)
  const lib=await module.exports({wasmBinary:readFileSync(directory+'draco_decoder.wasm')})
  const b=doc.bufferViews[d.bufferView], start=n+28+(b.byteOffset??0)
  const buf=new lib.DecoderBuffer(), decoder=new lib.Decoder(), geo=new lib.Mesh()
  const pos=new lib.DracoFloat32Array(), indices=new lib.DracoInt32Array()
  try {
    buf.Init(new Int8Array(file.buffer,file.byteOffset+start,b.byteLength),b.byteLength)
    assert(decoder.DecodeBufferToMesh(buf,geo).ok())
    decoder.GetAttributeFloatForAllPoints(geo,decoder.GetAttributeByUniqueId(geo,d.attributes.POSITION),pos)
    // The reference uses raw -Z for the sunward side. Translation cancels.
    const vertices=Array.from({length:geo.num_points()},(_,i)=>
      vec(pos.GetValue(3*i),-pos.GetValue(3*i+2),pos.GetValue(3*i+1)))
    const y=Math.max(...vertices.map(p=>p.y))
    const bounds=new THREE.Box3()
    let projected=0
    for(let i=0;i<geo.num_faces();i++){
      decoder.GetFaceFromMesh(geo,i,indices)
      const tri=[0,1,2].map(k=>vertices[indices.GetValue(k)])
      if(tri.every(p=>y-p.y<.0001)){
        for(const p of tri)bounds.expandByPoint(p)
        projected+=new THREE.Triangle(...tri).getArea()
      }
    }
    near(projected,4.47803,.0001)
    near(bounds.getSize(vec()).x,front.getSize(vec()).x,.002)
    near(bounds.getSize(vec()).z,front.getSize(vec()).z,.002)
    assert(Math.abs(area/projected-1)<.001)
    return projected
  } finally {
    for(const x of [indices,pos,geo,decoder,buf])lib.destroy(x)
  }
}
const reference=await referenceFace()

for(const [i,degrees] of [55,235,140,-40].entries()){
  const stem='V'+(i+1), whip=stem+'-whip'
  near(dim(whip).height,2)
  near(dim(whip).radiusTop*2,.003175)
  near(dim(stem+'-stub').height,.3)
  const tip=point(whip,0,1)
  const a=degrees*Math.PI/180
  near(tip.x,3.475*Math.sin(a))
  near(tip.z,3.475*Math.cos(a))
  if(i%2)near(tip.distanceTo(point('V'+i+'-whip',0,1)),6.95)
}
const aft=box('aft-deck').min.y
for(const [name,d] of [['MAGi',1.9],['MAGo',2.72],['V5-preamplifier',3.08],['SCM-Y',3.5]])
  near(aft-point(name).y,d)
const axes=['X','Y','Z'].map(axis=>{
  const name='SCM-'+axis
  near(dim(name).height,.104)
  return point(name,0,1).sub(point(name))
})
for(let i=0;i<3;i++)near(axes[i].dot(axes[(i+1)%3]),0)
assert.equal(count(/^V5-tube$/),2)
near(dim('SPC-EA').innerRadius,.0399)
near(dim('SPC-LA').innerRadius,.01086)
near(dim('collector-0').radius,.02394)
assert.equal(count(/^collector-/),4)
const cp=point('collector-0')
for(const [name,height] of [['SPC-EA',50.3],['grid-G1',45.2],['grid-G2',41.1],
 ['grid-HV',31],['grid-G3',20.9],['SPC-LA',16.9],['grid-G4',12.8],
 ['grid-G5',9.45],['grid-G6',6.1],['grid-SV',3]]) {
  near(point(name).y-cp.y,height/1000)
  near(point(name).z,cp.z)
}
assert(point('SPC-EA').z+dim('SPC-EA').innerRadius<front.min.z)
assert(box('SPAN-A-bracket').min.z>0 && box('SPAN-B-bracket').max.z<0)
const ray = new THREE.Raycaster()
ray.near=.0001
function hit(origin,direction,targets=meshes) {
  ray.set(origin,direction.clone().normalize())
  return ray.intersectObjects(targets,false)[0]?.object.name
}
for(const [name,aperture,angles] of [
  ['WISPR-I-pupil',42,[13.5,33.5,53.5]],['WISPR-O-pupil',51,[50.5,79.5,108.5]]
]){
  near(Math.PI*dim(name).radius**2*1e6,aperture)
  const axis=point(name,0,1).sub(point(name))
  near(Math.acos(axis.y)*180/Math.PI,angles[1])
  for(const theta of angles) {
    const a=theta*Math.PI/180
    assert.equal(hit(point(name),vec(0,Math.cos(a),Math.sin(a))),undefined,name+' '+theta)
  }
}

// A wing envelope is a *local* box including coolant fittings. Test every
// triangle of other groups in that frame instead of rotating a world AABB.
const tri = new THREE.Triangle()
function clearLeaf(frame,sign,len) {
  const inverse=frame.matrixWorld.clone().invert()
  const plate=new THREE.Box3(vec(Math.min(0,sign*len),-.025,-.345),vec(Math.max(0,sign*len),.0021,.345))
  for(const x of meshes) if(x.userData.partId!=='solar'){
    const {index,attributes}=x.geometry
    const transform=inverse.clone().multiply(x.matrixWorld)
    for(let i=0;i<(index?.count??attributes.position.count);i+=3){
      const vertex=(v,j)=>v.fromBufferAttribute(attributes.position,index?index.getX(i+j):i+j).applyMatrix4(transform)
      vertex(tri.a,0); vertex(tri.b,1); vertex(tri.c,2)
      if(plate.intersectsTriangle(tri))assert.fail(frame.name+' intersects '+x.name)
    }
  }
}
const samples=measureMeshes(m)
const moving=samples.filter(s=>s.part.id==='solar')
const expectedFirst=point('plus-secondary-plate')
const stops=flightConfigurations[id].modes
assert.deepEqual(stops.map(s=>s.key),['encounter','cruise'])
assert.equal(selectConfiguration(id,'__invalid__','solar'),stops[0])
assert(!setStop(root,'bad'))
assert(!setStop(new THREE.Group(),'encounter'))
const shadow=meshes.filter(x=>x.userData.partId==='heatshield')
const tan=1/Math.sqrt(9.86**2-1)
let views=0
for(const key of ['encounter','cruise','encounter']){
  const mode=selectConfiguration(id,key)
  assert.equal(mode.parkerConfiguration,key)
  assert(setStop(root,key))
  refreshMeasures(moving)
  const frame=key==='encounter'?82:0
  for(const side of ['plus','minus']){
    const sign=side==='plus'?1:-1
    const origin = (name,u)=>point(side+'-'+name+'-plate',sign*(u-.5)*dim(side+'-'+name+'-plate').width,.0075)
    for(const [label,angle,area] of [['primary',frame,.601],['secondary',frame-7.4,.175]]) {
      const leaf=side+'-'+label,plate=leaf+'-plate'
      const {width,depth}=dim(plate)
      near(width*depth,area)
      near(depth,.69)
      const axis=point(plate,0,1).sub(point(plate))
      near(Math.atan2(sign*axis.x,axis.y)*180/Math.PI,angle)
      clearLeaf(object(leaf),sign,width)
    }
    near(origin('primary',1).distanceTo(origin('secondary',0)),0)
    const last=origin('primary',1), tip=origin('secondary',1)
    const margin=p=>front.max.x-sign*p.x-(front.max.y-p.y)*tan
    if(key==='encounter'){
      near(point('plus-secondary-plate').distanceTo(expectedFirst),0)
      near(margin(last),.04470,.0001)
      near(margin(tip),-.04758,.0001)
      assert(hit(tip,vec(0,1,0),shadow))
      assert(hit(last,vec(sign*tan,1,0),shadow))
      assert(!hit(tip,vec(sign*tan,1,0),meshes.filter(x=>x.userData.partId!=='solar')))
      // Apparent disc clipped by the *straight leading edge*, in slope
      // coordinates. A grid on the triangle mesh must agree to 0.2 pp.
      const u=(front.max.x-sign*tip.x)/((front.max.y-tip.y)*tan)
      const fraction=(Math.acos(u)-u*Math.sqrt(1-u*u))/Math.PI
      near(fraction,.03386,.0001)
      let open=0,total=0
      for(let i=-64;i<=64;i++)for(let j=-64;j<=64;j++)if(i*i+j*j<=64*64){
        total++
        if(!hit(tip,vec(i*tan/64,1,j*tan/64),shadow)) open++
      }
      near(open/total,fraction,.002)
    }else{
      assert(origin('primary',0).x*sign>front.max.x)
      assert(!hit(tip,vec(0,1,0),shadow))
      assert(!hit(last,vec(0,1,0),shadow))
    }
  }
  // Named stops must survive a new hash, a fresh open and a change back.
  const address=modelAddress('#/vehicles?q=demo&read=abc',id,'solar',key,undefined,'secondary')
  assert.equal(modelAddress(address,id,'solar',undefined,undefined,'secondary'),address)
  assert.equal(modelAddress(address),'#/vehicles?q=demo')
  for(const step of modelTours[id].steps){
    const {selected,spot}=step.state
    const path=modelAddress('#/vehicles',id,selected,key,undefined,spot)
    const hash=new URLSearchParams(path.split('?')[1])
    const phase=selectConfiguration(hash.get('model'),hash.get('assembly'),hash.get('part'))
    assert.equal(phase,mode)
    const {view,focus}=openingModelView(id,hash.get('part'),false,phase,undefined,hash.get('spot'))
    assert.equal(view.selected,selected)
    assert.equal(view.spot,spot)
    assert.equal(focus,step.focus)
    if(!spot)continue
    const detail=detailView(id,view)
    assert.equal(detail.part,selected)
    const target=samples.filter(s=>s.part.id===selected&&s.mesh.name.startsWith(detail.prefix))
    assert(target.length)
    for(const aspect of [.6,1.7]){
      const eye=vec(...modelViewpoint(id,view)).normalize()
      const fit=fitGeometry(target,eye,aspect,35,1.16)
      assert(fit.distance>0)
      const first=hit(fit.center.clone().addScaledVector(eye,fit.distance),eye.negate())
      if(spot==='cup-mouth')assert.match(first,/^collector-|^grid-|^SPC-LA/)
      else assert(first?.startsWith(detail.prefix),key+' '+spot+' '+first)
      views++
    }
  }
}
// Exercise both public controls without a DOM. Capture state, hash callback
// and camera target from the same event instead of matching source text.
function comparisonControls() {
  const noop=()=>{}
  const native=createRequire(import.meta.url)
  const {outputText}=ts.transpileModule(readFileSync('src/VehicleExplorer.tsx','utf8'),{
    fileName:'VehicleExplorer.tsx',compilerOptions:{
      module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,
    },
  })
  const module={}
  let state,shot,live
  const bindings={
    react:{
      useMemo:fn=>fn(),useRef:current=>({current}),useEffect:noop,
      useState:init=>[typeof init==='function'?init():init,next=>{
        if(next && Object.hasOwn(next,'selected'))state=next
      }],
    },
    './CabinView':{},'./AssetDownload':noop,'./ModelScaleNote':{},
    './assetUrl':{assetUrl:x=>x},'./MediaContext':{useMediaViewer:()=>noop},
    './useOptionalResource':{useOptionalResource:()=>({})},
    './useVehicleScene':{useVehicleScene:(_,vehicle,scene)=>{
      live=scene
      return {ready:true,parts:vehicle.model.parts.map(x=>x.id),layers:{inner:[],outer:[]},
        triangles:0,api:{current:{preset:(...args)=>{shot=args}}}}
    }},
  }
  const resolve=name=>bindings[name]??(name.endsWith('.css')?{}:name.startsWith('./')?source('src/'+name.slice(2)+'.ts'):native(name))
  new Function('require','exports','requestAnimationFrame',outputText)(resolve,module,fn=>fn())
  for(const control of ['mobile','desktop']){
    for(const [selected,spot,keep] of [['solar','secondary',true],['solar',undefined,true],['boom','scm',false]]){
      let hash=modelAddress('#/vehicles?filter=space',id,selected,'',undefined,spot)
      for(const key of ['cruise','encounter']){
        const p=new URLSearchParams(hash.split('?')[1])
        let written
        const tree=module.default({vehicle:v,initialPart:p.get('part'),initialAssembly:p.get('assembly'),initialSpot:p.get('spot'),
          onPartChange:(...args)=>{written=args;hash=modelAddress(hash,id,...args)}})
        const controls=[]
        function walk(o){
          if(Array.isArray(o))return o.forEach(walk)
          if(!o?.props)return
          if(o.type==='button'||o.type==='select')controls.push(o.props)
          walk(o.props.children)
        }
        walk(tree)
        const next=stops.find(s=>s.key===key)
        assert.equal(live.parkerConfiguration,key==='cruise'?'encounter':'cruise')
        if(control==='mobile')controls.find(o=>o['aria-label']==='切换飞行构型').onChange({target:{value:key}})
        else controls.find(o=>o.children===next.label).onClick()
        const target=keep?'solar':undefined
        assert.deepEqual(written,[target,key==='cruise'?'cruise':'',undefined,keep?spot:undefined])
        assert.deepEqual(shot,['iso',target])
        assert.equal(state.selected,target??'')
        assert.equal(state.spot,keep?spot:undefined)
        const url=new URLSearchParams(hash.split('?')[1])
        assert.equal(url.get('filter'),'space')
        assert.equal(url.get('assembly'),key==='cruise'?'cruise':null)
      }
    }
  }
}
comparisonControls()
console.log('PASS: Parker, '+meshes.length+' meshes, '+partIds.length+' groups, '+views+' camera checks. NASA '+reference.toFixed(5)+' m², TPS '+area.toFixed(3)+' m² × 115 mm. Checked both wing stops, cup, probes and WISPR.')
