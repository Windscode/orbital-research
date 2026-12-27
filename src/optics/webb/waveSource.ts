import { cachedResource } from '../../cachedResource'
import { assetUrl } from '../../assetUrl'
import { decodePhase, segmentFits, type WaveMeta } from './wave'
export const source = cachedResource(async () => {
  const [metaRequest, phaseRequest] = await Promise.all(
    ['wss.json', 'wss.bin'].map((f) => fetch(assetUrl('/data/jwst/' + f))),
  )
  if (!metaRequest.ok || !phaseRequest.ok)
    throw Error('WSS product unavailable')
  const meta: WaveMeta = await metaRequest.json()
  const bytes = await phaseRequest.arrayBuffer()
  if (globalThis.crypto?.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', bytes)
    const hash = Array.from(new Uint8Array(digest), (k) =>
      k.toString(16).padStart(2, '0'),
    ).join('')
    if (hash !== meta.sha256) throw Error('Unexpected WSS file')
  }
  const data = decodePhase(bytes, meta)
  return { data, fits: segmentFits(data) }
})
