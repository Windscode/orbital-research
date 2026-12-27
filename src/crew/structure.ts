import * as THREE from 'three'
import { Assembly, vec, type P, type Context } from '../modelAssembly'

export const sides = [-1, 1] as const
export const silver = '#bdc6cb', white = '#efece5', alloy = '#98a6ae', iron = '#505861'
export const carbon = '#27282c', glass = '#1b3647', bronze = '#96744c'

export function section(c: Context, scale: number, id: string, offset: P) {
  return new Assembly(c, scale, id, c.group(id, vec(offset)))
}

export function range(a: number, b: number, n: number) {
  return Array.from({length:n+1}, (_,i)=>a + (b-a)*i/n)
}

/** The two parameters follow stations and the local cross section. Separate
 * patches deliberately break smoothing at hinges, glazing and panel edges. */
export function skin(part: Assembly, name: string, us: number[], vs: number[],
  point: (u:number, v:number)=>P, color: string, shell = true) {
  const points: number[] = [], indices: number[] = []
  for (const [i,u] of us.entries()) for (const [j,v] of vs.entries()) {
    points.push(...point(u,v).map(x=>x * part.scale))
    if (!i || !j) continue
    const end = i*vs.length+j, start = end-vs.length-1
    indices.push(start,end-1,end, start,end,start+1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(points,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return part.mesh(name,g,[0,0,0],color,shell)
}

/** Interpolate a value in a monotone list of station offsets. */
export function at(table: number[][], u: number, col: number) {
  const i = table.findIndex(row=>u <= row[0])
  if (i < 0) return table[table.length-1][col]
  if (!i) return table[0][col]
  const a = table[i-1], b = table[i]
  return a[col] + (b[col]-a[col])*(u-a[0])/(b[0]-a[0])
}

/** Aperture is at h=0, positive h points out of the engine. Use two
 * surfaces and a lip so that the inside of a bell stays hollow. */
export function nozzle(g: Assembly, name: string, exit: P, axis: P, r: number, length: number,
  tone: string, n=24, ribs=0) {
  const curve: [number,number][] = [[0.26,-1],[0.23,-0.90],[0.34,-0.73],
    [0.53,-0.56],[0.73,-0.35],[0.91,-0.13],[1,0]]
  const profile: [number,number][] = curve.map(([x,y])=>[r*x,length*y])
  g.lathe(name,profile,exit,axis,tone,true,n)
  const inner: [number,number][] = profile.map(([x,y])=>[0.96*x,y])
  inner.push([r,0])
  g.lathe(name+'-lining',inner,exit,axis,'#28262a',true,n)
  const dir = vec(axis).normalize()
  const local = (h:number):P=>vec(exit).addScaledVector(dir,h).toArray()
  g.tube(name+'-throat',r*0.26,length*0.11,local(-length*1.045),axis,iron,r*0.26,false,n)
  const beads: [number,number][] = []
  for (let j=0;j<ribs;j++) {
    const y = -length*(0.03+0.68*j/ribs)
    const radius = at(curve.map(([rr,hh])=>[hh,rr]),y/length,1)*r
    beads.push([radius-0.012*r,y-0.022*r],[radius+0.024*r,y-0.022*r],
      [radius+0.042*r,y],[radius+0.042*r,y+0.017*r],[radius-0.012*r,y+0.017*r])
    // Between two reinforcing hoops the profile runs inside the bell wall.
  }
  if (ribs) g.lathe(name+'-hoops', beads, exit, axis, alloy, true, n)
}
