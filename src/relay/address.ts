import type { Site } from './ground'
export function parseParam(
  params: URLSearchParams,
  name: string,
  base: number,
  min: number,
  max: number,
  step = 1,
) {
  const raw = params.get(name)
  if (!raw?.trim() || !Number.isFinite(+raw)) return base
  return Math.min(
    max,
    Math.max(min, min + Math.round((+raw - min) / step) * step),
  )
}
export function siteSettings(p: URLSearchParams, base: Site): Site {
  return {
    mast: parseParam(p, 'mast', base.mast, 2, 60, 2),
    rate: parseParam(p, 'rate', base.rate, 64, 256, 8),
    mask: parseParam(p, 'mask', base.mask, 1, 15),
    interrupt: p.get('off') === '1',
  }
}
export const siteQuery = (site: Site) =>
  '&mast=' +
  site.mast +
  '&rate=' +
  site.rate +
  '&mask=' +
  site.mask +
  '&off=' +
  Number(site.interrupt)
