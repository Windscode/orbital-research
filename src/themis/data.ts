import { assetUrl } from '../assetUrl'
import { cachedResource } from '../cachedResource'
import { decode, type Catalog } from './brightness'

const base = assetUrl('/data/themis/')
export const sceneData = cachedResource(async () => {
  const response = await fetch(base + 'catalog.json')
  if (!response.ok) throw new Error('无法读取产品目录')
  const catalog: Catalog = await response.json()
  const scenes = await Promise.all(
    catalog.scenes.map(async (scene) => {
      const packet = await fetch(base + scene.id + '.bin')
      if (!packet.ok) throw new Error('无法读取 ' + scene.id)
      const bytes = new Uint8Array(await packet.arrayBuffer())
      if (globalThis.crypto?.subtle) {
        const digest = await crypto.subtle.digest('SHA-256', bytes)
        if (
          Array.from(new Uint8Array(digest), (n) =>
            n.toString(16).padStart(2, '0'),
          ).join('') !== scene.digest
        ) {
          throw new Error('条带与目录校验值不一致')
        }
      }
      return decode(catalog, scene, bytes)
    }),
  )
  return { catalog, scenes }
})
