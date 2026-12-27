import {
  apparent,
  cross,
  dot,
  reflected,
  toInstrument,
  vec,
  type Field,
  type Pair,
  type V,
} from './optics'

export const triples = [
  [1, 2, 3],
  [1, 4, 5],
  [1, 2, 5],
  [1, 3, 4],
] as const
type Triple = readonly [number, number, number]
const sec = (180 * 3600) / Math.PI
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const between = (u: V, v: V) => Math.atan2(Math.hypot(...cross(u, v)), dot(u, v)) * sec
const bounded = (value: number, error: number) => {
  if (!Number.isFinite(value + error) || value <= error || error < 0)
    throw new Error('Singular LUT cross ratio')
  return { value, lo: value - error, hi: value + error }
}

// The determinant of three homogeneous pixel vectors [row,column,1]
// is twice the oriented area. The linear error term is bounded by the
// sum of opposite side lengths times the radius of each perturbation.
export function imageDet(points: Pair[], [i, j, k]: Triple, eps: number) {
  const [a, b, c] = [points[i], points[j], points[k]]
  const length = (u: Pair, v: Pair) => Math.hypot(u[0] - v[0], u[1] - v[1])
  const perimeter = length(a, b) + length(b, c) + length(c, a)
  const value = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
  return bounded(value, eps * perimeter + 3 * eps ** 2)
}
// These are unit directions, not RA/Dec coordinates on a flat chart.
// Expanding the determinant in the three column errors yields one
// linear term per cross product, three quadratic terms and a cubic.
export function rayDet(points: V[], [i, j, k]: Triple, eps: number) {
  const [a, b, c] = [points[i], points[j], points[k]]
  const measure = (u: V, v: V) => Math.hypot(...cross(u, v))
  const perimeter = measure(a, b) + measure(b, c) + measure(c, a)
  const value = Math.abs(dot(a, cross(sub(b, a), sub(c, a))))
  return bounded(value, eps * perimeter + 3 * eps ** 2 + eps ** 3)
}
type Bound = ReturnType<typeof bounded>
export function crossRatio([a, b, c, d]: Bound[]) {
  // Correlations between determinants can only narrow this enclosure.
  return {
    value: (a.value * b.value) / (c.value * d.value),
    lo: (a.lo * b.lo) / (c.hi * d.hi),
    hi: (a.hi * b.hi) / (c.lo * d.lo),
  }
}

export function compareGeometry(f: Field, includeAberration = true, fullDigit = false) {
  // Point zero is the optical axis. Use the five image positions and
  // Table 4 solutions directly. No catalogue coordinates or fitted offsets.
  const pixels = f.points.map(({ input }): Pair => [input[0], input[1]])
  const sky = f.points.map(({ input }) => {
    const w = vec([input[4], input[5]])
    return includeAberration ? apparent(w, f.velocityKmS) : w
  })
  const outside = sky.map((v) => toInstrument(f, v))
  const inside = pixels.map(([i, j]) => reflected(f, i, j))
  const pairs = inside.flatMap((a, i) =>
    i === 0
      ? []
      : inside.slice(i + 1).map((b, p) => {
          const j = i + 1 + p
          const image = between(a, b),
            paper = between(outside[i], outside[j])
          return { i, j, id: String(i) + j, image, paper, delta: paper - image }
        }),
  )
  // For unit x, annual aberration maps x to beta + f(beta·x)x.
  // f and |f'| are each <= 1+|beta|, giving (1+|beta|)^2 for
  // a chord-distance Lipschitz bound. The published velocity is fixed.
  const speed = includeAberration ? Math.hypot(...f.velocityKmS) / 299792.458 : 0
  if (!(speed < 0.001)) throw Error('Unexpected lunar velocity')
  const radius = Math.SQRT2 * (fullDigit ? 1 : 0.5)
  const pixelEps = radius * 0.01
  const skyEps = ((radius * 1e-6 * Math.PI) / 180) * (1 + speed) ** 2
  const imageTerms = triples.map((t) => imageDet(pixels, t, pixelEps))
  const skyTerms = triples.map((t) => rayDet(sky, t, skyEps))
  const fromImage = crossRatio(imageTerms),
    fromSky = crossRatio(skyTerms)
  const gap = Math.max(fromImage.lo - fromSky.hi, fromSky.lo - fromImage.hi, 0)
  return { pairs, pixels, imageTerms, skyTerms, fromImage, fromSky, pixelEps, skyEps, gap }
}
export type GeometryResult = ReturnType<typeof compareGeometry>
