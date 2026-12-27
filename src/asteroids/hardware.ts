import { Assembly, X, Y, Z, vec, type P, type Context } from '../modelAssembly'
export { Assembly, X, Y, Z, vec, step, type P, type Context } from '../modelAssembly'
import { orxDisplayRotation } from './osirisFrames'

export const metal = '#a5afb4', white = '#edece4', ochre = '#bb9150', navy = '#233144'
export const graphite = '#333b42', gold = '#dfac53', glass = '#214e60'

// Both spacecraft use +X for the HGA and +Z for the payload deck. All builder
// dimensions are SI metres in their native bus frame. Only the part root
// changes orientation and only the primitives convert metres to display units.
export function part(c: Context, scale: number, id: string, displayOffset: P) {
  const parent = c.group(id, vec(displayOffset))
  parent.quaternion.copy(orxDisplayRotation())
  return new Assembly(c, scale, id, parent)
}

// Thin folded MLI panels. Folds and cell colours are a visual texture, never
// measurements of thermal blanket seams, wiring, or individual solar cells.
export function blanket(g: Assembly, at: P, width: P, height: P, colors: string[]) {
  const normal = vec(width).cross(vec(height)).normalize()
  const p = (u: number, v: number, d = 0): P => vec(at).addScaledVector(vec(width), u)
    .addScaledVector(vec(height), v).addScaledVector(normal, d).toArray()
  const fields: P[][][] = colors.map(() => [])
  for (let i=0; i<3; i++) for (let j=0; j<3; j++) {
    const k = i + 3*j
    const a = p(i/3, j/3), b = p((i+1)/3, j/3), c = p((i+1)/3, (j+1)/3), d = p(i/3, (j+1)/3)
    const apex = p((i+0.5+0.21*Math.cos(4*k))/3, (j+0.5+0.22*Math.sin(7*k))/3, 0.014+0.006*(k%3))
    for (const [n, edge] of [[a,b], [b,c], [c,d], [d,a]].entries()) {
      fields[(k*3+n) % colors.length].push([...edge,apex])
    }
  }
  fields.forEach((tris,i) => g.patches('MLI-folds', tris, colors[i]))
}

// Local array coordinates are XY with active normal +Z, on both spacecraft.
export function panel(g: Assembly, name: string, width: number, height: number, center: P) {
  const [x,y,z] = center
  const thickness = 0.038
  g.box(name, [width,height,thickness], center, '#b5a781')
  const w = width - 0.042, h = height - 0.042
  const face = z + thickness/2 + 0.001
  g.box('array-bus-sheet', [w, h, 0.002], [x,y,face], '#65778a')
  const rows = 14, cols = 12
  const surfaces: P[][][] = [[],[],[]]
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x0 = x + w*((i+0.022)/cols-0.5), y0 = y + h*((j+0.018)/rows-0.5)
    const x1 = x0 + w*0.956/cols, y1 = y0 + h*0.964/rows
    const a = face + 0.0015
    surfaces[(Math.floor(i/3)+Math.floor(j/7)+Math.floor(i/6))%3]
      .push([[x0,y0,a],[x1,y0,a],[x1,y1,a],[x0,y1,a]])
  }
  surfaces.forEach((patches,i) => g.patches('pv-cell-field', patches, ['#18396b','#244679','#2b5083'][i]))
  g.box('array-collector', [0.009,h,0.003], [x,y,face + 0.002], '#a3a894')
  for (const sign of [-1,1]) {
    g.box('array-back-rail', [0.02,h,0.016], [x+sign*w*0.35,y,z-0.026], '#8b8577')
    g.box('array-back-rail', [w,0.02,0.016], [x,y+sign*h*0.35,z-0.026], '#8b8577')
  }
}

/** Parabolic dish made of a curved shell, a rolled rim, a feed and support.
 * pos specifies the vertex. The mounting structure and focal ratio are
 * illustrative, independent of the published diameter and boresight.
 */
export function reflector(g: Assembly, at: P, axis: P, radius: number, depth: number,
  feedDistance: number, tone: string, tripod = false) {
  const dish = g.joint('HGA-axis', at)
  dish.root.quaternion.setFromUnitVectors(vec(X), vec(axis).normalize())
  const parabola: [number,number][] = Array.from({length: 15}, (_,i) => {
    const u = 0.06 + 0.94*i/14
    return [radius*u,depth*u*u]
  })
  dish.lathe('HGA-reflector', parabola, [0,0,0], X, tone, true, 64)
  dish.lathe('HGA-backing', parabola.map(([r,z])=>[r,z-0.018]), [0,0,0], X, '#897b59', true, 64)
  dish.lathe('HGA-edge', [[radius-0.012, depth+0.005],[radius,depth+0.005],
    [radius,depth-0.025],[radius-0.012,depth-0.025]], [0,0,0], X, graphite, true, 64)
  if (tripod) {
    for (let i=0; i<3; i++) {
      const a = Math.PI*i*2/3
      const p: P = [depth*0.64,radius*0.8*Math.cos(a),radius*0.8*Math.sin(a)]
      dish.tube('HGA-pad',0.036,0.024,p,X,ochre)
      dish.strut(i ? 'HGA-strut' : 'HGA-waveguide',p,[feedDistance-0.046,0,0],
        i ? 0.009 : 0.016,i ? graphite : '#8c8474',false)
    }
    dish.tube('HGA-vertex',0.061,0.025,[0,0,0],X,graphite)
  } else {
    dish.tube('HGA-waveguide', radius*0.063, feedDistance+0.04,
      [feedDistance*0.5-0.02,0,0], X, '#a49771', radius*0.022, false)
  }
  dish.tube('HGA-feed', radius*0.089, 0.085, [feedDistance-0.0425,0,0], X, white, radius*0.049, false)
}
