import views from '../../research/lageos-views-v26.json'
import {
  deg,
  dot,
  reflector,
  reflectorSites,
  type Site,
  type XYZ,
} from './geometry'
import { idealAperture, materials, type Illumination } from './ray'
import { beamUrl, selectPoint } from './settings'

export const cameras = {
  sphere: '斜视',
  north: '第一极点',
  south: '第二极点',
  zero: '赤道 0°',
  east: '赤道 90°',
  opposite: '赤道 180°',
  west: '赤道 270°',
}
export type Camera = keyof typeof cameras
export const viewNames = Object.keys(cameras) as Camera[]
export const plates = ['sphere', 'assembly', 'inside', 'glass'] as const
export type Plate = (typeof plates)[number]
export type Pose = { camera: Camera; site: Site; plate: Plate }
export const siteCode = (s: Site) =>
  [s.side === 1 ? 1 : 2, s.ring, s.number].join('.')
export const identifier = (s: Site) =>
  (s.side === 1 ? '第一' : '第二') +
  '半球 · 第 ' +
  s.ring +
  ' 圈 · ' +
  s.number +
  ' 号'
export const typeLabel = (site: Site) => (site.infrared ? '单晶锗' : '熔石英')
export function rowPage(site: Site) {
  if (site.infrared) return 13
  const before = reflectorSites.filter(
    (s) => s.j < site.j && !s.infrared,
  ).length
  return 14 + Math.floor(before / 50)
}
export function frame(site: Site) {
  const a = site.longitude * deg,
    t = site.latitude * deg
  // Original x,y,z coordinates, matched by the axis transform in render-lageos.py.
  const normal: XYZ = [
    Math.cos(t) * Math.cos(a),
    Math.cos(t) * Math.sin(a),
    Math.sin(t),
  ]
  const east: XYZ = [-Math.sin(a), Math.cos(a), 0]
  const north: XYZ = [
    -Math.sin(t) * Math.cos(a),
    -Math.sin(t) * Math.sin(a),
    Math.cos(t),
  ]
  return { normal, east, north }
}
const axis = (key: Camera) => views[key].axes[2] as XYZ
function cosine(site: Site, camera: Camera) {
  return dot(frame(site).normal, axis(camera))
}
export function bestCamera(site: Site) {
  return viewNames.reduce((best, k) =>
    cosine(site, k) > cosine(site, best) ? k : best,
  )
}
export const visible = (site: Site, camera: Camera) =>
  cosine(site, camera) >= Math.cos(70 * deg)
export function nearestSite(camera: Camera) {
  return reflectorSites.reduce((best, s) =>
    cosine(s, camera) > cosine(best, camera) ? s : best,
  )
}
export function poseFrom(hash: string): Pose {
  const p = new URLSearchParams(hash.split('?')[1])
  const view = p.get('plate') || 'sphere'
  const look = p.get('look') || ''
  let camera: Camera = Object.hasOwn(cameras, view)
    ? (view as Camera)
    : Object.hasOwn(cameras, look)
      ? (look as Camera)
      : 'sphere'
  const plate = plates.find((v) => v === view) ?? 'sphere'
  const selected = reflectorSites.find((s) => siteCode(s) === p.get('socket'))
  const site = selected || nearestSite(camera)
  if (!visible(site, camera)) camera = bestCamera(site)
  return { site, plate, camera }
}
export function plateUrl({ camera, site, plate }: Pose) {
  return (
    '#/vehicles?exhibit=index&plate=' +
    (plate === 'sphere' ? camera : plate + '&look=' + camera) +
    '&socket=' +
    siteCode(site)
  )
}
// Project the aperture and the two local tangent vectors with Blender's
// exported orthographic matrix. The minor axis foreshortens at the limb.
export function projectSite(site: Site, camera: Camera) {
  const { normal, east, north } = frame(site)
  const { origin, scale, width, height, axes } = views[camera]
  const ex = axes[0] as XYZ,
    ey = axes[1] as XYZ
  const ratio = width / scale
  const k = (ratio * reflector.radius) / reflector.sphere
  const cx =
    width / 2 +
    ratio *
      (origin[0] + (dot(ex, normal) * reflector.entrance) / reflector.sphere)
  const cy =
    height / 2 -
    ratio *
      (origin[1] + (dot(ey, normal) * reflector.entrance) / reflector.sphere)
  const a = k * dot(ex, east),
    b = -k * dot(ey, east),
    c = k * dot(ex, north),
    d = -k * dot(ey, north)
  return {
    site,
    cx,
    cy,
    a,
    b,
    c,
    d,
    transform: 'matrix(' + [a, b, c, d, cx, cy].join(' ') + ')',
  }
}
export function apertureMap(camera: Camera) {
  const { width, height } = views[camera]
  return {
    width,
    height,
    sites: reflectorSites
      .filter((s) => visible(s, camera))
      .map((s) => projectSite(s, camera)),
  }
}
export function hitTest(
  points: ReturnType<typeof apertureMap>['sites'],
  x: number,
  y: number,
) {
  let result: Site | undefined
  let min = 1.23 * 1.23
  for (const { site, cx, cy, a, b, c, d } of points) {
    const dx = x - cx,
      dy = y - cy
    const dist =
      ((d * dx - c * dy) ** 2 + (-b * dx + a * dy) ** 2) / (a * d - b * c) ** 2
    if (dist < min) {
      result = site
      min = dist
    }
  }
  return result
}

// A parallel source at the observer, for the single-reflector experiment.
// Rotate into a reference prism with α = 0, then use 120° symmetry. An
// off-centre sample avoids sending the default ray through the vertex.
export function illumination({ site, camera }: Pose): Illumination {
  const { normal, east, north } = frame(site)
  const d = axis(camera)
  const raw = Math.atan2(dot(d, north), dot(d, east)) / deg - site.alpha
  const incidence = Math.acos(Math.max(-1, Math.min(1, dot(d, normal)))) / deg
  const phi = +Math.min(70, incidence).toFixed(1)
  const azimuth = phi === 0 ? 0 : +(((raw + 510) % 120) - 30).toFixed(1) || 0
  const medium = site.infrared ? 'ir' : 'green'
  const { shift } = idealAperture(phi, materials[medium].index)
  const t = azimuth * deg
  const r = reflector.radius
  const radial = Math.max(1.28, Math.min(shift, 0.98 * r))
  const cross = 0.31 * Math.sqrt(Math.max(0, r * r - radial * radial))
  const pos = selectPoint(
    radial * Math.cos(t) - cross * Math.sin(t),
    radial * Math.sin(t) + cross * Math.cos(t),
  )
  return { incidence: phi, azimuth, nominal: !site.infrared, medium, ...pos }
}
export function experimentFor(pose: Pose) {
  return (
    beamUrl(illumination(pose)) +
    '&socket=' +
    siteCode(pose.site) +
    '&plate=' +
    pose.camera
  )
}
export function originalView(hash: string) {
  const params = new URLSearchParams(hash.split('?')[1])
  if (!params.has('socket')) return null
  const pose = poseFrom(hash)
  if (
    siteCode(pose.site) !== params.get('socket') ||
    params.get('plate') !== pose.camera
  )
    return null
  return pose
}
