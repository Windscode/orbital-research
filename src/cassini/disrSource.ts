import { assetUrl } from '../assetUrl'
import { cachedResource } from '../cachedResource'
import { publicData } from '../usePublicData'
import { decodeDisr, type DisrId, type DisrManifest } from './disr'

const base = '/data/huygens-disr/'
const labels = publicData<DisrManifest>(base + 'index.json')

function triplet(id: DisrId) {
  return cachedResource(async () => {
    const [manifest, response] = await Promise.all([
      labels.load(),
      fetch(assetUrl(base + id + '.bin')),
    ])
    if (!response.ok) throw Error('DISR archive unavailable')
    return decodeDisr(manifest, id, await response.arrayBuffer())
  })
}
export const disrTriplets = { near: triplet('near'), high: triplet('high') }
