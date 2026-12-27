import * as T from 'three'
import type { ModelBuilderContext, Point3 } from './modelTypes'

export type Pt = Point3
export const silver = '#bcc7c9', alloy = '#788994', carbon = '#24313e', black = '#121a23'
export const foil = '#d9a950', bronze = '#966635', white = '#e5e6df', blue = '#2a4f7c'
export const lens = '#72b4c3'
export const X: Pt = [1, 0, 0], Y: Pt = [0, 1, 0], Z: Pt = [0, 0, 1]
export const vec = (p: number[]) => new T.Vector3(p[0], p[1], p[2])
export const off = (p: number[], axis: number[], length: number): Pt =>
  vec(p).addScaledVector(vec(axis), length).toArray()
export const mid = (a: number[], b: number[], fraction = 0.5): Pt => vec(a).lerp(vec(b), fraction).toArray()
export const neg = (p: number[]): Pt => [-p[0], -p[1], -p[2]]
export const unit = (p: number[]): Pt => vec(p).normalize().toArray()
export const scale = 0.55 // normalized display units per metre
const up = vec(Y)
const to = (axis: number[]) => new T.Quaternion().setFromUnitVectors(up, vec(axis).normalize())
const circle = Math.PI * 2

/** Positions in parent spacecraft axes, in m, before the common display rotation.
 * Xscreen = +Ysc. Camera on +Yscreen sees the illuminated side of the arrays.
 * Only the panel groups are drawn directly in screen coordinates. */
