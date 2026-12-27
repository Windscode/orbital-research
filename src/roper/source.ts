import { assetUrl } from '../assetUrl'
import { cachedResource } from '../cachedResource'
import { publicData } from '../usePublicData'
import { decode, file, referenceBin, type Archive, type Sol } from './archive'

export const folder = '/data/roper/'
export const catalogFile = 'roper-v27.json'
const metadata = publicData<Archive>(folder + catalogFile)
async function get(name: string, sum: string) {
  const response = await fetch(assetUrl(folder + name))
  if (!response.ok) throw new Error('RoPeR download failed')
  const bytes = await response.arrayBuffer()
  if (globalThis.crypto?.subtle) {
    const hash = await crypto.subtle.digest('SHA-256', bytes)
    if (
      Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('') !== sum
    )
      throw new Error('RoPeR checksum failed')
  }
  return bytes
}
const reference = cachedResource(async () =>
  get(referenceBin, (await metadata.load()).reference.sha256),
)
function section(s: Sol) {
  return cachedResource(async () => {
    const m = await metadata.load()
    const [a, b] = await Promise.all([get(file(s), m.sections[s].sha256), reference.load()])
    return decode(m, s, a, b)
  })
}
export const product = { 94: section(94), 288: section(288) }
