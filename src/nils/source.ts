import { cachedResource } from '../cachedResource'
import { assetUrl } from '../assetUrl'
import { publicData } from '../usePublicData'
import { decode, type Calibration } from './archive'
export const folder = '/data/change6-nils/'
const meta = publicData<Calibration>(folder + 'calibration-v27.json')
async function checked(path: string, expected: string) {
  const res = await fetch(assetUrl(folder + path))
  if (!res.ok) throw new Error('NILS data unavailable')
  const bytes = await res.arrayBuffer()
  if (globalThis.crypto?.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', bytes)
    if (
      Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('') !==
      expected
    )
      throw new Error('NILS integrity check failed')
  }
  return bytes
}
export const product = cachedResource(async () => {
  const a = await meta.load()
  const [raw, table] = await Promise.all([
    checked('nils_exm_matrix_surface.csv', a.matrixSha256),
    checked('response-v27.bin', a.responseSha256),
  ])
  return decode(a, new TextDecoder().decode(raw), table)
})
