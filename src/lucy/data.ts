import { assetUrl } from '../assetUrl'
import { cachedResource } from '../cachedResource'
import { publicData } from '../usePublicData'
import { unpack, type Geometry, type Payload } from './imaging'
import { decodeWindows } from './stereo'
import { decodeTile, decodeCcd, type Calibration } from './ccd'
import { decodeTrack } from './tracking'

const base = '/data/lucy/dinkinesh/'
export const local = (file: string) => assetUrl(base + file)
export const picture = (id: number | 'raw') => local(id + '.webp')
export const metadata = publicData<Geometry>(base + 'geometry.json')
const calibration = publicData<Calibration>(base + 'calibration.json')
async function binary(p: Payload) {
  const r = await fetch(local(p.name))
  if (!r.ok) throw Error('Missing Lucy product')
  return unpack(await r.arrayBuffer(), p)
}
export const trackData = cachedResource(async () => {
  const g = await metadata.load()
  return decodeTrack(g, await binary(g.track.file))
})
export const maskData = cachedResource(async () => {
  const g = await metadata.load()
  return decodeWindows(g, await binary(g.areas))
})
export const detectorData = cachedResource(async () => {
  const c = await calibration.load()
  return decodeCcd(c, await binary(c.inputs))
})
export const officials = Array.from({ length: 16 }, (_, i) =>
  cachedResource(async () => {
    const c = await calibration.load()
    return decodeTile(i, await binary(c.references[i]))
  }),
)
export const pds =
  'https://pdssbn.astro.umd.edu/holdings/pds4-lucy.llorri-v3.0/'
export const fits = (file: string) =>
  pds +
  'data_dinkinesh_' +
  (file.includes('_eng_') ? 'raw/' : 'partially_processed/') +
  file
export const publication = 'https://doi.org/10.1038/s41586-024-07378-0'
export const pdf = 'https://elib.dlr.de/210868/1/s41586-024-07378-0.pdf'
export const sis = pds + 'document/llorri_sis.pdf'
