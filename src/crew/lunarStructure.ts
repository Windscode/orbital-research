import type { Assembly, Context, P } from '../modelAssembly'
import { section } from './structure'

// LM station drawings use inches. One assembly unit = 1 in, converted to
// metres and then display units here. Ground on the nominal pad plane.
// Display (+x,+y,+z) = (-YE,+XE-72.85,+ZE). The ladder is on +ZE.
export const station = (x:number, xe:number, z:number):P => [x,xe-72.85,z]
export function lunarPart(c: Context, id:string, offset:P) {
  return section(c,0.68*0.0254,id,offset)
}

// Right-handed quarter turns about the ascent axis, starting at +ZE.
export function radial(i:number, r:number, xe:number, t=0) {
  const axis = [0,1,0,-1,0]
  return station(axis[i]*r+axis[i+1]*t,xe,axis[i+1]*r-axis[i]*t)
}

// Keep the facets sharp across panel joints.
export function panels(a: Assembly, name:string, rings:P[][], colors:string[], end?:string) {
  const byColor:P[][][]=colors.map(()=>[])
  for(let k=1;k<rings.length;k++){
    const lo=rings[k-1],hi=rings[k]
    for(let j=0;j<lo.length;j++){
      const next=(j+1)%lo.length
      byColor[j%colors.length].push([lo[j],hi[j],hi[next],lo[next]])
    }
  }
  byColor.forEach((p,j)=>a.patches(name,p,colors[j]))
  if(end) a.patches(name+'-end',[rings[0],rings[rings.length-1]],end)
}

export function edge(a: Assembly, name:string, contour:P[], r:number, color:string) {
  contour.forEach((p,i)=>a.strut(name,p,contour[(i+1)%contour.length],r,color))
}

export const graphite='#303035', ivory='#e2e0d6', pewter='#9c9d97', gold='#ce9043', darkGold='#8f5229'
