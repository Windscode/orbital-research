import assert from 'node:assert/strict'
import fs from 'node:fs'
import sharp from 'sharp'
import {loadTypeScript} from './load-typescript.mjs'
const {span,sweep,readShape,chord,cursorFromX}=loadTypeScript('src/bepi/sections.ts')
const {diskSource,pointSource,readIncidence}=loadTypeScript('src/bepi/incidence.ts')
const {inlineTarget}=loadTypeScript('src/inlineTarget.ts')
const get=key=>JSON.parse(fs.readFileSync('public/data/bepi/'+key+'.json'))
const catalog=get('catalog'),sun=get('sun'),a=JSON.parse(fs.readFileSync('research/bepi-assembly-v26.json'))
const near=(p,q,tol=1e-8)=>assert(Math.abs(p-q)<tol,p+' vs '+q)
const dot=(p,q)=>p.reduce((s,v,i)=>s+v*q[i],0)
const input=(file,table)=>{
  const code=fs.readFileSync('public/repro/'+file,'utf8')
  for(const [key,value] of Object.entries(table)){
    assert.match(value,/^[0-9a-f]{64}$/)
    assert.ok(code.includes(key)&&code.includes(value),key)
  }
}
input('bepi_geometry.py',catalog.files)
input('bepi_sun.py',sun.files)
assert.equal(catalog.host,sun.host)
assert.equal(catalog.parts.length,10)
assert.equal(catalog.parts.reduce((s,p)=>s+p.vertices,0),99060)
assert.equal(catalog.parts.reduce((s,p)=>s+p.plates,0),109960)
assert.equal(readShape('shape=minus&plane=bad&cursor=NaN',catalog.parts).shape.id,'minus')
assert.equal(readShape('shape=minus&plane=bad&cursor=NaN',catalog.parts).axes,'XY')
assert.equal(readShape('shape=mosif&plane=XY&cursor=0',catalog.parts).cursor,0)
assert.equal(readShape('shape=unknown&cursor=1001',catalog.parts).cursor,604)
assert.equal(cursorFromX(171,20,341),443)
assert.equal(cursorFromX(0,20,341),0)
assert.equal(cursorFromX(372,20,341),1000)
assert.equal(sweep([[0,0,1,0,1,1,0,1],[.2,.2,.2,.8,.8,.8,.8,.2]],.5).length,2)
let worst=0
for(const shape of catalog.parts){
  assert.ok(catalog.files[shape.file])
  const views=get(shape.id)
  assert.deepEqual(views.map(p=>p.axes),shape.axes)
  assert.equal(new Set(views.map(v=>[...v.axes].sort().join(''))).size,3)
  for(const v of views){
    // Horizontal integration of the sweep is exact between successive
    // vertex X coordinates, where all edge intersections vary linearly.
    const u=span(shape,v.axes[0]),w=span(shape,v.axes[1])
    let twice=0
    const xs=new Set()
    for(const r of v.paths){
      assert(r.length>=6 && r.length%2===0)
      for(let i=0,j=r.length-2;i<r.length;j=i,i+=2){
        assert(r[i]>=u.low-1e-5 && r[i]<=u.high+1e-5)
        assert(r[i+1]>=w.low-1e-5 && r[i+1]<=w.high+1e-5)
        twice+=r[j]*r[i+1]-r[i]*r[j+1]
        xs.add(r[i])
      }
    }
    const grid=[...xs].sort((x,y)=>x-y)
    let area=0
    for(let k=1;k<grid.length;k++){
      const ranges=sweep(v.paths,(grid[k-1]+grid[k])/2)
      area+=(grid[k]-grid[k-1])*ranges.reduce((q,[lo,hi])=>q+hi-lo,0)
    }
    near(Math.abs(twice/2),area,1e-7)
    const ratio=Math.abs(area/v.area-1)
    worst=Math.max(worst,ratio)
    assert(ratio<.002 && v.area>0 && v.area<=u.length*w.length)
    for(let k=0;k<=1000;k++){
      const c=chord(v.paths,u,k)
      assert(c.length>=0&&c.length<=w.length+1e-5)
    }
  }
}
near(get('mpo-sa')[0].area,9.08700183)
near(get('mpo-sa')[1].area,.22070180)
assert.equal(sweep(get('mosif')[1].paths,0).length,2)
near(a.mpo[7][2]-a.mpo[5][2],.058)
near(a.mpo[14][2],5.1262)
assert(a.minus[3][1]>0&&catalog.parts.find(p=>p.id==='minus').high[0]<0)
near(a.points[-652124][0],13.0668)
for(const [name,rows,base] of [['MPO_SA',a.mpo,121010],['MTM_SA+X',a.plus,652010],['MTM_SA-X',a.minus,652012],['MPO_MAG_BOOM',a.mag,121030]]){
  const mat=a.frames[name]
  for(const [id,...local] of rows){
    mat.forEach((r,i)=>near(dot(r,local)+a.points[-base][i],a.points[id][i],2e-7))
  }
}
assert.deepEqual(readIncidence('day=19&beta=89.32'),{day:19,beta:89.32})
for (const b of ['88.999','91.001','84','92','1','abc','99.9']) assert.equal(readIncidence('beta='+b).beta,null)
for (const b of [89,90,91]) assert.equal(readIncidence('beta='+b).beta,b)
assert.deepEqual(readIncidence('day=32&beta=-2'),{day:18,beta:null})
assert.equal(sun.days.length,31)
let maxErr=0
for(const [i,day] of sun.days.entries()) {
  assert.equal(day.utc,'2026-08-'+String(i+1).padStart(2,'0')+'T12:00:00Z')
  near(day.lightTime*299792.458,day.distanceKm,.02)
  near(dot(day.sun,day.sun),1)
  const r=day.radiusDeg,rad=Math.PI/180
  near(Math.sin(r*rad)*day.distanceKm,695700,.0001)
  for(const wing of day.wings) {
    near(dot(wing.normal,wing.normal),1)
    near(dot(day.sun,wing.normal),Math.cos(wing.betaDeg*rad))
    if(i===17)wing.normal.forEach((component,j)=>near(component,a.frames[wing.frame][j][2]))
    const value=diskSource(wing.betaDeg,r)
    maxErr=Math.max(maxErr,Math.abs(value-wing.fraction))
    assert(Math.abs(value-wing.fraction)<1e-9)
  }
  near(diskSource(90,r),(r*rad-.5*Math.sin(2*r*rad))/(Math.PI*Math.sin(r*rad)**2))
  near(diskSource(0,r),1)
  near(diskSource(90+r,r),0)
  near(diskSource(90-r,r),pointSource(90-r))
  let last=1
  for(let j=0;j<=2000;j++){
    const b=89+j*.001
    const f=diskSource(b,r)
    assert(f>=0 && f<=last+1e-12)
    near(f-diskSource(180-b,r),Math.cos(b*rad))
    last=f
  }
}
assert.throws(()=>diskSource(100,0))
const ref=sun.days[17]
near(ref.wings[0].fraction,.003161131431)
near(pointSource(ref.wings[0].betaDeg),.00027840463)
for(const name of ['cruise','capture','separated','mio']){
 const image=sharp('public/images/plates/'+name+'.webp')
 const meta=await image.metadata()
 assert.equal(meta.width,1536);assert.equal(meta.height,1024);assert(meta.hasAlpha)
 const pixels=await image.extractChannel('alpha').raw().toBuffer()
 assert(pixels.some(p=>p===255))
 for(let i=0;i<pixels.length;i+=1)if(i<1536||i>=pixels.length-1536||[0,1535].includes(i%1536))assert.equal(pixels[i],0)
}
assert.equal(inlineTarget('#/research?view=bepi'),undefined)
assert.equal(inlineTarget('#/vehicles?model=bepicolombo&part=heatshield&assembly=separated').assembly,'separated')
assert.equal(inlineTarget('#/vehicles?model=lro&mission=extra'),undefined)
assert.equal(inlineTarget('#/intelligence?read=briefing%2Fbepi').reader.kind,'briefing')
console.log('PASS BepiColombo. 30 projections, 30030 cursor positions, 93 angles, 4 rendered plates. Worst relative outline area change',worst,'incidence error',maxErr)
