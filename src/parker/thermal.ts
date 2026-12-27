import * as THREE from 'three'
import type { Point3 } from '../modelTypes'
import { black, copper, deg, foil, gold, graphite, pale, radial, steel, type Hardware } from './hardware'
import { setParkerConfiguration, wingHinge } from './pose'

// Sun is display +Y. Recover the flats, chamfers and short arcs from the
// NASA educational asset. Jones et al., Table 1 gives the optical plate area.
const rim = [
  [0, 1.164], [.202, 1.146], [.398, 1.093], [.806, .945], [1.126, .626],
  [1.126, -.626], [.806, -.945], [.398, -1.093], [.202, -1.146], [0, -1.164],
  [-.202, -1.146], [-.398, -1.093], [-.806, -.945], [-1.126, -.626],
  [-1.126, .626], [-.806, .945], [-.398, 1.093], [-.202, 1.146],
]
const rimArea = rim.reduce((sum, [x, z], i) => {
  const [a, b] = rim[(i + 1) % rim.length]
  return sum + (z * a - x * b) / 2
}, 0)
const scale = Math.sqrt(4.474 / rimArea)
const sunFace = 1.47, back = sunFace - .115
const flat = 1.126 * scale

export function protection({part, shape, facets, tube, block, rod}: Hardware) {
  const tps = part('heatshield', [0, 1.12, 0])
  function contour(y: number, s: number): Point3[] {
    return rim.map(([x, z]) => [s * x * scale, y, s * z * scale])
  }
  // Two surfaces and a bevelled edge describe one envelope. No assumed
  // structural thicknesses for the core, coating or C-C face sheets.
  for (const [name, y, s, color] of [
    ['TPS-white', sunFace, 1, '#f6f4ea'], ['TPS-aft', back, .983, graphite],
  ] as const) {
    const geom = new THREE.BufferGeometry()
    const pts = contour(y, s)
    const v = pts.flatMap((p, i) => [0, y, 0, ...p, ...pts[(i + 1) % pts.length]])
    geom.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
    if (y === back) {
      const ids = pts.flatMap((_, i) => [3*i, 3*i+2, 3*i+1])
      geom.setIndex(ids)
    }
    geom.computeVertexNormals()
    shape(tps, name, geom, color, [0,0,0])
  }
  const side = (name: string, a: Point3[], b: Point3[], color: string) => {
    facets(tps, name, a.map((p, i) => {
      const j = (i + 1) % a.length
      return [p, b[i], b[j], a[j]]
    }), color)
  }
  const bevel = contour(sunFace - .009, 1)
  side('TPS-lip', contour(sunFace, 1), bevel, pale)
  side('TPS-edge', bevel, contour(back + .008, .986), '#444a50')
  side('TPS-return', contour(back + .008, .986), contour(back, .983), black)

  const truss = part('truss', [-.78, .6, -.48])
  // The six thermal contacts are distinct from the four radiator banks.
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3
    const hub = radial(a, .928, 1.238)
    tube(truss, 'TPS-pad-' + i, .037, .03, radial(a,.928,back-.015), graphite, true, .054)
    tube(truss, 'TPS-isolator', .017, .087, radial(a,.928,1.2815), gold)
    tube(truss, 'TPS-seat', .056, .046, hub, foil, true, .042, 8)
    rod(truss, 'upper-frame', hub, radial(a + Math.PI / 3,.928,1.238), .026, foil)
    rod(truss, 'lower-frame', radial(a,.55,.032), radial(a + Math.PI / 3,.55,.032), .026, steel)
    for (const sign of [-1,1]) {
      const p = radial(a + sign * .25,.496,.038)
      rod(truss, 'wrapped-strut', p, hub, .026, foil)
      const ribs = [.09,.52,.89]
      const point = (t:number):Point3 => [p[0]*(1-t)+t*hub[0], p[1]*(1-t)+t*hub[1], p[2]*(1-t)+t*hub[2]]
      for (const f of ribs) rod(truss, 'wrap-joint', point(f), point(f+.014), .028, steel)
    }
  }
  // Approximate the reflective barrier blanket surveyed inside the SACS.
  const blanket = tube(truss, 'barrier-blanket', .465, 1.164, [0,.637,0], '#abb1b6', true, .777, 6)
  blanket.rotation.y = Math.PI / 6
  const bank = part('radiators', [.91,.39,-.58])
  for (let k = 0; k < 4; k++) {
    const side = k % 2 ? -1 : 1
    const az = (j: number) => (side * (5.1 + 6.82*j) + (k>=2 ? 180 : 0)) * deg
    const header = (j: number, top: boolean) =>
      radial(az(j), top ? 1.052 : .658, top ? 1.198 : .094)
    for (let i = 0; i < 9; i++) {
      const a = az(i)
      const low = radial(a,.68,.087), high = radial(a,1.075,1.205)
      const edge = (p: Point3, x: number, dr: number): Point3 =>
        [p[0] + x * Math.cos(a) + dr * Math.sin(a), p[1], p[2] - x * Math.sin(a) + dr * Math.cos(a)]
      const sheet = (dr: number) =>
        [edge(low,-.036,dr),edge(low,.036,dr),edge(high,.056,dr),edge(high,-.056,dr)]
      const f = sheet(0), b = sheet(-.011)
      const sides = f.map((p,j) => [p,b[j],b[(j+1)%4],f[(j+1)%4]])
      facets(bank,'SACS-'+k+'-fin-'+i,[f,[...b].reverse(),...sides], i%2 ? '#202631' : '#252d38')
      rod(bank,'SACS-riser', header(i,false), header(i,true), .008, steel)
      if (i) for (const end of [true,false])
        rod(bank,'SACS-header',header(i-1,end),header(i,end),.012,foil)
    }
    rod(bank,'SACS-return',header(8,false),radial(az(8),.47,.017),.012,copper)
    rod(bank,'SACS-feed',header(0,false),radial(az(0),.46,.017),.012,steel)
    const clamp = block(bank,'SACS-bracket',[.104,.046,.06],radial(az(4),1.038,1.216),steel)
    clamp.rotation.y = az(4)
  }
}

