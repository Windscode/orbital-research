import { assetUrl } from '../assetUrl'
import { cachedResource } from '../cachedResource'
import { decode, eventHash, jsonPath } from './observations'

export const event = cachedResource(async () => {
  const response = await fetch(assetUrl(jsonPath))
  if (!response.ok) throw Error('MOMAG ' + response.status)
  const bytes = await response.arrayBuffer()
  if (globalThis.crypto?.subtle) {
    const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
    if (Array.from(sum, (n) => n.toString(16).padStart(2, '0')).join('') !== eventHash)
      throw Error('MOMAG data changed')
  }
  return decode(JSON.parse(new TextDecoder().decode(bytes)))
})
