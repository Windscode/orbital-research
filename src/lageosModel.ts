import * as THREE from 'three'
import type { ModelBuilderContext } from './modelTypes'
import {
  deg,
  reflector,
  reflectorSites,
  normals,
  ridgeAzimuth,
  rimPoint,
} from './optics/geometry'

// Model X,Y,Z correspond to the report's x,z,−y. East and north on the
// tangent plane determine the orientation even at the poles (longitude 0).
export function lageosLayout() {
  return reflectorSites.map((site) => {
    const az = site.longitude * deg,
      lat = site.latitude * deg
    const direction = new THREE.Vector3(
      Math.cos(lat) * Math.cos(az),
      Math.sin(lat),
      -Math.cos(lat) * Math.sin(az),
    )
    const east = new THREE.Vector3(-Math.sin(az), 0, -Math.cos(az))
    return { ...site, direction, east, north: direction.clone().cross(east) }
  })
}

const R = reflector.sphere
const steps = 30
const tau = 2 * Math.PI

type V = THREE.Vector3
class Surface {
  private positions: number[] = []
  private indices: number[] = []
  vertex(point: V) {
    this.positions.push(point.x, point.y, point.z)
    return this.positions.length / 3 - 1
  }
  triangle(a: number, b: number, c: number) {
    this.indices.push(a, b, c)
  }
  strip(outer: number[], inner: number[]) {
    outer.forEach((a, i) => {
      const j = (i + 1) % outer.length
      this.triangle(a, outer[j], inner[i])
      this.triangle(inner[i], outer[j], inner[j])
    })
  }
  geometry() {
    const g = new THREE.BufferGeometry()
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(this.positions, 3),
    )
    g.setIndex(this.indices)
    g.computeVertexNormals()
    return g
  }
}

// Gnomonic Voronoi cells. Clip a patch to the bisector of each neighbouring
// pair; their common boundary lies in the same plane on both patches. This
// makes actual recesses instead of drawing 426 discs through a solid sphere.
function boundary(n: V, sites: ReturnType<typeof lageosLayout>) {
  const a = new THREE.Vector3(
    0,
    Math.abs(n.y) < 0.95 ? 1 : 0,
    Math.abs(n.y) < 0.95 ? 0 : 1,
  )
    .cross(n)
    .normalize()
  const b = n.clone().cross(a)
  let polygon = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([x, y]) =>
    n
      .clone()
      .addScaledVector(a, x * 0.25)
      .addScaledVector(b, y * 0.25),
  )
  for (const { direction } of sites) {
    if (direction === n || direction.dot(n) < 0.92) continue
    const cut = n.clone().sub(direction),
      clipped: V[] = []
    polygon.forEach((p, i) => {
      const q = polygon[(i + 1) % polygon.length]
      const dp = cut.dot(p),
        dq = cut.dot(q)
      if (dp >= 0) clipped.push(p)
      if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0))
        clipped.push(p.clone().lerp(q, dp / (dp - dq)))
    })
    polygon = clipped
  }
  // Co-circular rows can produce the same vertex twice.
  const vertices = polygon.filter(
    (p, i) => p.distanceToSquared(polygon[(i + 1) % polygon.length]) > 1e-12,
  )
  return vertices
    .flatMap((p, i) => {
      const q = vertices[(i + 1) % vertices.length]
      return [p, p.clone().lerp(q, 1 / 3), p.clone().lerp(q, 2 / 3)]
    })
    .map((p) => p.normalize())
}

// The spherical patches have unequal numbers of edge vertices. Merge their
// angular sequences with the regular bore polygon to keep the rim circular.
// The next triangle advances whichever boundary has the next smaller angle.
function surround(surface: Surface, outline: V[], hole: V[], ref: V, up: V) {
  const phase = (p: V) => Math.atan2(p.dot(up), p.dot(ref))
  const sorted = outline
    .map((p) => ({ i: surface.vertex(p), a: (phase(p) + tau) % tau }))
    .sort((p, q) => p.a - q.a)
  const loop = hole.map((p) => surface.vertex(p))
  const m = sorted.length,
    n = loop.length
  // Starting with the closest pair of points to 0° and comparing angular
  // midpoints keeps the inner loop tangent to the patch even at narrow gaps.
  let i = sorted[m - 1].a + sorted[0].a > tau ? m - 1 : 0,
    j = 0
  const start = i
  const angle = (k: number) =>
    sorted[k % m].a + (Math.floor(k / m) - (start ? 1 : 0)) * tau
  while (i < start + m || j < n) {
    const outer = sorted[i % m].i,
      inner = loop[j % n]
    if (
      j === n ||
      (i < start + m && angle(i + 1) + angle(i) < (tau * (2 * j + 1)) / n)
    ) {
      surface.triangle(outer, sorted[++i % m].i, inner)
    } else {
      surface.triangle(inner, outer, loop[++j % n])
    }
  }
}

