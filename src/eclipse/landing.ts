// Columns increase right (east), rows increase down (south) on a north-up
// outreach plate. These are display values and never the detector's I/F.
export const lo = 518,
  size = 64,
  hi = lo + size - 1
export type Plate = 'region' | 'site' | 'shadow'
export type FieldView = {
  look: Plate | 'sky'
  column: number
  line: number
  mast: number
}
export type Site = {
  frames: { id: string; times: [string, string]; url: string }[]
  solar: { utc: string; enu: [number, number, number] }[]
  fits: [number, number, number, number, number, number][]
  widths: [number, number]
  pixels: number[][]
  start: number
}
export const landingInitial: FieldView = {
  look: 'sky',
  column: 550,
  line: 550,
  mast: 20,
}
export function locationOnPlate(x: number, y: number, d: Site) {
  const [, , , left, top] = d.fits[0]
  const scale = d.widths[1] / d.widths[0]
  return [left + x * scale, top + y * scale]
}
export function sunAtSite(enu: number[]) {
  const [east, north, up] = enu
  const flat = Math.hypot(east, north)
  const az = ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360
  const alt = (Math.atan2(up, flat) * 180) / Math.PI
  return {
    az,
    alt,
    bearing: (az + 180) % 360,
    x: -east / flat,
    y: north / flat,
    ratio: flat / up,
  }
}
export function poleShade(d: Site, mast: number) {
  const v = sunAtSite(d.solar[1].enu)
  const metres = mast * 0.1 * v.ratio
  const scale = 1100 / d.widths[1]
  const sx = 550.5 - lo,
    sy = 550.5 - lo
  return {
    ...v,
    sx,
    sy,
    metres,
    tx: sx + v.x * scale * metres,
    ty: sy + v.y * scale * metres,
  }
}
export function readSite(raw: unknown): Site {
  const s = raw as Site
  if (
    s?.start !== lo ||
    s.solar?.length !== 3 ||
    s.frames?.length !== 2 ||
    !s.frames.every(
      (r, k) =>
        r.id.endsWith('nac.m1495619099' + (k ? 'rc' : 'lc')) &&
        r.url.startsWith('https://pds.lroc.im-ldi.com/'),
    ) ||
    s.widths.join(',') !== '4160,1040' ||
    s.fits?.length !== 4 ||
    !s.fits.every(
      ([, , , x, y, r]) => x === 128 && y === -3 && r > 0.72 && r <= 1,
    ) ||
    !s.solar.every(
      (t) =>
        t.utc.startsWith('2025-03-03T05:30:') &&
        t.enu.length === 3 &&
        t.enu[2] > 0 &&
        Math.abs(Math.hypot(...t.enu) - 1) < 1e-10,
    ) ||
    s.pixels?.length !== size ||
    !s.pixels.every(
      (row) =>
        row.length === size &&
        row.every((dn) => Number.isInteger(dn) && dn >= 0 && dn <= 255),
    )
  )
    throw Error('着陆区数据与观测记录不符')
  return s
}
export const position = (value: number) =>
  Math.max(lo, Math.min(hi, Math.floor(value)))
export const sampleAt = (d: Site, column: number, line: number) =>
  d.pixels[position(line) - lo][position(column) - lo]
