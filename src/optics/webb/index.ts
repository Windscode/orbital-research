import {
  webbFields, webbParaxial, webbSegments, arcsecToRad, type XY, type XYZ,
} from './reference'
import { traceWebb, webbPupilAt, type WebbStatus } from './trace'

export * from './reference'
export * from './trace'
export * from './area'

/** A rectangular raster of the *projected entrance* only. 0 = no segment,
 * 1 = projected obstruction, 2 = clear. The origin of row 0 is at negative
 * V3. Cells include the empty exterior of the primary. These counts never
 * include a second, field-dependent vignette or any optical transmission. */
export function webbPupilGrid(resolution=256){
  if(!Number.isSafeInteger(resolution) || resolution<1 || resolution>2048)
    throw new RangeError('入瞳采样每边需要 1 至 2048 个格点。')
  const half=3.3, stepM=2*half/resolution
  const counts={gap:0,strut:0,clear:0}
  const cells=new Uint8Array(resolution*resolution)
  const coord=(i:number)=>stepM*(i+.5)-half
  for(let j=0;j<resolution;j++){
    const y=coord(j)
    for(let i=0;i<resolution;i++){
      const {segment,obstruction}=webbPupilAt([coord(i),y])
      const k=j*resolution+i
      if(!segment)counts.gap++
      else if(obstruction){counts.strut++;cells[k]=1}
      else{counts.clear++;cells[k]=2}
    }
  }
  return {resolution,stepM,minimumM:-half,cells,counts,
    projectedM2:counts.clear*stepM**2,obstructedM2:counts.strut*stepM**2}
}
let defaultGrid: ReturnType<typeof webbPupilGrid> | undefined

/** Equal point weights for two reference rays on each of 18 segments.
 * Four segment centres are in the strut projection. This is why the
 * checks deliberately sample at ±0.22 m. These rays represent no area. */
export function sampleWebb(field:XY=webbFields.A5.ref){
  const rays=webbSegments.flatMap(s=>[-.22,.22].map(dx=>
    traceWebb({point:[s.center[0]+dx,s.center[1]],field})))
  const counts:Record<WebbStatus,number>={gap:0,strut:0,miss:0,pass:0}
  const sum=[0,0,0]
  for(const ray of rays){
    counts[ray.status]++
    if(ray.exit)ray.exit.forEach((v,i)=>sum[i]+=v)
  }
  const centroid: XYZ|null=counts.pass ?
    [sum[0]/counts.pass,sum[1]/counts.pass,sum[2]/counts.pass] : null
  // The support projection does not change with field in this model.
  defaultGrid??=webbPupilGrid()
  return {field,rays,counts,centroid,grid:defaultGrid}
}

/** Differential response on the chosen plane, compared with the Table 2
 * nominal small-angle EFL. Only comparable if all reference rays pass in
 * both directions. Use a stable great-circle arc even for close points. */
export function webbPlateCheck(a:XY=webbFields.A5.ref,b:XY=webbFields.B5.ref){
  const first=sampleWebb(a),last=sampleWebb(b)
  if(!first.centroid||!last.centroid||
     first.counts.pass!==first.rays.length||last.counts.pass!==last.rays.length)
    return null
  const [x1,y1]=first.centroid,[x2,y2]=last.centroid
  const u=a[1]*arcsecToRad,v=b[1]*arcsecToRad
  const h=Math.sin((u-v)/2)**2+
    Math.cos(u)*Math.cos(v)*Math.sin((a[0]-b[0])*arcsecToRad/2)**2
  const separationArcsec=2*Math.asin(Math.sqrt(Math.min(1,h)))/arcsecToRad
  if(separationArcsec===0)return null
  const distanceMm=1000*Math.hypot(x2-x1,y2-y1)
  const sectionMmPerArcsec=distanceMm/separationArcsec
  const nominalMmPerArcsec=webbParaxial.nominalMmPerArcsec
  return {separationArcsec,distanceMm,sectionMmPerArcsec,nominalMmPerArcsec,
    fractionalDifference:sectionMmPerArcsec/nominalMmPerArcsec-1}
}