export class Probe {
  readonly c: ModelBuilderContext
  readonly orientation: T.Quaternion
  constructor(c: ModelBuilderContext, elevation: number) {
    this.c = c
    const a = T.MathUtils.degToRad(elevation)
    const x = Math.cos(a), z = Math.sin(a)
    this.orientation = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().set(
      0, 1, 0, 0, x, 0, z, 0, z, 0, -x, 0, 0, 0, 0, 1,
    ))
  }
  part(id: string, direction: Pt, displayAxes = false) {
    const group = this.c.group(id, vec(direction))
    group.scale.setScalar(scale)
    if (!displayAxes) group.quaternion.copy(this.orientation)
    return group
  }
  mesh(g: T.Group, name: string, geo: T.BufferGeometry, p: number[], color: string, outer = true) {
    const m = this.c.mesh(g, geo, color, p as Pt, outer)
    m.name = name
    return m
  }
  box(g: T.Group, name: string, p: number[], size: Pt, color = alloy, outer = true) {
    return this.mesh(g, name, new T.BoxGeometry(...size), p, color, outer)
  }
  rod(g: T.Group, name: string, a: number[], b: number[], radius = 0.014, color = silver, outer = true) {
    const m = this.c.detailRod(g, a as Pt, b as Pt, radius, color, outer)
    m.name = name
    return m
  }
  axis(g: T.Group, name: string, p: number[], dir: number[], r: number, h: number,
       color: string, top = r, outer = true, sides = 16) {
    const m = this.mesh(g, name, new T.CylinderGeometry(top, r, h, sides), p, color, outer)
    m.quaternion.copy(to(dir))
    return m
  }
  ball(g: T.Group, name: string, p: number[], r: number, color: string, outer = true) {
    return this.mesh(g, name, new T.SphereGeometry(r, 16, 10), p, color, outer)
  }
  ring(g: T.Group, name: string, p: number[], dir: number[], r: number, wire: number, color: string) {
    const m = this.mesh(g, name, new T.TorusGeometry(r, wire, 6, 32), p, color)
    m.quaternion.setFromUnitVectors(vec(Z), vec(dir).normalize())
    return m
  }
  cable(g: T.Group, name: string, pts: Pt[], radius = 0.008, color = bronze) {
    const path = new T.CatmullRomCurve3(pts.map(vec))
    return this.mesh(g, name, new T.TubeGeometry(path, pts.length * 3, radius, 6), [0, 0, 0], color)
  }
  profile(g: T.Group, name: string, p: number[], dir: number[], rays: [number, number][],
          color: string, sides = 32) {
    const m = this.mesh(g, name, new T.LatheGeometry(rays.map(([x, y]) => new T.Vector2(x, y)), sides), p, color)
    m.quaternion.copy(to(dir))
    return m
  }

  /** One indexed surface with many separated rectangles. Avoid a mesh per cell. */
  tiles(g: T.Group, name: string, p: number[], w: number, h: number, nx: number, ny: number,
        fillX: number, fillY: number, color: string, outer = true) {
    const xyz: number[] = [], indices: number[] = []
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const stride = xyz.length / 3
      const x = w * ((i + 0.5) / nx - 0.5), y = h * ((j + 0.5) / ny - 0.5)
      const dx = w * fillX / (2 * nx), dy = h * fillY / (2 * ny)
      xyz.push(x - dx, y - dy, 0, x + dx, y - dy, 0, x + dx, y + dy, 0, x - dx, y + dy, 0)
      indices.push(stride, stride + 1, stride + 2, stride, stride + 2, stride + 3)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    return this.mesh(g, name, geo, p, color, outer)
  }

  /** Split insulation panels with shallow folds. Patterns and fasteners are schematic. */
  blanket(g: T.Group, p: Pt, axis: number[], w: number, h: number, color: string) {
    const geo = new T.PlaneGeometry(w, h, 10, 12)
    const pos = geo.getAttribute('position')
    for (let k = 0; k < pos.count; k++) {
      const i = k % 11, j = Math.floor(k / 11)
      if (i > 0 && i < 10 && j > 0 && j < 12) {
        pos.setXYZ(k, pos.getX(k) + 0.013 * Math.sin(2 * k), pos.getY(k) + 0.015 * Math.cos(k),
          0.006 * Math.sin(2 * i - j) + 0.005 * Math.cos(i + 1.3 * j) + 0.012)
      }
    }
    geo.computeVertexNormals()
    const m = this.mesh(g, 'multilayer-insulation', geo.toNonIndexed(), p, color)
    geo.dispose()
    m.geometry.computeVertexNormals()
    m.quaternion.setFromUnitVectors(vec(Z), vec(axis))
    return m
  }

  /** Rim position and pointing axis are independent of the attachment face.
   * HGA2 uses an offset feed, while both large dishes have a secondary reflector. */
  dish(g: T.Group, name: string, center: number[], axis: number[], r: number, color: string, offset = false) {
    const q = to(axis)
    const point = (x: number, y: number, z: number): Pt =>
      new T.Vector3(x * r, y * r, z * r).applyQuaternion(q).add(vec(center)).toArray()
    const ray: [number, number][] = Array.from({ length: 13 }, (_, i) => {
      const u = i / 12
      return [r * u, 0.235 * r * (u ** 2 - 1)]
    })
    this.profile(g, name, center, axis, ray, color, 48)
    this.ring(g, name + '-lip', center, axis, r, r * 0.015, alloy)
    if (offset) {
      const feed = point(0.15, 0.6, -0.94)
      for (const side of [-1, 1]) this.rod(g, 'offset-feed-brace', point(0.45 * side, -0.1, -0.86), feed, 0.006)
      this.axis(g, 'X-feed-horn', feed, vec(center).sub(vec(feed)).toArray(), 0.014, 0.07, foil, 0.034)
      return
    }
    this.axis(g, name + '-throat', point(0, -0.13, 0), axis, 0.09 * r, 0.3 * r, bronze, 0.116 * r)
    this.axis(g, name + '-horn-aperture', point(0, 0.026, 0), axis, r * 0.099, 0.012, black)
    this.axis(g, name + '-secondary', point(0, 0.43, 0), axis, 0.19 * r, 0.059 * r, alloy, 0.15 * r)
    for (let k = 0; k < 6; k++) {
      const a = circle * k / 6
      const radial = (v: number, h: number) => point(Math.cos(a) * v, h, Math.sin(a) * v)
      this.cable(g, 'reflector-rib', [radial(0.08, -0.25), radial(0.55, -0.184), radial(0.99, -0.011)], r * 0.015, alloy)
      const f = a + (k % 2 ? -1 : 1) * circle / 12
      this.rod(g, 'secondary-support', radial(0.96, -0.013), point(0.154 * Math.cos(f), 0.43, 0.154 * Math.sin(f)), 0.009 * r, carbon)
      this.ball(g, 'reflector-attachment', radial(0.96, -0.013), r * 0.023, foil)
    }
  }

  thruster(g: T.Group, tip: Pt, dir: Pt, name: string) {
    this.axis(g, 'valve-body', off(tip, dir, -0.112), dir, 0.034, 0.095, bronze)
    this.profile(g, name, tip, dir, [[0.016, -0.083], [0.021, -0.044], [0.038, 0]], alloy, 12)
    this.axis(g, 'thruster-throat', off(tip, dir, -0.022), dir, 0.03, 0.01, black)
  }

  /** Plate dimensions in the wing plane. Yoke outlines follow the integration photos. */
  arrays(rosetta: boolean, SCpivot: Pt, halfSpan: number, start: number, depth: number) {
    const g = this.part('solar', [0.2, -1.05, 0.4], true)
    const { y, z } = vec(SCpivot).applyQuaternion(this.orientation)
    const n = rosetta ? 5 : 2, gap = 0.022
    const length = (halfSpan - start - gap * (n - 1)) / n
    for (const side of [-1, 1]) {
      const anchor = (x: number, h: number, v: number): Pt => [side * x, y + h, z + v]
      const hub = SCpivot[1]
      this.axis(g, 'solar-array-drive', anchor(hub + 0.075, 0, 0), X, 0.154, 0.24, carbon)
      this.axis(g, 'solar-drive-collar', anchor(hub + 0.205, 0, 0), X, 0.127, 0.045, silver)
      this.rod(g, 'torque-tube', anchor(hub + 0.16, 0, 0), anchor(start, 0, 0), 0.055, foil)
      for (const d of [-1, 1]) {
        const hinge = anchor(start, 0, d * depth * 0.39)
        const joint = anchor(hub + 0.36, 0, d * depth * 0.18)
        this.rod(g, 'yoke-inboard', anchor(hub + 0.2, 0, 0), joint, 0.043, silver)
        this.rod(g, 'array-yoke', joint, hinge, 0.052, rosetta ? alloy : foil)
        this.rod(g, 'yoke-brace', joint, anchor(start, 0, d * depth * 0.07), 0.022, silver)
        this.cable(g, 'power-harness', [anchor(hub + 0.06, -0.11, d * 0.08),
          anchor(hub + 0.35, -0.09, d * depth * 0.19), off(hinge, Y, -0.054)], 0.019, bronze)
      }
      for (let i = 0; i < n; i++) {
        const left = start + (length + gap) * i
        const x = left + length / 2
        this.box(g, rosetta ? 'photovoltaic-panel' : 'venus-wing', anchor(x, 0, 0),
          [length, 0.033, depth], rosetta ? '#6486a6' : silver)
        const w = length - 0.055, h = depth - 0.064
        if (rosetta) {
          this.tiles(g, 'rosetta-cell-pattern', anchor(x, 0.0175, 0), w, h, 24, 16, 0.977, 0.966,
            i % 2 ? '#234776' : '#254a7c').rotation.x = -Math.PI / 2
          this.tiles(g, 'array-string-bus', anchor(x, 0.019, 0), w, h, 6, 1, 0.016, 1, '#a3acc0').rotation.x = -Math.PI / 2
          this.box(g, 'panel-crossbar', anchor(x, 0.019, 0), [w, 0.006, 0.018], alloy)
        } else {
          // 2 wings × 2 panels × 2 sections × (3 lanes × 44 cell faces) = 1056.
          for (const s of [-1, 1]) {
            this.tiles(g, 'triple-junction-section', anchor(x + s * w / 4, 0.018, 0), w / 2, h, 3, 44,
              0.545, 0.96, '#152d4f').rotation.x = -Math.PI / 2
          }
          this.tiles(g, 'heat-rejection-strip', anchor(x, 0.017, 0), w, h, 1, 22,
            0.992, 0.967, '#e6e9e4').rotation.x = -Math.PI / 2
          this.box(g, 'panel-cross-tie', anchor(x, 0.019, 0), [w, 0.004, 0.008], foil)
        }
        for (const s of [-1, 1]) {
          this.box(g, 'panel-spar', anchor(x, -0.004, s * (depth / 2 - 0.011)), [length, 0.05, 0.022], alloy)
          this.box(g, 'panel-frame', anchor(x + s * (length / 2 - 0.011), -0.003, 0), [0.022, 0.051, depth], silver)
          this.axis(g, 'panel-hinge', anchor(left - 0.01, -0.014, s * depth * 0.39), Z, 0.042, 0.133, bronze)
          this.box(g, 'reverse-stiffener', anchor(x, -0.024, s * h * 0.25), [w, 0.017, 0.031], carbon)
        }
      }
    }
  }
}