// A closed axial bore through the brass core, separate from the stud.
// All unquoted clearances, bevels and seat details are schematic.
function lathe(path: [number, number][], segments = 96) {
  const points = path.map(([r, y]) => new THREE.Vector2(r / R, y / R))
  const geometry = new THREE.LatheGeometry(points, segments)
  return geometry
}

function chambers() {
  return {
    skin: new Surface(),
    counterbore: new Surface(),
    seat: new Surface(),
    retainer: new Surface(),
    sockets: new Surface(),
  }
}
function prismSurfaces() {
  return {
    front: [new Surface(), new Surface(), new Surface()],
    side: new Surface(),
    back: [new Surface(), new Surface(), new Surface()],
  }
}

export function buildLageos({
  vehicle,
  group,
  mesh,
  cylinder,
}: ModelBuilderContext) {
  if (vehicle.id !== 'lageos-1') return false
  const sites = lageosLayout()
  const ge = group('infrared', new THREE.Vector3(1.25, 0.5, 0.55))
  const { radius, entrance, height, counterbore, depth } = reflector
  const edge = Math.sqrt(R * R - counterbore * counterbore),
    bottom = edge - depth
  function mount(
    g: THREE.Group,
    surface: Surface,
    color: string,
    name: string,
    metal: number,
    rough: number,
  ) {
    const part = mesh(g, surface.geometry(), color, undefined, true)
    part.name = name
    const material = part.material as THREE.MeshStandardMaterial
    material.metalness = metal
    material.roughness = rough
  }
  for (const side of [1, -1]) {
    const id = side === 1 ? 'north' : 'south'
    const shell = group(id, new THREE.Vector3(0, side * 1.05, 0))
    const glass = group(id + '-optics', new THREE.Vector3(0, side * 1.45, 0))
    const { skin, counterbore: sleeve, seat, retainer, sockets } = chambers()
    const silica = prismSurfaces(),
      germanium = prismSurfaces()
    const equator: V[] = []
    for (const {
      direction: n,
      east,
      north,
      infrared,
      alpha,
      ring,
    } of sites.filter((s) => s.side === side)) {
      const outline = boundary(n, sites)
      if (ring === 1)
        equator.push(...outline.filter((p) => Math.abs(p.y) < 1e-8))
      const radial = (az: number) =>
        east
          .clone()
          .multiplyScalar(Math.cos(az))
          .addScaledVector(north, Math.sin(az))
      const start = ridgeAzimuth(0, alpha)
      const phases = Array.from(
        { length: steps },
        (_, i) => start + (tau * i) / steps,
      )
      const basis = phases.map(radial)
      const point = (v: V, r: number, h: number) =>
        n
          .clone()
          .multiplyScalar(h / R)
          .addScaledVector(v, r / R)
      const circle = (r: number, h: number) => basis.map((v) => point(v, r, h))
      const loop = (s: Surface, r: number, h: number) =>
        circle(r, h).map((p) => s.vertex(p))
      surround(
        skin,
        outline,
        circle(counterbore, edge),
        basis[0],
        radial(start + Math.PI / 2),
      )
      sleeve.strip(
        loop(sleeve, counterbore, edge),
        loop(sleeve, counterbore, bottom),
      )
      seat.strip(loop(seat, counterbore, bottom), loop(seat, 19.6, bottom))
      sockets.strip(loop(sockets, 19.6, bottom), loop(sockets, 19.6, 267.4))
      const lip = loop(retainer, 23.2, 298.38),
        inner = loop(retainer, 19.43, 298.38)
      const outerBase = loop(retainer, 23.2, bottom + 0.18),
        innerBase = loop(retainer, 19.43, bottom + 0.18)
      retainer.strip(lip, inner)
      retainer.strip(outerBase, lip)
      retainer.strip(inner, innerBase)
      retainer.strip(innerBase, outerBase)
      // Recess floor. The reported bore depth is for the mounting rings
      // only. The deeper blind seat is illustrative, clear of the vertex.
      const floor = loop(seat, 19.6, 267.4)
      const center = seat.vertex(n.clone().multiplyScalar(267.4 / R))
      floor.forEach((a, i) => seat.triangle(center, a, floor[(i + 1) % steps]))

      const optic = infrared ? germanium : silica
      const planes = normals(infrared ? 0 : 1.25, alpha)
      const front = circle(radius, entrance)
      const back = phases.map((a, i) =>
        point(basis[i], radius, entrance - height + rimPoint(a, planes)[2]),
      )
      optic.side.strip(
        back.map((p) => optic.side.vertex(p)),
        front.map((p) => optic.side.vertex(p)),
      )
      // Use separate vertices along the three real edges to preserve the
      // planar normals. Entrance colours indicate sectors, not reflectance.
      for (let j = 0; j < 3; j++) {
        const f = optic.front[j],
          b = optic.back[j]
        const fc = f.vertex(n.clone().multiplyScalar(entrance / R))
        const bc = b.vertex(n.clone().multiplyScalar((entrance - height) / R))
        const k = (j * steps) / 3
        let fp = f.vertex(front[k]),
          bp = b.vertex(back[k])
        for (let a = 1; a <= steps / 3; a++) {
          const index = (k + a) % steps
          const fn = f.vertex(front[index]),
            bn = b.vertex(back[index])
          f.triangle(fc, fp, fn)
          b.triangle(bc, bn, bp)
          fp = fn
          bp = bn
        }
      }
    }
    mount(shell, skin, '#c7ced2', 'aluminium-shell-' + id, 0.64, 0.4)
    mount(shell, sleeve, '#444d55', 'bore-' + id, 0.48, 0.45)
    mount(shell, retainer, '#b2b7b8', 'retainer-' + id, 0.72, 0.39)
    mount(shell, sockets, '#666b72', 'socket-' + id, 0.54, 0.42)
    mount(shell, seat, '#4e5961', 'seat-' + id, 0.45, 0.47)
    for (const [g, optics, name] of [
      [glass, silica, 'silica'],
      [ge, germanium, 'ge'],
    ] as const) {
      const isGe = g === ge
      const prefix = name + '-' + id
      mount(
        g,
        optics.side,
        isGe ? '#372d25' : '#79939b',
        prefix + '-edge',
        0.35,
        0.27,
      )
      optics.front.forEach((s, i) =>
        mount(
          g,
          s,
          isGe ? '#251d19' : ['#263542', '#8faab3', '#506375'][i],
          prefix + '-face-' + i,
          0.38,
          0.22,
        ),
      )
      optics.back.forEach((s, i) =>
        mount(
          g,
          s,
          isGe ? '#463634' : ['#678189', '#aac2c7', '#385b69'][i],
          prefix + '-plane-' + i,
          0.51,
          0.21,
        ),
      )
    }

    // Join to the actual equator vertices. A stepped blind socket replaces
    // the former placeholder solid cylinder occupying the brass core.
    const seam = new Surface()
    const points = equator
      .sort((a, b) => side * (Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x)))
      .filter(
        (v, i, arr) => v.distanceToSquared(arr[(i + 1) % arr.length]) > 1e-12,
      )
    const path: [number, number][] = [
      [R, 0],
      [163, 0],
      [163, 6],
      [159.8, 6],
      [159.8, 139],
      [10.1, 139],
      [10.1, 231],
      [20.25, 231],
      [20.25, 250],
    ]
    const profile = (r: number, y: number) =>
      points.map((p) =>
        seam.vertex(
          p
            .clone()
            .multiplyScalar(r / R)
            .setY((side * y) / R),
        ),
      )
    for (let i = 1; i < path.length; i++) {
      seam.strip(profile(...path[i - 1]), profile(...path[i]))
    }
    const cap = seam.vertex(new THREE.Vector3(0, (side * 250) / R, 0)),
      loop = profile(20.25, 250)
    loop.forEach((p, i) => seam.triangle(cap, p, loop[(i + 1) % loop.length]))
    mount(shell, seam, '#adb4ba', 'core-socket-' + id, 0.57, 0.47)
  }
  const core = group('core', new THREE.Vector3())
  const section: [number, number][] = [
    [9.85, -137.5],
    [11, -137.5],
    [156.9, -137.5],
    [158.8, -135.6],
    [158.8, -6.2],
    [160.6, -5.8],
    [162, -4.8],
    [162, 4.8],
    [160.6, 5.8],
    [158.8, 6.2],
    [158.8, 135.6],
    [156.9, 137.5],
    [11, 137.5],
    [9.85, 137.5],
    [9.85, -137.5],
  ]
  mesh(core, lathe(section), '#ce9650').name = 'brass-core'
  const stud = group('stud', new THREE.Vector3(0.84, 0, 0))
  cylinder(stud, 9.525 / R, 472 / R, [0, 0, 0], '#b38040').name = 'axis-stud'
  for (const y of [-240, 240])
    cylinder(stud, 18.6 / R, 8 / R, [0, y / R, 0], '#9b6b36').name =
      'end-fastener'
  return true
}
