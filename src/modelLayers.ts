import type { BuiltModel } from './modelGeometry'
import { partVisible, type ModelViewState } from './modelView'
import type { MeshStandardMaterial } from 'three'

// An individual part can contain both its cover and the parts below it.
// Isolation filters groups. Section and opacity then apply to each mesh.
export function modelLayers(model: BuiltModel) {
  const inner = new Set<string>(),
    outer = new Set<string>()
  for (const m of model.meshes) {
    const layer = (m.material as MeshStandardMaterial).userData.external
      ? outer
      : inner
    layer.add(m.userData.partId)
  }
  return { inner: [...inner], outer: [...outer] }
}
export type Layers = ReturnType<typeof modelLayers>

export function layerSettings(s: ModelViewState, layers: Layers) {
  const hasInner = layers.inner.some((id) => partVisible(id, s))
  const hasOuter = layers.outer.some((id) => partVisible(id, s))
  return {
    canReveal: hasInner && hasOuter,
    hasOuter,
    remove: s.mode === 'internal' && hasInner,
    transparent: s.mode === 'xray' && hasOuter,
  }
}

export function meshAppearance(
  id: string,
  external: boolean,
  s: ModelViewState,
  layers: Layers,
  settings = layerSettings(s, layers),
) {
  const selected = id === s.selected
  return {
    visible: !external || !settings.remove,
    transparent:
      external &&
      settings.transparent &&
      (!selected || s.isolated || layers.inner.includes(id)),
  }
}
