import * as T from 'three'
import { Probe, type Pt, X, Y, vec, off, mid, unit, alloy, silver, bronze, carbon, black } from './esaProbeParts'
import type { ModelBuilderContext } from './modelTypes'

export const sides = [-1, 1]
export const tau = 2 * Math.PI
export const radial = (a: number): Pt => [Math.cos(a), 0, Math.sin(a)]
export const az = (v: number[]) => Math.atan2(v[2], v[0])
export const insulation = '#242a31'

/** Folded and deployed outer-planet hardware. Mesh positions are in metres.
 * Both models display the Earth-link axis up, with the spin axis of Galileo
 * pointing down. See docs/OUTER_PROBES_V26.md for measured dimensions. */
export class OuterProbe extends Probe {
  constructor(c: ModelBuilderContext) {
    super(c, 0)
    this.orientation.identity()
  }

  tangent(group: T.Group, name: string, center: Pt, angle: number, size: Pt, color: string, outer = true) {
    const obj = this.box(group, name, center, size, color, outer)
    obj.rotation.y = -angle
    return obj
  }

  /** One draw call per set of straight struts. Keep round sections at close range. */
  spars(g: T.Group, name: string, pairs: [Pt, Pt][], r: number, color = silver) {
    const positions: number[] = [], normals: number[] = [], indices: number[] = []
    const sides = 6
    for (const [a, b] of pairs) {
      const index = positions.length / 3
      const dir = vec(b).sub(vec(a)).normalize()
      const u = vec(Math.abs(dir.y) < .96 ? Y : X).cross(dir).normalize()
      const v = dir.clone().cross(u)
      for (let j = 0; j < sides; j++) {
        const d = j * tau / sides
        const n = u.clone().multiplyScalar(Math.cos(d)).addScaledVector(v, Math.sin(d))
        for (const p of [a, b]) {
          positions.push(...vec(p).addScaledVector(n, r).toArray())
          normals.push(...n.toArray())
        }
        const k = index + 2 * j, l = index + 2 * ((j + 1) % sides)
        indices.push(k, l, k + 1, l, l + 1, k + 1)
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
    geo.setIndex(indices)
    return this.mesh(g, name, geo, [0, 0, 0], color)
  }

  /** Triangular lattice with transverse battens and wrapped diagonals.
   * Pitch and bar gauges are chosen for display. */
  truss(g: T.Group, prefix: string, base: Pt, tip: Pt, radius: number, count: number,
        core = carbon, tape = alloy, wire = false) {
    const f = vec(tip).sub(vec(base)).normalize()
    const u = f.clone().cross(vec(Y)).normalize()
    const point = (s: number, i: number, r = radius) => {
      const t = tau * i / 3
      return vec(mid(base, tip, s / count)).addScaledVector(u, r * Math.sin(t))
        .addScaledVector(vec(Y), r * Math.cos(t)).toArray()
    }
    const straps: [Pt, Pt][] = []
    const diagonals: [Pt, Pt][] = []
    for (let i = 0; i < 3; i++) {
      this.rod(g, prefix + '-longeron', point(0, i), point(count, i), .014, core)
      for (let s = 0; s <= count; s++) {
        straps.push([point(s, i), point(s, i + 1)])
        if (s < count) diagonals.push([point(s, i), point(s + 1, i + 1)])
      }
    }
    this.spars(g, prefix + '-batten', straps, .008, tape)
    this.spars(g, prefix + '-diagonal', diagonals, .009, tape)
    if (wire) {
      const cable: [Pt, Pt][] = []
      for (let s = 0; s < count * 3; s++) {
        const at = (k: number) => point(k / 3, k / 5, radius * .51)
        cable.push([at(s), at(s + 1)])
      }
      this.spars(g, prefix + '-sensor-cable', cable, .006, bronze)
    }
  }

  /** MHW units on Voyager, GPHS units on Galileo. Radial fin-tip envelope
   * and overall length are independent measurements. Only exteriors are drawn. */
  powerUnit(g: T.Group, which: 'MHW' | 'GPHS', x: number, y: number, z: number) {
    const mhw = which === 'MHW'
    const length = mhw ? .5831 : 1.14, fins = mhw ? 6 : 8
    const radius = mhw ? .19865 : .211, shell = mhw ? .137 : .126
    this.axis(g, which + '-case', [x, y, z], X, shell, length, '#333c46', shell, true, 28)
    for (let i = 0; i < fins; i++) {
      const a = tau * i / fins, r = (shell + radius) / 2
      const center: Pt = [x, y + Math.cos(a) * r, z + Math.sin(a) * r]
      const fin = this.box(g, which + '-fin', center, [length - .026, radius - shell, .013],
        i % 2 === 0 ? '#6b7881' : '#515963')
      fin.rotation.x = a
      this.rod(g, 'fin-bond', [x - length / 2 + .018, y + Math.cos(a) * shell, z + Math.sin(a) * shell],
        [x + length / 2 - .018, y + Math.cos(a) * shell, z + Math.sin(a) * shell], .009, alloy)
    }
    for (const s of sides) {
      this.ring(g, which + '-clamp', [x + s * (length / 2 - .021), y, z], X, shell, .01, alloy)
      this.axis(g, which + '-end-cover', [x + s * (length / 2 - .008), y, z], X, shell + .007, .016, silver)
      this.axis(g, which + '-plug', [x + s * (length / 2 - .005), y, z], X, .069, .011, black)
    }
    if (!mhw) this.ring(g, 'GPHS-mid-support', [x, y, z], X, .199, .012, alloy)
  }

  /** Simplified two-axis optical platform. Barrels and pupils share an axis. */
  telescope(g: T.Group, name: string, start: Pt, direction: Pt, r: number, length: number, color: string) {
    const axis = unit(direction)
    const at = (u: number) => off(start, axis, u * length)
    this.axis(g, name + '-barrel', at(.5), axis, r, length, color, r, true, 24)
    for (const t of [.067, .642, .965]) this.ring(g, name + '-collar', at(t), axis, r, .009, alloy)
    this.axis(g, name + '-aperture', at(1), axis, r * .88, .004, black)
    this.axis(g, name + '-pupil', at(1.009), axis, r * .67, .008, '#264d68')
    this.ring(g, name + '-seal', at(1.011), axis, r * .685, .005, bronze)
  }

  gimbal(g: T.Group, name: string, a: Pt) {
    this.axis(g, name + '-azimuth', a, Y, .147, .142, alloy)
    this.ring(g, name + '-encoder', off(a, Y, .031), Y, .149, .012, bronze)
    this.axis(g, name + '-elevation', off(a, Y, -.151), X, .102, .374, black)
    for (const s of sides) this.axis(g, name + '-bearing', off(off(a, Y, -.151), X, .19 * s), X, .083, .035, silver)
  }
}