export function arrays({part, tube, rod, block, facets}: Hardware) {
  const solar = part('solar', [1.21,-.13,.42])
  const width = .69, arm = .535
  const primary = .601 / width, secondary = .175 / width
  for (const sign of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.name = wingHinge(sign)
    pivot.userData.partId = solar.name
    pivot.position.set(sign*(flat-.534),sunFace-1.48783,-.062)
    solar.add(pivot)
    const prefix = sign > 0 ? 'plus-' : 'minus-'
    block(solar,'SADA-mount',[.092,.098,.19],[sign*.545,pivot.position.y,-.062],steel)
    tube(pivot,'SADA-axis',.048,.235,[0,0,0],foil).rotation.x = Math.PI/2
    for (const z of [-1,1]) {
      rod(pivot,'wing-yoke',[0,0,z*.091],[sign*arm,-.01,z*.122],.022,graphite)
      rod(pivot,'water-line',[0,-.02,z*.055],[sign*arm,-.018,z*.07],.009,copper)
      tube(pivot,'SADA-stop',.034,.037,[0,0,z*.13],gold).rotation.x = Math.PI/2
    }
    rod(pivot,'wing-crossbar',[sign*.11,0,-.09],[sign*.414,0,.115],.01,steel)
    // Track all coating, plate, cell and pipe coordinates under the same
    // hinge. The outer part is a fixed bend, not a second active motor.
    function leaf(name: string, len: number, start: number, cant: number, cols: number) {
      const frame = new THREE.Group()
      frame.userData.partId = solar.name
      frame.name = prefix + name
      frame.position.x = sign * start
      frame.rotation.z = sign * cant * deg
      pivot.add(frame)
      const mid = sign * len * .5
      block(frame,prefix+name+'-plate',[len,.015,width],[mid,-.0075,0],foil)
      block(frame,prefix+name+'-substrate',[len-.013,.0018,width-.012],[mid,.0009,0],steel)
      const cells:Point3[][] = [], ribs:Point3[][] = []
      const rows = 18, dx = (len-.015)/cols, dz = (width-.016)/rows
      // The grid is a visual convention, not a circuit drawing or cell count.
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const x = sign*(.0075 + dx*(i+.5)), z = (j+.5-rows/2)*dz
        const w = dx/2-.0011, h = dz/2-.00091
        cells.push([[x-w,.002,z-h],[x-w,.002,z+h],[x+w,.002,z+h],[x+w,.002,z-h]])
        ribs.push([[x-.00025,.0021,z-h],[x-.00025,.0021,z+h],[x+.00025,.0021,z+h],[x+.00025,.0021,z-h]])
      }
      facets(frame,prefix+name+'-cells',cells,cant ? '#2c4367' : '#193455')
      facets(frame,prefix+name+'-contacts',ribs,'#ac9c80')
      for (const z of [-.311,-.124,.124,.311])
        block(frame,prefix+name+'-backing',[len-.005,.009,.012],[mid,-.0195,z],steel)
      for (const z of [-.07,.07])
        rod(frame,prefix+name+'-manifold',[0,-.018,z],[sign*len,-.018,z],.006,foil)
    }
    leaf('primary',primary,arm,0,15)
    leaf('secondary',secondary,arm+primary,7.4,5)
  }
  setParkerConfiguration(solar,'encounter')
}
