import { cachedResource } from '../cachedResource'
import { assetUrl } from '../assetUrl'
import { publicData } from '../usePublicData'
import { decode, type Index } from './archive'

const path = '/data/junocam/'
const index = publicData<Index>(path + 'index.json')
export const product = cachedResource(async () => {
  const [a, response] = await Promise.all([index.load(), fetch(assetUrl(path + 'scan.bin'))])
  if (!response.ok) throw Error('JunoCam scan unavailable')
  const bytes = await response.arrayBuffer()
  if (globalThis.crypto?.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', bytes)
    const hash = Array.from(new Uint8Array(digest), (n) =>
      n.toString(16).padStart(2, '0'),
    ).join('')
    if (hash !== a.sha256) throw Error('JunoCam scan integrity check failed')
  }
  return decode(a, bytes)
})
