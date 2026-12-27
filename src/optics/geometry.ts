// D. A. Arnold (1978), NTRS 19780017949, §§2–3, figures 2, 3, tables 1–2.
// Millimetres. Local coordinates point east, north and out of the glass.
export const reflector = {
  sphere: 300,
  entrance: 298.07,
  height: 27.8384,
  radius: 19.05,
  counterbore: 23.813,
  depth: 10.236,
}
export const deg = Math.PI / 180
export type XYZ = [number, number, number]

const latitude = [
  4.865, 13.252, 22.982, 31.231, 40.961, 50.691, 60.421, 70.151, 79.881, 90,
]
const population = [32, 32, 31, 31, 27, 23, 18, 12, 6, 1]

// Table 2 can be compactly encoded by interleaving the two hemispheres.
// The 47° progression is inferred from tabulated entries, NOT a reported
// installation procedure. α in (60,180] selects one of three equivalent ridges.
export const reflectorSites = [1, -1].flatMap((side) =>
  population.flatMap((count, row) => {
    const before = population.slice(0, row).reduce((sum, n) => sum + n, 0)
    return Array.from({ length: count }, (_, i) => {
      const j = 2 * (before + i) + (side === 1 ? 1 : 2)
      return {
        j,
        side,
        ring: row + 1,
        number: i + 1,
        latitude: latitude[row] * side,
        longitude: (360 * (i + ([0, 2].includes(row) ? 0.5 : 0))) / count,
        alpha: 61 + ((j * 47 - 1) % 120),
        infrared: side === 1 ? row === 9 : row === 2 && [0, 10, 20].includes(i),
      }
    })
  }),
)
export type Site = (typeof reflectorSites)[number]

// The real edge opposite face j runs along the tangent-plane projection of
// that face's inward normal. α is measured from local north towards west.
export const ridgeAzimuth = (j: number, alpha = 0) =>
  (90 + alpha + 120 * j) * deg
export const dot = (a: XYZ, b: XYZ) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const along = (a: XYZ, s: number, b: XYZ): XYZ => [
  a[0] + s * b[0],
  a[1] + s * b[1],
  a[2] + s * b[2],
]

// For equal dihedrals 90°+δ, any two inward normals satisfy n_i·n_j = sin δ.
// Solving (3 nz² - 1)/2 = sin δ gives the axial component.
export function normals(offsetArcsec = 0, alpha = 0): XYZ[] {
  const z = Math.sqrt((1 + 2 * Math.sin((offsetArcsec * deg) / 3600)) / 3)
  const r = Math.sqrt(1 - z * z)
  return [0, 1, 2].map((j) => [
    r * Math.cos(ridgeAzimuth(j, alpha)),
    r * Math.sin(ridgeAzimuth(j, alpha)),
    z,
  ])
}

// Intersection of the cylindrical cut with the three rear planes.
// z=0 at the vertex, and the entrance plane is z=height.
export function rimPoint(az: number, planes: XYZ[]): XYZ {
  const x = reflector.radius * Math.cos(az),
    y = reflector.radius * Math.sin(az)
  return [x, y, Math.max(...planes.map((n) => -(x * n[0] + y * n[1]) / n[2]))]
}
