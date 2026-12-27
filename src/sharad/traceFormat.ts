import { assetUrl } from '../assetUrl'
import { clamp } from './roll'
export const signed = (n: number, d = 2) =>
  (n > 0 ? '+' : '') + n.toFixed(d).replace('-', '−')
export const latitude = (x: number) =>
  Math.abs(x).toFixed(4) + '°' + (x > 0 ? ' N' : x < 0 ? ' S' : '')
export const longitude = (x: number) => x.toFixed(4) + '° E'
export const file = (path: string) => assetUrl('/data/sharad/' + path)
export const cursor = (i: number, n: number) => ((i + 0.5) * 100) / n + '%'
export function pick(rect: DOMRect, x: number, n: number) {
  return clamp(Math.floor(((x - rect.left) / rect.width) * n), 0, n - 1)
}
export function saveCsv(content: string, name: string) {
  const url = URL.createObjectURL(
    new Blob([content], { type: 'text/csv;charset=utf-8' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = name + '.csv'
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 3000)
}
export const remote = {
  paper: 'https://doi.org/10.3847/PSJ/addbe1',
  preprint: 'https://arxiv.org/pdf/2505.21810',
  frame: 'https://naif.jpl.nasa.gov/pub/naif/MRO/kernels/fk/mro_v17.tf',
  guide:
    'https://pds-geosciences.wustl.edu/mro/mro-m-sharad-5-radargram-v2/mrosh_2101/document/rgram_processing.htm',
}
