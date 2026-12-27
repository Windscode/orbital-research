import { cachedResource } from '../cachedResource'
import { assetUrl } from '../assetUrl'
import { publicData } from '../usePublicData'
import { decodeFrame, type FrameId, type Manifest } from './archive'

const root = '/data/pluto/'
const index = publicData<Manifest>(root + 'index.json')
function resource(id: FrameId) {
  return cachedResource(async () => {
    const [manifest, response] = await Promise.all([
      index.load(),
      fetch(assetUrl(root + id + '.bin')),
    ])
    if (!response.ok) throw new Error('LORRI download failed')
    const data = await response.arrayBuffer()
    if (globalThis.crypto?.subtle) {
      const bytes = await crypto.subtle.digest('SHA-256', data)
      const hash = Array.from(new Uint8Array(bytes), (x) =>
        x.toString(16).padStart(2, '0'),
      ).join('')
      if (manifest.frames[id].sha256 !== hash) throw new Error('Unexpected LORRI data')
    }
    return decodeFrame(manifest, id, data)
  })
}
export const exposures = { '75p': resource('75p'), '72p': resource('72p') }
