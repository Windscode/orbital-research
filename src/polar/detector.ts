import * as T from 'three'
import type { ModelBuilderContext, Point3 } from '../modelTypes'

// Local dimensions in millimetres, +Z towards the front aperture.
// Produit et al. (2018) Fig. 2 and §§5.2–5.6, arXiv:1709.07191.
// The machined rod profile and optical pad thickness are specified. The
// footprints here use the cathode dimension as pitch, and the support grids,
// board spacing, module-to-module pitch and colours are interpretations.
class Profile {
  xyz: number[] = []
  faces: number[] = []
  quad(a: Point3, b: Point3, c: Point3, d: Point3) {
    const n = this.xyz.length / 3
    this.xyz.push(...a, ...b, ...c, ...d)
    this.faces.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  solid(x: number, y: number, stations: [number, number, number][]) {
    let last: Point3[] | undefined
    for (const [z, width, height] of stations) {
      const u = width * 0.5,
        v = height * 0.5
      const ring: Point3[] = [
        [x - u, y - v, z],
        [x + u, y - v, z],
        [x + u, y + v, z],
        [x - u, y + v, z],
      ]
      if (!last) this.quad(ring[3], ring[2], ring[1], ring[0])
      else
        for (let i = 0; i < 4; i++)
          this.quad(last[i], last[(i + 1) % 4], ring[(i + 1) % 4], ring[i])
      last = ring
    }
    this.quad(last![0], last![1], last![2], last![3])
  }
  rect(x: number, y: number, z: number, w: number, h: number, d: number) {
    this.solid(x, y, [
      [z - d / 2, w, h],
      [z + d / 2, w, h],
    ])
  }
  geometry() {
    const result = new T.BufferGeometry()
    result.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        this.xyz.map((n) => n / 1000),
        3,
      ),
    )
    result.setIndex(this.faces)
    result.computeVertexNormals()
    return result
  }
}

function moduleParts() {
  const bars = new Profile(),
    grid = new Profile(),
    boards = new Profile(),
    caps = new Profile(),
    supports = new Profile()
  const step = 6.08
  for (let j = 0; j < 64; j++) {
    const x = ((j % 8) - 3.5) * step,
      y = (Math.floor(j / 8) - 3.5) * step
    bars.solid(x, y, [
      [-88, 5, 5],
      [-84, 5.8, 5.8],
      [84, 5.8, 5.8],
      [88, 5, 5],
    ])
  }
  // Thin opaque webs at the tapered ends. Leave the 64 apertures clear.
  const rim = (53 - 8 * step) / 2
  for (const sign of [-1, 1]) {
    grid.rect(sign * (26.5 - rim / 2), 0, 0, rim, 53, 2.4)
    grid.rect(0, sign * (26.5 - rim / 2), 0, 8 * step, rim, 2.4)
    for (const side of [-1, 1]) {
      supports.rect(sign * 22.4, side * 22.4, 226, 2.4, 2.4, 48)
    }
  }
  for (let i = -3; i <= 3; i++) {
    grid.rect(i * step, 0, 0, 0.32, 8 * step, 2.4)
    for (let j = 0; j < 8; j++) {
      const inset = j === 0 || j === 7 ? 0.08 : 0
      grid.rect(
        (j - 3.5) * step + Math.sign(j - 3.5) * inset,
        i * step,
        0,
        step - 0.32 + inset * 2,
        0.32,
        2.4,
      )
    }
  }
  for (let j = 0; j < 3; j++) {
    const z = 210 + 15 * j
    boards.rect(0, 0, z, 49, 49, 1.4)
    for (const a of [-1, 1]) {
      caps.rect(9 * a, 0, z + 2.2, 13, 24, 3)
      for (let i = -3; i <= 3; i++) {
        caps.rect(5 * i, a * 18, z + 1.53, 2.1, 3.8, 1.66)
      }
    }
  }
  return {
    bars: bars.geometry(),
    grid: grid.geometry(),
    boards: boards.geometry(),
    caps: caps.geometry(),
    supports: supports.geometry(),
  }
}

export function detectorArray(
  c: ModelBuilderContext,
  g: T.Group,
  y0: number,
  z0: number,
) {
  const p = moduleParts()
  for (let col = -2; col <= 2; col++)
    for (let row = -2; row <= 2; row++) {
      const x = col * 0.055,
        y = y0 + row * 0.055
      function fit(
        geometry: T.BufferGeometry,
        color: string,
        z: number,
        name: string,
      ) {
        const m = c.mesh(g, geometry, color, [x, y, z0 + z * 0.001])
        m.name = name
        m.userData.layer = 'internal'
        m.userData.module = (row + 2) * 5 + col + 2
      }
      fit(p.bars, (col + row) % 2 ? '#72bbcf' : '#9ad8e0', 372, 'polar-64-bars')
      fit(p.grid, '#bea572', 458.5, 'front-baffle')
      fit(p.grid, '#8c9cb2', 285.5, 'back-baffle')
      fit(new T.BoxGeometry(0.05, 0.05, 0.0007), '#cfe9eb', 283.65, 'polar-pad')
      fit(
        new T.BoxGeometry(0.051, 0.051, 0.0333),
        '#354251',
        266.65,
        'mapmt-symbol',
      )
      fit(p.boards, '#436a66', 0, 'polar-boards')
      fit(p.caps, '#242938', 0, 'polar-parts')
      fit(p.supports, '#c4964b', 0, 'polar-supports')
      fit(
        new T.BoxGeometry(0.053, 0.053, 0.007),
        '#a2afc2',
        198.5,
        'polar-rear',
      )
    }
}
